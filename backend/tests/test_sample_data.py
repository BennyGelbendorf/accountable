from collections import Counter
from datetime import UTC, date, datetime, time

import pytest
from sqlalchemy.exc import IntegrityError

from backend import database, rules, sample_data, seed
from backend.tests.conftest import count_pictures, make_picture

DAYS = [
    date(2026, 12, 27),
    date(2026, 1, 1),
    date(2028, 2, 29),
    date(2026, 3, 31),
    date(2026, 12, 31),
    date(2026, 7, 2),
]


@pytest.mark.parametrize("today", DAYS)
def test_coverage(today):
    now = datetime.combine(today, time(23, 30)).astimezone(UTC)
    organizations, contacts, deals, activities = sample_data.build(today, now)
    assert (len(organizations), len(contacts), len(activities)) == (25, 60, 150)
    assert len(deals) == 70
    assert len({row["industry"] for row in organizations}) >= 6
    assert {row["status"] for row in contacts} == set(rules.CONTACT_STATUSES)
    assert {row["stage"] for row in deals} == set(rules.STAGE_NAMES)

    months = rules.months_ending(today)
    won = Counter(row["close_date"].replace(day=1) for row in deals if row["stage"] == "Won")
    assert sum(month in won for month in months) >= 10
    assert won[months[-1]]
    assert all(row["close_date"] <= today for row in deals if not rules.is_open(row["stage"]))

    late = [row for row in deals if rules.is_late(row["stage"], row["close_date"], today)]
    assert 3 <= len(late) <= 6
    ahead = {(row["close_date"] - today).days // 31 for row in deals if rules.is_open(row["stage"]) and row not in late}
    assert ahead == {0, 1, 2}

    due = [row["follow_up_date"] for row in activities if row["follow_up_date"] and not row["done"]]
    assert min(due) < today < max(due)
    assert today in due
    assert all(row["occurred_at"] <= now for row in activities)
    assert all((row["contact_id"] is None) != (row["deal_id"] is None) for row in activities)

    for stage in rules.STAGE_NAMES:
        places = [row["position"] for row in deals if row["stage"] == stage]
        assert places == list(range(len(places)))


def test_the_same_names_and_amounts_each_time():
    def fixed(today):
        organizations, contacts, deals, activities = sample_data.build(today, datetime.combine(today, time(12), UTC))
        return (
            organizations,
            contacts,
            [(d["name"], d["value_cents"], d["probability"]) for d in deals],
            [a["description"] for a in activities],
        )

    assert fixed(DAYS[0]) == fixed(DAYS[1]) == fixed(DAYS[2])


def test_a_new_database_is_filled_once(start_app):
    api = start_app()
    assert api.get("/sample-data") == {
        "organizations": 25,
        "contacts": 60,
        "deals": 70,
        "activities": 150,
        "total": 305,
        "own_activities_lost": 0,
    }
    assert start_app().get("/sample-data")["total"] == 305
    with database.write() as connection:
        for table in (database.activities, database.deals, database.contacts, database.organizations):
            connection.execute(table.delete())
    assert start_app().get("/contacts") == []  # an emptied database isn't filled again


def test_clearing_survives_a_restart(start_app):
    api = start_app()
    api.contact("Mine")
    api.post("/sample-data/clear", {})
    again = start_app()
    assert again.get("/sample-data")["total"] == 0
    assert [c["name"] for c in again.get("/contacts")] == ["Mine"]
    assert again.get("/deals") == again.get("/organizations") == []


def test_an_interrupted_fill_leaves_nothing(start_app, monkeypatch):
    with monkeypatch.context() as broken:
        real = sample_data.build
        broken.setattr(sample_data, "build", lambda *a: (*real(*a)[:3], [{"type": "nonsense"}]))
        with pytest.raises(IntegrityError):
            start_app()
    with database.read() as connection:
        assert database.get_meta(connection, "sample_data_loaded") is None
        assert seed.count_own_records(connection) == 0
    assert start_app().get("/sample-data")["total"] == 305


@pytest.fixture
def run_seed(monkeypatch, capsys):
    def run(answer=None) -> str:
        def ask(question):
            assert answer is not None, "it asked"
            print(question)
            return answer

        monkeypatch.setattr("builtins.input", ask)
        seed.main()
        return capsys.readouterr().out

    return run


def test_seed_runs_straight_away_with_only_sample_data(start_app, run_seed, database_file):
    api = start_app()
    deal = api.get("/deals")[0]
    api.patch(f"/deals/{deal['id']}", {"name": "Edited", "stage": "Won"})  # still a sample record
    assert str(database_file) in run_seed()
    assert "Edited" not in [d["name"] for d in api.get("/deals")]
    assert api.get("/sample-data")["total"] == 305


def test_seed_works_on_a_new_database(run_seed, start_app):
    run_seed()
    assert start_app().get("/sample-data")["total"] == 305


def test_seed_asks_before_erasing_the_owners_records(start_app, run_seed):
    api = start_app()
    api.activity("Mine", contact_id=api.contact("Mine")["id"])
    for answer in ("", "y", "no"):
        out = run_seed(answer)
        assert "2 records people have added" in out
        assert "Nothing was changed" in out
    assert len(api.get("/contacts")) == 61
    run_seed("yes")
    assert len(api.get("/contacts")) == 60


def test_sample_contacts_have_no_picture_and_seed_leaves_none(start_app, run_seed):
    api = start_app()
    assert {contact["avatar_version"] for contact in api.get("/contacts")} == {None}
    api.patch(f"/contacts/{api.get('/contacts')[0]['id']}", {"avatar": make_picture()})  # still a sample record
    assert count_pictures() == 1
    run_seed()
    assert count_pictures() == 0


def test_seed_always_asks_on_the_shared_database(start_app, run_seed, monkeypatch):
    start_app()
    monkeypatch.setattr(database, "prepare", lambda: None)
    monkeypatch.setattr(database, "is_shared", lambda: True)
    monkeypatch.setattr(database, "description", lambda: "the shared database at db.example")
    out = run_seed("no")
    assert "every record in the shared database at db.example, for everyone who uses it" in out
    assert "0 records people have added" in out
    assert "Nothing was changed" in out


def test_sample_records_say_so(start_app):
    api = start_app()
    organization = api.get("/organizations")[0]
    assert (organization["added_by"], organization["last_changed_by"]) == ("Sample data", None)
    changed = api.patch(f"/organizations/{organization['id']}", {"notes": "Edited"})
    assert (changed["added_by"], changed["last_changed_by"]) == ("Sample data", "Jane Smith")
    assert {entry["added_by"] for entry in api.get("/dashboard")["recent"]} == {"Sample data"}
