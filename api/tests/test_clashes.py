import random
from pathlib import Path

import ifcopenshell
import pytest

from buildview_api.clashes import (
    Box,
    clashes_between_systems,
    element_boxes,
    find_box_clashes,
    overlap,
)

SAMPLES = Path(__file__).parents[2] / "web" / "public" / "samples"


def box(guid: str, low: tuple[float, float, float], high: tuple[float, float, float], system="A"):
    return Box(system=system, guid=guid, ifc_class="IfcWall", min=low, max=high)


def test_overlap_per_axis():
    a = box("a", (0, 0, 0), (2, 2, 2))
    b = box("b", (1, 1.5, 3), (3, 3, 4))

    assert overlap(a, b) == (1, 0.5, -1)


def test_overlapping_boxes_clash_and_report_the_smallest_overlap():
    duct = box("duct", (0, 0, 0), (4, 0.4, 0.4), system="HVAC")
    beam = box("beam", (1, 0.1, 0.3), (1.3, 0.5, 0.7), system="Structure")

    [clash] = find_box_clashes([duct], [beam])

    assert (clash.a.guid, clash.b.guid) == ("duct", "beam")
    assert clash.overlap_m == pytest.approx(0.1)
    assert clash.center == (1.15, 0.25, 0.35)


def test_touching_boxes_do_not_clash():
    wall = box("wall", (0, 0, 0), (1, 1, 1))
    slab = box("slab", (1, 0, 0), (2, 1, 1))

    assert find_box_clashes([wall], [slab]) == []


def test_overlap_within_the_tolerance_is_ignored():
    a = box("a", (0, 0, 0), (1, 1, 1))
    b = box("b", (0.995, 0, 0), (2, 1, 1))  # 5 mm overlap

    assert find_box_clashes([a], [b], tolerance_m=0.01) == []
    assert len(find_box_clashes([a], [b], tolerance_m=0.001)) == 1


def test_sweep_finds_the_same_pairs_as_checking_every_pair():
    rng = random.Random(7)

    def random_box(i: int, system: str) -> Box:
        x, y, z = rng.uniform(0, 20), rng.uniform(0, 20), rng.uniform(0, 5)
        size = rng.uniform(0.2, 3)
        return box(f"{system}{i}", (x, y, z), (x + size, y + size / 2, z + size / 3), system)

    a = [random_box(i, "A") for i in range(120)]
    b = [random_box(i, "B") for i in range(120)]
    every_pair = {(x.guid, y.guid) for x in a for y in b if min(overlap(x, y)) > 0.01}

    found = {(clash.a.guid, clash.b.guid) for clash in find_box_clashes(a, b)}

    assert found == every_pair
    assert len(found) > 0


def test_the_same_object_copied_into_two_models_is_not_a_clash():
    in_architecture = box("same-guid", (0, 0, 0), (1, 1, 1), system="Architecture")
    in_hvac = box("same-guid", (0, 0, 0), (1, 1, 1), system="HVAC")

    assert find_box_clashes([in_architecture], [in_hvac]) == []


def test_objects_in_the_same_system_are_not_checked():
    wall_1 = box("w1", (0, 0, 0), (2, 2, 2), system="Architecture")
    wall_2 = box("w2", (1, 1, 1), (3, 3, 3), system="Architecture")
    duct = box("d", (1, 1, 1), (1.5, 1.5, 1.5), system="HVAC")

    clashes = clashes_between_systems({"Architecture": [wall_1, wall_2], "HVAC": [duct]})

    assert {(c.a.guid, c.b.guid) for c in clashes} == {("w1", "d"), ("w2", "d")}


@pytest.mark.skipif(not SAMPLES.is_dir(), reason="Sample models are in web/public/samples")
def test_boxes_of_the_sample_hvac_model_are_in_metres():
    boxes = element_boxes(ifcopenshell.open(str(SAMPLES / "building-hvac.ifc")), "HVAC")

    assert {b.ifc_class for b in boxes} >= {"IfcAirTerminal", "IfcDuctSegment"}
    for b in boxes:
        assert b.system == "HVAC"
        assert all(low <= high for low, high in zip(b.min, b.max, strict=True))
        assert max(high - low for low, high in zip(b.min, b.max, strict=True)) < 50
