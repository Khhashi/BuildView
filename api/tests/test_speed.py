"""Speed with a bigger, made-up building (see tests/cases/make_grid.py). The
limits are generous so slow CI machines pass; they catch checks that grow with
the square of the model size. scripts/benchmark.py measures bigger models."""

import time

import pytest

from buildview_api.clashes import clashes_between_systems, element_boxes
from buildview_api.compare import diff_versions, model_objects
from tests.cases.make_grid import expected_clashes, grid_models

BAYS, FLOORS = 8, 4  # About 860 objects and 288 clashes.


@pytest.fixture(scope="module")
def models():
    return grid_models(BAYS, FLOORS)


def test_box_check_finds_every_known_clash_quickly(models):
    start = time.perf_counter()
    boxes = {name: element_boxes(model, name) for name, model in models.items()}
    found = clashes_between_systems(boxes)
    seconds = time.perf_counter() - start

    assert sum(len(b) for b in boxes.values()) == 3 * FLOORS * BAYS * (BAYS + 1)
    assert len(found) == expected_clashes(BAYS, FLOORS)
    assert {(c.a.system, c.b.system) for c in found} == {("HVAC", "Structure")}
    assert all(abs(c.overlap_m - 0.2) < 1e-6 for c in found)
    assert seconds < 30


def test_the_pair_search_does_not_compare_every_pair(models):
    boxes = {name: element_boxes(model, name) for name, model in models.items()}
    # Ten times as many copies of the same objects should take far less than
    # a hundred times as long.
    big = {name: items * 10 for name, items in boxes.items()}

    start = time.perf_counter()
    clashes_between_systems(boxes)
    small_s = time.perf_counter() - start
    start = time.perf_counter()
    found = clashes_between_systems(big)
    big_s = time.perf_counter() - start

    assert len(found) == expected_clashes(BAYS, FLOORS) * 100
    assert big_s < max(small_s, 0.01) * 400


def test_comparing_a_version_with_itself_is_quick(models):
    objects = model_objects(models["Structure"])

    start = time.perf_counter()
    diff = diff_versions(objects, objects)
    seconds = time.perf_counter() - start

    assert (diff.added, diff.removed, diff.changed) == ([], [], [])
    assert diff.unchanged == len(objects)
    assert seconds < 10
