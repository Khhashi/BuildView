import pytest
from sqlalchemy.orm import Session

from buildview_api.access import NotAllowedError, Role
from buildview_api.findings import create_finding, list_findings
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
