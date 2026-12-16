from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from buildview_api.main import app

client = TestClient(app)
SAMPLES = Path(__file__).parents[2] / "web" / "public" / "samples"
needs_samples = pytest.mark.skipif(not SAMPLES.is_dir(), reason="Samples are in web/public/samples")


def upload(names: dict[str, str], **form):
    files = [
        ("files", (name, (SAMPLES / sample).read_bytes(), "application/x-step"))
        for name, sample in names.items()
    ]
    return client.post("/clashes/boxes", files=files, data=form)


HOUSE = {
    "Architecture.ifc": "building-architecture.ifc",
    "Structure.ifc": "building-structural.ifc",
    "HVAC.ifc": "building-hvac.ifc",
}


@needs_samples
def test_reports_clashes_between_the_sample_systems():
    response = upload(HOUSE)

    assert response.status_code == 200
    report = response.json()
    assert report["tolerance_mm"] == 10
    assert [system["name"] for system in report["systems"]] == ["Architecture", "Structure", "HVAC"]
    assert len(report["clashes"]) > 0
    first = report["clashes"][0]
    assert first["a"]["system"] != first["b"]["system"]
    overlaps = [clash["overlap_mm"] for clash in report["clashes"]]
    assert overlaps == sorted(overlaps, reverse=True)


@needs_samples
def test_a_bigger_tolerance_gives_fewer_clashes():
    small = upload(HOUSE, tolerance_mm="1").json()["clashes"]
    big = upload(HOUSE, tolerance_mm="250").json()["clashes"]

    assert len(big) < len(small)
    assert all(clash["overlap_mm"] > 250 for clash in big)


@needs_samples
def test_tolerance_must_be_between_0_and_500_mm():
    assert upload(HOUSE, tolerance_mm="-1").status_code == 422
    assert upload(HOUSE, tolerance_mm="501").status_code == 422


@needs_samples
def test_needs_at_least_two_files():
    response = upload({"HVAC.ifc": "building-hvac.ifc"})

    assert response.status_code == 422
    assert "between 2 and 5" in response.json()["detail"]


@needs_samples
def test_file_names_must_be_different():
    files = [
        ("files", ("HVAC.ifc", (SAMPLES / "building-hvac.ifc").read_bytes())),
        ("files", ("HVAC.ifc", (SAMPLES / "building-hvac.ifc").read_bytes())),
    ]
    response = client.post("/clashes/boxes", files=files)

    assert response.status_code == 422
    assert response.json()["detail"] == "Two files are named HVAC.ifc."
