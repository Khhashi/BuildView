"""Creating and listing findings, with the project's access rules."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from buildview_api.access import Action, NotAllowedError, can, normalize_email
from buildview_api.models import Finding


def create_finding(
    session: Session, project_id: uuid.UUID, email: str, title: str, description: str = ""
) -> Finding:
    """Adds a finding with the next number in the project. Needs the editor role."""
    if not can(session, project_id, email, Action.EDIT_FINDINGS):
        raise NotAllowedError
    title = title.strip()
    if not title or len(title) > 200:
        raise ValueError("A finding needs a title of 1–200 characters.")

    # Lock the project's findings while counting, so two people adding a finding
    # at the same time cannot get the same number.
    session.execute(
        select(Finding.id).where(Finding.project_id == project_id).with_for_update()
    ).all()
    last = session.scalar(select(func.max(Finding.number)).where(Finding.project_id == project_id))
    finding = Finding(
        project_id=project_id,
        number=(last or 0) + 1,
        title=title,
        description=description.strip(),
        created_by=normalize_email(email),
    )
    session.add(finding)
    session.flush()
    return finding


def list_findings(session: Session, project_id: uuid.UUID, email: str) -> list[Finding]:
    """The project's findings, newest first. Needs the viewer role."""
    if not can(session, project_id, email, Action.VIEW):
        raise NotAllowedError
    return list(
        session.scalars(
            select(Finding).where(Finding.project_id == project_id).order_by(Finding.number.desc())
        )
    )
