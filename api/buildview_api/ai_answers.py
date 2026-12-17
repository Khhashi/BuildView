"""Running a question through the AI with the project's tools, and checking the
answer before anyone sees it.

Rules for every answer:
- Facts must cite evidence ids in square brackets, e.g. [finding:3]. Only ids the
  tools returned during this question count; anything else is removed and listed
  as unsupported, so the AI cannot point at objects or findings it made up.
- Sentences that state something without any citation are listed as unsupported,
  so the web app can mark them.
- Every answer is a draft: a qualified person must check engineering advice
  before anyone acts on it.
"""

import json
import re
from dataclasses import dataclass, field

from buildview_api.ai_providers import Provider, Turn
from buildview_api.ai_tools import Evidence, ProjectTools, ToolError

MAX_ROUNDS = 6
CITATION = re.compile(r"\[((?:finding|object):[^\[\]\s]{1,160})\]")
REVIEW_NOTICE = (
    "AI draft. It may be wrong. A qualified engineer must check any design or "
    "construction advice before anyone acts on it."
)

RULES = """You help construction teams understand problems found in their
building models (IFC). You can only read this one project, through the tools.

Rules:
- Use the tools to look things up. Never guess model data.
- After every sentence that states a fact from the model, cite the evidence id it
  comes from in square brackets, exactly as the tool gave it, e.g. [finding:3] or
  [object:HVAC:2O2Fr$t4X7Zf8NOew3FLOH]. Do not invent ids.
- If the tools do not have the answer, say so plainly.
- You may suggest what to check or who should decide, but do not present design
  changes as decided. A qualified engineer makes those decisions.
"""

SYSTEM_PROMPT = (
    RULES
    + """- Answer in the language of the question, in short plain sentences, at most about
  200 words. No headings."""
)

REPORT_PROMPT = (
    RULES
    + """- Write in the language asked for. Start with two or three sentences on the
  overall situation, then one short paragraph per finding: what it is, where, and
  what the team should check next. At most about 400 words. No headings."""
)


@dataclass
class CheckedAnswer:
    text: str
    evidence: list[Evidence]
    #: Sentences without a citation, and citations that were removed.
    unsupported: list[str] = field(default_factory=list)
    review_notice: str = REVIEW_NOTICE
    tool_calls: int = 0


def _sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+|\n+", text)
    return [p.strip() for p in parts if p.strip()]


def _states_something(sentence: str) -> bool:
    """Questions, very short lines and plain "I could not find" lines need no source."""
    lowered = sentence.lower()
    if sentence.endswith("?") or len(sentence.split()) < 5:
        return False
    hedges = (
        "no ",
        "not ",
        "could not",
        "cannot",
        "can't",
        "there is no",
        "i do not",
        "i don't",
        "i could not",
        "i cannot",
        "i can't",
        "i did not",
    )
    return not lowered.startswith(hedges)


def check_answer(text: str, seen: dict[str, Evidence]) -> CheckedAnswer:
    """Keeps citations the tools gave, removes the others, and lists every
    sentence that states something without one."""
    unsupported: list[str] = []
    cited: dict[str, Evidence] = {}

    def keep_known(match: re.Match) -> str:
        evidence_id = match.group(1)
        if evidence_id in seen:
            cited[evidence_id] = seen[evidence_id]
            return match.group(0)
        unsupported.append(f"Removed a reference the tools never returned: {evidence_id}")
        return ""

    cleaned = CITATION.sub(keep_known, text)
    cleaned = re.sub(r"[ \t]+([.,;:!?])", r"\1", cleaned)
    cleaned = re.sub(r"[ \t]{2,}", " ", cleaned).strip()
    for sentence in _sentences(cleaned):
        if not CITATION.search(sentence) and _states_something(sentence):
            unsupported.append(sentence)
    return CheckedAnswer(cleaned, list(cited.values()), unsupported)


def ask(
    provider: Provider, tools: ProjectTools, question: str, system: str = SYSTEM_PROMPT
) -> CheckedAnswer:
    """Lets the AI call the project's tools until it answers, then checks it."""
    available = {tool.name: tool for tool in tools.tools()}
    seen: dict[str, Evidence] = {}
    turns = [Turn("user", question)]
    calls = 0
    for _ in range(MAX_ROUNDS):
        reply = provider.reply(system, turns, list(available.values()))
        turns.append(Turn("assistant", reply.text, reply.tool_calls))
        if not reply.tool_calls:
            answer = check_answer(reply.text, seen)
            answer.tool_calls = calls
            return answer
        results = []
        for call in reply.tool_calls:
            calls += 1
            tool = available.get(call.name)
            try:
                if tool is None:
                    raise ToolError(f"There is no tool called {call.name}.")
                result = tool.run(**call.input)
                seen.update({item.id: item for item in result.evidence})
                output = {"result": result.data}
            except (ToolError, TypeError, ValueError) as error:
                # Bad input from the AI goes back to it, not to the person asking.
                output = {"error": str(error) or "The tool could not run with that input."}
            results.append((call, json.dumps(output, default=str)[:20_000]))
        turns.append(Turn("tool", results=results))
    answer = check_answer("I could not finish looking this up. Try a narrower question.", seen)
    answer.tool_calls = calls
    return answer
