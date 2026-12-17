"""Talking to an AI model, with tool calls. Two providers are supported:

- Claude (Anthropic), with ANTHROPIC_API_KEY.
- Gemini (Google), with GEMINI_API_KEY. Google AI Studio has a free tier.

Both get the same neutral conversation (see Turn) and give back a Reply, so the
rest of the code does not care which one answers. AI_MODEL picks the model.
"""

import json
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from typing import Any, Protocol

from buildview_api.settings import MissingSettingError, Settings

TIMEOUT_SECONDS = 60
MAX_OUTPUT_TOKENS = 1500
DEFAULT_MODELS = {"anthropic": "claude-sonnet-5-5", "gemini": "gemini-flash-latest"}


@dataclass
class ToolCall:
    id: str
    name: str
    input: dict[str, Any]


@dataclass
class Turn:
    """One step of the conversation: a question, an AI reply or tool results."""

    role: str  # "user", "assistant" or "tool"
    text: str = ""
    tool_calls: list[ToolCall] = field(default_factory=list)
    #: For role "tool": (call, JSON result) pairs.
    results: list[tuple[ToolCall, str]] = field(default_factory=list)


@dataclass
class Reply:
    text: str
    tool_calls: list[ToolCall]


class ProviderError(Exception):
    """The AI service could not be reached or refused the request."""


class Provider(Protocol):
    name: str

    def reply(self, system: str, turns: list[Turn], tools: list) -> Reply: ...


def _post(url: str, headers: dict[str, str], body: dict) -> dict:
    if not url.startswith("https://"):
        raise ProviderError("Only https addresses are allowed.")
    request = urllib.request.Request(  # noqa: S310 - https only, checked above
        url,
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", **headers},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:  # noqa: S310
            return json.loads(response.read())
    except urllib.error.HTTPError as error:
        detail = error.read()[:300].decode(errors="replace")
        raise ProviderError(f"The AI service answered {error.code}: {detail}") from error
    except (urllib.error.URLError, TimeoutError) as error:
        raise ProviderError("The AI service could not be reached.") from error


class AnthropicProvider:
    name = "anthropic"
    url = "https://api.anthropic.com/v1/messages"

    def __init__(self, api_key: str, model: str) -> None:
        self.api_key = api_key
        self.model = model

    def messages(self, turns: list[Turn]) -> list[dict]:
        out = []
        for turn in turns:
            if turn.role == "user":
                out.append({"role": "user", "content": turn.text})
            elif turn.role == "assistant":
                content: list[dict] = [{"type": "text", "text": turn.text}] if turn.text else []
                content += [
                    {"type": "tool_use", "id": c.id, "name": c.name, "input": c.input}
                    for c in turn.tool_calls
                ]
                out.append({"role": "assistant", "content": content})
            else:
                out.append(
                    {
                        "role": "user",
                        "content": [
                            {"type": "tool_result", "tool_use_id": call.id, "content": result}
                            for call, result in turn.results
                        ],
                    }
                )
        return out

    def reply(self, system: str, turns: list[Turn], tools: list) -> Reply:
        body = {
            "model": self.model,
            "max_tokens": MAX_OUTPUT_TOKENS,
            "system": system,
            "messages": self.messages(turns),
            "tools": [
                {"name": t.name, "description": t.description, "input_schema": t.parameters}
                for t in tools
            ],
        }
        data = _post(self.url, {"x-api-key": self.api_key, "anthropic-version": "2023-06-01"}, body)
        text = "".join(b.get("text", "") for b in data.get("content", []) if b["type"] == "text")
        calls = [
            ToolCall(b["id"], b["name"], b.get("input") or {})
            for b in data.get("content", [])
            if b["type"] == "tool_use"
        ]
        return Reply(text, calls)


class GeminiProvider:
    name = "gemini"

    def __init__(self, api_key: str, model: str) -> None:
        self.api_key = api_key
        self.model = model

    @property
    def url(self) -> str:
        return (
            f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent"
        )

    def contents(self, turns: list[Turn]) -> list[dict]:
        out = []
        for turn in turns:
            if turn.role == "user":
                out.append({"role": "user", "parts": [{"text": turn.text}]})
            elif turn.role == "assistant":
                parts: list[dict] = [{"text": turn.text}] if turn.text else []
                parts += [
                    {"functionCall": {"name": c.name, "args": c.input}} for c in turn.tool_calls
                ]
                out.append({"role": "model", "parts": parts})
            else:
                out.append(
                    {
                        "role": "user",
                        "parts": [
                            {
                                "functionResponse": {
                                    "name": call.name,
                                    "response": {"result": json.loads(result)},
                                }
                            }
                            for call, result in turn.results
                        ],
                    }
                )
        return out

    @staticmethod
    def declaration(tool) -> dict:
        declaration = {"name": tool.name, "description": tool.description}
        # Gemini refuses an object schema without properties.
        if tool.parameters.get("properties"):
            declaration["parameters"] = tool.parameters
        return declaration

    def reply(self, system: str, turns: list[Turn], tools: list) -> Reply:
        body = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": self.contents(turns),
            "tools": [{"functionDeclarations": [self.declaration(t) for t in tools]}],
            "generationConfig": {"maxOutputTokens": MAX_OUTPUT_TOKENS},
        }
        data = _post(self.url, {"x-goog-api-key": self.api_key}, body)
        candidates = data.get("candidates") or []
        if not candidates:
            raise ProviderError("The AI service gave no answer.")
        parts = candidates[0].get("content", {}).get("parts", [])
        text = "".join(p.get("text", "") for p in parts if "text" in p)
        calls = [
            ToolCall(f"call-{i}", p["functionCall"]["name"], p["functionCall"].get("args") or {})
            for i, p in enumerate(parts)
            if "functionCall" in p
        ]
        return Reply(text, calls)


def provider_from(settings: Settings) -> Provider:
    """Claude when its key is set, otherwise Gemini. 503 names both keys if neither is."""
    if settings.anthropic_api_key:
        model = settings.ai_model or DEFAULT_MODELS["anthropic"]
        return AnthropicProvider(settings.anthropic_api_key, model)
    if settings.gemini_api_key:
        model = settings.ai_model or DEFAULT_MODELS["gemini"]
        return GeminiProvider(settings.gemini_api_key, model)
    raise MissingSettingError(
        "The AI assistant is not set up. Set GEMINI_API_KEY (free tier) or ANTHROPIC_API_KEY."
    )
