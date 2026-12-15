"""Writes small IFC files where we know which objects clash, and by how much.

Run from api/:  python -m tests.cases.make_cases
It writes structure.ifc, one HVAC file per case, and expected.json next to this file.
The objects are plain boxes, so the right answer can be worked out by hand.
"""

import json
from pathlib import Path

import ifcopenshell
import ifcopenshell.api.aggregate
import ifcopenshell.api.context
import ifcopenshell.api.geometry
import ifcopenshell.api.project
import ifcopenshell.api.root
import ifcopenshell.api.spatial
import ifcopenshell.api.unit
import numpy as np

HERE = Path(__file__).parent

#: The wall in the structure model: x 0–4 m, y 0–0.2 m, z 0–3 m.
WALL = {"guid": "0WALL000000000000000AA", "min": (0, 0, 0), "size": (4, 0.2, 3)}

#: One duct per case. Sizes and positions in metres. Overlap in mm, or None for no clash.
CASES = {
    "crossing": {"min": (1.5, -1, 2), "size": (0.4, 2, 0.4), "overlap_mm": 200},
    "touching": {"min": (1.5, 0.2, 2), "size": (0.4, 1, 0.4), "overlap_mm": None},
    "within-tolerance": {"min": (1.5, 0.195, 2), "size": (0.4, 1, 0.4), "overlap_mm": None},
    "inside": {"min": (1, 0.05, 1), "size": (1, 0.1, 0.1), "overlap_mm": 100},
    "apart": {"min": (1.5, 1.2, 2), "size": (0.4, 1, 0.4), "overlap_mm": None},
    "millimetres": {"min": (1.5, -1, 2), "size": (0.4, 2, 0.4), "overlap_mm": 200, "unit": "mm"},
}


def new_model(unit: str = "m"):
    """An empty IFC4 project with one storey. Returns (model, body context, storey)."""
    model = ifcopenshell.api.project.create_file(version="IFC4")
    project = ifcopenshell.api.root.create_entity(model, ifc_class="IfcProject", name="Clash case")
    prefix = "MILLI" if unit == "mm" else None
    length = ifcopenshell.api.unit.add_si_unit(model, unit_type="LENGTHUNIT", prefix=prefix)
    ifcopenshell.api.unit.assign_unit(model, units=[length])
    context = ifcopenshell.api.context.add_context(model, context_type="Model")
    body = ifcopenshell.api.context.add_context(
        model,
        context_type="Model",
        context_identifier="Body",
        target_view="MODEL_VIEW",
        parent=context,
    )
    site = ifcopenshell.api.root.create_entity(model, ifc_class="IfcSite")
    storey = ifcopenshell.api.root.create_entity(model, ifc_class="IfcBuildingStorey", name="00")
    ifcopenshell.api.aggregate.assign_object(model, products=[site], relating_object=project)
    ifcopenshell.api.aggregate.assign_object(model, products=[storey], relating_object=site)
    return model, body, storey


def add_box(model, body, storey, ifc_class, guid, low, size, name=None):
    """A box with its lower corner at `low`, sized `size`, both in metres.
    IfcOpenShell converts metres to the file's unit, so a millimetre file gets the
    same box written in millimetres."""
    element = ifcopenshell.api.root.create_entity(model, ifc_class=ifc_class, name=name)
    element.GlobalId = guid
    matrix = np.eye(4)
    matrix[:3, 3] = low
    ifcopenshell.api.geometry.edit_object_placement(model, product=element, matrix=matrix)
    # A wall representation is a box: length along x, thickness along y, height along z.
    shape = ifcopenshell.api.geometry.add_wall_representation(
        model, context=body, length=size[0], thickness=size[1], height=size[2]
    )
    ifcopenshell.api.geometry.assign_representation(model, product=element, representation=shape)
    ifcopenshell.api.spatial.assign_container(model, products=[element], relating_structure=storey)
    return element


def main() -> None:
    model, body, storey = new_model("m")
    add_box(model, body, storey, "IfcWall", WALL["guid"], WALL["min"], WALL["size"])
    model.write(str(HERE / "structure.ifc"))

    expected = {}
    for number, (name, case) in enumerate(CASES.items()):
        model, body, storey = new_model(case.get("unit", "m"))
        guid = f"0DUCT{number:02d}".ljust(22, "0")
        add_box(model, body, storey, "IfcDuctSegment", guid, case["min"], case["size"])
        model.write(str(HERE / f"hvac-{name}.ifc"))
        expected[name] = (
            []
            if case["overlap_mm"] is None
            else [{"structure": WALL["guid"], "hvac": guid, "overlap_mm": case["overlap_mm"]}]
        )

    (HERE / "expected.json").write_text(json.dumps(expected, indent=2) + "\n")
    print(f"Wrote {len(CASES)} cases to {HERE}")


if __name__ == "__main__":
    main()
