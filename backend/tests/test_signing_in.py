import base64
import json
import re
import time

import jwt
import pytest

from backend import signing_in
from backend.main import app
from backend.tests.conftest import JANE, SUPABASE, Keys

ROUTES = {(path, method.upper()) for path, methods in app.openapi()["paths"].items() for method in methods}


def status(api, token: str | None, scheme="Bearer") -> int:
    headers = {} if token is None else {"Authorization": f"{scheme} {token}"}
    return api.client.get("/api/me", headers=headers).status_code


def test_every_route_needs_someone_signed_in(api):
    assert len(ROUTES) >= 28
    for path, method in ROUTES - {("/api/health", "GET")}:
        address = re.sub(r"{\w+}", "1", path)
        answer = api.client.request(method, address, json={})
        assert (answer.status_code, method, path) == (401, method, path)
    assert api.client.get("/api/no-such-route").status_code == 401
    assert api.client.get("/api/health").json() == {"ok": True}


def test_a_good_token_works(api, keys):
    assert status(api, keys.token()) == 200
    assert status(api, keys.token(), "bearer") == 200


def test_bad_tokens_are_refused(api, keys):
    good = keys.token()
    header, claims, signature = good.split(".")
    other = json.dumps({**jwt.decode(good, options={"verify_signature": False}), "email": "boss@example.com"})
    altered = base64.urlsafe_b64encode(other.encode()).rstrip(b"=").decode()
    a_minute_ago = time.time() - 60
    public = base64.urlsafe_b64encode(json.dumps(keys.public()).encode()).decode()
    bad = {
        "none": None,
        "empty": "",
        "nonsense": "a.b.c",
        "altered": f"{header}.{altered}.{signature}",
        "no signature": f"{header}.{claims}.",
        "unsigned": jwt.encode({"sub": "1", "email": JANE}, "", algorithm="none"),
        "signed with the public key as a password": jwt.encode(
            {"sub": "1", "email": JANE}, public, algorithm="HS256", headers={"kid": keys.id}
        ),
        "another key with the same name": Keys(keys.id).token(),
        "another key": Keys("other").token(),
        "expired": keys.token(exp=a_minute_ago),
        "never expires": keys.token(exp=None),
        "another project": keys.token(iss="https://other.supabase.co/auth/v1"),
        "another audience": keys.token(aud="anon"),
        "anonymous": keys.token(is_anonymous=True),
        "no email": keys.token(None),
    }
    assert {name: status(api, token) for name, token in bad.items()} == dict.fromkeys(bad, 401)
    assert status(api, good, "Basic") == 401


def test_the_refusal_has_the_usual_shape(api):
    assert api.client.get("/api/contacts").json() == {"message": "Sign in to use Accountable", "fields": {}}


def test_new_keys_are_picked_up_at_most_once_a_minute(api, keys, supabase, monkeypatch):
    now = 1000.0
    monkeypatch.setattr(signing_in.time, "monotonic", lambda: now)
    new = Keys("second")
    assert status(api, keys.token()) == 200
    supabase["keys"] = [keys.public(), new.public()]
    for _ in range(5):
        assert status(api, new.token()) == 401
    assert supabase["asked"] == 1
    now += 61
    assert (status(api, new.token()), status(api, keys.token())) == (200, 200)
    assert supabase["asked"] == 2


def test_withdrawn_keys_stop_working(api, keys, supabase, monkeypatch):
    now = 1000.0
    monkeypatch.setattr(signing_in.time, "monotonic", lambda: now)
    assert status(api, keys.token()) == 200
    supabase["keys"] = [Keys("second").public()]
    now += 3601
    assert status(api, keys.token()) == 401


def test_nobody_gets_in_when_the_keys_cant_be_fetched(api, keys, supabase, monkeypatch):
    now = 1000.0
    monkeypatch.setattr(signing_in.time, "monotonic", lambda: now)
    good, supabase["keys"] = supabase["keys"], None
    assert (status(api, keys.token()), status(api, keys.token())) == (503, 503)
    assert supabase["asked"] == 1  # it waits a little before asking again
    supabase["keys"] = good
    now += 6
    assert status(api, keys.token()) == 200
    supabase["keys"] = None
    now += 3601
    assert status(api, keys.token()) == 200  # the keys it has still work


@pytest.mark.parametrize("address", ["", "http://project.supabase.co"])
def test_the_address_of_supabase_is_needed_and_must_be_secure(monkeypatch, address):
    monkeypatch.setenv("SUPABASE_URL", address)
    with pytest.raises(RuntimeError, match="SUPABASE_URL"):
        signing_in.supabase_url()
    monkeypatch.setenv("SUPABASE_URL", f"{SUPABASE}/")
    assert signing_in.supabase_url() == SUPABASE
