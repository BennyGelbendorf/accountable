"""Small helpers that every kind of record uses."""

from fastapi import HTTPException
from sqlalchemy import Connection, Table, insert, select, update

from backend.people import remember
from backend.rules import FieldError
from backend.signing_in import Person

_LARGEST_ID = 2**31 - 1  # Postgres refuses to look up a larger number


def by_name(record: dict) -> tuple[str, int]:
    """Sorts by name. In Python, because SQLite and Postgres don't agree on the order of letters."""
    return record["name"].casefold(), record["id"]


def can_exist(record_id: int) -> bool:
    return abs(record_id) <= _LARGEST_ID


def get_or_404(connection: Connection, table: Table, record_id: int) -> dict:
    row = None
    if can_exist(record_id):
        row = connection.execute(select(table).where(table.c.id == record_id)).mappings().one_or_none()
    if row is None:
        raise HTTPException(
            404, f"This {table.name.removesuffix('s').replace('activitie', 'activity')} no longer exists"
        )
    return dict(row)


def add(connection: Connection, table: Table, values: dict, person: Person) -> int:
    """Saves a new record, and gives its id."""
    remember(connection, person)
    new = insert(table).values(**values, created_by=person.id).returning(table.c.id)
    return connection.execute(new).scalar_one()


def change(connection: Connection, table: Table, record_id: int, values: dict, person: Person) -> None:
    """Saves what someone changed. Changes that only follow from another record's don't come through here."""
    remember(connection, person)
    connection.execute(update(table).where(table.c.id == record_id).values(**values, updated_by=person.id))


def check_link(connection: Connection, table: Table, field: str, values: dict) -> None:
    """Refuses a link to a record that has gone."""
    linked = values.get(field)
    if linked is None:
        return
    if not can_exist(linked) or connection.scalar(select(table.c.id).where(table.c.id == linked)) is None:
        raise FieldError(field, f"This {field.removesuffix('_id')} no longer exists")
