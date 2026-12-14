import numpy as np

from clashes import Element, find_clashes, group_clashes


def box(guid, low, high, discipline="", name="Wall"):
    return Element(guid, "IfcWall" if not discipline else "IfcFlowSegment", name, "Level 1",
                   discipline, np.array(low, float), np.array(high, float))


def test_pipe_inside_wall_is_a_clash():
    wall = box("w", [0, 0, 0], [5, 0.3, 3])
    pipe = box("p", [1, 0.1, 1], [4, 0.2, 1.1], "Plumbing", "Pipe")
    hits = find_clashes([wall], [pipe], tolerance=0.02)
    assert len(hits) == 1
    assert np.allclose(hits[0]["size"], [3, 0.1, 0.1])


def test_touching_objects_are_not_clashes():
    wall = box("w", [0, 0, 0], [5, 0.3, 3])
    pipe = box("p", [0, 0.3, 1], [5, 0.4, 1.1], "Plumbing", "Pipe")
    assert find_clashes([wall], [pipe], tolerance=0.02) == []


def test_overlap_below_tolerance_is_ignored():
    wall = box("w", [0, 0, 0], [5, 0.3, 3])
    pipe = box("p", [1, 0.29, 1], [4, 0.4, 1.1], "Plumbing", "Pipe")
    assert find_clashes([wall], [pipe], tolerance=0.02) == []


def test_groups_are_sorted_by_longest_overlap():
    wall = box("w", [0, 0, 0], [5, 0.3, 3], name="Basic Wall:Exterior - Brick:1")
    roof = box("r", [0, 0, 3], [5, 5, 3.3], name="Basic Roof:Timber:2")
    short = box("p1", [1, 0.1, 1], [1.5, 0.2, 1.1], "Plumbing", "Pipe")
    long_duct = box("d1", [2, 2, 2.9], [2.2, 2.2, 3.5], "Heating", "Duct")
    long_pipe = box("p2", [0.5, 0.1, 2], [4.5, 0.2, 2.1], "Plumbing", "Pipe")
    groups = group_clashes(find_clashes([wall, roof], [short, long_duct, long_pipe], 0.02))
    assert [g["title"] for g in groups] == ["Plumbing inside Exterior - Brick", "Heating inside Timber"]
    assert groups[0]["count"] == 2
    assert groups[0]["longestOverlap"] == 4.0
    assert [g["id"] for g in groups] == [1, 2]
    assert groups[0]["center"] == [2.5, 0.15, 2.05]
