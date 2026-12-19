import uuid

from pydantic import BaseModel
from sqlalchemy.exc import IntegrityError

from buildview_api.check_cache import cached, clash_key


def test_clash_key_stays_short_for_many_systems():
    versions = [uuid.uuid4() for _ in range(40)]
    assert len(clash_key(versions, 10.0, exact=False)) < 120


def test_clash_key_keeps_the_order_of_versions_out_and_every_digit_in():
    a, b = uuid.uuid4(), uuid.uuid4()
    assert clash_key([a, b], 10.0, False) == clash_key([b, a], 10.0, False)
    assert clash_key([a], 10.000001, False) != clash_key([a], 10.000002, False)
    assert clash_key([a], 10.0, False) != clash_key([a], 10.0, True)


class Report(BaseModel):
    clashes: int


class DeletedProjectSession:
    """Finds nothing kept, and fails to keep the result, like a project deleted
    while its check ran."""

    rolled_back = False

    def scalar(self, _statement):
        return None

    def execute(self, _statement):  # the insert
        raise IntegrityError("INSERT", {}, Exception("foreign key"))

    def commit(self):
        raise AssertionError("nothing to commit")

    def rollback(self):
        self.rolled_back = True


def test_a_deleted_project_still_gets_its_result():
    session = DeletedProjectSession()
    result = cached(session, uuid.uuid4(), "key", Report, lambda: Report(clashes=2))  # type: ignore[arg-type]
    assert result == Report(clashes=2)
    assert session.rolled_back
