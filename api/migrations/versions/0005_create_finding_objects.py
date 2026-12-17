"""Create the finding_objects table: which model objects a finding is about.

Revision ID: 0005
Revises: 0004
"""

import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "finding_objects",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "finding_id",
            sa.Uuid(),
            sa.ForeignKey("findings.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("system", sa.String(length=100), nullable=False),
        sa.Column("guid", sa.String(length=22), nullable=False),
        sa.Column("ifc_class", sa.String(length=100), nullable=False, server_default=""),
        sa.UniqueConstraint("finding_id", "system", "guid", name="finding_objects_once"),
        sa.CheckConstraint("length(guid) = 22", name="finding_objects_ifc_globalid"),
    )
    op.create_index("ix_finding_objects_finding_id", "finding_objects", ["finding_id"])


def downgrade() -> None:
    op.drop_index("ix_finding_objects_finding_id", table_name="finding_objects")
    op.drop_table("finding_objects")
