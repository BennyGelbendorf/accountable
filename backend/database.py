"""Tables, constraints, and the read and write transactions.

The only file that knows which database is in use: Postgres on Supabase, or a SQLite file in the tests.
"""

import os
import sqlite3
import threading
from collections.abc import Generator
from contextlib import contextmanager
from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path

from alembic import command
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import (
    URL,
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    Connection,
    Date,
    DateTime,
    Engine,
    ForeignKey,
    Integer,
    LargeBinary,
    MetaData,
    String,
    Table,
    TypeDecorator,
    create_engine,
    event,
    func,
    insert,
    make_url,
    select,
)
from sqlalchemy.exc import ArgumentError, OperationalError
from sqlalchemy.schema import CreateSchema

from backend import clock
from backend.rules import CONTACT_STATUSES, STAGE_NAMES

_MIGRATIONS = Path(__file__).parent / "migrations"
_SCHEMA = "accountable"  # Supabase offers everything in "public" to anyone with the publishable key
_MOST_CONNECTIONS = 5
_TRANSACTION_POOLER_PORT = 6543
_WRITE_LOCK = 4_120_526  # any number that every copy of the app agrees on


class UtcDateTime(TypeDecorator):
    """Stores UTC without a time zone, which SQLite doesn't have, and gives it back marked as UTC."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect):
        return value and value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect):
        return value and value.replace(tzinfo=UTC)


metadata = MetaData()

people = Table(
    "people",
    metadata,
    Column("id", String, primary_key=True),  # from Supabase
    Column("email", String, nullable=False),
)


def _record_columns() -> list[Column]:
    return [
        Column("is_sample", Boolean, nullable=False, default=False),
        Column("created_at", UtcDateTime, nullable=False, default=lambda: clock.now()),
        Column("created_by", ForeignKey("people.id")),  # empty for sample records
        Column("updated_by", ForeignKey("people.id")),  # empty until someone changes it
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

contact_avatars = Table(  # apart from the contacts, so that lists are read without the images
    "contact_avatars",
    metadata,
    Column("contact_id", ForeignKey("contacts.id", ondelete="CASCADE"), primary_key=True),
    Column("avatar", LargeBinary, nullable=False),
    Column("thumbnail", LargeBinary, nullable=False),
    Column("version", String, nullable=False),  # new each time the picture changes
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("organization_id", ForeignKey("organizations.id"), index=True),
    Column("contact_id", ForeignKey("contacts.id"), index=True),
    Column("stage", String, nullable=False),
    Column("value_cents", BigInteger),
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


def url() -> URL:
    """Where the database is. The messages leave the address out, because it holds the password."""
    address = os.environ.get("DATABASE_URL")
    if not address:
        raise RuntimeError("DATABASE_URL is missing. See .env.example.")
    try:
        parsed = make_url(address)
    except (ArgumentError, ValueError):
        raise RuntimeError("DATABASE_URL isn't a database address. See .env.example.") from None
    if parsed.get_backend_name() == "sqlite":
        return parsed
    if parsed.get_backend_name() not in {"postgresql", "postgres"}:
        raise RuntimeError("DATABASE_URL must be a Postgres address. See .env.example.")
    if parsed.port == _TRANSACTION_POOLER_PORT:
        raise RuntimeError("DATABASE_URL is for the transaction pooler. Use the session pooler's. See .env.example.")
    return parsed.set(drivername="postgresql+psycopg")


def is_shared() -> bool:
    """True for the team's own database, and false for a file."""
    return url().get_backend_name() != "sqlite"


def description() -> str:
    return f"the shared database at {url().host}" if is_shared() else str(url().database)


@lru_cache
def _engine(address: URL) -> Engine:
    return _sqlite(address) if address.get_backend_name() == "sqlite" else _postgres(address)


def _sqlite(address: URL) -> Engine:
    # autocommit=False makes every read and write part of a transaction.
    engine = create_engine(address, connect_args={"autocommit": False})

    @event.listens_for(engine, "connect")
    def switch_on_foreign_keys(connection: sqlite3.Connection, _record) -> None:
        connection.setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, True)

    return engine


def _postgres(address: URL) -> Engine:
    engine = create_engine(
        address,
        connect_args={"sslmode": "require", "connect_timeout": 10},
        pool_size=_MOST_CONNECTIONS,
        max_overflow=0,
        pool_pre_ping=True,  # Supabase closes connections that have been idle
        hide_parameters=True,  # people's data stays out of the logs
    )

    @event.listens_for(engine, "connect")
    def use_our_schema(connection, _record) -> None:
        connection.execute(f"SET search_path TO {_SCHEMA}")
        connection.commit()

    return engine


_one_write_at_a_time = threading.Lock()


@contextmanager
def read() -> Generator[Connection]:
    with _engine(url()).connect() as connection:
        yield connection


@contextmanager
def write() -> Generator[Connection]:
    """One transaction: everything inside is saved, or nothing if it fails."""
    with _one_write_at_a_time, _engine(url()).begin() as connection:
        if is_shared():  # another copy of the app may be running, so the lock is in the database too
            connection.execute(select(func.pg_advisory_xact_lock(_WRITE_LOCK)))
        yield connection


def prepare() -> None:
    """Brings the tables up to date, or makes them in a new database."""
    address = url()
    if not is_shared() and address.database:
        Path(address.database).parent.mkdir(parents=True, exist_ok=True)
    try:
        with write() as connection:
            if is_shared():
                connection.execute(CreateSchema(_SCHEMA, if_not_exists=True))
            _migrate(connection)
    except OperationalError as error:
        if not is_shared():
            raise
        # The driver's own message can hold part of a password that wasn't written correctly.
        reason = (
            "refused the password in DATABASE_URL"
            if "password authentication failed" in str(error)
            else "can't be reached. Check DATABASE_URL and the internet connection"
        )
        raise RuntimeError(f"The database {reason}. See .env.example.") from None


def _migrate(connection: Connection) -> None:
    config = Config()
    config.set_main_option("script_location", str(_MIGRATIONS).replace("%", "%%"))
    config.set_main_option("path_separator", "os")
    config.attributes["connection"] = connection
    current = MigrationContext.configure(connection).get_current_revision()
    known = {script.revision for script in ScriptDirectory.from_config(config).walk_revisions()}
    if current is not None and current not in known:
        raise RuntimeError(f"The database belongs to a newer version of Accountable (its tables are at {current}).")
    command.upgrade(config, "head")


def get_meta(connection: Connection, key: str) -> str | None:
    return connection.scalar(select(app_meta.c.value).where(app_meta.c.key == key))


def set_meta(connection: Connection, key: str, value: str) -> None:
    connection.execute(insert(app_meta).values(key=key, value=value))
