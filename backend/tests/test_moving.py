import random
from concurrent.futures import ThreadPoolExecutor

import pytest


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
    for _ in range(60):
        name, stage = chance.choice(list(board.ids)), chance.choice(stages)
        others = [other for other in board.column(stage) if other != name]
        board.move(name, stage, chance.choice([*others, None]))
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
