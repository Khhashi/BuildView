"""FastAPI app. Start it with `uvicorn buildview_api.main:app --reload`."""

from fastapi import FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy.exc import DataError

from buildview_api import __version__
from buildview_api.ai_router import router as ai_router
from buildview_api.body_limit import BodyLimitMiddleware
from buildview_api.clashes_router import router as clashes_router
from buildview_api.demo_router import router as demo_router
from buildview_api.drawings_router import router as drawings_router
from buildview_api.health import CheckResult, run_checks
from buildview_api.models_router import router as models_router
from buildview_api.projects_router import router as projects_router
from buildview_api.settings import MissingSettingError, load_settings
from buildview_api.versions_router import checks_router, files_router
from buildview_api.versions_router import router as versions_router

settings = load_settings()

app = FastAPI(
    title="BuildView API",
    version=__version__,
    description="Reads IFC models and runs model checks for BuildView.",
)

# Added before CORS, so the web app can also read the answer when a file is too large.
app.add_middleware(BodyLimitMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["*"],
)


@app.exception_handler(MissingSettingError)
def missing_setting(_request: Request, error: MissingSettingError) -> JSONResponse:
    """A feature that is not set up on this server answers 503 and says what is missing."""
    return JSONResponse({"detail": str(error)}, status_code=status.HTTP_503_SERVICE_UNAVAILABLE)


@app.exception_handler(DataError)
def bad_data(_request: Request, _error: DataError) -> JSONResponse:
    """Input the database cannot store, e.g. a NUL character, is refused instead of
    failing with 500."""
    return JSONResponse(
        {"detail": "Some of the input cannot be stored."},
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
    )


app.include_router(models_router)
app.include_router(clashes_router)
app.include_router(demo_router)
app.include_router(projects_router)
app.include_router(versions_router)
app.include_router(files_router)
app.include_router(checks_router)
app.include_router(drawings_router)
app.include_router(ai_router)


class ServiceInfo(BaseModel):
    name: str
    version: str


class Health(BaseModel):
    #: "ok", or "degraded" when a configured service cannot be reached.
    status: str
    checks: dict[str, CheckResult]


@app.get("/", response_model=ServiceInfo)
def service_info() -> ServiceInfo:
    """Name and version of the service."""
    return ServiceInfo(name="BuildView API", version=__version__)


@app.get("/health", response_model=Health)
def health(response: Response) -> Health:
    """Says whether the API runs and can reach the database and file storage.

    Answers 503 if a configured service cannot be reached, so Render does not
    send traffic to a broken deploy. Services that are not set up yet are fine.
    """
    checks = run_checks(settings)
    if "unreachable" in checks.values():
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        return Health(status="degraded", checks=checks)
    return Health(status="ok", checks=checks)
