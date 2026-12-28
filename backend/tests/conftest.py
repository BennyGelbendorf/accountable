"""Every test gets a database of its own. Without ACCOUNTABLE_DB there is no database to fall back on."""

from datetime import UTC, date, datetime, time

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, event

from backend import clock, database

pytest.MonkeyPatch().setattr(database, "DEFAULT_PATH", None)  # tests can never open the owner's file


@event.listens_for(Engine, "connect")
def dont_wait_for_the_disk(connection, _record):
    """Only for the tests' throwaway files: makes the suite several times faster."""
    connection.autocommit = True
    connection.execute("PRAGMA synchronous=OFF")
    connection.autocommit = False


@pytest.fixture(autouse=True)
def database_file(tmp_path, monkeypatch):
    file = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(file))
    yield file
    database._engine(file).dispose()


@pytest.fixture
def set_today(monkeypatch):
    def set_to(day: date) -> None:
        moment = datetime.combine(day, time(12), UTC)
        monkeypatch.setattr(clock, "now", lambda: moment)
        monkeypatch.setattr(clock, "today", lambda: day)

    return set_to


class Api:
    """The API as the app uses it. Methods answer with the JSON, after checking the status."""

    def __init__(self, client: TestClient):
        self.client = client

    def __call__(self, method: str, path: str, body=None, status: int | None = None):
        response = self.client.request(method, f"/api{path}", **({} if body is None else {"json": body}))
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
def start_app(database_file):
    """Starts the app on the test's database. Calling it again is a restart."""
    from backend.main import app

    clients = []

    def start() -> Api:
        client = TestClient(app, base_url="http://127.0.0.1")
        client.__enter__()
        clients.append(client)
        return Api(client)

    yield start
    for client in clients:
        client.__exit__(None, None, None)


@pytest.fixture
def api(start_app):
    """The app with an empty database."""
    database.prepare()
    with database.write() as connection:
        database.set_meta(connection, "sample_data_loaded", "never")
    return start_app()
