"""Uploading IFC model versions to a project, listing them and getting links.

Uploads are untrusted: only .ifc, at most 200 MB, and the file must open as IFC
before it is stored. Each building system counts its own versions."""

import math
import re
import tempfile
import uuid
from datetime import datetime
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, Form, HTTPException, Query, Response, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from buildview_api import uploads
from buildview_api.access import Action, NotAllowedError
from buildview_api.auth import CurrentUser
from buildview_api.check_cache import cached, changes_key, clash_key
from buildview_api.clashes import DEFAULT_TOLERANCE_M, element_boxes
from buildview_api.clashes_router import MAX_TOLERANCE_MM, BoxClashReport, clash_report
from buildview_api.compare import model_objects
from buildview_api.db import get_session
from buildview_api.ifc_reader import IfcReadError, open_ifc, summarize_file
from buildview_api.links import LINK_SECONDS
from buildview_api.models import Drawing, ModelVersion, Project
from buildview_api.models_router import VersionDiffOut, version_diff
from buildview_api.projects import project_for
from buildview_api.storage import ModelStorage, SignedLinks, app_storage
from buildview_api.traced_walls import TracedWall, write_ifc

router = APIRouter(prefix="/projects/{slug}/models", tags=["model versions"])
checks_router = APIRouter(prefix="/projects/{slug}", tags=["model versions"])
files_router = APIRouter(tags=["model versions"])

DbSession = Annotated[Session, Depends(get_session)]
IFC_CONTENT_TYPE = "application/x-step"
FILE_TYPES = {".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg"}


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
        row = _add_version(session, storage, project.id, system, path, file_name, user.email)
    return version_out(row)


def _add_version(
    session: Session,
    storage: ModelStorage,
    project_id: uuid.UUID,
    system: str,
    path: Path,
    file_name: str,
    email: str,
) -> ModelVersion:
    """Checks the IFC file at `path`, stores it, and adds it as the system's next
    version."""
    try:
        summary = summarize_file(path)
    except IfcReadError as error:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, f"{file_name} is not a valid IFC file."
        ) from error
    size = path.stat().st_size
    key = f"projects/{project_id}/models/{uuid.uuid4()}.ifc"
    storage.put(key, path.read_bytes(), IFC_CONTENT_TYPE)

    try:
        # Lock the project row while counting, so two saves at the same time
        # wait for each other, even for a system's first version.
        session.execute(select(Project.id).where(Project.id == project_id).with_for_update())
        last = session.scalar(
            select(func.max(ModelVersion.version)).where(
                ModelVersion.project_id == project_id, ModelVersion.system == system
            )
        )
        row = ModelVersion(
            project_id=project_id,
            system=system,
            version=(last or 0) + 1,
            file_name=file_name[:200],
            size_bytes=size,
            storage_key=key,
            schema_name=summary.schema[:20],
            element_total=summary.element_total,
            uploaded_by=email,
        )
        session.add(row)
        session.commit()
    except IntegrityError as error:
        session.rollback()
        storage.delete(key)
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Another version was saved at the same time. Try again."
        ) from error
    except Exception:
        session.rollback()
        storage.delete(key)
        raise
    session.refresh(row)
    return row


class TracedWallIn(BaseModel):
    """A wall line in metres, as traced on a floor plan (y down the drawing)."""

    ax: float = Field(ge=-10_000, le=10_000)
    ay: float = Field(ge=-10_000, le=10_000)
    bx: float = Field(ge=-10_000, le=10_000)
    by: float = Field(ge=-10_000, le=10_000)


class TracedModelIn(BaseModel):
    system: str = Field(default="Architecture", max_length=200)
    drawing_name: str = Field(default="floor plan", max_length=200)
    height: float = Field(default=2.5, ge=1, le=10)
    thickness: float = Field(default=0.2, ge=0.05, le=1)
    walls: list[TracedWallIn] = Field(min_length=1, max_length=500)


@router.post("/traced", response_model=VersionOut, status_code=status.HTTP_201_CREATED)
def save_traced_walls(
    slug: str, body: TracedModelIn, user: CurrentUser, session: DbSession, storage: Storage
) -> VersionOut:
    """Builds an IFC model from walls traced on a floor plan and adds it as the
    system's next version. Editors and owners."""
    project = _project(session, slug, user.email, Action.UPLOAD)
    system = clean_system(body.system)
    walls = [
        TracedWall(w.ax, w.ay, w.bx, w.by)
        for w in body.walls
        if math.hypot(w.bx - w.ax, w.by - w.ay) >= 0.01
    ]
    if not walls:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "Draw at least one wall longer than 1 cm."
        )
    # Control characters (such as NUL) cannot go into an IFC file.
    printable = re.sub(r"[\x00-\x1f\x7f]", " ", body.drawing_name)
    name = " ".join(printable.split())[:120] or "floor plan"
    safe = "-".join(re.sub(r"[^A-Za-z0-9._ -]+", " ", name).split()) or "floor-plan"
    with tempfile.TemporaryDirectory(prefix="buildview-") as folder:
        path = Path(folder) / "traced.ifc"
        write_ifc(path, walls, body.height, body.thickness, f"Traced from {name}")
        row = _add_version(
            session, storage, project.id, system, path, f"traced-{safe}.ifc", user.email
        )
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
def signed_file(
    key: str,
    storage: Storage,
    expires: Annotated[int, Query()],
    signature: Annotated[str, Query(max_length=64)],
) -> Response:
    """Serves a file from a storage without its own links (a local folder or the
    database), when the link's signature is right and it has not expired."""
    if not isinstance(storage, SignedLinks) or not storage.check(key, expires, signature):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found.")
    try:
        data = storage.get(key)
    except KeyError as error:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found.") from error
    # Stored drawings end in their type's file ending; everything else is IFC.
    media_type = FILE_TYPES.get(Path(key).suffix.lower(), IFC_CONTENT_TYPE)
    return Response(
        data,
        media_type=media_type,
        headers={"Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff"},
    )


