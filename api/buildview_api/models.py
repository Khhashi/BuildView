"""Database tables. Change them only together with a new migration:
`alembic revision --autogenerate -m "..."` from api/, then check the file."""

import uuid
from datetime import date, datetime

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    LargeBinary,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class Project(Base):
    """A building project. Who may use it is decided by its members (see access.py)."""

    __tablename__ = "projects"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    #: Short name for web addresses, e.g. "sample-building".
    slug: Mapped[str] = mapped_column(String(80), unique=True)
    name: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text, default="", server_default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    #: The last finding number given out. Numbers are never used twice.
    last_finding_number: Mapped[int] = mapped_column(default=0, server_default="0")

    members: Mapped[list["Member"]] = relationship(
        back_populates="project", cascade="all, delete-orphan", passive_deletes=True
    )


class Member(Base):
    """A person in a project, with one role: viewer, editor or owner."""

    __tablename__ = "members"
    __table_args__ = (
        UniqueConstraint("project_id", "email", name="members_one_role_per_person"),
        CheckConstraint("role IN ('viewer', 'editor', 'owner')", name="members_known_role"),
        CheckConstraint("email = lower(email)", name="members_lower_case_email"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), index=True
    )
    #: Lower case. Sign-in tokens carry the same address (see auth.py).
    email: Mapped[str] = mapped_column(String(320))
    role: Mapped[str] = mapped_column(String(20))
    added_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    project: Mapped[Project] = relationship(back_populates="members")


class Finding(Base):
    """Something in a project that the team needs to look at, e.g. a clash."""

    __tablename__ = "findings"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), index=True
    )
    #: Counts up per project, so people can say "finding 12" (unique per project).
    number: Mapped[int]
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text, default="", server_default="")
    #: low, medium or high.
    priority: Mapped[str] = mapped_column(String(10), default="medium", server_default="medium")
    #: open, in_progress, resolved or closed.
    status: Mapped[str] = mapped_column(String(12), default="open", server_default="open")
    #: Email of the member who made it.
    created_by: Mapped[str] = mapped_column(String(320))
    #: Email of the member responsible for it, if anyone.
    assignee: Mapped[str | None] = mapped_column(String(320), default=None)
    #: When it should be dealt with, if set.
    due_date: Mapped[date | None] = mapped_column(Date, default=None)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    #: A spot on a drawing, if the finding is pinned to one: the page (from 1)
    #: and the position across and down, each from 0 to 1. Deleting the drawing
    #: keeps the finding and drops the pin.
    drawing_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("drawings.id", ondelete="SET NULL"), default=None, index=True
    )
    drawing_page: Mapped[int | None] = mapped_column(default=None)
    drawing_x: Mapped[float | None] = mapped_column(Float, default=None)
    drawing_y: Mapped[float | None] = mapped_column(Float, default=None)

    __table_args__ = (
        UniqueConstraint("project_id", "number", name="findings_number_per_project"),
        CheckConstraint("length(trim(title)) > 0", name="findings_title_not_empty"),
        CheckConstraint("priority IN ('low', 'medium', 'high')", name="findings_known_priority"),
        CheckConstraint(
            "status IN ('open', 'in_progress', 'resolved', 'closed')", name="findings_known_status"
        ),
        CheckConstraint(
            "drawing_id IS NULL OR (drawing_page >= 1 AND drawing_x BETWEEN 0 AND 1"
            " AND drawing_y BETWEEN 0 AND 1)",
            name="findings_pin_on_page",
        ),
    )

    objects: Mapped[list["FindingObject"]] = relationship(
        back_populates="finding", cascade="all, delete-orphan", passive_deletes=True
    )
    comments: Mapped[list["Comment"]] = relationship(
        back_populates="finding",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="Comment.created_at",
    )


class Comment(Base):
    """A comment on a finding."""

    __tablename__ = "finding_comments"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    finding_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("findings.id", ondelete="CASCADE"), index=True
    )
    author: Mapped[str] = mapped_column(String(320))
    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (
        CheckConstraint("length(trim(body)) > 0", name="finding_comments_body_not_empty"),
    )

    finding: Mapped[Finding] = relationship(back_populates="comments")


class FindingObject(Base):
    """A model object a finding is about, e.g. the duct and the beam of a clash.
    Stored by system and IFC GlobalId, which the 3D viewer uses to find it."""

    __tablename__ = "finding_objects"
    __table_args__ = (
        UniqueConstraint("finding_id", "system", "guid", name="finding_objects_once"),
        CheckConstraint("length(guid) = 22", name="finding_objects_ifc_globalid"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    finding_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("findings.id", ondelete="CASCADE"), index=True
    )
    #: The model the object is in, e.g. "HVAC".
    system: Mapped[str] = mapped_column(String(100))
    #: IFC GlobalId: always 22 characters.
    guid: Mapped[str] = mapped_column(String(22))
    ifc_class: Mapped[str] = mapped_column(String(100), default="", server_default="")

    finding: Mapped[Finding] = relationship(back_populates="objects")


class ModelVersion(Base):
    """One uploaded IFC file. Each building system (e.g. "HVAC") counts its own
    versions: 1, 2, 3 … The file itself is in model storage under storage_key."""

    __tablename__ = "model_versions"
    __table_args__ = (
        UniqueConstraint("project_id", "system", "version", name="model_versions_number"),
        CheckConstraint("version > 0", name="model_versions_positive"),
        CheckConstraint("length(trim(system)) > 0", name="model_versions_system_not_empty"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), index=True
    )
    system: Mapped[str] = mapped_column(String(100))
    version: Mapped[int]
    file_name: Mapped[str] = mapped_column(String(200))
    size_bytes: Mapped[int] = mapped_column(BigInteger)
    storage_key: Mapped[str] = mapped_column(String(400))
    schema_name: Mapped[str] = mapped_column(String(20), default="", server_default="")
    element_total: Mapped[int] = mapped_column(default=0, server_default="0")
    uploaded_by: Mapped[str] = mapped_column(String(320))
    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class ModelFile(Base):
    """An uploaded model file, kept in the database when there is no R2
    (see DatabaseStorage in storage.py)."""

    __tablename__ = "model_files"

    key: Mapped[str] = mapped_column(String(400), primary_key=True)
    content_type: Mapped[str] = mapped_column(String(100))
    data: Mapped[bytes] = mapped_column(LargeBinary)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class CheckResult(Base):
    """A clash or comparison result for exact model versions, kept for reuse
    (see check_cache.py). Deleted with its project."""

    __tablename__ = "check_results"

    project_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True
    )
    key: Mapped[str] = mapped_column(String(400), primary_key=True)
    result: Mapped[dict] = mapped_column(JSONB)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Drawing(Base):
    """A PDF or image drawing in a project, such as a floor plan or a section."""

    __tablename__ = "drawings"
    __table_args__ = (CheckConstraint("length(trim(name)) > 0", name="drawings_name_not_empty"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(200))
    file_name: Mapped[str] = mapped_column(String(200))
    content_type: Mapped[str] = mapped_column(String(40))
    size_bytes: Mapped[int] = mapped_column(BigInteger)
    storage_key: Mapped[str] = mapped_column(String(400))
    uploaded_by: Mapped[str] = mapped_column(String(320))
    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
