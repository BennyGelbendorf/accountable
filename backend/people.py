"""People, their names, and who added or last changed a record."""

import re

from fastapi import APIRouter
from sqlalchemy import Connection, Select, Table, insert, select, update

from backend import database, schemas
from backend.database import people
from backend.signing_in import Person, SignedIn

router = APIRouter(prefix="/api/me", tags=["people"])

_SAMPLE = "Sample data"
_UNKNOWN = "Unknown"


def _words(email: str) -> list[str]:
    mailbox = email.split("@")[0].split("+")[0]
    return [word.capitalize() for word in re.split(r"[._-]+", mailbox) if word] or [email]


def name_of(email: str) -> str:
    """jane.smith+crm@acme.com is Jane Smith."""
    return " ".join(_words(email))


def initials_of(email: str) -> str:
    words = _words(email)
    return "".join(word[0].upper() for word in (words if len(words) == 1 else (words[0], words[-1])))


def _saved_email(connection: Connection, person: Person) -> str | None:
    return connection.scalar(select(people.c.email).where(people.c.id == person.id))


def remember(connection: Connection, person: Person) -> None:
    """Keeps a row for the person, so that records can always say who added them."""
    saved = _saved_email(connection, person)
    if saved is None:
        connection.execute(insert(people).values(id=person.id, email=person.email))
    elif saved != person.email:
        connection.execute(update(people).where(people.c.id == person.id).values(email=person.email))


def with_people(query: Select, table: Table) -> Select:
    """Adds the emails that `named` turns into names."""
    adder, changer = people.alias("adder"), people.alias("changer")
    return (
        query.add_columns(adder.c.email.label("adder_email"), changer.c.email.label("changer_email"))
        .outerjoin(adder, adder.c.id == table.c.created_by)
        .outerjoin(changer, changer.c.id == table.c.updated_by)
    )


def named(row) -> dict:
    """A row from a `with_people` query, with the names of who added it and who last changed it."""
    record = dict(row)
    adder, changer = record.pop("adder_email"), record.pop("changer_email")
    if adder:
        record["added_by"] = name_of(adder)
    else:
        record["added_by"] = _SAMPLE if record["is_sample"] else _UNKNOWN
    record["last_changed_by"] = name_of(changer) if changer else None
    return record


@router.get("", response_model=schemas.Me)
def read_me(person: SignedIn):
    with database.read() as connection:
        is_saved = _saved_email(connection, person) == person.email
    if not is_saved:
        with database.write() as connection:
            remember(connection, person)
    return {"name": name_of(person.email), "initials": initials_of(person.email), "email": person.email}
