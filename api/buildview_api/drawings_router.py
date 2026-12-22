"""PDF and image drawings in a project: upload, list, link and delete.

Uploads are untrusted: only PDF, PNG and JPEG, at most 50 MB, and the first
bytes must match the type, whatever the file name says."""

import tempfile
import uuid
from datetime import datetime
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Form, HTTPException, Response, UploadFile, status
from pydantic import BaseModel
from sqlalchemy import select

from buildview_api import uploads
from buildview_api.access import Action
from buildview_api.auth import CurrentUser
from buildview_api.links import LINK_SECONDS
from buildview_api.models import Drawing
from buildview_api.versions_router import DbSession, LinkOut, Storage, _project

router = APIRouter(prefix="/projects/{slug}/drawings", tags=["drawings"])

MAX_DRAWING_BYTES = 50 * 1024 * 1024

#: Content type, file ending and the bytes every such file starts with.
KINDS = {
    "application/pdf": (".pdf", b"%PDF-"),
    "image/png": (".png", b"\x89PNG\r\n\x1a\n"),
    "image/jpeg": (".jpg", b"\xff\xd8\xff"),
}


def content_type_of(first_bytes: bytes) -> str | None:
    """The drawing's type from its first bytes, or None if it is not one."""
    for content_type, (_, magic) in KINDS.items():
        if first_bytes.startswith(magic):
            return content_type
    return None


class DrawingOut(BaseModel):
    id: uuid.UUID
    name: str
    file_name: str
    content_type: str
    size_bytes: int
    uploaded_by: str
    uploaded_at: datetime


def drawing_out(row: Drawing) -> DrawingOut:
    return DrawingOut(
        id=row.id,
        name=row.name,
        file_name=row.file_name,
        content_type=row.content_type,
        size_bytes=row.size_bytes,
        uploaded_by=row.uploaded_by,
        uploaded_at=row.uploaded_at,
    )


def _forget(storage: Storage, key: str) -> None:
    """Removes a file that was half written or has no row, if it can."""
    try:
        storage.delete(key)
    except Exception:  # noqa: BLE001, S110 - the first error is the one to report
        pass


@router.post("", response_model=DrawingOut, status_code=status.HTTP_201_CREATED)
async def upload_drawing(
    slug: str,
    name: Annotated[str, Form(max_length=300)],
    file: UploadFile,
    user: CurrentUser,
    session: DbSession,
    storage: Storage,
) -> DrawingOut:
    """Adds a drawing to the project. Editors and owners."""
    project = _project(session, slug, user.email, Action.UPLOAD)
    name = " ".join(name.split())
    if not name or len(name) > 200:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "Name the drawing (1–200 characters)."
        )
    file_name = Path(file.filename or "drawing").name[:200]

    with tempfile.TemporaryDirectory(prefix="buildview-") as folder:
        path = Path(folder) / "drawing"
        await uploads.save_with_limit(file, path, MAX_DRAWING_BYTES)
        data = path.read_bytes()
    content_type = content_type_of(data[:8])
    if content_type is None:
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Drawings must be PDF, PNG or JPEG files."
        )
    key = f"projects/{project.id}/drawings/{uuid.uuid4()}{KINDS[content_type][0]}"
    try:
        storage.put(key, data, content_type)
    except Exception as error:
        _forget(storage, key)
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "Could not store the drawing. Try again."
        ) from error
    row = Drawing(
        project_id=project.id,
        name=name,
        file_name=file_name,
        content_type=content_type,
        size_bytes=len(data),
        storage_key=key,
        uploaded_by=user.email,
    )
    try:
        session.add(row)
        session.commit()
    except Exception:
        session.rollback()
        _forget(storage, key)
        raise
    session.refresh(row)
    return drawing_out(row)


@router.get("", response_model=list[DrawingOut])
def list_drawings(slug: str, user: CurrentUser, session: DbSession) -> list[DrawingOut]:
    """The project's drawings, by name."""
    project = _project(session, slug, user.email, Action.VIEW)
    rows = session.scalars(
        select(Drawing).where(Drawing.project_id == project.id).order_by(Drawing.name)
    )
    return [drawing_out(row) for row in rows]


def _drawing(session, project_id: uuid.UUID, drawing_id: uuid.UUID) -> Drawing:
    row = session.scalar(
        select(Drawing).where(Drawing.project_id == project_id, Drawing.id == drawing_id)
    )
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such drawing.")
    return row


@router.get("/{drawing_id}/link", response_model=LinkOut)
def drawing_link(
    slug: str, drawing_id: uuid.UUID, user: CurrentUser, session: DbSession, storage: Storage
) -> LinkOut:
    """A link to the drawing's file that works for 5 minutes."""
    project = _project(session, slug, user.email, Action.VIEW)
    row = _drawing(session, project.id, drawing_id)
    return LinkOut(
        url=storage.download_url(row.storage_key, LINK_SECONDS), expires_in_s=LINK_SECONDS
    )


@router.delete("/{drawing_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_drawing(
    slug: str, drawing_id: uuid.UUID, user: CurrentUser, session: DbSession, storage: Storage
) -> Response:
    """Removes a drawing and its file. Editors and owners."""
    project = _project(session, slug, user.email, Action.UPLOAD)
    row = _drawing(session, project.id, drawing_id)
    # The file goes first: if that fails, the row is still there to try again.
    try:
        storage.delete(row.storage_key)
    except Exception as error:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "Could not remove the drawing. Try again."
        ) from error
    session.delete(row)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
