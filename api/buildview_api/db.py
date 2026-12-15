"""PostgreSQL connection (Neon in production). Tables are in models.py and are
created by Alembic migrations in migrations/, never by the app itself."""

from collections.abc import Iterator
from functools import cache

from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session, sessionmaker

from buildview_api.settings import load_settings, require


def sqlalchemy_url(url: str) -> str:
    """Neon and Render give `postgres://` or `postgresql://` addresses. SQLAlchemy
    needs to be told to use the psycopg 3 driver."""
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix) :]
    return url


def database_url() -> str:
    return sqlalchemy_url(require(load_settings().database_url, "DATABASE_URL"))


def make_engine(url: str) -> Engine:
    return create_engine(
        sqlalchemy_url(url),
        pool_pre_ping=True,
        # Neon's pooled connection runs PgBouncer, which cannot keep prepared
        # statements between transactions. Turn them off.
        connect_args={"prepare_threshold": None},
    )


@cache
def engine() -> Engine:
    """The app's engine, made on first use so the app starts without a database."""
    return make_engine(database_url())


def get_session() -> Iterator[Session]:
    """FastAPI dependency: one session per request, closed afterwards."""
    with sessionmaker(engine(), expire_on_commit=False)() as session:
        yield session
