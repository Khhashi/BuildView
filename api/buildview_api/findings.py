"""Creating and listing findings, with the project's access rules."""

import uuid
from datetime import date
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from buildview_api.access import Action, NotAllowedError, Role, can, normalize_email, role_of
from buildview_api.models import Comment, Drawing, Finding, FindingObject, Project

PRIORITIES = ("low", "medium", "high")
STATUSES = ("open", "in_progress", "resolved", "closed")


ObjectRef = tuple[str, str, str]  # (system, GlobalId, IFC class)
Pin = tuple[uuid.UUID, int, float, float]  # (drawing, page from 1, x 0–1, y 0–1)


def create_finding(
    session: Session,
    project_id: uuid.UUID,
    email: str,
    title: str,
    description: str = "",
    objects: list[ObjectRef] | None = None,
    pin: Pin | None = None,
) -> Finding:
    """Adds a finding with the next number in the project, linked to the given model
    objects and pinned to a spot on one of the project's drawings, if given. Needs
    the editor role."""
    if not can(session, project_id, email, Action.EDIT_FINDINGS):
        raise NotAllowedError
    title = title.strip()
    if not title or len(title) > 200:
        raise ValueError("A finding needs a title of 1–200 characters.")

    # Lock the project row while counting, so two people adding a finding at the
    # same time cannot get the same number. Deleted numbers are not given out again.
    project = session.scalar(select(Project).where(Project.id == project_id).with_for_update())
    project.last_finding_number += 1
    finding = Finding(
        project_id=project_id,
        number=project.last_finding_number,
        title=title,
        description=description.strip(),
        created_by=normalize_email(email),
    )
    if pin is not None:
        drawing_id, page, x, y = pin
        if (
            # A key-share lock makes a delete of the drawing wait until this
            # finding is saved, so the insert cannot fail its foreign key.
            session.scalar(
                select(Drawing.id)
                .where(Drawing.id == drawing_id, Drawing.project_id == project_id)
                .with_for_update(key_share=True)
            )
            is None
        ):
            raise ValueError("The pin's drawing is not in this project.")
        finding.drawing_id, finding.drawing_page = drawing_id, page
        finding.drawing_x, finding.drawing_y = x, y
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


#: Marks a field that the caller did not ask to change.
UNCHANGED: Any = object()


def update_finding(
    session: Session,
    finding_id: uuid.UUID,
    email: str,
    *,
    priority: str | None = None,
    status: str | None = None,
    title: str | None = None,
    description: str | None = None,
    assignee: str | None = UNCHANGED,
    due_date: date | None = UNCHANGED,
) -> Finding:
    """Changes any of the given fields. Needs the editor role in the finding's
    project. `assignee` must be a member (None clears it); `due_date` None clears it."""
    finding = _editable_finding(session, finding_id, email)
    if title is not None:
        title = title.strip()
        if not title or len(title) > 200:
            raise ValueError("A finding needs a title of 1–200 characters.")
        finding.title = title
    if description is not None:
        finding.description = description.strip()
    if assignee is not UNCHANGED:
        if assignee is None or not assignee.strip():
            finding.assignee = None
        else:
            if role_of(session, finding.project_id, assignee) is None:
                raise ValueError("Only members of the project can be responsible for a finding.")
            finding.assignee = normalize_email(assignee)
    if due_date is not UNCHANGED:
        finding.due_date = due_date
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


def delete_finding(session: Session, finding_id: uuid.UUID, email: str) -> None:
    """Deletes a finding with its comments. The person who made it, or an owner."""
    finding = session.get(Finding, finding_id)
    if finding is None:
        raise NotAllowedError
    role = role_of(session, finding.project_id, email)
    made_it = finding.created_by == normalize_email(email)
    if not (
        role == Role.OWNER
        or (made_it and can(session, finding.project_id, email, Action.EDIT_FINDINGS))
    ):
        raise NotAllowedError
    session.delete(finding)
    session.flush()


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
