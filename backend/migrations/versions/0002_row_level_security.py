"""Switches on row-level security, which with no policies leaves the tables to their owner, the backend.

The schema already keeps Supabase's public roles out. This still does if someone gives them access by mistake.
"""

from alembic import op

revision = "0002"
down_revision = "0001"

_TABLES = ("people", "app_meta", "organizations", "contacts", "deals", "activities", "alembic_version")


def upgrade() -> None:
    if op.get_context().dialect.name != "postgresql":
        return  # SQLite, in the tests, has no such thing
    for table in _TABLES:
        op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
