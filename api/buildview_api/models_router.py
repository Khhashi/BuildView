"""Endpoints for IFC models."""

import tempfile
from pathlib import Path

from fastapi import APIRouter, HTTPException, UploadFile, status
from pydantic import BaseModel

from buildview_api import uploads
from buildview_api.compare import ModelObject, diff_versions, model_objects
from buildview_api.ifc_reader import IfcReadError, open_ifc, summarize_file
from buildview_api.open_checks import run_open_check

router = APIRouter(prefix="/models", tags=["models"])


class StoreyOut(BaseModel):
    name: str
    elevation_m: float | None


class ModelSummaryOut(BaseModel):
    file_name: str
    schema_name: str
    project_name: str | None
    length_unit_to_m: float
    storeys: list[StoreyOut]
    element_counts: dict[str, int]
    element_total: int


@router.post("/summary", response_model=ModelSummaryOut)
async def model_summary(file: UploadFile) -> ModelSummaryOut:
    """Reads an uploaded IFC file and returns its floors, units and object counts.

    The file is only kept while it is read and is deleted afterwards.
    """
    file_name = Path(file.filename or "model.ifc").name
    if not file_name.lower().endswith(".ifc"):
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Only .ifc files can be read.")

    with tempfile.TemporaryDirectory(prefix="buildview-") as folder:
        path = Path(folder) / "model.ifc"
        await uploads.save_with_limit(file, path)
        try:
            summary = await run_open_check(lambda: summarize_file(path))
        except IfcReadError as error:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_CONTENT, f"{file_name} is not a valid IFC file."
            ) from error

    return ModelSummaryOut(
        file_name=file_name,
        schema_name=summary.schema,
        project_name=summary.project_name,
        length_unit_to_m=summary.length_unit_to_m,
        storeys=[StoreyOut(**vars(storey)) for storey in summary.storeys],
        element_counts=summary.element_counts,
        element_total=summary.element_total,
    )


class ObjectOut(BaseModel):
    guid: str
    ifc_class: str
    name: str | None


class ChangedOut(BaseModel):
    old_guid: str
    new_guid: str
    #: "guid" or "shape": how the old and new object were paired.
    matched_by: str
    ifc_class: str
    name: str | None
    changes: list[str]


class VersionDiffOut(BaseModel):
    added: list[ObjectOut]
    removed: list[ObjectOut]
    changed: list[ChangedOut]
    unchanged: int


@router.post("/compare", response_model=VersionDiffOut)
async def compare_versions(old: UploadFile, new: UploadFile) -> VersionDiffOut:
    """Compares two versions of one model: which objects were added, removed or
    changed (moved, resized, renamed or given another type)."""
    paths = []
    with tempfile.TemporaryDirectory(prefix="buildview-") as folder:
        for label, file in (("old", old), ("new", new)):
            file_name = uploads.ifc_file_name(file)
            path = Path(folder) / f"{label}.ifc"
            await uploads.save_with_limit(file, path)
            paths.append((file_name, path))

        def compare() -> VersionDiffOut:
            versions = []
            for file_name, path in paths:
                try:
                    versions.append(model_objects(open_ifc(path)))
                except IfcReadError as error:
                    raise HTTPException(
                        status.HTTP_422_UNPROCESSABLE_CONTENT,
                        f"{file_name} is not a valid IFC file.",
                    ) from error
            return version_diff(*versions)

        return await run_open_check(compare)


def _object_out(item: ModelObject) -> ObjectOut:
    return ObjectOut(guid=item.guid, ifc_class=item.ifc_class, name=item.name)


def version_diff(old: list[ModelObject], new: list[ModelObject]) -> VersionDiffOut:
    """What changed between two versions, as the API returns it."""
    diff = diff_versions(old, new)
    return VersionDiffOut(
        added=[_object_out(item) for item in diff.added],
        removed=[_object_out(item) for item in diff.removed],
        changed=[
            ChangedOut(
                old_guid=change.match.old.guid,
                new_guid=change.match.new.guid,
                matched_by=change.match.by,
                ifc_class=change.match.new.ifc_class,
                name=change.match.new.name,
                changes=change.changes,
            )
            for change in diff.changed
        ],
        unchanged=diff.unchanged,
    )
