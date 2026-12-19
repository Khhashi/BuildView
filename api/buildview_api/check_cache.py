"""Keeping clash and comparison results, so each check runs once.

A result's key names the exact model versions (by id) and the settings, plus
RULES, which changes whenever the checking code changes what it returns. Versions
never change after upload, so a kept result is never out of date. Results go with
their project when it is deleted.
"""

import hashlib
import uuid
from collections.abc import Callable

from pydantic import BaseModel
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from buildview_api.models import CheckResult

#: Change this when the clash or comparison code changes its results.
RULES = "1"

#: Results kept per project. Older ones are for versions or settings nobody is
#: likely to ask for again, and are worked out again if they are.
KEEP_PER_PROJECT = 20


def clash_key(version_ids: list[uuid.UUID], tolerance_mm: float, exact: bool) -> str:
    # A digest keeps the key short however many systems a project has, and
    # repr() keeps every digit of the tolerance.
    versions = ",".join(sorted(str(v) for v in version_ids))
    digest = hashlib.sha256(versions.encode()).hexdigest()
    return f"clashes:r{RULES}:{digest}:tol={tolerance_mm!r}:exact={int(exact)}"


def changes_key(old_id: uuid.UUID, new_id: uuid.UUID) -> str:
    return f"changes:r{RULES}:{old_id}:{new_id}"


def cached[Result: BaseModel](
    session: Session,
    project_id: uuid.UUID,
    key: str,
    model: type[Result],
    compute: Callable[[], Result],
) -> Result:
    """The kept result for this key, or computes, keeps and returns it."""
    row = session.scalar(
        select(CheckResult.result).where(
            CheckResult.project_id == project_id, CheckResult.key == key
        )
    )
    if row is not None:
        return model.model_validate(row)
    result = compute()
    try:
        session.execute(
            insert(CheckResult)
            .values(project_id=project_id, key=key, result=result.model_dump(mode="json"))
            # Two people asking at once both compute; the first one to finish is kept.
            .on_conflict_do_nothing()
        )
        newest = (
            select(CheckResult.key)
            .where(CheckResult.project_id == project_id)
            .order_by(CheckResult.created_at.desc())
            .limit(KEEP_PER_PROJECT)
        )
        session.execute(
            delete(CheckResult).where(
                CheckResult.project_id == project_id, CheckResult.key.not_in(newest)
            )
        )
        session.commit()
    except IntegrityError:
        # The project was deleted while the check ran. The result is still
        # correct for this request; there is just nothing to keep it with.
        session.rollback()
    return result
