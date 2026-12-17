"""Makes a second version of the sample house and the list of changes between them.

Run from api/:  python -m scripts.make_sample_version_2
Writes web/public/samples/building-architecture-v2.ifc and changes.json.

Changes made to the buildingSMART model (CC BY 4.0), so the comparison has one of each:
- the kitchen is moved 1 m along x
- the plumbing wall is removed
- the floor slab is renamed
- a garden wall is added in front of the house
"""

import json
from pathlib import Path

import ifcopenshell
import ifcopenshell.api.context
import ifcopenshell.api.geometry
import ifcopenshell.api.root
import ifcopenshell.api.spatial
import ifcopenshell.util.placement
import ifcopenshell.util.representation
import numpy as np

from buildview_api.compare import diff_versions, model_objects
from buildview_api.models_router import ChangedOut, VersionDiffOut, _object_out

SAMPLES = Path(__file__).parents[2] / "web" / "public" / "samples"
NEW_WALL_GUID = "0BVGARDENWALL000000000"


def make_version_2(model: ifcopenshell.file) -> None:
    by_name = {e.Name: e for e in model.by_type("IfcElement")}

    kitchen = by_name["kitchen"]
    matrix = ifcopenshell.util.placement.get_local_placement(kitchen.ObjectPlacement)
    matrix[0, 3] += 1000  # The file is in millimetres.
    ifcopenshell.api.geometry.edit_object_placement(
        model, product=kitchen, matrix=matrix, is_si=False
    )

    ifcopenshell.api.root.remove_product(model, product=by_name["plumbing wall"])
    by_name["floor"].Name = "ground floor slab"

    body = ifcopenshell.util.representation.get_context(model, "Model", "Body", "MODEL_VIEW")
    storey = model.by_type("IfcBuildingStorey")[0]
    wall = ifcopenshell.api.root.create_entity(
        model, ifc_class="IfcWall", name="garden wall (version 2)"
    )
    wall.GlobalId = NEW_WALL_GUID
    placement = np.eye(4)
    placement[:3, 3] = (3.0, 1.0, 0.0)  # In front of the house, which starts at y = 3 m.
    ifcopenshell.api.geometry.edit_object_placement(model, product=wall, matrix=placement)
    shape = ifcopenshell.api.geometry.add_wall_representation(
        model, context=body, length=3.0, thickness=0.2, height=1.0
    )
    ifcopenshell.api.geometry.assign_representation(model, product=wall, representation=shape)
    ifcopenshell.api.spatial.assign_container(model, products=[wall], relating_structure=storey)


def main() -> None:
    old = ifcopenshell.open(str(SAMPLES / "building-architecture.ifc"))
    new = ifcopenshell.open(str(SAMPLES / "building-architecture.ifc"))
    make_version_2(new)
    new.write(str(SAMPLES / "building-architecture-v2.ifc"))

    diff = diff_versions(model_objects(old), model_objects(new))
    report = VersionDiffOut(
        added=[_object_out(item) for item in diff.added],
        removed=[_object_out(item) for item in diff.removed],
        changed=[
            ChangedOut(
                old_guid=c.match.old.guid,
                new_guid=c.match.new.guid,
                matched_by=c.match.by,
                ifc_class=c.match.new.ifc_class,
                name=c.match.new.name,
                changes=c.changes,
            )
            for c in diff.changed
        ],
        unchanged=diff.unchanged,
    )
    out = {"system": "Architecture", **report.model_dump()}
    (SAMPLES / "changes.json").write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps(out, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
