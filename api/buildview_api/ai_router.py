"""The AI assistant's endpoints. It answers questions about one project using
only the read-only tools in ai_tools.py, and every answer is checked for
evidence (ai_answers.py) and marked as a draft for a qualified person to check."""

import time
from collections import defaultdict, deque
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from buildview_api.access import Action
from buildview_api.ai_answers import REPORT_PROMPT, REVIEW_NOTICE, ask
from buildview_api.ai_providers import Provider, ProviderError, provider_from
from buildview_api.ai_tools import ProjectTools
from buildview_api.auth import CurrentUser
from buildview_api.settings import MissingSettingError, load_settings
from buildview_api.versions_router import DbSession, Storage, _project

router = APIRouter(prefix="/projects/{slug}/ai", tags=["ai"])

#: Questions one person may ask per hour, so a free AI quota lasts.
QUESTIONS_PER_HOUR = 20
_asked: dict[str, deque[float]] = defaultdict(deque)


def get_provider() -> Provider:
    """FastAPI dependency for the AI provider, so tests can use a fake one."""
    return provider_from(load_settings())


def _within_limit(email: str, now: float | None = None) -> bool:
    now = time.monotonic() if now is None else now
    times = _asked[email]
    while times and now - times[0] > 3600:
        times.popleft()
    if len(times) >= QUESTIONS_PER_HOUR:
        return False
    times.append(now)
    return True


class StatusOut(BaseModel):
    enabled: bool
    provider: str | None
    review_notice: str = REVIEW_NOTICE


class QuestionIn(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    #: Ask about this finding.
    finding: int | None = Field(default=None, ge=1)


class ReportIn(BaseModel):
    #: The findings to cover, by number.
    findings: list[int] = Field(min_length=1, max_length=20)
    #: Language to write in, e.g. "Norwegian". English if left out.
    language: str = Field(default="English", min_length=2, max_length=30, pattern=r"^[\w ]+$")


class EvidenceOut(BaseModel):
    id: str
    label: str
    kind: str
    finding: int | None = None
    system: str | None = None
    guid: str | None = None


class AnswerOut(BaseModel):
    answer: str
    evidence: list[EvidenceOut]
    unsupported: list[str]
    review_notice: str
    provider: str


@router.get("", response_model=StatusOut)
def ai_status(slug: str, user: CurrentUser, session: DbSession) -> StatusOut:
    """Whether the assistant is set up on this server."""
    _project(session, slug, user.email, Action.VIEW)
    try:
        return StatusOut(enabled=True, provider=provider_from(load_settings()).name)
    except MissingSettingError:
        return StatusOut(enabled=False, provider=None)


def _answer(
    provider: Provider, session, project, storage, question: str, system: str | None = None
) -> AnswerOut:
    tools = ProjectTools(session, project.id, storage)
    try:
        answer = (
            ask(provider, tools, question, system) if system else ask(provider, tools, question)
        )
    except ProviderError as error:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY, "The AI service did not answer. Try again in a minute."
        ) from error
    finally:
        tools.close()
    return AnswerOut(
        answer=answer.text,
        evidence=[EvidenceOut(**vars(e)) for e in answer.evidence],
        unsupported=answer.unsupported,
        review_notice=answer.review_notice,
        provider=provider.name,
    )


def _check_limit(email: str) -> None:
    if not _within_limit(email):
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"You can ask {QUESTIONS_PER_HOUR} questions an hour. Try again later.",
        )


@router.post("/ask", response_model=AnswerOut)
def ask_question(
    slug: str,
    body: QuestionIn,
    user: CurrentUser,
    session: DbSession,
    storage: Storage,
    provider: Annotated[Provider, Depends(get_provider)],
) -> AnswerOut:
    """Answers a question about the project. Members only; viewers may ask."""
    project = _project(session, slug, user.email, Action.VIEW)
    _check_limit(user.email)
    question = body.question.strip()
    if body.finding is not None:
        question = f"About finding {body.finding}: {question}"
    return _answer(provider, session, project, storage, question)


@router.post("/report", response_model=AnswerOut)
def draft_report(
    slug: str,
    body: ReportIn,
    user: CurrentUser,
    session: DbSession,
    storage: Storage,
    provider: Annotated[Provider, Depends(get_provider)],
) -> AnswerOut:
    """A draft report text for the chosen findings, citing each one. It counts as
    one question. The team must check and edit it before sending it on."""
    project = _project(session, slug, user.email, Action.VIEW)
    _check_limit(user.email)
    numbers = ", ".join(str(n) for n in sorted(set(body.findings)))
    request = (
        f"Write a report draft in {body.language} about findings {numbers}. "
        "Look each one up with get_finding first."
    )
    return _answer(provider, session, project, storage, request, REPORT_PROMPT)
