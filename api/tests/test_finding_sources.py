import json
from pathlib import Path

from sqlalchemy.orm import Session

from buildview_api.access import Role
from buildview_api.finding_sources import (
    change_title,
    clash_title,
    finding_from_change,
    finding_from_clash,
    readable_class,
)
from tests.conftest import needs_database
from tests.test_access import add_project

SAMPLES = Path(__file__).parents[2] / "web" / "public" / "samples"
CLASH = {
    "a": {"system": "Architecture", "guid": "12UVOn4wvAJPMUExKdZLb8", "ifc_class": "IfcSlab"},
    "b": {"system": "Structure", "guid": "3Fbgsvr8nAYfGs9y5keub0", "ifc_class": "IfcChimney"},
    "overlap_mm": 700.0,
    "center_m": [8.05, 7.95, 3.088],
}


def test_readable_names_and_titles():
    assert readable_class("IfcDuctSegment") == "Duct segment"
    assert readable_class("IfcSlab") == "Slab"
    assert clash_title(CLASH) == "Slab × Chimney: 700 mm overlap"
    changed = {"name": "kitchen", "ifc_class": "IfcFurniture", "changes": ["Moved 1 m"]}
    assert change_title("changed", changed) == "kitchen: Moved 1 m"
    assert change_title("removed", {"name": None, "ifc_class": "IfcWall"}) == "Removed: Wall"


@needs_database
def test_findings_from_the_sample_clash_and_change_results(migrated):
    clashes = json.loads((SAMPLES / "clashes.json").read_text())
    changes = json.loads((SAMPLES / "changes.json").read_text())
    with Session(migrated) as session:
        house = add_project(session, "house", {"editor@example.com": Role.EDITOR})

        from_clash = finding_from_clash(session, house.id, "editor@example.com", CLASH)
        from_change = finding_from_change(
            session,
            house.id,
            "editor@example.com",
            changes["system"],
            "changed",
            changes["changed"][0],
        )
        for clash in clashes["clashes"][:3]:
            finding_from_clash(session, house.id, "editor@example.com", clash)
        session.commit()

        assert from_clash.title == "Slab × Chimney: 700 mm overlap"
        assert {(o.system, o.guid) for o in from_clash.objects} == {
            ("Architecture", "12UVOn4wvAJPMUExKdZLb8"),
            ("Structure", "3Fbgsvr8nAYfGs9y5keub0"),
        }
        assert from_change.title.startswith(changes["changed"][0]["name"])
        assert [(o.system, o.guid) for o in from_change.objects] == [
            ("Architecture", changes["changed"][0]["new_guid"])
        ]
        assert (from_clash.number, from_change.number) == (1, 2)
