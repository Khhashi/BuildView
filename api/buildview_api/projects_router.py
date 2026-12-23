"""HTTP endpoints for projects, members and findings. Every endpoint needs a
signed-in person (see auth.py). Projects someone may not see answer 404, so
outsiders cannot tell which projects exist."""

import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import date, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import distinct, func, select
from sqlalchemy.orm import Session

from buildview_api.access import Action, NotAllowedError, Role
from buildview_api.auth import CurrentUser
from buildview_api.bcf import export_bcf
from buildview_api.db import get_session
from buildview_api.finding_sources import finding_from_change, finding_from_clash
from buildview_api.findings import (
    PRIORITIES,
    STATUSES,
    UNCHANGED,
    add_comment,
    create_finding,
    delete_finding,
    list_findings,
    update_finding,
)
from buildview_api.models import Finding, ModelVersion
from buildview_api.projects import (
    SlugTakenError,
    create_project,
    list_members,
    my_projects,
    project_for,
    remove_member,
    set_member,
)
from buildview_api.settings import load_settings

router = APIRouter(prefix="/projects", tags=["projects"])
DbSession = Annotated[Session, Depends(get_session)]

NOT_FOUND = "Project not found, or you are not a member."


@contextmanager
def answers(session: Session) -> Iterator[None]:
    """Commits on success and turns rule errors into HTTP answers."""
    try:
        yield
        session.commit()
    except NotAllowedError as error:
        session.rollback()
        raise HTTPException(status.HTTP_404_NOT_FOUND, NOT_FOUND) from error
    except ValueError as error:
        session.rollback()
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from error


# --- Shapes -----------------------------------------------------------------


class ProjectIn(BaseModel):
    name: str = Field(max_length=200)
    slug: str | None = Field(default=None, max_length=80)
    description: str = Field(default="", max_length=5000)


class ProjectOut(BaseModel):
    slug: str
    name: str
    description: str
    role: Role


class ProjectSummaryOut(ProjectOut):
    """A project in the list, with what the project cards show at a glance."""

    systems: int
    versions: int
    open_findings: int


class MemberIn(BaseModel):
    email: str = Field(max_length=320)
    role: Role


class MemberOut(BaseModel):
    email: str
    role: Role


class ObjectIn(BaseModel):
    system: str = Field(min_length=1, max_length=100)
    guid: str = Field(min_length=22, max_length=22)
    ifc_class: str = Field(default="", max_length=100)


class PinIn(BaseModel):
    """A spot on a drawing: the page (from 1), and the position across and down
    the page, each from 0 (left, top) to 1 (right, bottom)."""

    drawing_id: uuid.UUID
    page: int = Field(ge=1, le=10_000)
    x: float = Field(ge=0, le=1)
    y: float = Field(ge=0, le=1)


class FindingIn(BaseModel):
    title: str = Field(max_length=200)
    description: str = Field(default="", max_length=5000)
    objects: list[ObjectIn] = Field(default_factory=list, max_length=50)
    pin: PinIn | None = None


class ClashSide(BaseModel):
    system: str = Field(min_length=1, max_length=100)
    guid: str = Field(min_length=22, max_length=22)
    ifc_class: str = Field(max_length=100)


class ClashIn(BaseModel):
    """One clash, as POST /clashes/boxes returns it."""

    a: ClashSide
    b: ClashSide
    overlap_mm: float = Field(ge=0)


class ChangeItem(BaseModel):
    ifc_class: str = Field(max_length=100)
    name: str | None = Field(default=None, max_length=200)
    guid: str | None = Field(default=None, min_length=22, max_length=22)
    new_guid: str | None = Field(default=None, min_length=22, max_length=22)
    changes: list[str] = Field(default_factory=list, max_length=20)


class ChangeIn(BaseModel):
    """One change between model versions, as POST /models/compare returns it."""

    system: str = Field(min_length=1, max_length=100)
    kind: Literal["added", "changed", "removed"]
    item: ChangeItem


