"""The only place that asks for today's date or the time, so tests can set it."""

from contextvars import ContextVar
from datetime import UTC, date, datetime, tzinfo
from zoneinfo import ZoneInfo

# The time zone of whoever sent the current request. Outside a request it is empty, which means this computer's own.
_zone: ContextVar[tzinfo | None] = ContextVar("zone", default=None)


def use_zone(name: str | None) -> None:
    """Takes the zone's name from the browser. A missing or unknown one counts as UTC."""
    try:
        _zone.set(ZoneInfo(name or "UTC"))
    except (KeyError, ValueError, OSError):  # all three come from names that aren't zones
        _zone.set(UTC)


def now() -> datetime:
    return datetime.now(UTC)


def today() -> date:
    """The date where the person asking is, which can differ from the UTC date."""
    return now().astimezone(_zone.get()).date()
