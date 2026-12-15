"""FastAPI app. Start it with `uvicorn buildview_api.main:app --reload`."""

from fastapi import FastAPI
from pydantic import BaseModel

from buildview_api import __version__
from buildview_api.models_router import router as models_router

app = FastAPI(
    title="BuildView API",
    version=__version__,
    description="Reads IFC models and runs model checks for BuildView.",
)

app.include_router(models_router)


class ServiceInfo(BaseModel):
    name: str
    version: str


class Health(BaseModel):
    status: str


@app.get("/", response_model=ServiceInfo)
def service_info() -> ServiceInfo:
    """Name and version of the service."""
    return ServiceInfo(name="BuildView API", version=__version__)


@app.get("/health", response_model=Health)
def health() -> Health:
    """Says that the service is running. Database and storage checks come with #76."""
    return Health(status="ok")
