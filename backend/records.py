"""Small helpers that every kind of record uses."""

from fastapi import HTTPException
from sqlalchemy import Connection, Table, insert, select

from backend.rules import FieldError

_LARGEST_ID = 2**63 - 1  # SQLite can't look up a larger number


def get_or_404(connection: Connection, table: Table, record_id: int) -> dict:
    row = None
    if abs(record_id) <= _LARGEST_ID:
        row = connection.execute(select(table).where(table.c.id == record_id)).mappings().one_or_none()
    if row is None:
        raise HTTPException(
            404, f"This {table.name.removesuffix('s').replace('activitie', 'activity')} no longer exists"
        )
    return dict(row)


def add(connection: Connection, table: Table, values: dict) -> int:
    """Saves a new record, and gives its id."""
    return connection.execute(insert(table).values(values).returning(table.c.id)).scalar_one()


def check_link(connection: Connection, table: Table, field: str, values: dict) -> None:
    """Refuses a link to a record that has gone."""
    linked = values.get(field)
    if linked is None:
        return
    if abs(linked) > _LARGEST_ID or connection.scalar(select(table.c.id).where(table.c.id == linked)) is None:
        raise FieldError(field, f"This {field.removesuffix('_id')} no longer exists")
