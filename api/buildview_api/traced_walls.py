"""Turns walls traced on a floor plan into a small IFC model.

Each wall is a straight line in metres with a height and a thickness. The
model has one site, building and storey, and one IfcWall per line, centred on
the line. Plan coordinates have y going down the drawing; IFC has y going
north, so y is turned round."""

import math
import uuid
from dataclasses import dataclass
from pathlib import Path

import ifcopenshell
import ifcopenshell.api
import ifcopenshell.guid
import numpy as np


@dataclass(frozen=True)
class TracedWall:
    ax: float
    ay: float
    bx: float
    by: float


def wall_guid(wall: TracedWall, seen: dict[str, int]) -> str:
    """The same GUID for the same line every time it is saved, so comparing two
    saves finds walls that did not change. `seen` keeps repeats apart."""
    key = f"{wall.ax:.3f},{wall.ay:.3f},{wall.bx:.3f},{wall.by:.3f}"
    seen[key] = seen.get(key, 0) + 1
    made = uuid.uuid5(uuid.NAMESPACE_URL, f"buildview:wall:{key}:{seen[key]}")
    return ifcopenshell.guid.compress(made.hex)


def write_ifc(
    path: Path, walls: list[TracedWall], height: float, thickness: float, name: str
) -> None:
    """Writes the model to `path`."""
    run = ifcopenshell.api.run
    model = run("project.create_file", version="IFC4")
    project = run("root.create_entity", model, ifc_class="IfcProject", name=name)
    run("unit.assign_unit", model)  # metres
    context = run("context.add_context", model, context_type="Model")
    body = run(
        "context.add_context",
        model,
        context_type="Model",
        context_identifier="Body",
        target_view="MODEL_VIEW",
        parent=context,
    )
    site = run("root.create_entity", model, ifc_class="IfcSite", name="Site")
    building = run("root.create_entity", model, ifc_class="IfcBuilding", name="Building")
    storey = run("root.create_entity", model, ifc_class="IfcBuildingStorey", name="Ground floor")
    run("aggregate.assign_object", model, relating_object=project, products=[site])
    run("aggregate.assign_object", model, relating_object=site, products=[building])
    run("aggregate.assign_object", model, relating_object=building, products=[storey])

    made = []
    seen: dict[str, int] = {}
    for number, wall in enumerate(walls, start=1):
        ax, ay, bx, by = wall.ax, -wall.ay, wall.bx, -wall.by
        length = math.hypot(bx - ax, by - ay)
        product = run("root.create_entity", model, ifc_class="IfcWall", name=f"Wall {number}")
        product.GlobalId = wall_guid(wall, seen)
        shape = run(
            "geometry.add_wall_representation",
            model,
            context=body,
            length=length,
            height=height,
            thickness=thickness,
            offset=-thickness / 2,
        )
        run("geometry.assign_representation", model, product=product, representation=shape)
        angle = math.atan2(by - ay, bx - ax)
        placement = np.eye(4)
        placement[:2, :2] = [
            [math.cos(angle), -math.sin(angle)],
            [math.sin(angle), math.cos(angle)],
        ]
        placement[0, 3], placement[1, 3] = ax, ay
        run("geometry.edit_object_placement", model, product=product, matrix=placement)
        made.append(product)
    run("spatial.assign_container", model, relating_structure=storey, products=made)
    model.write(str(path))
