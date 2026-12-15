from buildview_api.clashes import Box
from buildview_api.compare import ModelObject, match_objects, model_objects, same_place
from tests.cases.make_cases import add_box, new_model


def obj(guid: str, low=(0, 0, 0), high=(1, 1, 1), ifc_class="IfcWall", name="Wall"):
    box = Box(system="model", guid=guid, ifc_class=ifc_class, min=low, max=high)
    return ModelObject(guid=guid, ifc_class=ifc_class, name=name, box=box)


def test_same_globalid_is_the_same_object_even_if_it_moved():
    result = match_objects([obj("A")], [obj("A", (5, 0, 0), (6, 1, 1))])

    assert [(m.old.guid, m.new.guid, m.by) for m in result.matches] == [("A", "A", "guid")]
    assert result.only_old == result.only_new == []


def test_new_globalid_in_the_same_place_is_matched_by_shape():
    result = match_objects([obj("OLD")], [obj("NEW", (0.005, 0, 0), (1.005, 1, 1))])

    assert [(m.old.guid, m.new.guid, m.by) for m in result.matches] == [("OLD", "NEW", "shape")]


def test_new_globalid_somewhere_else_is_removed_and_added():
    result = match_objects([obj("OLD")], [obj("NEW", (2, 0, 0), (3, 1, 1))])

    assert result.matches == []
    assert [o.guid for o in result.only_old] == ["OLD"]
    assert [o.guid for o in result.only_new] == ["NEW"]


def test_shape_match_needs_the_same_class_and_name():
    other_class = obj("NEW", ifc_class="IfcSlab")
    other_name = obj("NEW2", name="Other wall")

    assert match_objects([obj("OLD")], [other_class]).matches == []
    assert match_objects([obj("OLD")], [other_name]).matches == []


def test_each_new_object_is_matched_only_once():
    result = match_objects([obj("OLD1"), obj("OLD2")], [obj("NEW")])

    assert len(result.matches) == 1
    assert len(result.only_old) == 1


def test_same_place_uses_the_tolerance():
    a = obj("a").box
    assert same_place(a, obj("b", (0.009, 0, 0), (1.009, 1, 1)).box)
    assert not same_place(a, obj("b", (0.02, 0, 0), (1.02, 1, 1)).box)


def test_two_versions_of_a_real_ifc_model():
    v1, body, storey = new_model()
    add_box(v1, body, storey, "IfcWall", "0WALL1".ljust(22, "0"), (0, 0, 0), (4, 0.2, 3), "W1")
    add_box(v1, body, storey, "IfcDoor", "0DOOR1".ljust(22, "0"), (1, 0, 0), (0.9, 0.2, 2), "D1")
    add_box(v1, body, storey, "IfcSlab", "0SLAB1".ljust(22, "0"), (0, 0, 3), (4, 4, 0.2), "S1")

    v2, body, storey = new_model()
    add_box(v2, body, storey, "IfcWall", "0WALL1".ljust(22, "0"), (0, 0, 0), (4, 0.2, 3), "W1")
    add_box(v2, body, storey, "IfcSlab", "0SLAB2".ljust(22, "0"), (0, 0, 3), (4, 4, 0.2), "S1")
    add_box(v2, body, storey, "IfcWindow", "0WIN01".ljust(22, "0"), (2, 0, 1), (1, 0.2, 1), "N1")

    result = match_objects(model_objects(v1), model_objects(v2))

    assert sorted((m.old.name, m.by) for m in result.matches) == [("S1", "shape"), ("W1", "guid")]
    assert [o.name for o in result.only_old] == ["D1"]
    assert [o.name for o in result.only_new] == ["N1"]
