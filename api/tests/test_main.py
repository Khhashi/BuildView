from fastapi.testclient import TestClient

from buildview_api import __version__
from buildview_api.main import app

client = TestClient(app)


def test_service_info_names_the_service_and_version():
    response = client.get("/")

    assert response.status_code == 200
    assert response.json() == {"name": "BuildView API", "version": __version__}


def test_health_says_ok():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_openapi_docs_are_available():
    response = client.get("/openapi.json")

    assert response.status_code == 200
    assert response.json()["info"]["title"] == "BuildView API"
