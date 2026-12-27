"""The only place that asks for today's date or the time, so tests can set it."""

from datetime import UTC, date, datetime


def now() -> datetime:
    return datetime.now(UTC)


def today() -> date:
    """The date on the owner's computer, which can differ from the UTC date."""
    return now().astimezone().date()
