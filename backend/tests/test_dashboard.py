"""The figures, checked against 12 deals worked out by hand for May 20, 2026."""

from datetime import UTC, date, datetime

from sqlalchemy import insert

from backend import clock, database
from backend.database import deals

TODAY = date(2026, 5, 20)

# name, stage, dollars, probability, close date, lost from
BY_HAND = [
    ("n1", "New", 1000, 10, None, None),
    ("n2", "New", None, 10, date(2026, 6, 1), None),
    ("q1", "Qualified", 2000, 25, date(2026, 5, 1), None),
    ("p1", "Proposal", 4000, 60, None, None),
    ("g1", "Negotiation", 8000, 75, None, None),
    ("w1", "Won", 100, 100, date(2026, 5, 31), "Negotiation"),  # last day of the window
    ("w2", "Won", 200, 100, date(2026, 5, 1), None),
    ("w3", "Won", 400, 100, date(2026, 4, 30), "New"),
    ("w4", "Won", 800, 100, date(2025, 6, 1), "Negotiation"),  # first day of the window
    ("w5", "Won", 9999, 100, date(2025, 5, 31), "Negotiation"),  # the day before it
    ("l1", "Lost", 10, 0, date(2026, 1, 1), "Proposal"),
    ("l2", "Lost", 20, 0, date(2025, 12, 31), None),  # created as Lost
    ("l3", "Lost", 5000, 0, date(2025, 5, 31), "Proposal"),
]


def add_deals():
    keys = ("name", "stage", "value_cents", "probability", "close_date", "lost_from_stage")
    rows: list[dict] = [dict(zip(keys, row, strict=True)) for row in BY_HAND]
    for position, row in enumerate(rows):
        row["position"] = position
        row["value_cents"] = None if row["value_cents"] is None else row["value_cents"] * 100
    with database.write() as connection:
        connection.execute(insert(deals), rows)


def test_figures(api, set_today):
    set_today(TODAY)
    add_deals()
    shown = api.get("/dashboard")
    assert shown["open_value_cents"] == 15_000_00
    assert shown["expected_cents"] == (100 + 500 + 2400 + 6000) * 100
    assert (shown["won_this_month_cents"], shown["won_last_month_cents"]) == (300_00, 400_00)
    assert [(p["stage"], p["count"], p["value_cents"], p["expected_cents"]) for p in shown["pipeline"]] == [
        ("New", 2, 1000_00, 100_00),
        ("Qualified", 1, 2000_00, 500_00),
        ("Proposal", 1, 4000_00, 2400_00),
        ("Negotiation", 1, 8000_00, 6000_00),
    ]
    for total, part in (("open_value_cents", "value_cents"), ("expected_cents", "expected_cents")):
        assert shown[total] == sum(stage[part] for stage in shown["pipeline"])


def test_twelve_months_across_a_year_end(api, set_today):
    set_today(TODAY)
    add_deals()
    months = api.get("/dashboard")["months"]
    assert [m["month"][:7] for m in months] == [f"2025-{n:02}" for n in range(6, 13)] + [
        f"2026-{n:02}" for n in range(1, 6)
    ]
    won = {m["month"][:7]: (m["revenue_cents"], m["count"]) for m in months if m["count"]}
    assert won == {"2025-06": (800_00, 1), "2026-04": (400_00, 1), "2026-05": (300_00, 2)}


def test_funnel(api, set_today):
    set_today(TODAY)
    add_deals()
    shown = api.get("/dashboard")
    won = 100 + 200 + 400 + 800
    assert [(f["stage"], f["value_cents"] // 100) for f in shown["funnel"]] == [
        ("New", 15_000 + won + 10 + 20),
        ("Qualified", 14_000 + won + 10),
        ("Proposal", 12_000 + won + 10),
        ("Negotiation", 8_000 + won),
        ("Won", won),
    ]
    assert shown["funnel"][-1]["value_cents"] == sum(m["revenue_cents"] for m in shown["months"])


def test_follow_ups(api, set_today):
    set_today(TODAY)
    ann = api.contact("Ann")
    deal = api.deal("Desks", contact_id=ann["id"])
    for text, due in (
        ("tomorrow", "2026-05-21"),
        ("today", "2026-05-20"),
        ("yesterday", "2026-05-19"),
        ("long ago", "2026-01-01"),
    ):
        api.activity(text, deal_id=deal["id"], follow_up_date=due)
    api.activity("done", contact_id=ann["id"], follow_up_date="2026-01-01", done=True)
    api.activity("no date", contact_id=ann["id"])
    shown = api.get("/dashboard")
    assert [f["description"] for f in shown["follow_ups"]] == ["long ago", "yesterday", "today", "tomorrow"]
    assert shown["overdue_count"] == 2
    assert (shown["follow_ups"][0]["deal_name"], shown["follow_ups"][0]["contact_name"]) == ("Desks", "Ann")


def test_recent_activity(api, set_today):
    set_today(TODAY)
    ann = api.contact()
    for day in range(1, 13):
        api.activity(f"May {day}", contact_id=ann["id"], occurred_at=f"2026-05-{day:02}T09:00:00Z")
    api.activity("Later", contact_id=ann["id"], occurred_at="2026-05-21T09:00:00Z")
    assert [r["description"] for r in api.get("/dashboard")["recent"]] == [f"May {day}" for day in range(12, 2, -1)]


def test_an_empty_database(api):
    shown = api.get("/dashboard")
    assert all(
        shown[key] == 0
        for key in (
            "open_value_cents",
            "expected_cents",
            "won_this_month_cents",
            "won_last_month_cents",
            "overdue_count",
        )
    )
    assert (len(shown["pipeline"]), len(shown["months"]), len(shown["funnel"])) == (4, 12, 5)
    assert shown["follow_ups"] == shown["recent"] == []


def test_today_is_the_date_where_the_person_is(api, monkeypatch):
    """At this moment it is already June 1 in Auckland, and still May 31 in Los Angeles."""
    monkeypatch.setattr(clock, "now", lambda: datetime(2026, 5, 31, 18, 0, tzinfo=UTC))
    api.deal("Due", close_date="2026-05-31", value_cents=100)
    api.deal("Won in May", stage="Won", close_date="2026-05-20", value_cents=500)
    api.activity("Call", contact_id=api.contact()["id"], follow_up_date="2026-05-31")

    def seen(zone):
        api.headers["X-Time-Zone"] = zone
        shown = api.get("/dashboard")
        late = {deal["name"]: deal["is_late"] for deal in api.get("/deals")}["Due"]
        return late, shown["overdue_count"], shown["months"][-1]["month"], shown["won_this_month_cents"]

    assert seen("Pacific/Auckland") == (True, 1, "2026-06-01", 0)
    assert seen("America/Los_Angeles") == (False, 0, "2026-05-01", 500)
    for unknown in ("Nowhere/Special", "../../etc/passwd", "America", ""):
        assert seen(unknown) == (False, 0, "2026-05-01", 500)
    api.headers["X-Time-Zone"] = "Pacific/Auckland"
    assert api.deal("Closed now", stage="Won")["close_date"] == "2026-06-01"
