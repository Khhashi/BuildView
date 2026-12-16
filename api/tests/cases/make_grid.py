"""A larger made-up building for speed tests, where the right answer is known.

Each floor has a grid of bays, `bays` × `bays`, each 6 m wide:
- Structure: beams along x on every grid line, one per bay, 2.6–3.0 m above the floor.
- HVAC: ducts along y in the middle of every bay, 2.7–2.9 m above the floor. Each
  duct piece crosses exactly one beam line, so every piece clashes with one beam.
- Architecture: walls along y on every grid line, 0–2.6 m. They touch the beams but
  do not overlap anything, so they never clash.

So there are floors × bays × (bays + 1) clashes, each with a 200 mm overlap.
"""

import itertools

import ifcopenshell
import ifcopenshell.guid

from tests.cases.make_cases import add_box, new_model

BAY = 6.0
STOREY = 3.0


def guid() -> str:
    return ifcopenshell.guid.new()


def grid_models(bays: int, floors: int) -> dict[str, ifcopenshell.file]:
    """The three systems, keyed by name."""
    models = {name: new_model("m") for name in ("Architecture", "Structure", "HVAC")}
    lines = range(bays + 1)
    for floor in range(floors):
        z = floor * STOREY
        for line, bay in itertools.product(lines, range(bays)):
            add_box(
                *models["Structure"],
                "IfcBeam",
                guid(),
                (bay * BAY, line * BAY - 0.15, z + 2.6),
                (BAY, 0.3, 0.4),
            )
            # A duct piece in the middle of a bay, crossing one beam line.
            add_box(
                *models["HVAC"],
                "IfcDuctSegment",
                guid(),
                (bay * BAY + BAY / 2 - 0.2, line * BAY - BAY / 2, z + 2.7),
                (0.4, BAY, 0.2),
            )
            add_box(
                *models["Architecture"],
                "IfcWall",
                guid(),
                (line * BAY - 0.1, bay * BAY, z),
                (0.2, BAY, 2.6),
            )
    return {name: model for name, (model, _, _) in models.items()}


def expected_clashes(bays: int, floors: int) -> int:
    return floors * bays * (bays + 1)
