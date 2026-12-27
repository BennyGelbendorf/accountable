"""Small helpers that every kind of record uses."""

from fastapi import HTTPException
from sqlalchemy import Connection, Table, select

from backend.rules import FieldError


def get_or_404(connection: Connection, table: Table, record_id: int) -> dict:
    row = connection.execute(select(table).where(table.c.id == record_id)).mappings().one_or_none()
    if row is None:
        raise HTTPException(404, f"This {table.name.removesuffix('s').replace('activitie', 'activity')} no longer exists")
    return dict(row)


def check_link(connection: Connection, table: Table, field: str, values: dict) -> None:
    """Refuses a link to a record that has gone."""
    linked = values.get(field)
    if linked is not None and connection.scalar(select(table.c.id).where(table.c.id == linked)) is None:
        raise FieldError(field, f"This {field.removesuffix('_id')} no longer exists")
