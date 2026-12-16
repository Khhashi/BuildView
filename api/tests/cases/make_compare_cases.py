"""Writes two versions of a small model where we know exactly what changed.

Run from api/:  python -m tests.cases.make_compare_cases
It writes compare-v1.ifc, compare-v2.ifc and expected-compare.json next to this file.
All objects are plain boxes, sizes and positions in metres.
"""

import json
from pathlib import Path

from tests.cases.make_cases import add_box, new_model

HERE = Path(__file__).parent

# (name, class, GlobalId, lower corner, size) in version 1.
V1 = [
    ("Wall A", "IfcWall", "0CMPWALLA0000000000000", (0, 0, 0), (5, 0.2, 3)),
    ("Wall B", "IfcWall", "0CMPWALLB0000000000000", (0, 4, 0), (5, 0.2, 3)),
    ("Slab", "IfcSlab", "0CMPSLAB00000000000000", (0, 0, 3), (5, 4.2, 0.2)),
    ("Column", "IfcColumn", "0CMPCOLUMN000000000000", (2, 2, 0), (0.3, 0.3, 3)),
    ("Door", "IfcDoor", "0CMPDOOR00000000000000", (1, 0, 0), (0.9, 0.2, 2.1)),
    ("Beam", "IfcBeam", "0CMPBEAM00000000000000", (0, 2, 2.6), (5, 0.3, 0.4)),
]

# Version 2 changes, one kind each. Every other object stays the same.
V2_CHANGES = {
    # Same GlobalId, moved 1 m along x.
    "Wall A": {"low": (1, 0, 0)},
    # Same GlobalId, made 1 m longer.
    "Wall B": {"size": (6, 0.2, 3)},
    # Same GlobalId, renamed.
    "Slab": {"name": "Roof slab"},
    # New GlobalId in the same place, same class and name: matched by shape, no change.
    "Beam": {"guid": "0CMPBEAMNEW00000000000"},
}
REMOVED = "Door"
ADDED = ("Window", "IfcWindow", "0CMPWINDOW000000000000", (3, 4, 1), (1.2, 0.2, 1.2))

EXPECTED = {
    "added": ["0CMPWINDOW000000000000"],
    "removed": ["0CMPDOOR00000000000000"],
    "changed": {
        "0CMPWALLA0000000000000": ["Moved 1 m"],
        "0CMPWALLB0000000000000": [
            "Moved 0.5 m",
            "Size changed from 5 × 0.2 × 3 m to 6 × 0.2 × 3 m",
        ],
        "0CMPSLAB00000000000000": ["Renamed from Slab"],
    },
    "unchanged": 2,
    "matched_by_shape": {"0CMPBEAM00000000000000": "0CMPBEAMNEW00000000000"},
}


def write(objects, path: Path) -> None:
    model, body, storey = new_model("m")
    for name, ifc_class, guid, low, size in objects:
        add_box(model, body, storey, ifc_class, guid, low, size, name=name)
    model.write(str(path))


def version_2():
    objects = []
    for name, ifc_class, guid, low, size in V1:
        if name == REMOVED:
            continue
        change = V2_CHANGES.get(name, {})
        objects.append(
            (
                change.get("name", name),
                ifc_class,
                change.get("guid", guid),
                change.get("low", low),
                change.get("size", size),
            )
        )
    return [*objects, ADDED]


def main() -> None:
    write(V1, HERE / "compare-v1.ifc")
    write(version_2(), HERE / "compare-v2.ifc")
    (HERE / "expected-compare.json").write_text(json.dumps(EXPECTED, indent=2) + "\n")


if __name__ == "__main__":
    main()
