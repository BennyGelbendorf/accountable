import random
from concurrent.futures import ThreadPoolExecutor

import pytest
from sqlalchemy import event, insert

from backend import database
from backend.tests.conftest import OMAR


@pytest.fixture
def board(api):
    """New: a, b, c, d from the top. Proposal: x, y."""
    ids = {}
    for stage, names in (("New", "dcba"), ("Proposal", "yx")):
        for name in names:
            ids[name] = api.deal(name, stage=stage)["id"]
    api.ids = ids
    api.move = lambda name, stage, before=None, status=None: api.post(
        f"/deals/{ids[name]}/move", {"stage": stage, "before_deal_id": before and ids[before]}, status
    )
    return api


def test_new_deals_go_to_the_top(board):
    assert board.column("New") == list("abcd")


@pytest.mark.parametrize(("before", "expected"), [("x", "axy"), ("y", "xay"), (None, "xya")])
def test_to_another_column(board, before, expected):
    moved = board.move("a", "Proposal", before)
    assert (moved["stage"], moved["probability"]) == ("Proposal", 50)
    assert board.column("Proposal") == list(expected)
    assert board.column("New") == list("bcd")


@pytest.mark.parametrize(
    ("name", "before", "expected"),
    [
        ("c", "a", "cabd"),
        ("a", "c", "bacd"),
        ("b", None, "acdb"),
        ("b", "c", "abcd"),
        ("b", "b", "abcd"),
        ("d", None, "abcd"),
    ],
)
def test_within_a_column(board, name, before, expected):
    assert board.move(name, "New", before)["probability"] == 10
    assert board.column("New") == list(expected)
    assert board.get(f"/deals/{board.ids[name]}/timeline") == []


def test_into_an_empty_column(board):
    board.move("b", "Won")
    assert board.column("Won") == ["b"]


def test_no_gaps_or_repeats_after_many_moves(board):
    chance = random.Random(1)
    stages = ["New", "Proposal", "Won", "Lost"]
    columns = {"New": list("abcd"), "Proposal": list("xy"), "Won": [], "Lost": []}
    for _ in range(25):
        name, stage = chance.choice(list(board.ids)), chance.choice(stages)
        for column in columns.values():
            if name in column:
                column.remove(name)
        before = chance.choice([*columns[stage], None])
        columns[stage].insert(columns[stage].index(before) if before else len(columns[stage]), name)
        board.move(name, stage, before)
    assert {stage: board.column(stage) for stage in stages} == columns
    assert sorted(name for stage in stages for name in board.column(stage)) == sorted(board.ids)


def test_two_moves_at_once(board):
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(lambda name: board.move(name, "Won"), "abcdxy"))
    assert sorted(board.column("Won")) == list("abcdxy")


def test_a_stage_change_adds_one_entry(board):
    board.move("a", "Proposal", "y")
    board.patch(f"/deals/{board.ids['a']}", {"stage": "Negotiation"})
    board.patch(f"/deals/{board.ids['a']}", {"stage": "Negotiation", "name": "a"})
    entries = board.get(f"/deals/{board.ids['a']}/timeline")
    assert [(e["type"], e["description"]) for e in entries] == [
        ("stage_change", "Moved from Proposal to Negotiation"),
        ("stage_change", "Moved from New to Proposal"),
    ]


def test_a_stage_change_in_a_form_goes_to_the_top(board):
    board.patch(f"/deals/{board.ids['c']}", {"stage": "Proposal"})
    assert (board.column("Proposal"), board.column("New")) == (list("cxy"), list("abd"))
    board.patch(f"/deals/{board.ids['y']}", {"value_cents": 5})
    assert board.column("Proposal") == list("cxy")


def test_moving_before_a_deal_that_isnt_there_changes_nothing(board):
    before = board.get("/deals")
    board.move("a", "Proposal", "b", 409)  # in another column
    board.post(f"/deals/{board.ids['a']}/move", {"stage": "Proposal", "before_deal_id": 999}, 409)
    assert board.get("/deals") == before
    assert board.get(f"/deals/{board.ids['a']}/timeline") == []


def test_deleting_leaves_no_gap(board):
    board.delete(f"/deals/{board.ids['b']}")
    assert board.column("New") == list("acd")


def test_the_entry_and_the_deal_name_the_person_who_moved_it(board):
    omar = board.signed_in_as(OMAR)
    path = f"/deals/{board.ids['a']}"
    omar.post(f"{path}/move", {"stage": "New", "before_deal_id": None})
    assert board.get(path)["last_changed_by"] is None  # still in its column
    moved = omar.post(f"{path}/move", {"stage": "Won", "before_deal_id": None})
    assert (moved["added_by"], moved["last_changed_by"]) == ("Jane Smith", "Omar Reyes")
    assert [entry["added_by"] for entry in board.get(f"{path}/timeline")] == ["Omar Reyes"]
    assert board.get(f"/deals/{board.ids['b']}")["last_changed_by"] is None  # only made room


@pytest.mark.parametrize("cards", [5, 50])
def test_a_move_takes_as_few_statements_in_a_long_column(api, cards):
    """Each statement crosses the internet to Supabase, so there can't be one for each card."""
    with database.write() as connection:
        rows = [
            {"name": f"d{n}", "stage": stage, "probability": 10, "position": n}
            for stage in ("New", "Proposal")
            for n in range(cards)
        ]
        connection.execute(insert(database.deals), rows)
    sent = []
    engine = database._engine(database.url())
    event.listen(engine, "before_cursor_execute", lambda *call: sent.append(call[2]))
    api.post("/deals/1/move", {"stage": "Proposal", "before_deal_id": cards + 1})
    assert len(sent) <= 14, sent
    assert api.column("Proposal")[0] == "d0"
