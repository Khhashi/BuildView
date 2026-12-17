"""Bounding-box clash checks between building services and the building structure."""

from collections import defaultdict
from dataclasses import dataclass

import numpy as np


@dataclass
class Element:
    guid: str
    ifc_type: str
    name: str
    storey: str | None
    discipline: str
    low: np.ndarray
    high: np.ndarray


def overlap(a: Element, b: Element) -> np.ndarray:
    """Size of the box where two elements overlap on each axis (negative if apart)."""
    return np.minimum(a.high, b.high) - np.maximum(a.low, b.low)


def find_clashes(hosts: list[Element], services: list[Element], tolerance: float) -> list[dict]:
    """Return every service/host pair that overlaps by more than `tolerance` metres on all axes."""
    hits = []
    for s in services:
        for h in hosts:
            size = overlap(h, s)
            if (size > tolerance).all():
                hits.append({"host": h, "service": s, "size": size})
    return hits


def host_type_name(host: Element) -> str:
    """Revit-style names look like 'Basic Wall:Exterior - Brick on Block:123'; keep the type part."""
    parts = (host.name or host.ifc_type).split(":")
    return parts[1] if len(parts) > 1 else parts[0]


def group_clashes(hits: list[dict]) -> list[dict]:
    """Group hits by service discipline and host type, largest overlap first."""
    groups: dict[tuple, list[dict]] = defaultdict(list)
    for hit in hits:
        host_kind = host_type_name(hit["host"])
        groups[(hit["service"].discipline, host_kind)].append(hit)

    result = []
    for (discipline, host_kind), items in groups.items():
        worst = max(items, key=lambda i: float(i["size"].max()))
        longest = float(worst["size"].max())
        # Center of the largest overlap, so the viewer can fly straight to it.
        low = np.maximum(worst["host"].low, worst["service"].low)
        high = np.minimum(worst["host"].high, worst["service"].high)
        result.append({
            "title": f"{discipline} inside {host_kind}",
            "discipline": discipline,
            "hostType": host_kind,
            "count": len(items),
            "longestOverlap": round(longest, 2),
            "storeys": sorted({i["service"].storey for i in items if i["service"].storey}),
            "center": [round(float(v), 2) for v in (low + high) / 2],
            "objects": sorted({i["service"].guid for i in items} | {i["host"].guid for i in items}),
        })
    result.sort(key=lambda g: -g["longestOverlap"])
    for number, group in enumerate(result, start=1):
        group["id"] = number
    return result
