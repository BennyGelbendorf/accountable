from datetime import date

import pytest

from backend import rules

TODAY = date(2026, 5, 20)
SOON = date(2026, 6, 30)


def deal(**values) -> dict:
    return {
        "stage": "New",
        "probability": 10,
        "close_date": None,
        "expected_close_date": None,
        "lost_from_stage": None,
        **values,
    }


def changed(before: dict, **changes) -> dict:
    return {**before, **rules.change_deal(before, changes, TODAY)}


def path(start: dict, *stages: str) -> dict:
    for stage in stages:
        start = changed(start, stage=stage)
    return start


@pytest.mark.parametrize(
    ("stage", "usual"),
    [("New", 10), ("Qualified", 25), ("Proposal", 50), ("Negotiation", 75), ("Won", 100), ("Lost", 0)],
)
def test_each_stage_has_its_usual_probability(stage, usual):
    assert rules.new_deal({"stage": stage}, TODAY)["probability"] == usual
    start = deal(stage="Proposal" if stage == "New" else "New", probability=33)
    assert changed(start, stage=stage)["probability"] == usual


def test_a_probability_set_by_hand_lasts_until_the_stage_changes():
    by_hand = changed(deal(), probability=60)
    assert by_hand["probability"] == 60
    assert changed(by_hand, name="Other")["probability"] == 60
    assert changed(by_hand, stage="New")["probability"] == 60  # the same stage isn't a change
    assert changed(by_hand, stage="Qualified")["probability"] == 25
    assert changed(by_hand, stage="Qualified", probability=40)["probability"] == 40


def test_won_is_always_100_and_lost_always_0():
    assert changed(deal(), stage="Won", probability=40)["probability"] == 100
    assert changed(deal(), stage="Lost", probability=40)["probability"] == 0
    assert changed(path(deal(), "Won"), probability=40)["probability"] == 100
    assert rules.new_deal({"stage": "Lost", "probability": 40}, TODAY)["probability"] == 0


@pytest.mark.parametrize("closed", ["Won", "Lost"])
def test_closing_sets_the_date(closed):
    assert path(deal(close_date=SOON), closed)["close_date"] == TODAY
    given = date(2026, 5, 1)
    assert changed(deal(close_date=SOON), stage=closed, close_date=given)["close_date"] == given
    with pytest.raises(rules.FieldError) as error:
        changed(path(deal(), closed), close_date=None)
    assert error.value.field == "close_date"
    with pytest.raises(rules.FieldError):
        changed(deal(), stage=closed, close_date=None)


def test_reopening_restores_the_expected_date():
    assert path(deal(close_date=SOON), "Won", "Proposal")["close_date"] == SOON
    assert path(deal(), "Won", "Proposal")["close_date"] is None
    assert path(deal(close_date=SOON), "Won", "Lost", "Won", "New")["close_date"] == SOON
    assert changed(path(deal(close_date=SOON), "Won"), stage="New", close_date=TODAY)["close_date"] == TODAY
    assert path(deal(close_date=SOON), "Won", "New")["expected_close_date"] is None


def test_editing_the_date_and_stage_together_remembers_the_old_expected_date():
    closed = changed(deal(close_date=SOON), stage="Won", close_date=date(2026, 5, 2))
    assert path(closed, "New")["close_date"] == SOON


def test_an_expected_date_changed_while_closing_is_restored():
    later = date(2026, 7, 31)
    assert path(changed(deal(close_date=SOON), stage="Won", expected_close_date=later), "New")["close_date"] == later
    assert path(changed(deal(close_date=SOON), stage="Won", expected_close_date=None), "New")["close_date"] is None
    assert (
        changed(deal(close_date=SOON), expected_close_date=later)["expected_close_date"] is None
    )  # an open deal has none
    assert "expected_close_date" not in rules.new_deal({"stage": "New", "expected_close_date": later}, TODAY)


