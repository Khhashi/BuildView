"""Reads IFC files with IfcOpenShell and sums up what they contain."""

from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path

import ifcopenshell
import ifcopenshell.util.unit


class IfcReadError(Exception):
    """The file could not be read as IFC. The message is safe to show to users."""


@dataclass(frozen=True)
class Storey:
    name: str
    #: Height of the floor above the project's zero, in metres.
    elevation_m: float | None


@dataclass(frozen=True)
class ModelSummary:
    schema: str
    project_name: str | None
    #: Multiply lengths in the file by this to get metres. 0.001 for millimetres.
    length_unit_to_m: float
    storeys: list[Storey]
    #: Number of physical objects (IfcElement) per IFC class, e.g. {"IfcWall": 12}.
    element_counts: dict[str, int] = field(default_factory=dict)

    @property
    def element_total(self) -> int:
        return sum(self.element_counts.values())


def open_ifc(path: Path) -> ifcopenshell.file:
    """Opens an IFC file. Raises IfcReadError if it is missing or not valid IFC."""
    if not path.is_file():
        raise IfcReadError(f"File not found: {path.name}")
    try:
        return ifcopenshell.open(str(path))
    except Exception as error:  # IfcOpenShell raises several kinds of errors.
        raise IfcReadError(f"{path.name} is not a valid IFC file.") from error


def summarize(model: ifcopenshell.file) -> ModelSummary:
    """Collects the facts the web app shows about a model."""
    scale = ifcopenshell.util.unit.calculate_unit_scale(model)

    projects = model.by_type("IfcProject")
    project_name = projects[0].Name if projects else None

    storeys = [
        Storey(
            name=storey.Name or "Unnamed floor",
            elevation_m=None if storey.Elevation is None else round(storey.Elevation * scale, 3),
        )
        for storey in model.by_type("IfcBuildingStorey")
    ]
    storeys.sort(key=lambda storey: (storey.elevation_m is None, storey.elevation_m or 0))

    counts = Counter(element.is_a() for element in model.by_type("IfcElement"))
    # Openings are holes in other objects, not objects of their own.
    counts.pop("IfcOpeningElement", None)

    return ModelSummary(
        schema=model.schema,
        project_name=project_name,
        length_unit_to_m=scale,
        storeys=storeys,
        element_counts=dict(sorted(counts.items())),
    )


def summarize_file(path: Path) -> ModelSummary:
    """Opens an IFC file and sums it up in one step."""
    return summarize(open_ifc(path))
