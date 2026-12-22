"""Shared rules for uploaded IFC files. Uploads are untrusted."""

from pathlib import Path

from fastapi import HTTPException, UploadFile, status

#: Largest IFC file the API accepts. Same limit as the web app.
MAX_UPLOAD_BYTES = 200 * 1024 * 1024
CHUNK_BYTES = 1024 * 1024


def ifc_file_name(file: UploadFile) -> str:
    """The file name without folders. Refuses anything that is not .ifc."""
    name = Path(file.filename or "model.ifc").name
    if not name.lower().endswith(".ifc"):
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Only .ifc files can be read.")
    return name


async def save_with_limit(file: UploadFile, path: Path, max_bytes: int | None = None) -> None:
    """Copies the upload to disk and stops as soon as it is too big. The limit is
    the IFC limit unless another is given."""
    max_bytes = MAX_UPLOAD_BYTES if max_bytes is None else max_bytes
    written = 0
    with path.open("wb") as out:
        while chunk := await file.read(CHUNK_BYTES):
            written += len(chunk)
            if written > max_bytes:
                raise HTTPException(
                    status.HTTP_413_CONTENT_TOO_LARGE,
                    f"Files must be {max_bytes // (1024 * 1024)} MB or smaller.",
                )
            out.write(chunk)
    if written == 0:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "The file is empty.")
