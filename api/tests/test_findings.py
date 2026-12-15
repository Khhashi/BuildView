import uuid

import pytest
from sqlalchemy.orm import Session

from buildview_api.access import NotAllowedError, Role
from buildview_api.findings import add_comment, create_finding, list_findings, update_finding
from tests.conftest import needs_database
from tests.test_access import add_project

MEMBERS = {"editor@example.com": Role.EDITOR, "viewer@example.com": Role.VIEWER}


@needs_database
def test_editors_add_findings_that_are_numbered_per_project(migrated):
    with Session(migrated) as session:
        house = add_project(session, "house", MEMBERS)
        school = add_project(session, "school", MEMBERS)

        first = create_finding(session, house.id, "Editor@Example.com", "  Duct through beam ")
        second = create_finding(session, house.id, "editor@example.com", "Pipe in wall", "B2")
        other = create_finding(session, school.id, "editor@example.com", "Roof slab")
        session.commit()

        assert (first.number, second.number, other.number) == (1, 2, 1)
        assert first.title == "Duct through beam"
        assert first.created_by == "editor@example.com"
        assert [f.number for f in list_findings(session, house.id, "viewer@example.com")] == [2, 1]


@needs_database
def test_viewers_and_strangers_cannot_add_findings(migrated):
    with Session(migrated) as session:
        house = add_project(session, "house", MEMBERS)

        with pytest.raises(NotAllowedError):
            create_finding(session, house.id, "viewer@example.com", "Clash")
        with pytest.raises(NotAllowedError):
            create_finding(session, house.id, "stranger@example.com", "Clash")
        with pytest.raises(NotAllowedError):
            list_findings(session, house.id, "stranger@example.com")


@needs_database
def test_a_finding_needs_a_title(migrated):
    with Session(migrated) as session:
        house = add_project(session, "house", MEMBERS)

        for title in ["", "   ", "x" * 201]:
            with pytest.raises(ValueError, match="needs a title"):
                create_finding(session, house.id, "editor@example.com", title)


@needs_database
def test_editors_change_priority_and_status_and_comment(migrated):
    with Session(migrated) as session:
        house = add_project(session, "house", MEMBERS)
        finding = create_finding(session, house.id, "editor@example.com", "Duct through beam")
        session.commit()
        assert (finding.priority, finding.status) == ("medium", "open")

        update_finding(session, finding.id, "editor@example.com", priority="high")
        update_finding(session, finding.id, "editor@example.com", status="in_progress")
        add_comment(session, finding.id, "Editor@example.com", " Moving the duct 20 cm up. ")
        add_comment(session, finding.id, "editor@example.com", "Done.")
        session.commit()
        session.expire_all()

        saved = session.get(type(finding), finding.id)
        assert (saved.priority, saved.status) == ("high", "in_progress")
        assert [(c.author, c.body) for c in saved.comments] == [
            ("editor@example.com", "Moving the duct 20 cm up."),
            ("editor@example.com", "Done."),
        ]


@needs_database
def test_only_known_values_and_editors_may_change_a_finding(migrated):
    with Session(migrated) as session:
        house = add_project(session, "house", MEMBERS)
        finding = create_finding(session, house.id, "editor@example.com", "Clash")

        with pytest.raises(ValueError, match="Priority must be one of"):
            update_finding(session, finding.id, "editor@example.com", priority="urgent")
        with pytest.raises(ValueError, match="Status must be one of"):
            update_finding(session, finding.id, "editor@example.com", status="done")
        with pytest.raises(ValueError, match="cannot be empty"):
            add_comment(session, finding.id, "editor@example.com", "  ")
        with pytest.raises(NotAllowedError):
            update_finding(session, finding.id, "viewer@example.com", status="closed")
        with pytest.raises(NotAllowedError):
            add_comment(session, finding.id, "stranger@example.com", "Hi")
        with pytest.raises(NotAllowedError):
            update_finding(session, uuid.uuid4(), "editor@example.com", status="closed")


DUCT = ("HVAC", "0DUCT00000000000000000", "IfcDuctSegment")
WALL = ("Structure", "0WALL000000000000000AA", "IfcWall")


@needs_database
def test_a_finding_keeps_its_model_objects(migrated):
    with Session(migrated) as session:
        house = add_project(session, "house", MEMBERS)
        finding = create_finding(
            session, house.id, "editor@example.com", "Duct through wall", objects=[DUCT, WALL, DUCT]
        )
        session.commit()
        session.expire_all()

        saved = session.get(type(finding), finding.id)
        assert sorted((o.system, o.guid, o.ifc_class) for o in saved.objects) == sorted(
            [DUCT, WALL]
        )


@needs_database
def test_object_ids_must_be_ifc_globalids(migrated):
    with Session(migrated) as session:
        house = add_project(session, "house", MEMBERS)

        with pytest.raises(ValueError, match="Not an IFC GlobalId"):
            create_finding(
                session, house.id, "editor@example.com", "Clash", objects=[("HVAC", "123", "")]
            )
