"""Uploading IFC model versions to a project, listing them and getting links.

Uploads are untrusted: only .ifc, at most 200 MB, and the file must open as IFC
before it is stored. Each building system counts its own versions."""

import tempfile
import uuid
from datetime import datetime
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from buildview_api import uploads
from buildview_api.access import Action, NotAllowedError
from buildview_api.auth import CurrentUser
from buildview_api.db import get_session
from buildview_api.ifc_reader import IfcReadError, summarize_file
from buildview_api.links import LINK_SECONDS
from buildview_api.models import ModelVersion
from buildview_api.projects import project_for
from buildview_api.storage import LocalStorage, ModelStorage, app_storage

router = APIRouter(prefix="/projects/{slug}/models", tags=["model versions"])
files_router = APIRouter(tags=["model versions"])

DbSession = Annotated[Session, Depends(get_session)]
IFC_CONTENT_TYPE = "application/x-step"


def get_storage() -> ModelStorage:
    """FastAPI dependency for model storage, so tests can use memory instead."""
    return app_storage()


Storage = Annotated[ModelStorage, Depends(get_storage)]


class VersionOut(BaseModel):
    system: str
    version: int
    file_name: str
    size_bytes: int
    schema_name: str
    element_total: int
    uploaded_by: str
    uploaded_at: datetime


class LinkOut(BaseModel):
    url: str
    expires_in_s: int


def version_out(row: ModelVersion) -> VersionOut:
    return VersionOut(
        system=row.system,
        version=row.version,
        file_name=row.file_name,
        size_bytes=row.size_bytes,
        schema_name=row.schema_name,
        element_total=row.element_total,
        uploaded_by=row.uploaded_by,
        uploaded_at=row.uploaded_at,
    )


def _project(session: Session, slug: str, email: str, action: Action):
    try:
        return project_for(session, slug, email, action)[0]
    except NotAllowedError as error:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND, "Project not found, or you are not a member."
        ) from error


def clean_system(system: str) -> str:
    system = " ".join(system.split())
    if not system or len(system) > 100:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Name the building system (1–100 characters), e.g. HVAC.",
        )
    return system


@router.post("", response_model=VersionOut, status_code=status.HTTP_201_CREATED)
async def upload_version(
    slug: str,
    system: Annotated[str, Form(max_length=200)],
    file: UploadFile,
    user: CurrentUser,
    session: DbSession,
    storage: Storage,
) -> VersionOut:
    """Uploads a new version of one building system's IFC model. Editors and owners."""
    project = _project(session, slug, user.email, Action.UPLOAD)
    system = clean_system(system)
    file_name = uploads.ifc_file_name(file)

    with tempfile.TemporaryDirectory(prefix="buildview-") as folder:
        path = Path(folder) / "model.ifc"
        await uploads.save_with_limit(file, path)
        try:
            summary = summarize_file(path)
        except IfcReadError as error:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_CONTENT, f"{file_name} is not a valid IFC file."
            ) from error
        size = path.stat().st_size
        key = f"projects/{project.id}/models/{uuid.uuid4()}.ifc"
        storage.put(key, path.read_bytes(), IFC_CONTENT_TYPE)

    try:
        # Lock this system's versions while counting, so two uploads at the same
        # time cannot get the same number.
        session.execute(
            select(ModelVersion.id)
            .where(ModelVersion.project_id == project.id, ModelVersion.system == system)
            .with_for_update()
        ).all()
        last = session.scalar(
            select(func.max(ModelVersion.version)).where(
                ModelVersion.project_id == project.id, ModelVersion.system == system
            )
        )
        row = ModelVersion(
            project_id=project.id,
            system=system,
            version=(last or 0) + 1,
            file_name=file_name[:200],
            size_bytes=size,
            storage_key=key,
            schema_name=summary.schema[:20],
            element_total=summary.element_total,
            uploaded_by=user.email,
        )
        session.add(row)
        session.commit()
    except Exception:
        session.rollback()
        storage.delete(key)
        raise
    session.refresh(row)
    return version_out(row)


@router.get("", response_model=list[VersionOut])
def list_versions(slug: str, user: CurrentUser, session: DbSession) -> list[VersionOut]:
    """Every version, newest first within each system, systems by name."""
    project = _project(session, slug, user.email, Action.VIEW)
    rows = session.scalars(
        select(ModelVersion)
        .where(ModelVersion.project_id == project.id)
        .order_by(ModelVersion.system, ModelVersion.version.desc())
    )
    return [version_out(row) for row in rows]


@router.get("/{system}/{version}/link", response_model=LinkOut)
def version_link(
    slug: str, system: str, version: int, user: CurrentUser, session: DbSession, storage: Storage
) -> LinkOut:
    """A download link for one version that works for 5 minutes."""
    project = _project(session, slug, user.email, Action.VIEW)
    row = session.scalar(
        select(ModelVersion).where(
            ModelVersion.project_id == project.id,
            ModelVersion.system == system,
            ModelVersion.version == version,
        )
    )
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such model version.")
    return LinkOut(
        url=storage.download_url(row.storage_key, LINK_SECONDS), expires_in_s=LINK_SECONDS
    )


@files_router.get("/local-files/{key:path}", include_in_schema=False)
def local_file(
    key: str,
    storage: Storage,
    expires: Annotated[int, Query()],
    signature: Annotated[str, Query(max_length=64)],
) -> FileResponse:
    """Serves a file from local storage, for local work without R2."""
    if not isinstance(storage, LocalStorage) or not storage.check(key, expires, signature):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found.")
    try:
        path = storage.path_for(key)
    except KeyError as error:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found.") from error
    if not path.is_file():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found.")
    return FileResponse(path, media_type=IFC_CONTENT_TYPE)
