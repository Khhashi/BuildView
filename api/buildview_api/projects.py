"""Projects and their members, with the access rules from access.py."""

import re
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from buildview_api.access import Action, NotAllowedError, Role, can, normalize_email, role_of
from buildview_api.models import Member, Project

SLUG = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$")
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class SlugTakenError(Exception):
    """Another project already uses this web address."""


def make_slug(name: str) -> str:
    """ "Main Street 12 – Block B" → "main-street-12-block-b"."""
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug[:80].strip("-")


def create_project(
    session: Session, email: str, name: str, slug: str | None = None, description: str = ""
) -> Project:
    """A new project. The person who makes it becomes its owner."""
    name = name.strip()
    if not name or len(name) > 200:
        raise ValueError("A project needs a name of 1–200 characters.")
    slug = (slug or make_slug(name)).strip().lower()
    if not SLUG.match(slug):
        raise ValueError(
            "The web address may only use a–z, 0–9 and dashes, and must start and end "
            "with a letter or digit."
        )
    if session.scalar(select(Project.id).where(Project.slug == slug)) is not None:
        raise SlugTakenError
    project = Project(slug=slug, name=name, description=description.strip())
    project.members.append(Member(email=normalize_email(email), role=Role.OWNER))
    session.add(project)
    session.flush()
    return project


def my_projects(session: Session, email: str) -> list[tuple[Project, Role]]:
    """Projects the person is a member of, with their role, by name."""
    rows = session.execute(
        select(Project, Member.role)
        .join(Member, Member.project_id == Project.id)
        .where(Member.email == normalize_email(email))
        .order_by(Project.name)
    )
    return [(project, Role(role)) for project, role in rows]


def project_for(session: Session, slug: str, email: str, action: Action) -> tuple[Project, Role]:
    """The project and the person's role, if they may do the action. Otherwise
    NotAllowedError, also when the project does not exist, so outsiders cannot
    tell which projects exist."""
    if not SLUG.match(slug):
        raise NotAllowedError
    project = session.scalar(select(Project).where(Project.slug == slug))
    if project is None or not can(session, project.id, email, action):
        raise NotAllowedError
    role = role_of(session, project.id, email)
    assert role is not None  # noqa: S101 - can() above needs a role.
    return project, role


def list_members(session: Session, project_id: uuid.UUID) -> list[Member]:
    return list(
        session.scalars(
            select(Member).where(Member.project_id == project_id).order_by(Member.email)
        )
    )


def _owner_count(session: Session, project_id: uuid.UUID) -> int:
    return len(
        session.scalars(
            select(Member.id).where(Member.project_id == project_id, Member.role == Role.OWNER)
        ).all()
    )


def set_member(
    session: Session, project_id: uuid.UUID, by_email: str, email: str, role: str
) -> Member:
    """Adds a person or changes their role. Needs the owner role. A project always
    keeps at least one owner."""
    if not can(session, project_id, by_email, Action.MANAGE_MEMBERS):
        raise NotAllowedError
    email = normalize_email(email)
    if not EMAIL.match(email) or len(email) > 320:
        raise ValueError("Not an email address.")
    if role not in {r.value for r in Role}:
        raise ValueError("Role must be one of: viewer, editor, owner.")
    member = session.scalar(
        select(Member).where(Member.project_id == project_id, Member.email == email)
    )
    if member is None:
        member = Member(project_id=project_id, email=email, role=role)
        session.add(member)
    else:
        if (
            member.role == Role.OWNER
            and role != Role.OWNER
            and _owner_count(session, project_id) < 2
        ):
            raise ValueError("A project needs at least one owner.")
        member.role = role
    session.flush()
    return member


def remove_member(session: Session, project_id: uuid.UUID, by_email: str, email: str) -> None:
    """Removes a person. Needs the owner role. The last owner cannot be removed."""
    if not can(session, project_id, by_email, Action.MANAGE_MEMBERS):
        raise NotAllowedError
    member = session.scalar(
        select(Member).where(
            Member.project_id == project_id, Member.email == normalize_email(email)
        )
    )
    if member is None:
        raise LookupError
    if member.role == Role.OWNER and _owner_count(session, project_id) < 2:
        raise ValueError("A project needs at least one owner.")
    session.delete(member)
    session.flush()
