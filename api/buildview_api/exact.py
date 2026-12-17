"""Exact clash check for pairs that the bounding-box check found (#44).

Two objects clash if their surfaces cross, or if one lies fully inside the other.
Surfaces that only touch do not clash. Uses plain triangle tests with numpy.
"""

import ifcopenshell
import ifcopenshell.geom
import numpy as np

#: Overlaps smaller than this, in metres, count as touching (rounding in the meshes).
EPSILON = 1e-6


def triangles(model: ifcopenshell.file, guid: str) -> np.ndarray:
    """The object's surface as triangles in world coordinates and metres, shape (n, 3, 3)."""
    settings = ifcopenshell.geom.settings()
    settings.set("use-world-coords", True)
    shape = ifcopenshell.geom.create_shape(settings, model.by_guid(guid))
    verts = np.asarray(shape.geometry.verts, dtype=float).reshape(-1, 3)
    faces = np.asarray(shape.geometry.faces, dtype=int).reshape(-1, 3)
    return verts[faces]


def surfaces_cross(a: np.ndarray, b: np.ndarray) -> bool:
    """True if any triangle of `a` crosses any triangle of `b`.

    Separating axis test: two triangles are apart if their shadows on one of
    11 axes (2 normals, 9 edge × edge cross products) do not reach into each
    other by more than EPSILON. Only triangle pairs whose boxes overlap are tested.
    """
    a, b = _near(a, b), _near(b, a)
    if len(a) == 0 or len(b) == 0:
        return False
    ta, tb = a[:, None], b[None, :]  # Broadcast to every pair: (na, nb, 3, 3).
    ea = np.roll(ta, -1, axis=2) - ta
    eb = np.roll(tb, -1, axis=2) - tb
    normal_a = np.cross(ea[:, :, 0], ea[:, :, 1])
    normal_b = np.cross(eb[:, :, 0], eb[:, :, 1])
    crosses = np.cross(ea[:, :, :, None], eb[:, :, None, :]).reshape(len(a), len(b), 9, 3)
    axes = np.concatenate(
        [
            np.broadcast_to(normal_a[:, :, None], (len(a), len(b), 1, 3)),
            np.broadcast_to(normal_b[:, :, None], (len(a), len(b), 1, 3)),
            crosses,
        ],
        axis=2,
    )
    lengths = np.linalg.norm(axes, axis=-1, keepdims=True)
    usable = lengths[..., 0] > 1e-12  # Parallel edges give no axis.
    axes = np.where(lengths > 1e-12, axes / np.maximum(lengths, 1e-12), 0)

    pa = np.einsum("abkd,avd->abkv", axes, a)
    pb = np.einsum("abkd,bvd->abkv", axes, b)
    # How far the shadows reach into each other. A flat triangle's shadow on its
    # own normal is a single point, which this still handles: the point must lie
    # strictly inside the other shadow. Touching (0) counts as apart.
    reach = np.minimum(pa.max(-1) - pb.min(-1), pb.max(-1) - pa.min(-1))
    separated = (reach <= EPSILON) & usable
    return bool((~separated.any(axis=-1)).any())


def inside(point: np.ndarray, mesh: np.ndarray) -> bool:
    """True if a point is inside a closed mesh: a ray from it crosses the surface an
    odd number of times. The ray direction is slightly tilted to avoid edges."""
    direction = np.array([0.5773, 0.5774, 0.5775])
    v0, v1, v2 = mesh[:, 0], mesh[:, 1], mesh[:, 2]
    e1, e2 = v1 - v0, v2 - v0
    p = np.cross(direction, e2)
    det = np.einsum("ij,ij->i", e1, p)
    ok = np.abs(det) > 1e-12
    inv = np.where(ok, 1 / np.where(ok, det, 1), 0)
    s = point - v0
    u = np.einsum("ij,ij->i", s, p) * inv
    q = np.cross(s, e1)
    v = (q @ direction) * inv
    t = np.einsum("ij,ij->i", e2, q) * inv
    hits = ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > EPSILON)
    return bool(hits.sum() % 2 == 1)


def solids_clash(a: np.ndarray, b: np.ndarray) -> bool:
    """True if two closed meshes cross or one is fully inside the other."""
    if surfaces_cross(a, b):
        return True
    return inside(a[:, 0].mean(axis=0), b) or inside(b[:, 0].mean(axis=0), a)


def _near(mesh: np.ndarray, other: np.ndarray) -> np.ndarray:
    """Triangles of `mesh` whose boxes reach into the box of `other`."""
    low, high = other.reshape(-1, 3).min(0), other.reshape(-1, 3).max(0)
    keep = (mesh.max(1) >= low - EPSILON).all(1) & (mesh.min(1) <= high + EPSILON).all(1)
    return mesh[keep]
