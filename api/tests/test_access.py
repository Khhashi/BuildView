import uuid

import pytest
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from buildview_api.access import Action, Role, can, role_allows, role_of
from buildview_api.models import Member, Project
from tests.conftest import needs_database


@pytest.mark.parametrize(
    ("role", "allowed"),
    [
        (Role.VIEWER, {Action.VIEW}),
        (Role.EDITOR, {Action.VIEW, Action.UPLOAD, Action.EDIT_FINDINGS}),
        (Role.OWNER, set(Action)),
        (None, set()),
    ],
)
def test_what_each_role_may_do(role, allowed):
    assert {action for action in Action if role_allows(role, action)} == allowed


def add_project(session: Session, slug: str, members: dict[str, Role]) -> Project:
    project = Project(slug=slug, name=slug)
    project.members = [Member(email=email, role=role) for email, role in members.items()]
    session.add(project)
    session.commit()
    return project


@needs_database
def test_members_get_their_role_in_their_own_project_only(migrated):
    with Session(migrated) as session:
        house = add_project(session, "house", {"ola@example.com": Role.EDITOR})
        school = add_project(session, "school", {"kari@example.com": Role.OWNER})

        assert role_of(session, house.id, "Ola@Example.com ") == Role.EDITOR
        assert can(session, house.id, "ola@example.com", Action.UPLOAD)
        assert not can(session, house.id, "ola@example.com", Action.MANAGE_MEMBERS)
        # Projects are kept apart: being owner of one gives nothing in another.
        assert role_of(session, house.id, "kari@example.com") is None
        assert not can(session, house.id, "kari@example.com", Action.VIEW)
        assert can(session, school.id, "kari@example.com", Action.DELETE_PROJECT)
        assert role_of(session, uuid.uuid4(), "ola@example.com") is None


@needs_database
def test_a_person_has_one_role_per_project(migrated):
    with Session(migrated) as session:
        house = add_project(session, "house", {"ola@example.com": Role.VIEWER})
        session.add(Member(project_id=house.id, email="ola@example.com", role=Role.OWNER))
        with pytest.raises(IntegrityError):
            session.commit()


@pytest.mark.parametrize(
    ("email", "role"), [("ola@example.com", "admin"), ("Ola@Example.com", "viewer")]
)
@needs_database
def test_the_database_refuses_unknown_roles_and_mixed_case_emails(migrated, email, role):
    with Session(migrated) as session:
        house = add_project(session, "house", {})
        session.add(Member(project_id=house.id, email=email, role=role))
        with pytest.raises(IntegrityError):
            session.commit()


@needs_database
def test_deleting_a_project_removes_its_members(migrated):
    with Session(migrated) as session:
        house = add_project(session, "house", {"ola@example.com": Role.OWNER})
        session.delete(house)
        session.commit()

        assert session.query(Member).count() == 0
