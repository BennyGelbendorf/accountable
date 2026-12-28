"""Alembic runs this for each migration. `database.prepare` gives it the connection and its transaction."""

from alembic import context

from backend.database import metadata

context.configure(connection=context.config.attributes["connection"], target_metadata=metadata)
with context.begin_transaction():
    context.run_migrations()
