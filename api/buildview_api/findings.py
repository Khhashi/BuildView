"""Creating and listing findings, with the project's access rules."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from buildview_api.access import Action, NotAllowedError, can, normalize_email
from buildview_api.models import Comment, Finding, FindingObject

PRIORITIES = ("low", "medium", "high")
STATUSES = ("open", "in_progress", "resolved", "closed")


ObjectRef = tuple[str, str, str]  # (system, GlobalId, IFC class)


def create_finding(
    session: Session,
    project_id: uuid.UUID,
    email: str,
    title: str,
    description: str = "",
    objects: list[ObjectRef] | None = None,
) -> Finding:
    """Adds a finding with the next number in the project, linked to the given model
    objects. Needs the editor role."""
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
    seen = set()
    for system, guid, ifc_class in objects or []:
        if len(guid) != 22:
            raise ValueError(f"Not an IFC GlobalId: {guid!r}")
        if (system, guid) not in seen:
            seen.add((system, guid))
            finding.objects.append(FindingObject(system=system, guid=guid, ifc_class=ifc_class))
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


def _editable_finding(session: Session, finding_id: uuid.UUID, email: str) -> Finding:
    finding = session.get(Finding, finding_id)
    if finding is None or not can(session, finding.project_id, email, Action.EDIT_FINDINGS):
        raise NotAllowedError
    return finding


def update_finding(
    session: Session,
    finding_id: uuid.UUID,
    email: str,
    *,
    priority: str | None = None,
    status: str | None = None,
) -> Finding:
    """Changes the priority and/or status. Needs the editor role in the finding's project."""
    finding = _editable_finding(session, finding_id, email)
    if priority is not None:
        if priority not in PRIORITIES:
            raise ValueError(f"Priority must be one of: {', '.join(PRIORITIES)}.")
        finding.priority = priority
    if status is not None:
        if status not in STATUSES:
            raise ValueError(f"Status must be one of: {', '.join(STATUSES)}.")
        finding.status = status
    session.flush()
    return finding


def add_comment(session: Session, finding_id: uuid.UUID, email: str, body: str) -> Comment:
    """Adds a comment. Needs the editor role in the finding's project."""
    finding = _editable_finding(session, finding_id, email)
    body = body.strip()
    if not body:
        raise ValueError("A comment cannot be empty.")
    comment = Comment(finding=finding, author=normalize_email(email), body=body)
    session.add(comment)
    session.flush()
    return comment
