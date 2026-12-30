"""Every test gets a SQLite database of its own, and keys of its own to sign people in with."""

import base64
import json
import os
import shutil
import time as clock_time
from datetime import UTC, date, datetime, time
from io import BytesIO
from typing import Any

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm
from PIL import Image
from sqlalchemy import Engine, event, func, select

from backend import clock, database, signing_in

SUPABASE = "https://project.supabase.test"
JANE, OMAR = "jane.smith@example.com", "omar.reyes@example.com"

for setting in ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"):
    os.environ.pop(setting, None)  # the team's own settings are never used here


@event.listens_for(Engine, "do_connect")
def only_sqlite(dialect, _record, _args, _options):
    assert dialect.name == "sqlite", "Tests can only open a SQLite database"


@event.listens_for(Engine, "connect")
def dont_wait_for_the_disk(connection, _record):
    """Only for the tests' throwaway files: makes the suite several times faster."""
    connection.autocommit = True
    connection.execute("PRAGMA synchronous=OFF")
    connection.autocommit = False


@pytest.fixture(scope="session")
def ready_made(tmp_path_factory):
    """A new database with its tables, to copy for each test."""
    file = tmp_path_factory.mktemp("ready") / "new.db"
    with pytest.MonkeyPatch.context() as patch:
        patch.setenv("DATABASE_URL", f"sqlite:///{file}")
        database.prepare()
        database._engine(database.url()).dispose()
    return file


@pytest.fixture(autouse=True)
def database_file(tmp_path, monkeypatch, ready_made):
    file = tmp_path / "test.db"
    shutil.copyfile(ready_made, file)
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{file}")
    address = database.url()
    yield file
    database._engine(address).dispose()


def encode(file: bytes) -> str:
    """A file as the app sends it."""
    return base64.b64encode(file).decode()


def make_picture(size=(200, 200), color=(6, 214, 160), kind="PNG") -> str:
    file = BytesIO()
    Image.new("RGB", size, color).save(file, kind)
    return encode(file.getvalue())


def count_pictures() -> int:
    with database.read() as connection:
        return connection.execute(select(func.count()).select_from(database.contact_avatars)).scalar_one()


class Keys:
    """Signs tokens as Supabase would."""

    def __init__(self, key_id: str):
        self.id = key_id
        self.private = ec.generate_private_key(ec.SECP256R1())

    def public(self) -> dict:
        return {**json.loads(ECAlgorithm.to_jwk(self.private.public_key())), "kid": self.id}

    def token(self, email: str | None = JANE, **changes) -> str:
        claims = {
            "sub": f"id-of-{email}",
            "email": email,
            "aud": "authenticated",
            "iss": f"{SUPABASE}/auth/v1",
            "exp": clock_time.time() + 3600,
            "is_anonymous": False,
        }
        claims = {name: value for name, value in {**claims, **changes}.items() if value is not None}
        return jwt.encode(claims, self.private, algorithm="ES256", headers={"kid": self.id})


@pytest.fixture(scope="session")
def keys():
    return Keys("first")


@pytest.fixture(autouse=True)
def supabase(monkeypatch, keys):
    """Stands in for Supabase's public keys. Returns the times they were asked for, and what to answer."""
    answers: dict[str, Any] = {"keys": [keys.public()], "asked": 0}

    def fetch(url: str) -> dict:
        assert url == SUPABASE
        answers["asked"] += 1
        if answers["keys"] is None:
            raise OSError("no answer")
        return {"keys": answers["keys"]}

    monkeypatch.setenv("SUPABASE_URL", SUPABASE)
    monkeypatch.setattr(signing_in, "fetch_keys", fetch)
    signing_in.forget_keys()
    return answers


@pytest.fixture
def set_today(monkeypatch):
    def set_to(day: date) -> None:
        moment = datetime.combine(day, time(12), UTC)
        monkeypatch.setattr(clock, "now", lambda: moment)
        monkeypatch.setattr(clock, "today", lambda: day)

    return set_to


class Api:
    """The API as the app uses it, signed in. Methods answer with the JSON, after checking the status."""

    def __init__(self, client: TestClient, keys: Keys, email: str = JANE):
        self.client = client
        self.keys = keys
        self.headers = {"Authorization": f"Bearer {keys.token(email)}"}

    def signed_in_as(self, email: str) -> "Api":
        return Api(self.client, self.keys, email)

    def __call__(self, method: str, path: str, body=None, status: int | None = None):
        response = self.client.request(
            method, f"/api{path}", headers=self.headers, **({} if body is None else {"json": body})
        )
        assert response.status_code == status if status else response.is_success, response.text
        return response.json() if response.content else None

    def get(self, path, status=None):
        return self("GET", path, status=status)

    def post(self, path, body, status=None):
        return self("POST", path, body, status)

    def patch(self, path, body, status=None):
        return self("PATCH", path, body, status)

    def delete(self, path, status=None):
        return self("DELETE", path, status=status)

    def organization(self, name="Acme", **more):
        return self.post("/organizations", {"name": name, **more})

    def contact(self, name="Ann", **more):
        return self.post("/contacts", {"name": name, **more})

    def deal(self, name="Deal", **more):
        return self.post("/deals", {"name": name, **more})

    def activity(self, description="Spoke", **more):
        return self.post("/activities", {"type": "note", "description": description, **more})

    def error_for(self, method, path, body) -> dict:
        return self(method, path, body, 422)["fields"]

    def column(self, stage) -> list[str]:
        deals = [deal for deal in self.get("/deals") if deal["stage"] == stage]
        assert [deal["position"] for deal in deals] == list(range(len(deals))), "gaps or repeats"
        return [deal["name"] for deal in deals]


@pytest.fixture
def start_app(database_file, keys):
    """Starts the app on the test's database. Calling it again is a restart."""
    from backend.main import app

    clients = []

    def start() -> Api:
        client = TestClient(app, base_url="http://127.0.0.1")
        client.__enter__()
        clients.append(client)
        return Api(client, keys)

    yield start
    for client in clients:
        client.__exit__(None, None, None)


@pytest.fixture
def api(start_app):
    """The app with an empty database."""
    with database.write() as connection:
        database.set_meta(connection, "sample_data_loaded", "never")
    return start_app()
