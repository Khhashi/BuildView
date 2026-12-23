"""Building an IFC model from traced walls, and saving it as a version."""

from pathlib import Path

import ifcopenshell
import ifcopenshell.geom
import numpy as np

from buildview_api.ifc_reader import summarize_file
from buildview_api.traced_walls import TracedWall, write_ifc
from tests.conftest import needs_database
from tests.test_versions_router import as_user, storage, team  # noqa: F401


def wall_extent(model, wall):
    settings = ifcopenshell.geom.settings()
    settings.set("use-world-coords", True)
    shape = ifcopenshell.geom.create_shape(settings, wall)
    verts = np.array(shape.geometry.verts).reshape(-1, 3)
    return verts.min(axis=0).round(3), verts.max(axis=0).round(3)


def test_walls_stand_on_their_lines_with_height_and_thickness(tmp_path: Path):
    path = tmp_path / "traced.ifc"
    # A 10 m wall across, then a 5 m wall down the drawing (south in IFC).
    walls = [TracedWall(0, 0, 10, 0), TracedWall(10, 0, 10, 5)]
    write_ifc(path, walls, height=3, thickness=0.2, name="Traced from plan")

    model = ifcopenshell.open(str(path))
    found = sorted(model.by_type("IfcWall"), key=lambda w: w.Name)
    assert [w.Name for w in found] == ["Wall 1", "Wall 2"]
    low, high = wall_extent(model, found[0])
    assert low.tolist() == [0, -0.1, 0] and high.tolist() == [10, 0.1, 3]
    low, high = wall_extent(model, found[1])
    assert low.tolist() == [9.9, -5, 0] and high.tolist() == [10.1, 0, 3]

    summary = summarize_file(path)
    assert summary.schema == "IFC4"
    assert model.by_type("IfcBuildingStorey")[0].Name == "Ground floor"


@needs_database
def test_editors_save_traced_walls_as_a_version(team):  # noqa: F811
    owner, viewer, _ = team
    body = {
        "drawing_name": "Ground floor / plan",
        "height": 2.7,
        "walls": [{"ax": 0, "ay": 0, "bx": 8, "by": 0}, {"ax": 8, "ay": 0, "bx": 8, "by": 6}],
    }
    made = owner.post("/projects/house/models/traced", json=body)
    assert made.status_code == 201, made.text
    version = made.json()
    assert (version["system"], version["version"]) == ("Architecture", 1)
    assert version["file_name"] == "traced-Ground-floor-plan.ifc"
    assert version["schema_name"] == "IFC4"
    assert version["element_total"] >= 2

    assert owner.post("/projects/house/models/traced", json=body).json()["version"] == 2
    assert viewer.post("/projects/house/models/traced", json=body).status_code == 404
    tiny = {"walls": [{"ax": 0, "ay": 0, "bx": 0.001, "by": 0}]}
    assert owner.post("/projects/house/models/traced", json=tiny).status_code == 422
    assert owner.post("/projects/house/models/traced", json={"walls": []}).status_code == 422
    # Control characters in the drawing name are dropped, not a server error.
    odd = {**body, "drawing_name": "A\u0000B"}
    saved = owner.post("/projects/house/models/traced", json=odd)
    assert saved.status_code == 201, saved.text
    assert saved.json()["file_name"] == "traced-A-B.ifc"


def test_the_same_wall_keeps_its_guid_between_saves(tmp_path: Path):
    a, b = TracedWall(0, 0, 10, 0), TracedWall(10, 0, 10, 5)

    def guids(walls, name):
        path = tmp_path / name
        write_ifc(path, walls, height=3, thickness=0.2, name="plan")
        return {w.Name: w.GlobalId for w in ifcopenshell.open(str(path)).by_type("IfcWall")}

    both = guids([a, b], "one.ifc")
    only_b = guids([b], "two.ifc")
    assert only_b["Wall 1"] == both["Wall 2"]
    twice = guids([a, a], "three.ifc")
    assert len(set(twice.values())) == 2
