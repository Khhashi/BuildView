"""First, quick clash check: which objects from two building systems have
overlapping bounding boxes. Exact geometry checks of these pairs come in #45."""

import multiprocessing
from dataclasses import dataclass
from itertools import combinations

import ifcopenshell
import ifcopenshell.geom

#: Default overlap, in metres, that is still ignored. Adjustable per check (#46).
DEFAULT_TOLERANCE_M = 0.01


@dataclass(frozen=True)
class Box:
    """Axis-aligned bounding box of one object, in metres and world coordinates."""

    system: str
    guid: str
    ifc_class: str
    min: tuple[float, float, float]
    max: tuple[float, float, float]


@dataclass(frozen=True)
class BoxClash:
    a: Box
    b: Box
    #: Smallest overlap of the two boxes over the three axes, in metres.
    overlap_m: float
    #: Middle of the overlapping part, for zooming to it.
    center: tuple[float, float, float]


def element_boxes(model: ifcopenshell.file, system: str) -> list[Box]:
    """Bounding boxes of all physical objects in a model. Openings are skipped."""
    settings = ifcopenshell.geom.settings()
    settings.set("use-world-coords", True)
    elements = [e for e in model.by_type("IfcElement") if not e.is_a("IfcOpeningElement")]
    if not elements:
        return []

    iterator = ifcopenshell.geom.iterator(
        settings, model, multiprocessing.cpu_count(), include=elements
    )
    boxes: list[Box] = []
    if not iterator.initialize():
        return boxes
    while True:
        shape = iterator.get()
        verts = shape.geometry.verts
        if verts:
            xs, ys, zs = verts[0::3], verts[1::3], verts[2::3]
            boxes.append(
                Box(
                    system=system,
                    guid=shape.guid,
                    ifc_class=shape.type,
                    min=(min(xs), min(ys), min(zs)),
                    max=(max(xs), max(ys), max(zs)),
                )
            )
        if not iterator.next():
            break
    return boxes


def overlap(a: Box, b: Box) -> tuple[float, float, float]:
    """How far two boxes overlap along x, y and z. Negative means a gap."""
    return (
        min(a.max[0], b.max[0]) - max(a.min[0], b.min[0]),
        min(a.max[1], b.max[1]) - max(a.min[1], b.min[1]),
        min(a.max[2], b.max[2]) - max(a.min[2], b.min[2]),
    )


def find_box_clashes(
    boxes_a: list[Box], boxes_b: list[Box], tolerance_m: float = DEFAULT_TOLERANCE_M
) -> list[BoxClash]:
    """Pairs of boxes, one from each list, that overlap by more than the tolerance
    on every axis. Boxes that only touch, or overlap less, are not clashes.

    An object that is copied into both models keeps its GlobalId. Such pairs are
    the same object, not a clash, so they are skipped."""
    # Sweep along x: sort both lists by their start and only compare boxes whose
    # x ranges can still overlap, instead of every pair.
    events = sorted(
        [(box.min[0], 0, box) for box in boxes_a] + [(box.min[0], 1, box) for box in boxes_b],
        key=lambda event: event[0],
    )
    active: tuple[list[Box], list[Box]] = ([], [])
    clashes: list[BoxClash] = []
    for start, side, box in events:
        others = active[1 - side]
        others[:] = [other for other in others if other.max[0] - start > tolerance_m]
        for other in others:
            if other.guid == box.guid:
                continue
            amounts = overlap(box, other)
            if min(amounts) > tolerance_m:
                a, b = (box, other) if side == 0 else (other, box)
                clashes.append(BoxClash(a=a, b=b, overlap_m=min(amounts), center=_center(a, b)))
        active[side].append(box)
    clashes.sort(key=lambda clash: -clash.overlap_m)
    return clashes


def clashes_between_systems(
    boxes: dict[str, list[Box]], tolerance_m: float = DEFAULT_TOLERANCE_M
) -> list[BoxClash]:
    """Checks every pair of systems, e.g. HVAC against Structure. Objects in the
    same system are not checked against each other."""
    found: list[BoxClash] = []
    for system_a, system_b in combinations(sorted(boxes), 2):
        found.extend(find_box_clashes(boxes[system_a], boxes[system_b], tolerance_m))
    found.sort(key=lambda clash: -clash.overlap_m)
    return found


def _center(a: Box, b: Box) -> tuple[float, float, float]:
    low = [max(a.min[i], b.min[i]) for i in range(3)]
    high = [min(a.max[i], b.max[i]) for i in range(3)]
    return (
        round((low[0] + high[0]) / 2, 3),
        round((low[1] + high[1]) / 2, 3),
        round((low[2] + high[2]) / 2, 3),
    )
