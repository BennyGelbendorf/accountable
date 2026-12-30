import pytest

from backend.tests.conftest import make_picture


@pytest.fixture
def found(api):
    def search(text: str) -> dict:
        answer = api.client.get("/api/search", params={"q": text}, headers=api.headers).json()
        return {kind: [row["name"] for row in part["results"]] for kind, part in answer.items() if part["total"]}

    return search


def test_finds_each_kind_by_part_of_a_name(api, found):
    api.organization("Harbor Lights")
    api.contact("Ann Harborne")
    api.deal("New harbor sign")
    api.organization("Acme", industry="Harbor work", notes="harbor")
    everything = {
        "organizations": ["Harbor Lights"],
        "contacts": ["Ann Harborne"],
        "deals": ["New harbor sign"],
    }
    assert found("harbor") == found("HARB") == found(" arbo ") == everything
    assert found("sign HARBOR") == {"deals": ["New harbor sign"]}  # every word, in any order
    assert found("harbor zzz") == found("") == found("   ") == {}


@pytest.mark.parametrize("text", ["é", "É", "élan", "ÉLAN"])
def test_accented_letters_ignore_case_too(api, found, text):
    api.contact("Élan Vital")
    api.contact("Elan")
    assert found(text) == {"contacts": ["Élan Vital"]}


def test_special_characters_stand_for_themselves(api, found):
    for name in ("50% off", "500 off", "a_b", "axb"):
        api.deal(name)
    assert found("50%") == {"deals": ["50% off"]}
    assert found("a_b") == {"deals": ["a_b"]}


def test_shows_the_first_five_and_how_many_there_are(api):
    for number in (7, 3, 1, 6, 2, 5, 4):
        api.organization(f"Shop {number}")
    found = api.get("/search?q=shop")["organizations"]
    assert found["total"] == 7
    assert [row["name"] for row in found["results"]] == [f"Shop {number}" for number in range(1, 6)]


def test_says_what_tells_records_with_the_same_name_apart(api):
    acme = api.organization("Acme")
    ann = api.contact("Ann", organization_id=acme["id"], avatar=make_picture())
    api.deal("Ann's desks", organization_id=acme["id"], stage="Won")
    api.deal("Annex")
    answer = api.get("/search?q=ann")
    assert answer["contacts"]["results"][0]["organization_name"] == "Acme"
    assert answer["contacts"]["results"][0]["avatar_version"] == ann["avatar_version"]
    assert not any("avatar_version" in deal for deal in answer["deals"]["results"])  # they don't name a contact
    assert [(deal["organization_name"], deal["stage"]) for deal in answer["deals"]["results"]] == [
        ("Acme", "Won"),
        (None, "New"),
    ]