def _latest(session: Session, project_id: uuid.UUID) -> dict[str, ModelVersion]:
    """The newest version of each system."""
    latest: dict[str, ModelVersion] = {}
    rows = session.scalars(
        select(ModelVersion)
        .where(ModelVersion.project_id == project_id)
        .order_by(ModelVersion.system, ModelVersion.version)
    )
    for row in rows:
        latest[row.system] = row
    return latest


def _open(storage: ModelStorage, row: ModelVersion, folder: Path):
    path = folder / f"{uuid.uuid4()}.ifc"
    try:
        path.write_bytes(storage.get(row.storage_key))
        return open_ifc(path)
    except (KeyError, IfcReadError) as error:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"{row.system} version {row.version} could not be read. Upload it again.",
        ) from error


@checks_router.get("/clashes", response_model=BoxClashReport)
def project_clashes(
    slug: str,
    user: CurrentUser,
    session: DbSession,
    storage: Storage,
    tolerance_mm: Annotated[float, Query(ge=0, le=MAX_TOLERANCE_MM)] = DEFAULT_TOLERANCE_M * 1000,
    exact: bool = False,
) -> BoxClashReport:
    """Clashes between the newest versions of the project's building systems.
    With fewer than two systems there is nothing to compare, and the list is empty."""
    project = _project(session, slug, user.email, Action.VIEW)
    latest = _latest(session, project.id)
    if len(latest) < 2:
        return clash_report({}, {}, tolerance_mm, exact)

    def compute() -> BoxClashReport:
        models, boxes = {}, {}
        with tempfile.TemporaryDirectory(prefix="buildview-") as folder:
            for system, row in latest.items():
                models[system] = _open(storage, row, Path(folder))
                boxes[system] = element_boxes(models[system], system)
        return clash_report(models, boxes, tolerance_mm, exact)

    key = clash_key([row.id for row in latest.values()], tolerance_mm, exact)
    return cached(session, project.id, key, BoxClashReport, compute)


class ChangesOut(VersionDiffOut):
    system: str
    from_version: int
    to_version: int


@router.get("/{system}/changes", response_model=ChangesOut)
def system_changes(
    slug: str, system: str, user: CurrentUser, session: DbSession, storage: Storage
) -> ChangesOut:
    """What changed in a system's newest version since the one before. 404 if the
    system has only one version."""
    project = _project(session, slug, user.email, Action.VIEW)
    rows = list(
        session.scalars(
            select(ModelVersion)
            .where(ModelVersion.project_id == project.id, ModelVersion.system == system)
            .order_by(ModelVersion.version.desc())
            .limit(2)
        )
    )
    if len(rows) < 2:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "There is no earlier version to compare.")
    new, old = rows

    def compute() -> ChangesOut:
        with tempfile.TemporaryDirectory(prefix="buildview-") as folder:
            diff = version_diff(
                model_objects(_open(storage, old, Path(folder))),
                model_objects(_open(storage, new, Path(folder))),
            )
        return ChangesOut(
            **diff.model_dump(), system=system, from_version=old.version, to_version=new.version
        )

    return cached(session, project.id, changes_key(old.id, new.id), ChangesOut, compute)


@checks_router.delete("", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    slug: str,
    user: CurrentUser,
    session: DbSession,
    storage: Storage,
    confirm: Annotated[str, Query(max_length=80)],
) -> Response:
    """Deletes the project with its members, findings, versions, drawings and
    stored files. Owners only. `confirm` must repeat the slug, so a slip cannot do it."""
    project = _project(session, slug, user.email, Action.DELETE_PROJECT)
    if confirm != project.slug:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "Type the project's web address to confirm."
        )
    keys = list(
        session.scalars(
            select(ModelVersion.storage_key).where(ModelVersion.project_id == project.id)
        )
    ) + list(session.scalars(select(Drawing.storage_key).where(Drawing.project_id == project.id)))
    session.delete(project)
    session.commit()
    # Files go after the rows, so a failure here leaves only unused files behind.
    for key in keys:
        storage.delete(key)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
