"""Endpoint for the quick clash check between building systems."""

import tempfile
from pathlib import Path
from typing import Annotated

import ifcopenshell
from fastapi import APIRouter, Form, HTTPException, UploadFile, status
from pydantic import BaseModel

from buildview_api import uploads
from buildview_api.alignment import alignment_warnings
from buildview_api.clashes import DEFAULT_TOLERANCE_M, clashes_between_systems, element_boxes
from buildview_api.exact import solids_clash, triangles
from buildview_api.ifc_reader import IfcReadError, open_ifc
from buildview_api.open_checks import run_open_check

router = APIRouter(prefix="/clashes", tags=["clashes"])

MAX_FILES = 5
MAX_TOLERANCE_MM = 500


class ObjectRef(BaseModel):
    system: str
    guid: str
    ifc_class: str


class ClashOut(BaseModel):
    a: ObjectRef
    b: ObjectRef
    overlap_mm: float
    center_m: tuple[float, float, float]


class SystemOut(BaseModel):
    name: str
    objects: int


class BoxClashReport(BaseModel):
    tolerance_mm: float
    #: "boxes" for the quick check, "exact" when the shapes were also checked.
    method: str
    systems: list[SystemOut]
    clashes: list[ClashOut]
    #: Systems that do not seem to share coordinates or units, in plain words.
    warnings: list[str] = []


@router.post("/boxes", response_model=BoxClashReport)
async def box_clashes(
    files: list[UploadFile],
    tolerance_mm: Annotated[float, Form(ge=0, le=MAX_TOLERANCE_MM)] = DEFAULT_TOLERANCE_M * 1000,
    exact: Annotated[bool, Form()] = False,
) -> BoxClashReport:
    """Finds objects from different files whose bounding boxes overlap by more than
    `tolerance_mm` (0–500 mm, default 10 mm). Upload one IFC file per building
    system. The system is named after the file, e.g. `HVAC.ifc` → "HVAC"."""
    if not 2 <= len(files) <= MAX_FILES:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            f"Upload between 2 and {MAX_FILES} IFC files, one per building system.",
        )

    paths: dict[str, tuple[str, Path]] = {}
    with tempfile.TemporaryDirectory(prefix="buildview-") as folder:
        for index, file in enumerate(files):
            file_name = uploads.ifc_file_name(file)
            system = file_name[: -len(".ifc")]
            if system in paths:
                raise HTTPException(
                    status.HTTP_422_UNPROCESSABLE_CONTENT, f"Two files are named {file_name}."
                )
            path = Path(folder) / f"{index}.ifc"
            await uploads.save_with_limit(file, path)
            paths[system] = (file_name, path)

        def check() -> BoxClashReport:
            boxes, models = {}, {}
            for system, (file_name, path) in paths.items():
                try:
                    models[system] = open_ifc(path)
                    boxes[system] = element_boxes(models[system], system)
                except IfcReadError as error:
                    raise HTTPException(
                        status.HTTP_422_UNPROCESSABLE_CONTENT,
                        f"{file_name} is not a valid IFC file.",
                    ) from error
            return clash_report(models, boxes, tolerance_mm, exact)

        return await run_open_check(check)


def clash_report(
    models: dict[str, ifcopenshell.file],
    boxes: dict[str, list],
    tolerance_mm: float,
    exact: bool,
) -> BoxClashReport:
    """Clashes between the systems' objects, as the API returns them."""
    found = clashes_between_systems(boxes, tolerance_m=tolerance_mm / 1000)
    if exact:
        found = [
            clash
            for clash in found
            if solids_clash(
                triangles(models[clash.a.system], clash.a.guid),
                triangles(models[clash.b.system], clash.b.guid),
            )
        ]
    return BoxClashReport(
        tolerance_mm=tolerance_mm,
        method="exact" if exact else "boxes",
        systems=[SystemOut(name=name, objects=len(items)) for name, items in boxes.items()],
        warnings=alignment_warnings(boxes),
        clashes=[
            ClashOut(
                a=ObjectRef(system=c.a.system, guid=c.a.guid, ifc_class=c.a.ifc_class),
                b=ObjectRef(system=c.b.system, guid=c.b.guid, ifc_class=c.b.ifc_class),
                overlap_mm=round(c.overlap_m * 1000, 1),
                center_m=c.center,
            )
            for c in found
        ],
    )
