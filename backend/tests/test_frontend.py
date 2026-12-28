from pathlib import Path

import pytest

from backend import frontend

PAGE = "<title>Accountable</title>"


@pytest.fixture
def built(tmp_path, monkeypatch):
    folder = tmp_path / "dist"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text(PAGE, encoding="utf-8")
    (folder / "assets" / "app-1a2b.js").write_text("let a", encoding="utf-8")
    (tmp_path / "secret.txt").write_text("secret", encoding="utf-8")
    monkeypatch.setattr(frontend, "FOLDER", folder)


def test_files_and_the_apps_page_need_no_sign_in(api, built):
    get = api.client.get
    assert get("/assets/app-1a2b.js").text == "let a"
    assert "immutable" in get("/assets/app-1a2b.js").headers["cache-control"]
    for address in ("/", "/deals/3", "/nowhere"):
        answer = get(address)
        assert (answer.status_code, answer.text, answer.headers["cache-control"]) == (200, PAGE, "no-cache")
    assert api.client.head("/").status_code == 200


def test_what_isnt_there_isnt_the_apps_page(api, built):
    assert api.client.get("/assets/old.js").status_code == 404
    assert api.get("/no-such-route", 404) == {"message": "Not found", "fields": {}}


@pytest.mark.parametrize(
    "address", ["/../secret.txt", "/%2e%2e/secret.txt", "/..%2fsecret.txt", "/assets/..%5c..%5csecret.txt"]
)
def test_files_outside_the_folder_are_out_of_reach(api, built, address):
    assert "secret" not in api.client.get(address).text


@pytest.mark.parametrize("address", ["/%2F%2Fhost/share/x", "/%5C%5Chost%5Cshare%5Cx", "/C:/x", "/%2Fx"])
def test_an_address_cant_point_at_another_computer_or_drive(api, built, monkeypatch, address):
    """On Windows, only looking up a path such as //host/share connects to that computer."""
    looked_up = []
    monkeypatch.setattr(Path, "resolve", lambda path, strict=False: looked_up.append(path) or path)
    assert api.client.get(address).text == PAGE
    assert looked_up == [frontend.FOLDER]


def test_without_a_built_frontend_there_is_only_the_api(api, tmp_path, monkeypatch):
    monkeypatch.setattr(frontend, "FOLDER", tmp_path / "missing")
    assert api.client.get("/").status_code == 404
