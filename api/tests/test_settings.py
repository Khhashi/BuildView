import pytest
from fastapi.testclient import TestClient

from buildview_api.main import app
from buildview_api.settings import MissingSettingError, load_settings, require


def test_defaults_allow_the_local_web_app():
    settings = load_settings({})

    assert settings.allowed_origins == ["http://localhost:3000"]
    assert settings.database_url is None


def test_reads_a_list_of_origins_and_treats_empty_values_as_missing():
    settings = load_settings(
        {
            "ALLOWED_ORIGINS": "https://buildview.example, http://localhost:3000",
            "DATABASE_URL": "  ",
            "R2_BUCKET": "buildview-demo",
        }
    )

    assert settings.allowed_origins == ["https://buildview.example", "http://localhost:3000"]
    assert settings.database_url is None
    assert settings.r2_bucket == "buildview-demo"


def test_require_explains_which_setting_is_missing():
    with pytest.raises(MissingSettingError, match="DATABASE_URL is not set"):
        require(None, "DATABASE_URL")

    assert require("postgres://x", "DATABASE_URL") == "postgres://x"


def test_the_local_web_app_may_call_the_api():
    response = TestClient(app).get("/health", headers={"Origin": "http://localhost:3000"})

    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"


def test_other_sites_may_not_call_the_api():
    response = TestClient(app).get("/health", headers={"Origin": "https://evil.example"})

    assert "access-control-allow-origin" not in response.headers


@pytest.mark.parametrize("method", ["GET", "POST", "PUT", "PATCH", "DELETE"])
def test_the_web_app_may_use_every_method_the_projects_endpoints_need(method):
    response = TestClient(app).options(
        "/projects/house/members",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": method,
            "Access-Control-Request-Headers": "authorization, content-type",
        },
    )

    assert response.status_code == 200
