"""Create the model_versions table: uploaded IFC files, numbered per system.

Revision ID: 0006
Revises: 0005
"""

import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "model_versions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "project_id",
            sa.Uuid(),
            sa.ForeignKey("projects.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("system", sa.String(length=100), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("file_name", sa.String(length=200), nullable=False),
        sa.Column("size_bytes", sa.BigInteger(), nullable=False),
        sa.Column("storage_key", sa.String(length=400), nullable=False),
        sa.Column("schema_name", sa.String(length=20), nullable=False, server_default=""),
        sa.Column("element_total", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("uploaded_by", sa.String(length=320), nullable=False),
        sa.Column(
            "uploaded_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.UniqueConstraint("project_id", "system", "version", name="model_versions_number"),
        sa.CheckConstraint("version > 0", name="model_versions_positive"),
        sa.CheckConstraint("length(trim(system)) > 0", name="model_versions_system_not_empty"),
    )
    op.create_index("ix_model_versions_project_id", "model_versions", ["project_id"])


def downgrade() -> None:
    op.drop_index("ix_model_versions_project_id", table_name="model_versions")
    op.drop_table("model_versions")
