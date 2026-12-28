"""Who is asking: checks the token that Supabase gave the browser."""

import json
import os
import threading
import time
from dataclasses import dataclass
from typing import Annotated
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import urlopen

import jwt
from fastapi import Depends, Request

# Only signatures made with a private key. The token names its own type, so it must never choose another.
_SIGNATURES = ["ES256", "RS256"]
_CLOCK_DIFFERENCE = 30  # seconds between this computer's clock and Supabase's
_WAIT_FOR_NEW_KEYS = 60  # seconds, so that made-up keys can't make us ask Supabase again and again
_WAIT_AFTER_FAILURE = 5
_KEYS_LAST = 3600
_LONGEST_WAIT = 5


@dataclass(frozen=True)
class Person:
    id: str
    email: str


class NotSignedIn(Exception):
    """The token is missing or can't be trusted."""


class KeysUnavailable(Exception):
    """Supabase's public keys can't be fetched, so no token can be checked."""


def supabase_url() -> str:
    url = (os.environ.get("SUPABASE_URL") or "").rstrip("/")
    if not url:
        raise RuntimeError("SUPABASE_URL is missing. See .env.example.")
    parts = urlsplit(url)
    if parts.scheme != "https" and parts.hostname not in {"127.0.0.1", "localhost"}:
        raise RuntimeError("SUPABASE_URL must start with https://")
    return url


def fetch_keys(url: str) -> dict:
    with urlopen(f"{url}/auth/v1/.well-known/jwks.json", timeout=_LONGEST_WAIT) as answer:
        return json.load(answer)


class _Keys:
    """The project's public keys, kept so that most requests don't need Supabase."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._keys: dict[str | None, jwt.PyJWK] = {}
        self._fetched = self._failed = float("-inf")

    def get(self, key_id: str | None) -> jwt.PyJWK:
        with self._lock:
            age = time.monotonic() - self._fetched
            if age > _KEYS_LAST or (key_id not in self._keys and age > _WAIT_FOR_NEW_KEYS):
                self._fetch()
            if key_id in self._keys:
                return self._keys[key_id]
            if self._failed > self._fetched:
                raise KeysUnavailable
            raise NotSignedIn

    def _fetch(self) -> None:
        """Keeps the keys it has if Supabase doesn't answer."""
        if time.monotonic() - self._failed < _WAIT_AFTER_FAILURE:
            return
        try:
            keys = jwt.PyJWKSet.from_dict(fetch_keys(supabase_url()))
        except (URLError, OSError, ValueError, jwt.PyJWTError):
            self._failed = time.monotonic()
            return
        self._keys = {key.key_id: key for key in keys.keys}
        self._fetched = time.monotonic()


_keys = _Keys()


def forget_keys() -> None:
    global _keys
    _keys = _Keys()


def check(authorization: str | None) -> Person:
    """The person a request's Authorization header belongs to."""
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise NotSignedIn
    try:
        header = jwt.get_unverified_header(token)
        if header.get("alg") not in _SIGNATURES:
            raise NotSignedIn
        claims = jwt.decode(
            token,
            _keys.get(header.get("kid")),
            algorithms=_SIGNATURES,
            audience="authenticated",
            issuer=f"{supabase_url()}/auth/v1",
            leeway=_CLOCK_DIFFERENCE,
            options={"require": ["exp", "iss", "aud", "sub"]},
        )
    except jwt.PyJWTError as error:
        raise NotSignedIn from error
    email = claims.get("email")
    if not email or claims.get("is_anonymous"):
        raise NotSignedIn
    return Person(claims["sub"], email)


def _current(request: Request) -> Person:
    return request.state.person  # set in main.py, before any route runs


SignedIn = Annotated[Person, Depends(_current)]
