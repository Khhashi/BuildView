"""Signed links to model files. The bucket is private, so a link is the only way
in, and each link works for a few minutes only."""

import re
import uuid

from sqlalchemy.orm import Session

from buildview_api.access import Action, can
from buildview_api.storage import ModelStorage

#: How long a link works, in seconds.
LINK_SECONDS = 5 * 60

#: File types that may be uploaded, with the content type the upload must send.
UPLOAD_TYPES = {
    ".ifc": "application/x-step",
    ".glb": "model/gltf-binary",
    ".json": "application/json",
}

#: Prepared demo files (#77) that anyone may download, under demo/duplex/ in the bucket.
DEMO_PREFIX = "demo/duplex"
DEMO_FILES = {"model.glb", "clashes.json"}

_SAFE_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._ -]{0,199}$")


class NotAllowedError(Exception):
    """The person may not do this. Shown as 404, so it does not reveal what exists."""


def project_key(project_id: uuid.UUID, file_name: str) -> str:
    """Where a project's file is kept. Every key sits under the project's own folder,
    and the name cannot contain folders or "..", so a link never reaches another project."""
    if not _SAFE_NAME.match(file_name) or ".." in file_name:
        raise ValueError(f"Not a valid file name: {file_name!r}")
    return f"projects/{project_id}/{file_name}"


def download_link(
    session: Session, storage: ModelStorage, project_id: uuid.UUID, email: str, file_name: str
) -> str:
    if not can(session, project_id, email, Action.VIEW):
        raise NotAllowedError
    return storage.download_url(project_key(project_id, file_name), LINK_SECONDS)


def upload_link(
    session: Session, storage: ModelStorage, project_id: uuid.UUID, email: str, file_name: str
) -> tuple[str, str]:
    """Returns the link and the content type the upload must send."""
    if not can(session, project_id, email, Action.UPLOAD):
        raise NotAllowedError
    suffix = "." + file_name.rsplit(".", 1)[-1].lower() if "." in file_name else ""
    if suffix not in UPLOAD_TYPES:
        raise ValueError(f"Only {', '.join(sorted(UPLOAD_TYPES))} files can be uploaded.")
    content_type = UPLOAD_TYPES[suffix]
    url = storage.upload_url(project_key(project_id, file_name), content_type, LINK_SECONDS)
    return url, content_type


def demo_link(storage: ModelStorage, file_name: str) -> str:
    """A download link for one of the public demo files."""
    if file_name not in DEMO_FILES:
        raise NotAllowedError
    return storage.download_url(f"{DEMO_PREFIX}/{file_name}", LINK_SECONDS)
