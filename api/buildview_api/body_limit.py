"""Stops request bodies that are too big while they arrive.

FastAPI writes a whole upload to disk before an endpoint runs, so the limits in
uploads.py and the sign-in check come too late: anyone could fill the server's
disk with one huge request. This runs before all of that."""

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from buildview_api import uploads
from buildview_api.clashes_router import MAX_FILES
from buildview_api.drawings_router import MAX_DRAWING_BYTES

#: Room for the form fields and separators around the files.
FORM_BYTES = 1024 * 1024
#: Largest body for everything that is not a file upload.
MAX_JSON_BYTES = 1024 * 1024


class _BodyTooLargeError(Exception):
    pass


def max_body_bytes(path: str) -> int:
    """The largest body the address accepts: its files plus the form around them."""
    path = path.rstrip("/")
    if path == "/clashes/boxes":
        return MAX_FILES * uploads.MAX_UPLOAD_BYTES + FORM_BYTES
    if path == "/models/compare":
        return 2 * uploads.MAX_UPLOAD_BYTES + FORM_BYTES
    if path == "/models/summary" or (path.startswith("/projects/") and path.endswith("/models")):
        return uploads.MAX_UPLOAD_BYTES + FORM_BYTES
    if path.startswith("/projects/") and path.endswith("/drawings"):
        return MAX_DRAWING_BYTES + FORM_BYTES
    return MAX_JSON_BYTES


class BodyLimitMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        limit = max_body_bytes(scope["path"])
        too_large = JSONResponse({"detail": "The request is too large."}, status_code=413)
        declared = dict(scope["headers"]).get(b"content-length", b"")
        if declared.isdigit() and int(declared) > limit:
            await too_large(scope, receive, send)
            return

        read = 0
        started = False
        exceeded = False

        # The size can be left out or wrong, so the bytes are counted as well.
        async def counted_receive() -> Message:
            nonlocal read, exceeded
            message = await receive()
            read += len(message.get("body", b""))
            if read > limit:
                exceeded = True
                raise _BodyTooLargeError
            return message

        async def tracked_send(message: Message) -> None:
            nonlocal started
            # FastAPI answers 400 when reading the body fails. Say 413 instead.
            if exceeded and not started:
                return
            started = True
            await send(message)

        try:
            await self.app(scope, counted_receive, tracked_send)
        except _BodyTooLargeError:
            if started:
                raise
        if exceeded and not started:
            await too_large(scope, receive, send)
