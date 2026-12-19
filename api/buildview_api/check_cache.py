"""Keeping clash and comparison results, so each check runs once.

A result's key names the exact model versions (by id) and the settings, plus
RULES, which changes whenever the checking code changes what it returns. Versions
never change after upload, so a kept result is never out of date. Results go with
their project when it is deleted.
"""

import uuid
from collections.abc import Callable

from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from buildview_api.models import CheckResult

#: Change this when the clash or comparison code changes its results.
RULES = "1"


def clash_key(version_ids: list[uuid.UUID], tolerance_mm: float, exact: bool) -> str:
    versions = ",".join(sorted(str(v) for v in version_ids))
    return f"clashes:r{RULES}:{versions}:tol={tolerance_mm:g}:exact={int(exact)}"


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
    session.execute(
        insert(CheckResult)
        .values(project_id=project_id, key=key, result=result.model_dump(mode="json"))
        # Two people asking at once both compute; the first one to finish is kept.
        .on_conflict_do_nothing()
    )
    session.commit()
    return result
