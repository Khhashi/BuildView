"""Who may do what in a project. Each member has one role; higher roles may do
everything lower roles may. People who are not members may do nothing."""

import uuid
from enum import StrEnum

from sqlalchemy import select
from sqlalchemy.orm import Session

from buildview_api.models import Member


class NotAllowedError(Exception):
    """The person may not do this. Shown as 404, so it does not reveal what exists."""


class Role(StrEnum):
    VIEWER = "viewer"
    EDITOR = "editor"
    OWNER = "owner"


class Action(StrEnum):
    VIEW = "view"  # See models, clashes, changes and findings.
    UPLOAD = "upload"  # Upload model versions.
    EDIT_FINDINGS = "edit_findings"  # Create findings, comment, change status.
    MANAGE_MEMBERS = "manage_members"  # Add and remove members, change roles.
    DELETE_PROJECT = "delete_project"


ROLE_ORDER = [Role.VIEWER, Role.EDITOR, Role.OWNER]

#: The lowest role that may do each action.
LOWEST_ROLE = {
    Action.VIEW: Role.VIEWER,
    Action.UPLOAD: Role.EDITOR,
    Action.EDIT_FINDINGS: Role.EDITOR,
    Action.MANAGE_MEMBERS: Role.OWNER,
    Action.DELETE_PROJECT: Role.OWNER,
}


def role_allows(role: Role | None, action: Action) -> bool:
    if role is None:
        return False
    return ROLE_ORDER.index(role) >= ROLE_ORDER.index(LOWEST_ROLE[action])


def normalize_email(email: str) -> str:
    return email.strip().lower()


def role_of(session: Session, project_id: uuid.UUID, email: str) -> Role | None:
    """The person's role in the project, or None if they are not a member."""
    role = session.scalar(
        select(Member.role).where(
            Member.project_id == project_id, Member.email == normalize_email(email)
        )
    )
    return Role(role) if role else None


def can(session: Session, project_id: uuid.UUID, email: str, action: Action) -> bool:
    """True if the person may do the action in the project."""
    return role_allows(role_of(session, project_id, email), action)
