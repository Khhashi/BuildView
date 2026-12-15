from pathlib import Path

import pytest

from buildview_api.ifc_reader import IfcReadError, Storey, summarize, summarize_file
from tests.conftest import make_model

SAMPLES = Path(__file__).parents[2] / "web" / "public" / "samples"


def test_summary_has_project_unit_floors_and_counts(ifc_path: Path):
    summary = summarize_file(ifc_path)

    assert summary.schema == "IFC4"
    assert summary.project_name == "Test house"
    assert summary.length_unit_to_m == pytest.approx(0.001)
    assert summary.element_counts == {"IfcDoor": 1, "IfcWall": 3}
    assert summary.element_total == 4


def test_floors_are_sorted_by_height_in_metres(ifc_path: Path):
    summary = summarize_file(ifc_path)

    assert summary.storeys == [Storey("00 Ground", 0.0), Storey("01 First", 3.0)]


def test_files_in_metres_give_the_same_heights():
    summary = summarize(make_model(unit="METRE"))

    assert summary.length_unit_to_m == 1
    assert [storey.elevation_m for storey in summary.storeys] == [0.0, 3.0]


def test_missing_file_gives_a_clear_error(tmp_path: Path):
    with pytest.raises(IfcReadError, match="File not found: nope.ifc"):
        summarize_file(tmp_path / "nope.ifc")


def test_file_that_is_not_ifc_gives_a_clear_error(tmp_path: Path):
    path = tmp_path / "notes.ifc"
    path.write_text("This is not an IFC file.")

    with pytest.raises(IfcReadError, match="notes.ifc is not a valid IFC file."):
        summarize_file(path)


@pytest.mark.skipif(not SAMPLES.is_dir(), reason="Sample models are in web/public/samples")
def test_reads_the_buildingsmart_sample_house():
    summary = summarize_file(SAMPLES / "building-architecture.ifc")

    assert summary.schema == "IFC4"
    assert summary.storeys == [Storey("00 groundfloor", 0.0)]
    assert summary.element_total > 0
