import numpy as np
import pytest
from fastapi.testclient import TestClient

from buildview_api.exact import inside, solids_clash, surfaces_cross
from buildview_api.main import app
from tests.test_clashes_router import HOUSE, SAMPLES, upload

# The 12 triangles of a unit cube, by corner numbers (bit 0 = x, bit 1 = y, bit 2 = z).
CUBE = [(0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5), (0, 4, 5), (0, 5, 1),
        (2, 3, 7), (2, 7, 6), (0, 2, 6), (0, 6, 4), (1, 5, 7), (1, 7, 3)]  # fmt: skip


def box(low, size, turn_degrees=0.0) -> np.ndarray:
    """Triangles of a box, turned around its middle about the vertical axis."""
    corners = np.array([[(i >> 0) & 1, (i >> 1) & 1, (i >> 2) & 1] for i in range(8)], float)
    points = np.asarray(low) + corners * np.asarray(size)
    angle = np.radians(turn_degrees)
    turn = np.array(
        [[np.cos(angle), -np.sin(angle), 0], [np.sin(angle), np.cos(angle), 0], [0, 0, 1]]
    )
    middle = points.mean(axis=0)
    points = (points - middle) @ turn.T + middle
    return points[np.array(CUBE)]


WALL = box((0, 0, 0), (4, 0.2, 3))


def test_crossing_boxes_clash():
    assert solids_clash(WALL, box((1.5, -1, 2), (0.4, 2, 0.4)))


def test_touching_boxes_do_not_clash():
    assert not solids_clash(WALL, box((1.5, 0.2, 2), (0.4, 1, 0.4)))
    assert not solids_clash(WALL, box((4, 0, 0), (1, 0.2, 3)))  # Touching end to end.


def test_a_box_fully_inside_another_clashes():
    small = box((1, 0.05, 1), (1, 0.1, 0.1))

    assert not surfaces_cross(WALL, small)
    assert solids_clash(WALL, small)
    assert inside(small[:, 0].mean(axis=0), WALL)


def test_diagonal_walls_with_overlapping_boxes_but_no_contact():
    first = box((0, 0, 0), (6, 0.2, 3), turn_degrees=45)
    second = box((1, 0, 0), (6, 0.2, 3), turn_degrees=45)  # Parallel, 0.7 m apart.

    def bounds(mesh):
        return mesh.reshape(-1, 3).min(0), mesh.reshape(-1, 3).max(0)

    (low1, high1), (low2, high2) = bounds(first), bounds(second)
    assert (np.minimum(high1, high2) - np.maximum(low1, low2) > 0).all()  # Boxes overlap.
    assert not solids_clash(first, second)


@pytest.mark.skipif(not SAMPLES.is_dir(), reason="Samples are in web/public/samples")
def test_exact_check_removes_box_only_clashes_in_the_sample_house():
    boxes_only = upload(HOUSE).json()
    exact = upload(HOUSE, exact="true").json()

    assert exact["method"] == "exact"
    assert 0 < len(exact["clashes"]) < len(boxes_only["clashes"])
    pairs = {(c["a"]["ifc_class"], c["b"]["ifc_class"]) for c in exact["clashes"]}
    assert ("IfcBuildingElementProxy", "IfcFooting") in pairs


def test_exact_check_through_the_api_on_the_known_cases():
    cases = SAMPLES.parents[2] / "api" / "tests" / "cases"
    client = TestClient(app)

    def clashes(case: str) -> int:
        files = [
            ("files", ("Structure.ifc", (cases / "structure.ifc").read_bytes())),
            ("files", ("HVAC.ifc", (cases / f"hvac-{case}.ifc").read_bytes())),
        ]
        return len(
            client.post("/clashes/boxes", files=files, data={"exact": "true"}).json()["clashes"]
        )

    assert clashes("crossing") == 1
    assert clashes("inside") == 1
    assert clashes("touching") == 0
    assert clashes("apart") == 0
