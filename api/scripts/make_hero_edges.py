"""Turn the sample building into line work for the front page.

Writes web/public/samples/hero-edges.json: for each building system, a flat
list of line segments (x1, y1, z1, x2, y2, z2 in centimetres, y up). Only the
outline of each element is kept, not the diagonals of its triangles, so the
model reads like a drawing.

Run from the repo root: api/.venv/bin/python api/scripts/make_hero_edges.py
"""

import json
from pathlib import Path

import ifcopenshell
import ifcopenshell.geom
import numpy as np

SAMPLES = Path("web/public/samples")
SYSTEMS = {
    "Architecture": "building-architecture.ifc",
    "Structure": "building-structural.ifc",
    "HVAC": "building-hvac.ifc",
}
# Edges between faces that meet at a smaller angle than this are left out.
CREASE_DEGREES = 20


def outline(vertices: np.ndarray, faces: np.ndarray) -> list[tuple[int, int]]:
    """Edges on the boundary of the mesh or on a crease between two faces."""
    corners = vertices[faces]
    normals = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])
    lengths = np.linalg.norm(normals, axis=1, keepdims=True)
    normals = np.divide(normals, lengths, out=np.zeros_like(normals), where=lengths > 0)
    by_edge: dict[tuple[int, int], list[int]] = {}
    for index, (a, b, c) in enumerate(faces):
        for edge in ((a, b), (b, c), (c, a)):
            by_edge.setdefault((min(edge), max(edge)), []).append(index)
    limit = np.cos(np.radians(CREASE_DEGREES))
    return [
        edge
        for edge, touching in by_edge.items()
        if len(touching) != 2 or normals[touching[0]] @ normals[touching[1]] < limit
    ]


def segments(path: Path) -> np.ndarray:
    settings = ifcopenshell.geom.settings()
    settings.set("use-world-coords", True)
    model = ifcopenshell.open(str(path))
    # The samples mark their shared origin and geo-reference with small
    # proxies away from the house; they are not part of the building.
    elements = [
        e
        for e in model.by_type("IfcElement")
        if not e.is_a("IfcOpeningElement")
        and (e.Name or "").lower() not in {"origin", "geo-reference"}
    ]
    lines = []
    iterator = ifcopenshell.geom.iterator(settings, model, include=elements)
    if iterator.initialize():
        while True:
            geometry = iterator.get().geometry
            vertices = np.array(geometry.verts).reshape(-1, 3)
            faces = np.array(geometry.faces).reshape(-1, 3)
            # Merge vertices that sit on the same spot, so shared edges match.
            vertices, inverse = np.unique(vertices.round(4), axis=0, return_inverse=True)
            faces = inverse.reshape(-1)[faces]
            lines += [(vertices[a], vertices[b]) for a, b in outline(vertices, faces)]
            if not iterator.next():
                break
    # IFC has z up; the web viewer has y up.
    points = np.array(lines).reshape(-1, 3)
    return np.stack([points[:, 0], points[:, 2], -points[:, 1]], axis=1)


def centimetres(points: np.ndarray) -> list[int]:
    """Segments in whole centimetres, without those that become a single point."""
    pairs = np.round(points * 100).astype(int).reshape(-1, 2, 3)
    keep = (pairs[:, 0] != pairs[:, 1]).any(axis=1)
    return pairs[keep].reshape(-1).tolist()


def main() -> None:
    systems = {name: segments(SAMPLES / file) for name, file in SYSTEMS.items()}
    every = np.concatenate(list(systems.values()))
    low, high = every.min(axis=0), every.max(axis=0)
    centre = np.array([(low[0] + high[0]) / 2, low[1], (low[2] + high[2]) / 2])
    data = {name: centimetres(points - centre) for name, points in systems.items()}
    out = SAMPLES / "hero-edges.json"
    out.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(out, {name: len(v) // 6 for name, v in data.items()}, f"{out.stat().st_size} bytes")


if __name__ == "__main__":
    main()
