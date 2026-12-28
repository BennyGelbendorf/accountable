import pytest

from backend import database


@pytest.mark.parametrize("path", ["/api/sample-data/clear", "/api/contacts"])
@pytest.mark.parametrize(
    "sent", [{}, {"content": '{"name": "A"}', "headers": {"Content-Type": "text/plain"}}, {"data": {"name": "A"}}]
)
def test_changes_must_be_json(api, path, sent):
    headers = {**api.headers, **sent.pop("headers", {})} if "headers" in sent else api.headers
    assert api.client.post(path, headers=headers, **sent).status_code == 415
    assert api.get("/contacts") == []


def test_a_change_must_be_json(api):
    contact = api.contact("Ann")
    assert (
        api.client.patch(
            f"/api/contacts/{contact['id']}",
            content='{"name": "B"}',
            headers={**api.headers, "Content-Type": "text/plain"},
        ).status_code
        == 415
    )


@pytest.mark.parametrize(
    ("host", "status"),
    [("evil.example", 400), ("127.0.0.1.evil.example", 400), ("localhost:8009", 200), ("127.0.0.1:8000", 200)],
)
def test_unknown_hosts_are_refused(api, host, status):
    assert api.client.get("/api/contacts", headers={**api.headers, "Host": host}).status_code == status


def test_no_access_for_other_websites(api):
    answer = api.client.get("/api/contacts", headers={**api.headers, "Origin": "https://evil.example"})
    assert answer.status_code == 200
    assert "access-control-allow-origin" not in answer.headers


def test_renders_own_host_name_is_accepted(api, monkeypatch):
    monkeypatch.setenv("RENDER_EXTERNAL_HOSTNAME", "team.onrender.com")
    for host, status in (("team.onrender.com", 200), ("other.onrender.com", 400)):
        assert api.client.get("/api/health", headers={"Host": host}).status_code == status


def test_there_are_no_documentation_pages(api):
    for path in ("/docs", "/redoc", "/openapi.json"):
        assert "swagger" not in api.client.get(path).text.lower()
        assert "/api/contacts" not in api.client.get(path).text


def test_tests_cannot_open_a_shared_database(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql://someone:secret@db.example/postgres")
    with pytest.raises(AssertionError, match="only open a SQLite"), database.read():
        pass
