from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from buildview_api import uploads
from buildview_api.main import app

client = TestClient(app)


def post(name: str, content: bytes):
    return client.post("/models/summary", files={"file": (name, content, "application/x-step")})


def test_summary_of_an_uploaded_model(ifc_path: Path):
    response = post("house.ifc", ifc_path.read_bytes())

    assert response.status_code == 200
    assert response.json() == {
        "file_name": "house.ifc",
        "schema_name": "IFC4",
        "project_name": "Test house",
        "length_unit_to_m": pytest.approx(0.001),
        "storeys": [
            {"name": "00 Ground", "elevation_m": 0.0},
            {"name": "01 First", "elevation_m": 3.0},
        ],
        "element_counts": {"IfcDoor": 1, "IfcWall": 3},
        "element_total": 4,
    }


def test_only_ifc_files_are_accepted():
    response = post("plan.dwg", b"not ifc")

    assert response.status_code == 415
    assert response.json()["detail"] == "Only .ifc files can be read."


def test_invalid_ifc_content_is_refused():
    response = post("broken.ifc", b"This is not an IFC file.")

    assert response.status_code == 422
    assert response.json()["detail"] == "broken.ifc is not a valid IFC file."


def test_empty_file_is_refused():
    response = post("empty.ifc", b"")

    assert response.status_code == 422
    assert response.json()["detail"] == "The file is empty."


def test_too_big_file_is_refused(monkeypatch: pytest.MonkeyPatch, ifc_path: Path):
    monkeypatch.setattr(uploads, "MAX_UPLOAD_BYTES", 100)
    monkeypatch.setattr(uploads, "CHUNK_BYTES", 10)

    response = post("house.ifc", ifc_path.read_bytes())

    assert response.status_code == 413


def test_folder_names_in_the_file_name_are_dropped(ifc_path: Path):
    response = post("../../secret/house.ifc", ifc_path.read_bytes())

    assert response.status_code == 200
    assert response.json()["file_name"] == "house.ifc"


def test_compare_two_versions(tmp_path: Path):
    from tests.cases.make_cases import add_box, new_model

    def version(path: Path, wall_x: float, with_door: bool) -> bytes:
        model, body, storey = new_model()
        add_box(
            model, body, storey, "IfcWall", "0WALL".ljust(22, "0"), (wall_x, 0, 0), (4, 0.2, 3), "W"
        )
        if with_door:
            add_box(
                model, body, storey, "IfcDoor", "0DOOR".ljust(22, "0"), (1, 0, 0), (1, 0.2, 2), "D"
            )
        model.write(str(path))
        return path.read_bytes()

    old = version(tmp_path / "v1.ifc", wall_x=0, with_door=True)
    new = version(tmp_path / "v2.ifc", wall_x=0.5, with_door=False)
    response = client.post(
        "/models/compare", files={"old": ("v1.ifc", old), "new": ("v2.ifc", new)}
    )

    assert response.status_code == 200
    diff = response.json()
    assert diff["added"] == []
    assert [item["name"] for item in diff["removed"]] == ["D"]
    assert diff["changed"][0]["changes"] == ["Moved 0.5 m"]
    assert diff["changed"][0]["matched_by"] == "guid"
    assert diff["unchanged"] == 0


def test_compare_refuses_non_ifc_files():
    response = client.post(
        "/models/compare", files={"old": ("a.txt", b"x"), "new": ("b.ifc", b"y")}
    )

    assert response.status_code == 415
