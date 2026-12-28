"""The rules about deals. Pure functions: no database, and today's date is passed in."""

import json
from datetime import date
from pathlib import Path

STAGES: list[dict] = json.loads((Path(__file__).parent.parent / "shared" / "stages.json").read_text(encoding="utf-8"))
STAGE_NAMES = [stage["name"] for stage in STAGES]
OPEN_STAGES = [stage["name"] for stage in STAGES if stage["open"]]
FUNNEL_STAGES = [*OPEN_STAGES, "Won"]
CONTACT_STATUSES = ["Lead", "Qualified", "Customer"]

_USUAL_PROBABILITY = {stage["name"]: stage["probability"] for stage in STAGES}


class FieldError(Exception):
    """A value that breaks a rule, shown beside its field."""

    def __init__(self, field: str, message: str):
        super().__init__(message)
        self.field = field
        self.message = message


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    return is_open(stage) and close_date is not None and close_date < today


def expected_cents(value_cents: int | None, probability: int) -> int:
    """Value times probability, to the nearest cent. Whole numbers only, so it is exact."""
    return ((value_cents or 0) * probability + 50) // 100


def new_deal(values: dict, today: date) -> dict:
    """Fills in what follows from the stage of a deal being created."""
    stage = values.get("stage", "New")
    deal = {**values, "stage": stage, "probability": _probability(stage, values.get("probability"))}
    if not is_open(stage):
        deal["close_date"] = values.get("close_date") or today
    else:
        deal.pop("expected_close_date", None)
    return deal


def change_deal(deal: dict, changes: dict, today: date) -> dict:
    """The full set of changes to save, given those asked for."""
    before, after = deal["stage"], changes.get("stage", deal["stage"])
    result = dict(changes)

    if after != before:
        result["probability"] = _probability(after, changes.get("probability"))
        if is_open(after):
            if not is_open(before):
                result.setdefault("close_date", deal["expected_close_date"])
                result["expected_close_date"] = None
                result["lost_from_stage"] = None
        else:
            result.setdefault("close_date", today)
            if is_open(before):
                result.setdefault("expected_close_date", deal["close_date"])
                result["lost_from_stage"] = before
    elif "probability" in changes:
        result["probability"] = _probability(after, changes["probability"])

    if is_open(after) and is_open(before):
        result.pop("expected_close_date", None)  # an open deal has only its close date
    if not is_open(after) and "close_date" in result and result["close_date"] is None:
        raise FieldError("close_date", f"A {after.lower()} deal needs a close date")
    return result


def _probability(stage: str, chosen: int | None) -> int:
    if chosen is None or not is_open(stage):
        return _USUAL_PROBABILITY[stage]
    return chosen


def stages_reached(stage: str, lost_from_stage: str | None) -> list[str]:
    """The funnel stages a deal counts in: its own and every one before it."""
    furthest = (lost_from_stage or "New") if stage == "Lost" else stage
    return FUNNEL_STAGES[: FUNNEL_STAGES.index(furthest) + 1]


def months_ending(today: date, count: int = 12) -> list[date]:
    """The first day of each of the last `count` months, oldest first, ending with this month."""
    this_month = today.year * 12 + today.month - 1
    return [date(n // 12, n % 12 + 1, 1) for n in range(this_month - count + 1, this_month + 1)]
