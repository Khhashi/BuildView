"""Checks the clash results against the cases in tests/cases, whose answers are known."""

import json
from pathlib import Path

import ifcopenshell
import pytest
from fastapi.testclient import TestClient

from buildview_api.clashes import element_boxes, find_box_clashes
from buildview_api.main import app

CASES = Path(__file__).parent / "cases"
EXPECTED: dict[str, list[dict]] = json.loads((CASES / "expected.json").read_text())


def boxes(file_name: str, system: str):
    return element_boxes(ifcopenshell.open(str(CASES / file_name)), system)


@pytest.mark.parametrize("case", sorted(EXPECTED))
def test_box_check_gives_the_known_answer(case: str):
    found = find_box_clashes(boxes("structure.ifc", "Structure"), boxes(f"hvac-{case}.ifc", "HVAC"))

    got = [
        {"structure": c.a.guid, "hvac": c.b.guid, "overlap_mm": round(c.overlap_m * 1000, 1)}
        for c in found
    ]
    assert got == EXPECTED[case]


@pytest.mark.parametrize("case", sorted(EXPECTED))
def test_api_gives_the_known_answer(case: str):
    files = [
        ("files", ("Structure.ifc", (CASES / "structure.ifc").read_bytes())),
        ("files", ("HVAC.ifc", (CASES / f"hvac-{case}.ifc").read_bytes())),
    ]
    response = TestClient(app).post("/clashes/boxes", files=files)

    assert response.status_code == 200
    got = []
    for clash in response.json()["clashes"]:
        # The API orders systems by name, so look the objects up by system.
        by_system = {clash[side]["system"]: clash[side]["guid"] for side in ("a", "b")}
        got.append(
            {
                "structure": by_system["Structure"],
                "hvac": by_system["HVAC"],
                "overlap_mm": clash["overlap_mm"],
            }
        )
    assert got == EXPECTED[case]


def test_a_smaller_tolerance_finds_the_5_mm_overlap():
    wall = boxes("structure.ifc", "Structure")
    duct = boxes("hvac-within-tolerance.ifc", "HVAC")

    assert find_box_clashes(wall, duct, tolerance_m=0.010) == []
    [clash] = find_box_clashes(wall, duct, tolerance_m=0.001)
    assert clash.overlap_m == pytest.approx(0.005, abs=1e-6)


def test_millimetre_and_metre_files_give_the_same_boxes():
    in_metres = boxes("hvac-crossing.ifc", "HVAC")[0]
    in_millimetres = boxes("hvac-millimetres.ifc", "HVAC")[0]

    assert in_millimetres.min == pytest.approx(in_metres.min)
    assert in_millimetres.max == pytest.approx(in_metres.max)


def test_the_case_files_match_make_cases():
    """If make_cases.py changes, the files and expected.json must be made again."""
    from tests.cases.make_cases import CASES as DEFINED

    assert set(DEFINED) == set(EXPECTED)
    for name, case in DEFINED.items():
        assert (CASES / f"hvac-{name}.ifc").is_file()
        assert [e["overlap_mm"] for e in EXPECTED[name]] == (
            [] if case["overlap_mm"] is None else [case["overlap_mm"]]
        )
