from fastapi.testclient import TestClient

from buildview_api import main
from buildview_api.health import check_database, check_storage, run_checks
from buildview_api.settings import load_settings


def always(result: bool):
    calls = []

    def connect(host: str, port: int) -> bool:
        calls.append((host, port))
        return result

    connect.calls = calls
    return connect


def test_services_that_are_not_set_up_are_reported_as_such():
    assert run_checks(load_settings({}), always(True)) == {
        "database": "not_configured",
        "storage": "not_configured",
    }


def test_database_host_and_port_come_from_the_url():
    connect = always(True)
    settings = load_settings({"DATABASE_URL": "postgresql://user:secret@db.example:6543/app"})

    assert check_database(settings, connect) == "ok"
    assert connect.calls == [("db.example", 6543)]


def test_database_uses_the_default_port():
    connect = always(False)
    settings = load_settings({"DATABASE_URL": "postgresql://db.example/app"})

    assert check_database(settings, connect) == "unreachable"
    assert connect.calls == [("db.example", 5432)]


def test_storage_uses_the_r2_endpoint_of_the_account():
    connect = always(True)
    settings = load_settings({"R2_ACCOUNT_ID": "abc123", "R2_BUCKET": "buildview"})

    assert check_storage(settings, connect) == "ok"
    assert connect.calls == [("abc123.r2.cloudflarestorage.com", 443)]


def test_health_is_ok_when_nothing_is_set_up():
    response = TestClient(main.app).get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_health_answers_503_when_a_configured_service_is_down(monkeypatch):
    monkeypatch.setattr(main, "run_checks", lambda _settings: {"database": "unreachable"})

    response = TestClient(main.app).get("/health")

    assert response.status_code == 503
    assert response.json() == {"status": "degraded", "checks": {"database": "unreachable"}}


def test_storage_without_r2_follows_the_folder_or_the_database():
    from buildview_api.health import check_storage
    from buildview_api.settings import load_settings

    always = lambda host, port: True  # noqa: E731
    never = lambda host, port: False  # noqa: E731
    db = {"DATABASE_URL": "postgresql://u@db.example/x"}
    assert check_storage(load_settings({}), always) == "not_configured"
    assert check_storage(load_settings({"LOCAL_STORAGE_DIR": "models"}), never) == "ok"
    assert check_storage(load_settings(db), always) == "ok"
    assert check_storage(load_settings(db), never) == "unreachable"
