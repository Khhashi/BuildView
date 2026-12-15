"""Database tables. Change them only together with a new migration:
`alembic revision --autogenerate -m "..."` from api/, then check the file."""

import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String, Text, UniqueConstraint, func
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
    #: Lower case. Sign-in (Auth.js) will use the same address.
    email: Mapped[str] = mapped_column(String(320))
    role: Mapped[str] = mapped_column(String(20))
    added_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    project: Mapped[Project] = relationship(back_populates="members")
