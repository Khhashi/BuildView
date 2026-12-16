import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from fastapi import FastAPI
from fastapi.testclient import TestClient

from buildview_api.auth import (
    CurrentUser,
    InvalidTokenError,
    KeySource,
    get_issuer,
    get_keys,
    verify_token,
)

ISSUER = "https://web.example"


class FixedKey(KeySource):
    def __init__(self, public_key):
        self.public_key = public_key

    def key_for(self, token: str):
        return self.public_key


PRIVATE = Ed25519PrivateKey.generate()
KEYS = FixedKey(PRIVATE.public_key())


def make_token(private=PRIVATE, **changes) -> str:
    now = int(time.time())
    claims = {
        "sub": "user-1",
        "iss": ISSUER,
        "aud": "buildview-api",
        "iat": now,
        "exp": now + 900,
        "email": "Kari@Example.com",
        "email_verified": True,
        "name": "Kari",
    }
    claims.update(changes)
    claims = {key: value for key, value in claims.items() if value is not None}
    return jwt.encode(claims, private, algorithm="EdDSA")


def test_accepts_a_valid_token_and_normalizes_the_email():
    user = verify_token(make_token(), KEYS, ISSUER)

    assert user.id == "user-1"
    assert user.email == "kari@example.com"
    assert user.name == "Kari"


@pytest.mark.parametrize(
    "changes",
    [
        {"exp": int(time.time()) - 120},
        {"aud": "another-app"},
        {"iss": "https://evil.example"},
        {"email": None},
        {"email": "not-an-address"},
        {"email_verified": False},
        {"email_verified": None},
        {"sub": None},
    ],
)
def test_refuses_tokens_that_are_expired_or_incomplete(changes):
    with pytest.raises(InvalidTokenError):
        verify_token(make_token(**changes), KEYS, ISSUER)


def test_refuses_a_token_signed_with_another_key():
    other = Ed25519PrivateKey.generate()
    with pytest.raises(InvalidTokenError):
        verify_token(make_token(private=other), KEYS, ISSUER)


def test_refuses_an_unsigned_token():
    unsigned = jwt.encode({"sub": "x"}, key=None, algorithm="none")
    with pytest.raises(InvalidTokenError):
        verify_token(unsigned, KEYS, ISSUER)


def test_refuses_a_token_signed_with_a_shared_secret():
    hs = jwt.encode({"sub": "x", "aud": "buildview-api", "iss": ISSUER}, "s" * 32, "HS256")
    with pytest.raises(InvalidTokenError):
        verify_token(hs, KEYS, ISSUER)


@pytest.fixture
def client():
    app = FastAPI()

    @app.get("/me")
    def me(user: CurrentUser) -> dict:
        return {"email": user.email}

    app.dependency_overrides[get_keys] = lambda: KEYS
    app.dependency_overrides[get_issuer] = lambda: ISSUER
    return TestClient(app)


def test_endpoint_knows_who_is_calling(client):
    response = client.get("/me", headers={"Authorization": f"Bearer {make_token()}"})

    assert response.status_code == 200
    assert response.json() == {"email": "kari@example.com"}


def test_endpoint_asks_to_sign_in_without_a_token(client):
    response = client.get("/me")

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"


def test_endpoint_refuses_a_bad_token(client):
    response = client.get("/me", headers={"Authorization": "Bearer abc.def.ghi"})

    assert response.status_code == 401
    assert "invalid_token" in response.headers["www-authenticate"]
