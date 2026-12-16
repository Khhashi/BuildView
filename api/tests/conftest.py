"""Small IFC models made in code, so tests do not depend on outside files."""

from pathlib import Path

import ifcopenshell
import ifcopenshell.api.aggregate
import ifcopenshell.api.project
import ifcopenshell.api.root
import ifcopenshell.api.unit
import pytest


def make_model(unit: str = "MILLIMETRE") -> ifcopenshell.file:
    """A project with two floors, three walls, one door and one opening."""
    model = ifcopenshell.api.project.create_file(version="IFC4")
    root = ifcopenshell.api.root
    project = root.create_entity(model, ifc_class="IfcProject", name="Test house")
    prefix = "MILLI" if unit == "MILLIMETRE" else None
    length = ifcopenshell.api.unit.add_si_unit(model, unit_type="LENGTHUNIT", prefix=prefix)
    ifcopenshell.api.unit.assign_unit(model, units=[length])

    site = root.create_entity(model, ifc_class="IfcSite")
    building = root.create_entity(model, ifc_class="IfcBuilding")
    ifcopenshell.api.aggregate.assign_object(model, products=[site], relating_object=project)
    ifcopenshell.api.aggregate.assign_object(model, products=[building], relating_object=site)

    scale = 1 if unit == "MILLIMETRE" else 0.001
    # Listed out of order on purpose.
    for name, elevation_mm in [("01 First", 3000.0), ("00 Ground", 0.0)]:
        storey = root.create_entity(model, ifc_class="IfcBuildingStorey", name=name)
        storey.Elevation = elevation_mm * scale
        ifcopenshell.api.aggregate.assign_object(model, products=[storey], relating_object=building)

    for ifc_class in ["IfcWall", "IfcWall", "IfcWall", "IfcDoor", "IfcOpeningElement"]:
        root.create_entity(model, ifc_class=ifc_class)
    return model


@pytest.fixture
def ifc_path(tmp_path: Path) -> Path:
    path = tmp_path / "house.ifc"
    make_model().write(str(path))
    return path