@pytest.mark.parametrize("stage", ["Won", "Lost"])
def test_a_deal_created_closed_has_a_date(stage):
    assert rules.new_deal({"stage": stage}, TODAY)["close_date"] == TODAY
    assert rules.new_deal({"stage": stage, "close_date": None}, TODAY)["close_date"] == TODAY
    assert rules.new_deal({"stage": stage, "close_date": SOON}, TODAY)["close_date"] == SOON
    assert rules.new_deal({"stage": "New"}, TODAY).get("close_date") is None


def test_the_stage_it_was_lost_from():
    assert path(deal(stage="Proposal"), "Lost")["lost_from_stage"] == "Proposal"
    assert path(deal(stage="Negotiation"), "Won", "Lost")["lost_from_stage"] == "Negotiation"
    assert path(deal(stage="Negotiation"), "Lost", "Won", "Lost")["lost_from_stage"] == "Negotiation"
    assert path(deal(stage="Proposal"), "Lost", "Qualified")["lost_from_stage"] is None
    assert path(deal(stage="Proposal"), "Lost", "Qualified", "Lost")["lost_from_stage"] == "Qualified"


def test_the_funnel_stages_a_deal_reached():
    assert rules.stages_reached("New", None) == ["New"]
    assert rules.stages_reached("Won", "Negotiation") == ["New", "Qualified", "Proposal", "Negotiation", "Won"]
    assert rules.stages_reached("Lost", "Proposal") == ["New", "Qualified", "Proposal"]
    assert rules.stages_reached("Lost", None) == ["New"]  # created as Lost


def test_late():
    yesterday = date(2026, 5, 19)
    assert rules.is_late("New", yesterday, TODAY)
    assert not rules.is_late("New", TODAY, TODAY)
    assert not rules.is_late("Won", yesterday, TODAY)
    assert not rules.is_late("Lost", yesterday, TODAY)
    assert not rules.is_late("New", None, TODAY)


def test_expected_revenue_is_rounded_to_the_cent():
    assert rules.expected_cents(None, 50) == 0
    assert rules.expected_cents(4_800_000, 80) == 3_840_000
    assert rules.expected_cents(1, 50) == 1
    assert rules.expected_cents(1, 49) == 0


@pytest.mark.parametrize(
    ("today", "first", "last"),
    [
        (date(2026, 1, 1), date(2025, 2, 1), date(2026, 1, 1)),
        (date(2028, 2, 29), date(2027, 3, 1), date(2028, 2, 1)),
        (date(2026, 3, 31), date(2025, 4, 1), date(2026, 3, 1)),
        (date(2026, 12, 31), date(2026, 1, 1), date(2026, 12, 1)),
    ],
)
def test_the_last_12_months(today, first, last):
    months = rules.months_ending(today)
    assert (len(months), months[0], months[-1]) == (12, first, last)


def test_the_api_follows_the_same_rules(api, set_today):
    set_today(TODAY)
    made = api.deal(stage="Proposal", close_date="2026-05-19")
    assert made["is_late"] is True
    won = api.patch(f"/deals/{made['id']}", {"stage": "Won"})
    assert (won["close_date"], won["probability"], won["is_late"]) == ("2026-05-20", 100, False)
    assert api.error_for("PATCH", f"/deals/{made['id']}", {"close_date": None}) == {
        "close_date": "A won deal needs a close date"
    }
    assert api.patch(f"/deals/{made['id']}", {"stage": "New"})["close_date"] == "2026-05-19"


def test_today_is_the_owners_date_late_in_the_evening(monkeypatch):
    """Just before and after local midnight, whatever the UTC date is."""
    from datetime import datetime, timedelta

    from backend import clock

    midnight = datetime(2026, 5, 21).astimezone()
    monkeypatch.setattr(clock, "now", lambda: midnight - timedelta(minutes=1))
    assert clock.today() == date(2026, 5, 20)
    monkeypatch.setattr(clock, "now", lambda: midnight)
    assert clock.today() == date(2026, 5, 21)
