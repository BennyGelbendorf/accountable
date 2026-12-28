"""Tables, constraints, and the read and write transactions."""

import os
import sqlite3
import threading
from collections.abc import Generator
from contextlib import contextmanager
from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Connection,
    Date,
    DateTime,
    Engine,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    TypeDecorator,
    create_engine,
    event,
    insert,
    select,
)

from backend import clock
from backend.rules import CONTACT_STATUSES, STAGE_NAMES

DEFAULT_PATH = Path(__file__).parent.parent / "data" / "accountable.db"
SCHEMA_VERSION = "1"  # no table changes after real use without a migration


class UtcDateTime(TypeDecorator):
    """SQLite has no time zones: store UTC, and give it back marked as UTC."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect):
        return value and value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect):
        return value and value.replace(tzinfo=UTC)


metadata = MetaData()


def _record_columns() -> list[Column]:
    return [
        Column("is_sample", Boolean, nullable=False, default=False),
        Column("created_at", UtcDateTime, nullable=False, default=lambda: clock.now()),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", String),
    *_record_columns(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    Column("organization_id", ForeignKey("organizations.id"), index=True),
    Column("status", String, nullable=False),
    *_record_columns(),
)
contacts.append_constraint(CheckConstraint(contacts.c.status.in_(CONTACT_STATUSES), name="known_status"))

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("organization_id", ForeignKey("organizations.id"), index=True),
    Column("contact_id", ForeignKey("contacts.id"), index=True),
    Column("stage", String, nullable=False),
    Column("value_cents", Integer),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    Column("expected_close_date", Date),  # to restore on reopening
    Column("lost_from_stage", String),  # the last open stage of a closed deal
    Column("position", Integer, nullable=False),
    *_record_columns(),
    CheckConstraint("value_cents >= 0", name="value_not_negative"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="probability_in_range"),
)
deals.append_constraint(CheckConstraint(deals.c.stage.in_(STAGE_NAMES), name="known_stage"))

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False),
    Column("contact_id", ForeignKey("contacts.id"), index=True),
    Column("deal_id", ForeignKey("deals.id"), index=True),
    Column("description", String, nullable=False),
    Column("occurred_at", UtcDateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    *_record_columns(),
    CheckConstraint("(contact_id IS NULL) != (deal_id IS NULL)", name="one_contact_or_deal"),
    CheckConstraint("type IN ('note', 'call', 'email', 'stage_change')", name="known_type"),
)

app_meta = Table(
    "app_meta",
    metadata,
    Column("key", String, primary_key=True),
    Column("value", String, nullable=False),
)


def path() -> Path:
    return Path(os.environ.get("ACCOUNTABLE_DB") or DEFAULT_PATH)


@lru_cache
def _engine(file: Path) -> Engine:
    # autocommit=False makes every read and write part of a transaction.
    engine = create_engine(f"sqlite:///{file}", connect_args={"autocommit": False})

    @event.listens_for(engine, "connect")
    def switch_on_foreign_keys(connection: sqlite3.Connection, _record) -> None:
        connection.setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, True)

    return engine


_one_write_at_a_time = threading.Lock()


@contextmanager
def read() -> Generator[Connection]:
    with _engine(path()).connect() as connection:
        yield connection


@contextmanager
def write() -> Generator[Connection]:
    """One transaction: everything inside is saved, or nothing if it fails."""
    with _one_write_at_a_time, _engine(path()).begin() as connection:
        yield connection


def prepare() -> None:
    """Makes the file and its tables if they are missing."""
    path().parent.mkdir(parents=True, exist_ok=True)
    with write() as connection:
        metadata.create_all(connection)
        version = get_meta(connection, "schema_version")
        if version is None:
            set_meta(connection, "schema_version", SCHEMA_VERSION)
        elif version != SCHEMA_VERSION:
            raise RuntimeError(
                f"{path()} was made by a different version of Accountable (tables {version}, expected {SCHEMA_VERSION})."
            )


def get_meta(connection: Connection, key: str) -> str | None:
    return connection.scalar(select(app_meta.c.value).where(app_meta.c.key == key))


def set_meta(connection: Connection, key: str, value: str) -> None:
    connection.execute(insert(app_meta).values(key=key, value=value))
