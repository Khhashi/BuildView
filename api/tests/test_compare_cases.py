"""Runs the comparison on two versions where we know exactly what changed
(see tests/cases/make_compare_cases.py), through the real endpoint."""

import json
from pathlib import Path

from fastapi.testclient import TestClient

from buildview_api.compare import match_objects, model_objects
from buildview_api.ifc_reader import open_ifc
from buildview_api.main import app

CASES = Path(__file__).parent / "cases"
EXPECTED = json.loads((CASES / "expected-compare.json").read_text())


def compare():
    files = {
        "old": ("v1.ifc", (CASES / "compare-v1.ifc").read_bytes()),
        "new": ("v2.ifc", (CASES / "compare-v2.ifc").read_bytes()),
    }
    response = TestClient(app).post("/models/compare", files=files)
    assert response.status_code == 200, response.text
    return response.json()


def test_the_endpoint_finds_exactly_the_known_changes():
    result = compare()

    assert [o["guid"] for o in result["added"]] == EXPECTED["added"]
    assert [o["guid"] for o in result["removed"]] == EXPECTED["removed"]
    assert {c["new_guid"]: c["changes"] for c in result["changed"]} == EXPECTED["changed"]
    assert result["unchanged"] == EXPECTED["unchanged"]


def test_an_object_with_a_new_globalid_in_the_same_place_is_matched_by_shape():
    old = model_objects(open_ifc(CASES / "compare-v1.ifc"))
    new = model_objects(open_ifc(CASES / "compare-v2.ifc"))

    by_shape = {m.old.guid: m.new.guid for m in match_objects(old, new).matches if m.by == "shape"}

    assert by_shape == EXPECTED["matched_by_shape"]


def test_the_files_match_the_script_that_makes_them(tmp_path, monkeypatch):
    """The checked-in files and answers must come from make_compare_cases.py."""
    from tests.cases import make_compare_cases

    monkeypatch.setattr(make_compare_cases, "HERE", tmp_path)
    make_compare_cases.main()

    assert (tmp_path / "expected-compare.json").read_text() == json.dumps(EXPECTED, indent=2) + "\n"
    for name in ("compare-v1.ifc", "compare-v2.ifc"):
        made = model_objects(open_ifc(tmp_path / name))
        checked_in = model_objects(open_ifc(CASES / name))
        assert sorted((o.guid, o.ifc_class, o.name) for o in made) == sorted(
            (o.guid, o.ifc_class, o.name) for o in checked_in
        )
