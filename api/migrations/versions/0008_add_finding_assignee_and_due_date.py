"""Add who is responsible for a finding and when it is due, and a counter per
project so finding numbers are never used twice, even after a finding is deleted.

Revision ID: 0008
Revises: 0007
"""

import sqlalchemy as sa
from alembic import op

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Both are optional, so existing findings stay as they are.
    op.add_column("findings", sa.Column("assignee", sa.String(length=320), nullable=True))
    op.add_column("findings", sa.Column("due_date", sa.Date(), nullable=True))
    op.add_column(
        "projects",
        sa.Column("last_finding_number", sa.Integer(), nullable=False, server_default="0"),
    )
    op.execute(
        "UPDATE projects SET last_finding_number = COALESCE("
        "(SELECT max(number) FROM findings WHERE findings.project_id = projects.id), 0)"
    )


def downgrade() -> None:
    op.drop_column("projects", "last_finding_number")
    op.drop_column("findings", "due_date")
    op.drop_column("findings", "assignee")
