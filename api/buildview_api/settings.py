"""Settings from environment variables. Names and uses are in /.env.example."""

import os
from dataclasses import dataclass


class MissingSettingError(RuntimeError):
    """A feature needs a setting that is not set."""


@dataclass(frozen=True)
class Settings:
    #: Web addresses that may call the API from a browser.
    allowed_origins: list[str]
    database_url: str | None
    r2_account_id: str | None
    r2_access_key_id: str | None
    r2_secret_access_key: str | None
    r2_bucket: str | None
    anthropic_api_key: str | None
    #: Google AI Studio key for Gemini, used when there is no Anthropic key.
    gemini_api_key: str | None = None
    #: Model name for the AI assistant; each provider has a default.
    ai_model: str | None = None
    #: Address of the web app. Sign-in tokens are checked with its public keys.
    web_app_url: str | None = None
    #: Folder for model files when R2 is not set up. Local work only.
    local_storage_dir: str | None = None
    #: Address of this API, for links to local files.
    public_api_url: str = "http://localhost:8000"


def load_settings(env: dict[str, str] | None = None) -> Settings:
    """Reads the settings. Empty values count as not set."""
    env = dict(os.environ) if env is None else env

    def get(name: str) -> str | None:
        value = env.get(name, "").strip()
        return value or None

    origins = get("ALLOWED_ORIGINS") or "http://localhost:3000"
    return Settings(
        allowed_origins=[origin.strip() for origin in origins.split(",") if origin.strip()],
        database_url=get("DATABASE_URL"),
        r2_account_id=get("R2_ACCOUNT_ID"),
        r2_access_key_id=get("R2_ACCESS_KEY_ID"),
        r2_secret_access_key=get("R2_SECRET_ACCESS_KEY"),
        r2_bucket=get("R2_BUCKET"),
        anthropic_api_key=get("ANTHROPIC_API_KEY"),
        gemini_api_key=get("GEMINI_API_KEY"),
        ai_model=get("AI_MODEL"),
        web_app_url=get("WEB_APP_URL"),
        local_storage_dir=get("LOCAL_STORAGE_DIR"),
        # Render sets RENDER_EXTERNAL_URL to the service's own address.
        public_api_url=get("PUBLIC_API_URL")
        or get("RENDER_EXTERNAL_URL")
        or "http://localhost:8000",
    )


def require(value: str | None, name: str) -> str:
    """Returns a setting a feature cannot work without, or explains what is missing."""
    if value is None:
        raise MissingSettingError(
            f"The setting {name} is not set. Add it to your .env file or to the "
            "environment settings on Render. See .env.example."
        )
    return value
