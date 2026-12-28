import pytest

from backend import database


@pytest.mark.parametrize("path", ["/api/sample-data/clear", "/api/contacts"])
@pytest.mark.parametrize(
    "sent", [{}, {"content": '{"name": "A"}', "headers": {"Content-Type": "text/plain"}}, {"data": {"name": "A"}}]
)
def test_changes_must_be_json(api, path, sent):
    assert api.client.post(path, **sent).status_code == 415
    assert api.get("/contacts") == []


def test_a_change_must_be_json(api):
    contact = api.contact("Ann")
    assert (
        api.client.patch(
            f"/api/contacts/{contact['id']}", content='{"name": "B"}', headers={"Content-Type": "text/plain"}
        ).status_code
        == 415
    )


@pytest.mark.parametrize(
    ("host", "status"),
    [("evil.example", 400), ("127.0.0.1.evil.example", 400), ("localhost:8009", 200), ("127.0.0.1:8000", 200)],
)
def test_unknown_hosts_are_refused(api, host, status):
    assert api.client.get("/api/contacts", headers={"Host": host}).status_code == status


def test_no_access_for_other_websites(api):
    answer = api.client.get("/api/contacts", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in answer.headers


def test_tests_cannot_open_the_owners_database(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_DB")
    with pytest.raises(TypeError):
        database.path()


def test_a_database_from_another_version_is_left_alone(api):
    with database.write() as connection:
        connection.execute(database.app_meta.update().values(value="99"))
    with pytest.raises(RuntimeError, match="different version"):
        database.prepare()
