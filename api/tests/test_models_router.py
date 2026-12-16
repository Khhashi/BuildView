from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from buildview_api import models_router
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
    monkeypatch.setattr(models_router, "MAX_UPLOAD_BYTES", 100)
    monkeypatch.setattr(models_router, "CHUNK_BYTES", 10)

    response = post("house.ifc", ifc_path.read_bytes())

    assert response.status_code == 413


def test_folder_names_in_the_file_name_are_dropped(ifc_path: Path):
    response = post("../../secret/house.ifc", ifc_path.read_bytes())

    assert response.status_code == 200
    assert response.json()["file_name"] == "house.ifc"
