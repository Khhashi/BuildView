"""Database tests. They need a PostgreSQL server: set TEST_DATABASE_URL to an empty
database you do not mind losing, e.g. postgresql://postgres@localhost:5432/buildview_test.
GitHub Actions starts one. Without it the tests are skipped."""

from pathlib import Path

import pytest
from sqlalchemy import inspect, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from buildview_api.db import sqlalchemy_url
from buildview_api.models import Project
from tests.conftest import needs_database


def test_postgres_addresses_use_the_psycopg_driver():
    assert sqlalchemy_url("postgres://u:p@host/db") == "postgresql+psycopg://u:p@host/db"
    assert sqlalchemy_url("postgresql://u:p@host/db?sslmode=require") == (
        "postgresql+psycopg://u:p@host/db?sslmode=require"
    )
    assert sqlalchemy_url("postgresql+psycopg://host/db") == "postgresql+psycopg://host/db"


@needs_database
def test_migrations_create_the_projects_table(migrated):
    columns = {column["name"] for column in inspect(migrated).get_columns("projects")}

    assert columns == {"id", "slug", "name", "description", "created_at", "last_finding_number"}


@needs_database
def test_projects_can_be_saved_and_slugs_are_unique(migrated):
    with Session(migrated) as session:
        session.add(Project(slug="sample-building", name="Sample building"))
        session.commit()

        saved = session.scalars(select(Project)).one()
        assert saved.name == "Sample building"
        assert saved.description == ""
        assert saved.created_at is not None

        session.add(Project(slug="sample-building", name="Copy"))
        with pytest.raises(IntegrityError):
            session.commit()


@needs_database
def test_models_match_the_migrations(migrated):
    """Fails if models.py changed without a new migration."""
    from alembic.autogenerate import compare_metadata
    from alembic.migration import MigrationContext

    from buildview_api.models import Base

    with migrated.connect() as connection:
        differences = compare_metadata(MigrationContext.configure(connection), Base.metadata)

    assert differences == []


@needs_database
def test_the_finding_counter_starts_after_existing_findings(migrated):
    """Migration 0008 sets each project's counter to its highest finding number."""
    from alembic import command
    from alembic.config import Config
    from sqlalchemy import text

    config = Config(str(Path(__file__).parents[1] / "alembic.ini"))
    with migrated.begin() as connection:
        config.attributes["connection"] = connection
        command.downgrade(config, "0007")
    with migrated.begin() as db:
        db.execute(
            text("INSERT INTO projects (id, slug, name) VALUES (gen_random_uuid(), 'p', 'P')")
        )
        db.execute(
            text(
                "INSERT INTO findings (id, project_id, number, title, created_by) "
                "SELECT gen_random_uuid(), id, n, 'F', 'a@b.c' "
                "FROM projects, (VALUES (3), (7)) AS v(n)"
            )
        )
    with migrated.begin() as connection:
        config.attributes["connection"] = connection
        command.upgrade(config, "head")
    with migrated.connect() as db:
        assert db.scalar(text("SELECT last_finding_number FROM projects WHERE slug = 'p'")) == 7
