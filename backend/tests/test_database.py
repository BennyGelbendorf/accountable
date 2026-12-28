from io import StringIO

import pytest
from alembic.autogenerate import compare_metadata
from alembic.operations import Operations
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import BigInteger, inspect, text
from sqlalchemy.exc import OperationalError

from backend import database

POOLER = "postgresql://postgres.abc:top%40secret@pooler.example:5432/postgres"


def test_the_migrations_make_the_tables_the_code_expects():
    with database.read() as connection:
        assert compare_metadata(MigrationContext.configure(connection), database.metadata) == []
        for table in database.metadata.tables.values():
            kept = {check["name"] for check in inspect(connection).get_check_constraints(table.name)}
            wanted = {check.name for check in table.constraints if type(check).__name__ == "CheckConstraint"}
            assert kept == wanted, table.name


def test_every_table_on_postgres_has_row_level_security():
    written = StringIO()  # the SQL for Postgres, without needing one
    context = MigrationContext.configure(dialect_name="postgresql", opts={"as_sql": True, "output_buffer": written})
    with Operations.context(context):
        for script in reversed(list(ScriptDirectory(str(database._MIGRATIONS)).walk_revisions())):
            script.module.upgrade()
    for table in [*database.metadata.tables, "alembic_version"]:
        assert f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY" in written.getvalue(), table


def test_starting_again_changes_nothing(api):
    api.contact("Ann")
    database.prepare()
    assert [contact["name"] for contact in api.get("/contacts")] == ["Ann"]


def test_a_newer_database_is_left_alone(api):
    with database.write() as connection:
        connection.execute(text("UPDATE alembic_version SET version_num = '9999'"))
    with pytest.raises(RuntimeError, match="newer version"):
        database.prepare()


def test_a_shared_database_is_opened_safely(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", POOLER)
    asked = {}
    real = database.create_engine
    monkeypatch.setattr(database, "create_engine", lambda *a, **k: asked.update(k) or real(*a, **k))
    engine = database._postgres(database.url())
    assert engine.dialect.driver == "psycopg"
    assert asked["connect_args"]["sslmode"] == "require"
    assert (asked["pool_size"], asked["max_overflow"], asked["pool_pre_ping"]) == (5, 0, True)
    assert database.is_shared()
    assert database.description() == "the shared database at pooler.example"
    assert isinstance(database.deals.c.value_cents.type, BigInteger)  # up to $100 billion, in cents


@pytest.mark.parametrize(
    ("address", "message"),
    [
        ("", "is missing"),
        ("top-secret", "isn't a database address"),
        ("mysql://a:top-secret@host/db", "must be a Postgres address"),
        (POOLER.replace("5432", "6543"), "transaction pooler"),
    ],
)
def test_a_wrong_address_is_explained_without_showing_it(monkeypatch, address, message):
    monkeypatch.setenv("DATABASE_URL", address)
    with pytest.raises(RuntimeError, match=message) as error:
        database.url()
    assert "secret" not in str(error.value)
    assert error.value.__suppress_context__ or error.value.__context__ is None


@pytest.mark.parametrize(
    ("reason", "message"),
    [
        ('FATAL: password authentication failed for user "postgres"', "refused the password"),
        ("failed to resolve host 'secret@pooler.example'", "can't be reached"),
    ],
)
def test_a_database_that_doesnt_answer_is_explained_without_the_password(monkeypatch, reason, message):
    def refuse():
        raise OperationalError("", {}, Exception(reason))

    monkeypatch.setenv("DATABASE_URL", POOLER)
    monkeypatch.setattr(database, "write", refuse)
    with pytest.raises(RuntimeError, match=message) as error:
        database.prepare()
    assert "secret" not in str(error.value)
    assert error.value.__suppress_context__
