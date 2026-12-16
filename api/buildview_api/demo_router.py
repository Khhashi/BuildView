"""Public, read-only links to the prepared demo files (#77, #78)."""

from functools import cache

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel

from buildview_api.links import LINK_SECONDS, NotAllowedError, demo_link
from buildview_api.settings import MissingSettingError, load_settings
from buildview_api.storage import ModelStorage, R2Storage

router = APIRouter(prefix="/demo", tags=["demo"])


class Link(BaseModel):
    url: str
    expires_in_s: int


@cache
def storage() -> ModelStorage:
    return R2Storage.from_settings(load_settings())


@router.get("/files/{file_name}", response_model=Link)
def demo_file_link(file_name: str) -> Link:
    """A signed link to a demo file (`model.glb` or `clashes.json`) that works for
    5 minutes. Other names give 404."""
    try:
        return Link(url=demo_link(storage(), file_name), expires_in_s=LINK_SECONDS)
    except NotAllowedError as error:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such demo file.") from error
    except MissingSettingError as error:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "File storage is not set up."
        ) from error
