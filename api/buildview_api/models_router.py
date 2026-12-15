"""Endpoints for IFC models."""

import tempfile
from pathlib import Path

from fastapi import APIRouter, HTTPException, UploadFile, status
from pydantic import BaseModel

from buildview_api.ifc_reader import IfcReadError, summarize_file

router = APIRouter(prefix="/models", tags=["models"])

#: Largest IFC file the summary endpoint accepts. Same limit as the web app.
MAX_UPLOAD_BYTES = 200 * 1024 * 1024
CHUNK_BYTES = 1024 * 1024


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
        await _save_with_limit(file, path)
        try:
            summary = summarize_file(path)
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


async def _save_with_limit(file: UploadFile, path: Path) -> None:
    """Copies the upload to disk and stops as soon as it is too big."""
    written = 0
    with path.open("wb") as out:
        while chunk := await file.read(CHUNK_BYTES):
            written += len(chunk)
            if written > MAX_UPLOAD_BYTES:
                raise HTTPException(
                    status.HTTP_413_CONTENT_TOO_LARGE,
                    f"Files must be {MAX_UPLOAD_BYTES // (1024 * 1024)} MB or smaller.",
                )
            out.write(chunk)
    if written == 0:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "The file is empty.")
