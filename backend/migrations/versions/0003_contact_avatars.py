"""Adds the pictures of contacts. They are apart from the contacts, so that lists are read without them."""

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"


def upgrade() -> None:
    op.create_table(
        "contact_avatars",
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("avatar", sa.LargeBinary, nullable=False),
        sa.Column("thumbnail", sa.LargeBinary, nullable=False),
        sa.Column("version", sa.String, nullable=False),
    )
    if op.get_context().dialect.name == "postgresql":  # as for every other table, in 0002
        op.execute("ALTER TABLE contact_avatars ENABLE ROW LEVEL SECURITY")
