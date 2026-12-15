"""FastAPI app. Start it with `uvicorn buildview_api.main:app --reload`."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from buildview_api import __version__
from buildview_api.clashes_router import router as clashes_router
from buildview_api.models_router import router as models_router
from buildview_api.settings import load_settings

settings = load_settings()

app = FastAPI(
    title="BuildView API",
    version=__version__,
    description="Reads IFC models and runs model checks for BuildView.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
app.include_router(models_router)
app.include_router(clashes_router)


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
