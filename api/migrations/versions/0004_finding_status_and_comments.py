"""Add priority and status to findings, and a table for comments.

Revision ID: 0004
Revises: 0003
"""

import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "findings",
        sa.Column("priority", sa.String(length=10), nullable=False, server_default="medium"),
    )
    op.add_column(
        "findings", sa.Column("status", sa.String(length=12), nullable=False, server_default="open")
    )
    op.create_check_constraint(
        "findings_known_priority", "findings", "priority IN ('low', 'medium', 'high')"
    )
    op.create_check_constraint(
        "findings_known_status",
        "findings",
        "status IN ('open', 'in_progress', 'resolved', 'closed')",
    )
    op.create_table(
        "finding_comments",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "finding_id",
            sa.Uuid(),
            sa.ForeignKey("findings.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("author", sa.String(length=320), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.CheckConstraint("length(trim(body)) > 0", name="finding_comments_body_not_empty"),
    )
    op.create_index("ix_finding_comments_finding_id", "finding_comments", ["finding_id"])


def downgrade() -> None:
    op.drop_index("ix_finding_comments_finding_id", table_name="finding_comments")
    op.drop_table("finding_comments")
    op.drop_constraint("findings_known_status", "findings", type_="check")
    op.drop_constraint("findings_known_priority", "findings", type_="check")
    op.drop_column("findings", "status")
    op.drop_column("findings", "priority")
