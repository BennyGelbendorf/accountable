"""Every dashboard figure and list."""

from datetime import date

from fastapi import APIRouter
from sqlalchemy import select

from backend import clock, database, rules, schemas
from backend.activities import timeline
from backend.database import activities, deals

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])

RECENT_ENTRIES = 10


def figures(all_deals: list[dict], today: date) -> dict:
    """The figures that come from deals. A deal with no value counts as $0."""
    pipeline = {
        stage: {"stage": stage, "count": 0, "value_cents": 0, "expected_cents": 0} for stage in rules.OPEN_STAGES
    }
    months: dict[date, dict] = {
        month: {"month": month, "revenue_cents": 0, "count": 0} for month in rules.months_ending(today)
    }
    funnel = dict.fromkeys(rules.FUNNEL_STAGES, 0)

    for deal in all_deals:
        stage, value = deal["stage"], deal["value_cents"] or 0
        if rules.is_open(stage):
            pipeline[stage]["count"] += 1
            pipeline[stage]["value_cents"] += value
            pipeline[stage]["expected_cents"] += rules.expected_cents(value, deal["probability"])
        else:
            month = months.get(deal["close_date"].replace(day=1))
            if month is None:
                continue  # closed outside the last 12 months
            if stage == "Won":
                month["revenue_cents"] += value
                month["count"] += 1
        for reached in rules.stages_reached(stage, deal["lost_from_stage"]):
            funnel[reached] += value

    by_month = list(months.values())
    return {
        "open_value_cents": sum(stage["value_cents"] for stage in pipeline.values()),
        "expected_cents": sum(stage["expected_cents"] for stage in pipeline.values()),
        "won_this_month_cents": by_month[-1]["revenue_cents"],
        "won_last_month_cents": by_month[-2]["revenue_cents"],
        "pipeline": list(pipeline.values()),
        "months": by_month,
        "funnel": [{"stage": stage, "value_cents": value} for stage, value in funnel.items()],
    }


@router.get("", response_model=schemas.Dashboard)
def read():
    today = clock.today()
    columns = (deals.c.stage, deals.c.value_cents, deals.c.probability, deals.c.close_date, deals.c.lost_from_stage)
    with database.read() as connection:
        all_deals = [dict(row) for row in connection.execute(select(*columns)).mappings()]
        follow_ups = timeline(
            connection,
            activities.c.follow_up_date.is_not(None),
            ~activities.c.done,
            order_by=(activities.c.follow_up_date, activities.c.id),
        )
        recent = timeline(connection, activities.c.occurred_at <= clock.now(), limit=RECENT_ENTRIES)
    return {
        **figures(all_deals, today),
        "overdue_count": sum(entry["follow_up_date"] < today for entry in follow_ups),
        "follow_ups": follow_ups,
        "recent": recent,
    }
