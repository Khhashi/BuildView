"""Who is calling. The web app signs a short token for each signed-in person
(Better Auth's jwt plugin). The API checks it with the web app's public keys,
so it never needs the sign-in secret.

The token must:
- be signed with one of the keys at <WEB_APP_URL>/api/auth/jwks (EdDSA),
- be issued by WEB_APP_URL for the audience "buildview-api",
- not be expired,
- carry an email address the sign-in provider has verified. Project members are
  found by email, so an unverified address could be used to pose as someone else.
"""

from dataclasses import dataclass
from functools import cache
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from buildview_api.access import normalize_email
from buildview_api.settings import load_settings, require

AUDIENCE = "buildview-api"
ALGORITHMS = ["EdDSA"]
#: Allowed clock difference between the web app and the API, in seconds.
LEEWAY = 30


@dataclass(frozen=True)
class User:
    id: str
    email: str
    name: str


class InvalidTokenError(Exception):
    """The token is missing something, is expired, or is not signed by the web app."""


class KeySource:
    """Finds the public key for a token. Tests give their own keys."""

    def key_for(self, token: str) -> object:
        raise NotImplementedError


class JwksKeys(KeySource):
    """Public keys fetched from the web app and kept for 10 minutes."""

    def __init__(self, jwks_url: str) -> None:
        self._client = jwt.PyJWKClient(jwks_url, cache_keys=True, lifespan=600, timeout=10)

    def key_for(self, token: str) -> object:
        try:
            return self._client.get_signing_key_from_jwt(token).key
        except jwt.PyJWKClientError as error:
            raise InvalidTokenError(f"No matching signing key: {error}") from error


def verify_token(token: str, keys: KeySource, issuer: str) -> User:
    """The person the token is for. Raises InvalidTokenError if it is not valid."""
    try:
        claims = jwt.decode(
            token,
            key=keys.key_for(token),
            algorithms=ALGORITHMS,
            audience=AUDIENCE,
            issuer=issuer,
            leeway=LEEWAY,
            options={"require": ["exp", "iat", "sub", "iss", "aud"]},
        )
    except jwt.PyJWTError as error:
        raise InvalidTokenError(str(error)) from error

    email = claims.get("email")
    if not isinstance(email, str) or "@" not in email:
        raise InvalidTokenError("The token has no email address.")
    if claims.get("email_verified") is not True:
        raise InvalidTokenError("The sign-in provider has not verified this email address.")
    name = claims.get("name")
    return User(
        id=str(claims["sub"]),
        email=normalize_email(email),
        name=name if isinstance(name, str) else "",
    )


def web_app_url() -> str:
    return require(load_settings().web_app_url, "WEB_APP_URL").rstrip("/")


@cache
def default_keys() -> KeySource:
    return JwksKeys(f"{web_app_url()}/api/auth/jwks")


def get_keys() -> KeySource:
    """FastAPI dependency for the key source, so tests can replace it."""
    return default_keys()


def get_issuer() -> str:
    """FastAPI dependency for the expected issuer, so tests can replace it."""
    return web_app_url()


bearer = HTTPBearer(auto_error=False)


def current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
    keys: Annotated[KeySource, Depends(get_keys)],
    issuer: Annotated[str, Depends(get_issuer)],
) -> User:
    """FastAPI dependency: the signed-in person, or 401."""
    if credentials is None:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "Sign in to do this.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        return verify_token(credentials.credentials, keys, issuer)
    except InvalidTokenError as error:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "Your sign-in has expired or is not valid. Sign in again.",
            headers={"WWW-Authenticate": 'Bearer error="invalid_token"'},
        ) from error


CurrentUser = Annotated[User, Depends(current_user)]
