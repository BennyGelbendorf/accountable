def test_newest_first(api):
    ann = api.contact()
    for description, when in (
        ("middle", "2026-02-02T10:00:00Z"),
        ("newest", "2026-02-02T10:00:00-05:00"),
        ("oldest", "2026-01-01T00:00:00Z"),
    ):
        api.activity(description, contact_id=ann["id"], occurred_at=when)
    entries = api.get(f"/contacts/{ann['id']}/timeline")
    assert [e["description"] for e in entries] == ["newest", "middle", "oldest"]
    assert entries[0]["occurred_at"] == "2026-02-02T15:00:00Z"


def test_a_contact_has_the_entries_of_their_deals(api):
    ann, bob = api.contact("Ann"), api.contact("Bob")
    deal = api.deal("Desks", contact_id=ann["id"])
    api.activity("On Ann", contact_id=ann["id"])
    api.activity("On Desks", deal_id=deal["id"])
    api.post(f"/deals/{deal['id']}/move", {"stage": "Won", "before_deal_id": None})

    def seen(contact):
        return [(e["description"], e["deal_name"]) for e in api.get(f"/contacts/{contact['id']}/timeline")]

    of_deal = [("Moved from New to Won", "Desks"), ("On Desks", "Desks")]
    assert seen(ann) == [*of_deal, ("On Ann", None)]
    assert seen(bob) == []
    assert [e["description"] for e in api.get(f"/deals/{deal['id']}/timeline")] == ["Moved from New to Won", "On Desks"]

    assert {e["with_contact_id"] for e in api.get(f"/contacts/{ann['id']}/timeline")} == {ann["id"]}

    api.patch(f"/deals/{deal['id']}", {"contact_id": bob["id"]})
    assert {e["with_contact_id"] for e in api.get(f"/deals/{deal['id']}/timeline")} == {bob["id"]}
    assert (seen(ann), seen(bob)) == ([("On Ann", None)], of_deal)


def test_stage_changes_are_read_only(api):
    deal = api.deal()
    api.patch(f"/deals/{deal['id']}", {"stage": "Won"})
    [entry] = api.get(f"/deals/{deal['id']}/timeline")
    api.patch(f"/activities/{entry['id']}", {"description": "Changed"}, 409)
    api.delete(f"/activities/{entry['id']}", 409)
    assert api.get(f"/deals/{deal['id']}/timeline") == [entry]


def test_edit_and_delete_an_activity(api):
    note = api.activity(contact_id=api.contact()["id"])
    changed = api.patch(f"/activities/{note['id']}", {"type": "email", "description": " Sent it "})
    assert (changed["type"], changed["description"], changed["occurred_at"]) == (
        "email",
        "Sent it",
        note["occurred_at"],
    )
    api.delete(f"/activities/{note['id']}", 204)
    assert api.get(f"/contacts/{note['contact_id']}/timeline") == []
