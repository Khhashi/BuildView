"""Model files come from outside and are untrusted. Broken, hostile or oversized
files must be refused cleanly (never a 500), and text inside them is only data."""

import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from buildview_api import uploads
from buildview_api.main import app
from tests.conftest import make_model

client = TestClient(app)


def summary(data: bytes, name: str = "model.ifc"):
    return client.post("/models/summary", files={"file": (name, data, "application/octet-stream")})


@pytest.fixture
def valid(tmp_path: Path) -> bytes:
    path = tmp_path / "house.ifc"
    make_model().write(str(path))
    return path.read_bytes()


@pytest.mark.parametrize(
    "data",
    [
        os.urandom(4096),
        b"PK\x03\x04" + os.urandom(500),  # A zip file renamed to .ifc.
        b"ISO-10303-21;\nHEADER;\n",  # Cut off right after the start.
        b"ISO-10303-21;\nDATA;\n#1=IFCWALL(" + b"(" * 50_000 + b";\nENDSEC;\nEND-ISO-10303-21;\n",
        b"\xff\xfe" + "ISO-10303-21;".encode("utf-16-le"),
        b"<html><script>alert(1)</script></html>",
    ],
    ids=["random-bytes", "zip", "truncated-header", "deep-nesting", "utf-16", "html"],
)
def test_broken_files_are_refused_without_a_crash(data):
    response = summary(data)

    assert response.status_code == 422
    assert "not a valid IFC file" in response.json()["detail"]


def test_a_file_cut_in_half_does_not_crash(valid):
    response = summary(valid[: len(valid) // 2])

    assert response.status_code in (200, 422)


def test_text_in_the_model_is_returned_as_plain_data(tmp_path: Path):
    model = make_model()
    hostile = "<img src=x onerror=alert(1)> ' OR 1=1; -- " + "Æøå 漢字"
    model.by_type("IfcProject")[0].Name = hostile
    path = tmp_path / "hostile.ifc"
    model.write(str(path))

    response = summary(path.read_bytes())

    assert response.status_code == 200
    assert response.json()["project_name"] == hostile


def test_very_long_names_do_not_break_the_reader(tmp_path: Path):
    model = make_model()
    model.by_type("IfcProject")[0].Name = "x" * 100_000
    path = tmp_path / "long.ifc"
    model.write(str(path))

    response = summary(path.read_bytes())

    assert response.status_code == 200
    assert len(response.json()["project_name"]) == 100_000


def test_the_size_limit_stops_reading_early(monkeypatch, valid):
    monkeypatch.setattr(uploads, "MAX_UPLOAD_BYTES", 1000)

    response = summary(valid + b" " * 5000)

    assert response.status_code == 413


@pytest.mark.parametrize("name", ["MODEL.IFC", "../../etc/passwd.ifc", "C:\\\\x\\\\a.ifc"])
def test_odd_file_names_are_handled(valid, name):
    response = summary(valid, name)

    assert response.status_code == 200
    assert "/" not in response.json()["file_name"]


@pytest.mark.parametrize("name", ["model.ifc.exe", "model.ifczip", "model", ".ifc.js"])
def test_other_file_types_are_refused(valid, name):
    assert summary(valid, name).status_code == 415
