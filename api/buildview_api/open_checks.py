"""Runs the checks anyone may use without signing in (/models and /clashes).

Reading a model takes a lot of CPU and memory. Only a few of these run at a time,
and they run in a worker thread, so they cannot stop the API for teams."""

import threading
from collections.abc import Callable

from fastapi import HTTPException, status
from fastapi.concurrency import run_in_threadpool

MAX_AT_ONCE = 2
_slots = threading.BoundedSemaphore(MAX_AT_ONCE)


async def run_open_check[T](check: Callable[[], T]) -> T:
    """The check's result, or 503 when too many are already running."""

    def run() -> T:
        # Taken and given back in the thread, so a client that hangs up cannot
        # free the slot while its check is still running.
        if not _slots.acquire(blocking=False):
            raise HTTPException(
                status.HTTP_503_SERVICE_UNAVAILABLE,
                "Too many checks are running. Try again in a minute.",
                headers={"Retry-After": "60"},
            )
        try:
            return check()
        finally:
            _slots.release()

    return await run_in_threadpool(run)
