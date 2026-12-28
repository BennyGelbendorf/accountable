"""Creates every table."""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None


def _record_columns() -> list[sa.Column]:
    return [
        sa.Column("is_sample", sa.Boolean, nullable=False),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("created_by", sa.String, sa.ForeignKey("people.id")),
        sa.Column("updated_by", sa.String, sa.ForeignKey("people.id")),
    ]


def upgrade() -> None:
    op.create_table(
        "people",
        sa.Column("id", sa.String, primary_key=True),
        sa.Column("email", sa.String, nullable=False),
    )
    op.create_table(
        "app_meta",
        sa.Column("key", sa.String, primary_key=True),
        sa.Column("value", sa.String, nullable=False),
    )
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String, nullable=False),
        sa.Column("website", sa.String),
        sa.Column("industry", sa.String),
        sa.Column("notes", sa.String),
        *_record_columns(),
    )
    op.create_table(
        "contacts",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String, nullable=False),
        sa.Column("email", sa.String),
        sa.Column("phone", sa.String),
        sa.Column("job_title", sa.String),
        sa.Column("organization_id", sa.Integer, sa.ForeignKey("organizations.id"), index=True),
        sa.Column("status", sa.String, nullable=False),
        *_record_columns(),
        sa.CheckConstraint("status IN ('Lead', 'Qualified', 'Customer')", name="known_status"),
    )
    op.create_table(
        "deals",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String, nullable=False),
        sa.Column("organization_id", sa.Integer, sa.ForeignKey("organizations.id"), index=True),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id"), index=True),
        sa.Column("stage", sa.String, nullable=False),
        sa.Column("value_cents", sa.BigInteger),
        sa.Column("probability", sa.Integer, nullable=False),
        sa.Column("close_date", sa.Date),
        sa.Column("expected_close_date", sa.Date),
        sa.Column("lost_from_stage", sa.String),
        sa.Column("position", sa.Integer, nullable=False),
        *_record_columns(),
        sa.CheckConstraint("value_cents >= 0", name="value_not_negative"),
        sa.CheckConstraint("probability BETWEEN 0 AND 100", name="probability_in_range"),
        sa.CheckConstraint(
            "stage IN ('New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost')", name="known_stage"
        ),
    )
    op.create_table(
        "activities",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("type", sa.String, nullable=False),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id"), index=True),
        sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id"), index=True),
        sa.Column("description", sa.String, nullable=False),
        sa.Column("occurred_at", sa.DateTime, nullable=False),
        sa.Column("follow_up_date", sa.Date),
        sa.Column("done", sa.Boolean, nullable=False),
        *_record_columns(),
        sa.CheckConstraint("(contact_id IS NULL) != (deal_id IS NULL)", name="one_contact_or_deal"),
        sa.CheckConstraint("type IN ('note', 'call', 'email', 'stage_change')", name="known_type"),
    )
