"""Create the members table: who may use which project, and with which role.

Revision ID: 0002
Revises: 0001
"""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "members",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "project_id",
            sa.Uuid(),
            sa.ForeignKey("projects.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("role", sa.String(length=20), nullable=False),
        sa.Column(
            "added_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.UniqueConstraint("project_id", "email", name="members_one_role_per_person"),
        sa.CheckConstraint("role IN ('viewer', 'editor', 'owner')", name="members_known_role"),
        sa.CheckConstraint("email = lower(email)", name="members_lower_case_email"),
    )
    op.create_index("ix_members_project_id", "members", ["project_id"])


def downgrade() -> None:
    op.drop_index("ix_members_project_id", table_name="members")
    op.drop_table("members")
