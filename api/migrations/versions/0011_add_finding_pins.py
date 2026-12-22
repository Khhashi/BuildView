"""Findings can be pinned to a spot on a drawing.

Revision ID: 0011
Revises: 0010
"""

import sqlalchemy as sa
from alembic import op

revision = "0011"
down_revision = "0010"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "findings",
        sa.Column(
            "drawing_id",
            sa.Uuid(),
            sa.ForeignKey("drawings.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    op.add_column("findings", sa.Column("drawing_page", sa.Integer(), nullable=True))
    op.add_column("findings", sa.Column("drawing_x", sa.Float(), nullable=True))
    op.add_column("findings", sa.Column("drawing_y", sa.Float(), nullable=True))
    op.create_index("ix_findings_drawing_id", "findings", ["drawing_id"])
    op.create_check_constraint(
        "findings_pin_on_page",
        "findings",
        "drawing_id IS NULL OR (drawing_page >= 1 AND drawing_x BETWEEN 0 AND 1"
        " AND drawing_y BETWEEN 0 AND 1)",
    )


def downgrade() -> None:
    op.drop_constraint("findings_pin_on_page", "findings", type_="check")
    op.drop_index("ix_findings_drawing_id", table_name="findings")
    for column in ("drawing_y", "drawing_x", "drawing_page", "drawing_id"):
        op.drop_column("findings", column)
