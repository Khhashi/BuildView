"""Checks whether the services the API depends on can be reached."""

import socket
from typing import Literal
from urllib.parse import urlsplit

from buildview_api.settings import Settings

#: "not_configured" is fine: the feature that needs the service is not set up yet.
CheckResult = Literal["ok", "unreachable", "not_configured"]

TIMEOUT_SECONDS = 2.0


def can_connect(host: str, port: int, timeout: float = TIMEOUT_SECONDS) -> bool:
    """True if a network connection to host:port opens within the timeout.
    It does not log in, so it never sends credentials."""
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except OSError:
        return False


def check_database(settings: Settings, connect=can_connect) -> CheckResult:
    if not settings.database_url:
        return "not_configured"
    url = urlsplit(settings.database_url)
    if not url.hostname:
        return "unreachable"
    return "ok" if connect(url.hostname, url.port or 5432) else "unreachable"


def check_storage(settings: Settings, connect=can_connect) -> CheckResult:
    if not (settings.r2_account_id and settings.r2_bucket):
        # Without R2, files go to a local folder or into the database.
        if settings.local_storage_dir:
            return "ok"
        return check_database(settings, connect)
    host = f"{settings.r2_account_id}.r2.cloudflarestorage.com"
    return "ok" if connect(host, 443) else "unreachable"


def run_checks(settings: Settings, connect=can_connect) -> dict[str, CheckResult]:
    return {
        "database": check_database(settings, connect),
        "storage": check_storage(settings, connect),
    }
