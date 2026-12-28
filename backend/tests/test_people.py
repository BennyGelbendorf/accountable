import pytest
from sqlalchemy import select

from backend import database, people
from backend.signing_in import Person
from backend.tests.conftest import JANE


@pytest.mark.parametrize(
    ("email", "name", "initials"),
    [
        ("jane.smith@acme.com", "Jane Smith", "JS"),
        ("info@acme.com", "Info", "I"),
        ("jane+crm@acme.com", "Jane", "J"),
        ("omar_reyes@acme.com", "Omar Reyes", "OR"),
        ("anne-marie.o@acme.com", "Anne Marie O", "AO"),
        ("JANE.SMITH@ACME.COM", "Jane Smith", "JS"),
        ("élise..blanc.@acme.com", "Élise Blanc", "ÉB"),
        ("+@acme.com", "+@acme.com", "+"),
    ],
)
def test_names_come_from_the_email_address(email, name, initials):
    assert (people.name_of(email), people.initials_of(email)) == (name, initials)


def saved():
    with database.read() as connection:
        return [tuple(row) for row in connection.execute(select(database.people))]


def test_opening_the_app_adds_the_person_once(api):
    for _ in range(2):
        assert api.get("/me") == {"name": "Jane Smith", "initials": "JS", "email": JANE}
    assert saved() == [(f"id-of-{JANE}", JANE)]


def test_a_new_email_address_is_kept(api):
    person = api.get("/me")
    assert person["email"] == JANE
    contact = api.contact()
    with database.write() as connection:
        people.remember(connection, Person(f"id-of-{JANE}", "jane.jones@example.com"))
    assert saved() == [(f"id-of-{JANE}", "jane.jones@example.com")]
    assert api.get(f"/contacts/{contact['id']}")["added_by"] == "Jane Jones"
