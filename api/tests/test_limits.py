"""Limits that hold before sign-in: how big a request may be, and how many open
checks may run at the same time."""

import pytest
from fastapi.testclient import TestClient

from buildview_api import body_limit, open_checks
from buildview_api.main import app

client = TestClient(app)


@pytest.fixture
def small_limits(monkeypatch):
    monkeypatch.setattr(body_limit, "max_body_bytes", lambda _path: 2000)


UPLOADS = ["/models/summary", "/models/compare", "/clashes/boxes", "/projects/x/models"]


@pytest.mark.parametrize("path", UPLOADS)
def test_a_declared_size_over_the_limit_is_refused(small_limits, path):
    response = client.post(path, files={"file": ("a.ifc", b"x" * 5000)})

    assert response.status_code == 413


@pytest.mark.parametrize("path", UPLOADS)
def test_a_body_without_a_size_is_stopped_while_it_arrives(small_limits, path):
    def endless():
        yield b'--b\r\nContent-Disposition: form-data; name="file"; filename="a.ifc"\r\n\r\n'
        for _ in range(1000):
            yield b"x" * 1000

    response = client.post(
        path, content=endless(), headers={"Content-Type": "multipart/form-data; boundary=b"}
    )

    assert response.status_code == 413


def test_each_address_has_room_for_its_own_files():
    mb = 1024 * 1024

    assert body_limit.max_body_bytes("/clashes/boxes") == 1001 * mb
    assert body_limit.max_body_bytes("/models/compare") == 401 * mb
    assert body_limit.max_body_bytes("/models/summary") == 201 * mb
    assert body_limit.max_body_bytes("/projects/house/models") == 201 * mb
    assert body_limit.max_body_bytes("/projects/house/drawings") == 51 * mb
    assert body_limit.max_body_bytes("/projects/house/findings") == mb


def test_open_checks_wait_their_turn(ifc_path):
    def summary():
        return client.post("/models/summary", files={"file": ("a.ifc", ifc_path.read_bytes())})

    for _ in range(open_checks.MAX_AT_ONCE):
        assert open_checks._slots.acquire(blocking=False)
    try:
        busy = summary()
    finally:
        for _ in range(open_checks.MAX_AT_ONCE):
            open_checks._slots.release()

    assert busy.status_code == 503
    assert busy.headers["retry-after"] == "60"
    assert summary().status_code == 200