class FindingUpdate(BaseModel):
    """Only the fields that are sent change. Send null for assignee or due_date
    to clear them."""

    priority: Literal[PRIORITIES] | None = None  # type: ignore[valid-type]
    status: Literal[STATUSES] | None = None  # type: ignore[valid-type]
    title: str | None = Field(default=None, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    assignee: str | None = Field(default=None, max_length=320)
    due_date: date | None = None


class CommentIn(BaseModel):
    body: str = Field(max_length=5000)


class ObjectOut(BaseModel):
    system: str
    guid: str
    ifc_class: str


class CommentOut(BaseModel):
    author: str
    body: str
    created_at: datetime


class FindingOut(BaseModel):
    number: int
    title: str
    description: str
    priority: str
    status: str
    created_by: str
    created_at: datetime
    assignee: str | None = None
    due_date: date | None = None
    objects: list[ObjectOut]
    comment_count: int
    pin: PinIn | None = None


class FindingDetail(FindingOut):
    comments: list[CommentOut]


def finding_out(finding: Finding) -> FindingOut:
    return FindingOut(
        number=finding.number,
        title=finding.title,
        description=finding.description,
        priority=finding.priority,
        status=finding.status,
        created_by=finding.created_by,
        created_at=finding.created_at,
        assignee=finding.assignee,
        due_date=finding.due_date,
        objects=[
            ObjectOut(system=o.system, guid=o.guid, ifc_class=o.ifc_class) for o in finding.objects
        ],
        comment_count=len(finding.comments),
        pin=PinIn(
            drawing_id=finding.drawing_id,
            page=finding.drawing_page,
            x=finding.drawing_x,
            y=finding.drawing_y,
        )
        if finding.drawing_id is not None
        else None,
    )


def finding_detail(finding: Finding) -> FindingDetail:
    return FindingDetail(
        **finding_out(finding).model_dump(),
        comments=[
            CommentOut(author=c.author, body=c.body, created_at=c.created_at)
            for c in finding.comments
        ],
    )


def _finding(session: Session, project_id, number: int) -> Finding:
    finding = session.scalar(
        select(Finding).where(Finding.project_id == project_id, Finding.number == number)
    )
    if finding is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Finding not found.")
    return finding


# --- Projects ---------------------------------------------------------------


@router.get("", response_model=list[ProjectSummaryOut])
def projects(user: CurrentUser, session: DbSession) -> list[ProjectSummaryOut]:
    """Projects you are a member of, with how many building systems and model
    versions each has, and how many findings are still open or in progress."""
    mine = my_projects(session, user.email)
    ids = [p.id for p, _ in mine]
    models = {
        project_id: (systems, versions)
        for project_id, systems, versions in session.execute(
            select(
                ModelVersion.project_id,
                func.count(distinct(ModelVersion.system)),
                func.count(),
            )
            .where(ModelVersion.project_id.in_(ids))
            .group_by(ModelVersion.project_id)
        ).all()
    }
    open_findings = dict(
        session.execute(
            select(Finding.project_id, func.count())
            .where(
                Finding.project_id.in_(ids),
                Finding.status.in_(("open", "in_progress")),
            )
            .group_by(Finding.project_id)
        ).all()
    )
    return [
        ProjectSummaryOut(
            slug=p.slug,
            name=p.name,
            description=p.description,
            role=role,
            systems=models.get(p.id, (0, 0))[0],
            versions=models.get(p.id, (0, 0))[1],
            open_findings=open_findings.get(p.id, 0),
        )
        for p, role in mine
    ]


@router.post("", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def new_project(body: ProjectIn, user: CurrentUser, session: DbSession) -> ProjectOut:
    """Makes a project. You become its owner."""
    try:
        with answers(session):
            project = create_project(session, user.email, body.name, body.slug, body.description)
    except SlugTakenError as error:
        session.rollback()
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Another project already uses this web address."
        ) from error
    return ProjectOut(
        slug=project.slug, name=project.name, description=project.description, role=Role.OWNER
    )


@router.get("/{slug}", response_model=ProjectOut)
def project(slug: str, user: CurrentUser, session: DbSession) -> ProjectOut:
    with answers(session):
        found, role = project_for(session, slug, user.email, Action.VIEW)
    return ProjectOut(slug=found.slug, name=found.name, description=found.description, role=role)


# --- Members ----------------------------------------------------------------


@router.get("/{slug}/members", response_model=list[MemberOut])
def members(slug: str, user: CurrentUser, session: DbSession) -> list[MemberOut]:
    with answers(session):
        found, _ = project_for(session, slug, user.email, Action.VIEW)
    return [MemberOut(email=m.email, role=Role(m.role)) for m in list_members(session, found.id)]


@router.put("/{slug}/members", response_model=MemberOut)
def put_member(slug: str, body: MemberIn, user: CurrentUser, session: DbSession) -> MemberOut:
    """Adds a person or changes their role. Owners only."""
    with answers(session):
        found, _ = project_for(session, slug, user.email, Action.MANAGE_MEMBERS)
        member = set_member(session, found.id, user.email, body.email, body.role)
    return MemberOut(email=member.email, role=Role(member.role))


@router.delete("/{slug}/members/{email}", status_code=status.HTTP_204_NO_CONTENT)
def delete_member(slug: str, email: str, user: CurrentUser, session: DbSession) -> Response:
    """Removes a person. Owners only."""
    try:
        with answers(session):
            found, _ = project_for(session, slug, user.email, Action.MANAGE_MEMBERS)
            remove_member(session, found.id, user.email, email)
    except LookupError as error:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not a member.") from error
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- Findings ---------------------------------------------------------------


@router.get("/{slug}/findings", response_model=list[FindingOut])
def findings(slug: str, user: CurrentUser, session: DbSession) -> list[FindingOut]:
    """The project's findings, newest first."""
    with answers(session):
        found, _ = project_for(session, slug, user.email, Action.VIEW)
        result = list_findings(session, found.id, user.email)
    return [finding_out(f) for f in result]


@router.get("/{slug}/findings.bcf")
def findings_bcf(
    slug: str,
    user: CurrentUser,
    session: DbSession,
    status_filter: Annotated[list[str] | None, Query(alias="status")] = None,
) -> Response:
    """The findings as a BCF 2.1 file for other BIM tools. `status` (repeatable)
    keeps only those statuses."""
    with answers(session):
        found, _ = project_for(session, slug, user.email, Action.VIEW)
        result = list_findings(session, found.id, user.email)
    if status_filter:
        unknown = set(status_filter) - set(STATUSES)
        if unknown:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_CONTENT, f"Unknown status: {', '.join(unknown)}"
            )
        result = [f for f in result if f.status in status_filter]
    data = export_bcf(found, result, load_settings().web_app_url)
    return Response(
        data,
        media_type="application/octet-stream",
        headers={"Content-Disposition": f'attachment; filename="{found.slug}-findings.bcf"'},
    )


