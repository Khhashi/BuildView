import pytest
from fastapi.testclient import TestClient

from buildview_api.alignment import alignment_warnings, extent, gap
from buildview_api.clashes import Box
from buildview_api.main import app
from tests.cases.make_cases import add_box, new_model


def box(system, low, high):
    return Box(system=system, guid="x" * 22, ifc_class="IfcWall", min=low, max=high)


def test_systems_in_the_same_place_give_no_warning():
    boxes = {
        "Architecture": [box("Architecture", (0, 0, 0), (20, 10, 6))],
        "HVAC": [box("HVAC", (2, 2, 2), (18, 8, 3))],
        "Empty": [],
    }
    assert alignment_warnings(boxes) == []


def test_systems_far_apart_are_reported():
    boxes = {
        "Architecture": [box("Architecture", (0, 0, 0), (20, 10, 6))],
        "Structure": [box("Structure", (598_000, 6_640_000, 0), (598_020, 6_640_010, 6))],
    }
    [warning] = alignment_warnings(boxes)
    assert warning.startswith("Architecture and Structure are 6666.9 km apart")


def test_a_model_in_the_wrong_unit_is_pointed_out():
    # The same 20 m building, once read as 20 000 m.
    boxes = {
        "Architecture": [box("Architecture", (0, 0, 0), (20, 10, 6))],
        "HVAC": [box("HVAC", (100, 0, 0), (20_000, 10_000, 6_000))],
    }
    [warning] = alignment_warnings(boxes)
    assert "check the length unit" in warning


def test_gap_and_extent():
    a = extent("A", [box("A", (0, 0, 0), (1, 1, 1)), box("A", (5, 0, 0), (6, 1, 1))])
    assert (a.min, a.max) == ((0, 0, 0), (6, 1, 1))
    b = extent("B", [box("B", (9, 4, 1), (10, 5, 2))])
    assert gap(a, b) == pytest.approx(18**0.5)
    assert gap(a, a) == 0


def test_the_clash_endpoint_warns_about_models_that_do_not_line_up(tmp_path):
    files = []
    for name, low in (("Architecture", (0, 0, 0)), ("HVAC", (500, 500, 0))):
        model, body, storey = new_model("m")
        add_box(
            model, body, storey, "IfcWall", "0ALIGN" + name[:4].upper() + "0" * 12, low, (4, 0.2, 3)
        )
        path = tmp_path / f"{name}.ifc"
        model.write(str(path))
        files.append(("files", (f"{name}.ifc", path.read_bytes(), "application/octet-stream")))

    report = TestClient(app).post("/clashes/boxes", files=files).json()

    assert report["clashes"] == []
    assert report["warnings"] == [
        "Architecture and HVAC are 704 m apart, so they do not seem to use the same "
        "origin. Clashes between them cannot be found."
    ]