@router.post("/{slug}/findings", response_model=FindingOut, status_code=status.HTTP_201_CREATED)
def new_finding(slug: str, body: FindingIn, user: CurrentUser, session: DbSession) -> FindingOut:
    with answers(session):
        found, _ = project_for(session, slug, user.email, Action.EDIT_FINDINGS)
        objects = [(o.system, o.guid, o.ifc_class) for o in body.objects]
        pin = (body.pin.drawing_id, body.pin.page, body.pin.x, body.pin.y) if body.pin else None
        finding = create_finding(
            session, found.id, user.email, body.title, body.description, objects, pin
        )
    return finding_out(finding)


@router.post(
    "/{slug}/findings/from-clash", response_model=FindingOut, status_code=status.HTTP_201_CREATED
)
def finding_for_clash(
    slug: str, body: ClashIn, user: CurrentUser, session: DbSession
) -> FindingOut:
    """A finding for one clash, with both objects linked."""
    with answers(session):
        found, _ = project_for(session, slug, user.email, Action.EDIT_FINDINGS)
        finding = finding_from_clash(session, found.id, user.email, body.model_dump())
    return finding_out(finding)


@router.post(
    "/{slug}/findings/from-change", response_model=FindingOut, status_code=status.HTTP_201_CREATED
)
def finding_for_change(
    slug: str, body: ChangeIn, user: CurrentUser, session: DbSession
) -> FindingOut:
    """A finding for one change between model versions."""
    needed = "new_guid" if body.kind == "changed" else "guid"
    if getattr(body.item, needed) is None:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, f"A {body.kind} item needs {needed}."
        )
    with answers(session):
        found, _ = project_for(session, slug, user.email, Action.EDIT_FINDINGS)
        finding = finding_from_change(
            session, found.id, user.email, body.system, body.kind, body.item.model_dump()
        )
    return finding_out(finding)


@router.get("/{slug}/findings/{number}", response_model=FindingDetail)
def finding(slug: str, number: int, user: CurrentUser, session: DbSession) -> FindingDetail:
    with answers(session):
        found, _ = project_for(session, slug, user.email, Action.VIEW)
    return finding_detail(_finding(session, found.id, number))


@router.patch("/{slug}/findings/{number}", response_model=FindingDetail)
def change_finding(
    slug: str, number: int, body: FindingUpdate, user: CurrentUser, session: DbSession
) -> FindingDetail:
    """Changes title, description, priority, status, who is responsible or the due
    date. Editors and owners only."""
    with answers(session):
        found, _ = project_for(session, slug, user.email, Action.EDIT_FINDINGS)
        target = _finding(session, found.id, number)
        sent = body.model_fields_set
        update_finding(
            session,
            target.id,
            user.email,
            priority=body.priority,
            status=body.status,
            title=body.title,
            description=body.description,
            assignee=body.assignee if "assignee" in sent else UNCHANGED,
            due_date=body.due_date if "due_date" in sent else UNCHANGED,
        )
    return finding_detail(target)


@router.delete("/{slug}/findings/{number}", status_code=status.HTTP_204_NO_CONTENT)
def remove_finding(slug: str, number: int, user: CurrentUser, session: DbSession) -> Response:
    """Deletes a finding with its comments. The person who made it, or an owner."""
    with answers(session):
        found, _ = project_for(session, slug, user.email, Action.VIEW)
        target = _finding(session, found.id, number)
        delete_finding(session, target.id, user.email)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{slug}/findings/{number}/comments",
    response_model=FindingDetail,
    status_code=status.HTTP_201_CREATED,
)
def comment(
    slug: str, number: int, body: CommentIn, user: CurrentUser, session: DbSession
) -> FindingDetail:
    """Adds a comment. Editors and owners only."""
    with answers(session):
        found, _ = project_for(session, slug, user.email, Action.EDIT_FINDINGS)
        target = _finding(session, found.id, number)
        add_comment(session, target.id, user.email, body.body)
    session.refresh(target)
    return finding_detail(target)
