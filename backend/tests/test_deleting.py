from sqlalchemy import event, insert, update

from backend import database
from backend.database import activities, contacts, deals, organizations
from backend.tests.conftest import count_pictures, make_picture


def impact(api, path):
    return {key: value for key, value in api.get(f"{path}/delete-impact").items() if value}


def test_organization(api):
    acme = api.organization()
    ann = api.contact(organization_id=acme["id"])
    deal = api.deal(organization_id=acme["id"], contact_id=ann["id"])
    path = f"/organizations/{acme['id']}"
    assert impact(api, path) == {"contacts_kept": 1, "deals_kept": 1}
    api.delete(path, 204)
    assert api.get(f"/contacts/{ann['id']}")["organization_id"] is None
    kept = api.get(f"/deals/{deal['id']}")
    assert (kept["organization_id"], kept["contact_id"]) == (None, ann["id"])


def test_contact(api):
    ann = api.contact()
    deal = api.deal(contact_id=ann["id"])
    api.activity("On Ann", contact_id=ann["id"])
    api.activity("On the deal", deal_id=deal["id"])
    path = f"/contacts/{ann['id']}"
    assert impact(api, path) == {"deals_kept": 1, "activities_deleted": 1}
    api.delete(path, 204)
    assert api.get(f"/deals/{deal['id']}")["contact_id"] is None
    assert [e["description"] for e in api.get(f"/deals/{deal['id']}/timeline")] == ["On the deal"]


def test_a_contacts_picture_goes_with_it(api):
    ann, bob = api.contact(avatar=make_picture()), api.contact(avatar=make_picture())
    api.delete(f"/contacts/{ann['id']}", 204)
    assert count_pictures() == 1
    mark_as_sample((contacts, bob))
    api.post("/sample-data/clear", {})
    assert count_pictures() == 0


def test_deal_with_a_main_contact(api):
    acme = api.organization()
    ann = api.contact("Ann", organization_id=acme["id"])
    deal = api.deal(contact_id=ann["id"])
    api.activity("Kept", deal_id=deal["id"], follow_up_date="2026-01-01")
    api.patch(f"/deals/{deal['id']}", {"stage": "Won"})
    path = f"/deals/{deal['id']}"
    assert impact(api, path) == {"activities_moved": 1, "moved_to": "Ann"}
    api.delete(path, 204)
    [entry] = api.get(f"/contacts/{ann['id']}/timeline")
    assert (entry["description"], entry["contact_id"], entry["deal_id"], entry["follow_up_date"]) == (
        "Kept",
        ann["id"],
        None,
        "2026-01-01",
    )
    api.get(f"/organizations/{acme['id']}")


def test_deal_without_a_main_contact(api):
    deal = api.deal()
    note = api.activity(deal_id=deal["id"])
    api.patch(f"/deals/{deal['id']}", {"stage": "Won"})
    assert impact(api, f"/deals/{deal['id']}") == {"activities_deleted": 1}
    api.delete(f"/deals/{deal['id']}", 204)
    api.patch(f"/activities/{note['id']}", {}, 404)


def mark_as_sample(*records):
    with database.write() as connection:
        for table, record in records:
            connection.execute(update(table).where(table.c.id == record["id"]).values(is_sample=True))


def test_clearing_keeps_and_unlinks_the_owners_records(api):
    sample_org, own_org = api.organization("Sample org"), api.organization("Own org")
    sample_ann = api.contact("Sample Ann", organization_id=sample_org["id"])
    own_bob = api.contact("Own Bob", organization_id=sample_org["id"])
    held = api.deal("Sample, held by Bob", contact_id=own_bob["id"])
    unheld = api.deal("Sample, no contact")
    both = api.deal("Sample, with sample contact", contact_id=sample_ann["id"])
    own_deal = api.deal("Own deal", organization_id=sample_org["id"], contact_id=sample_ann["id"])
    sample_note = api.activity("Sample note", contact_id=own_bob["id"])
    mark_as_sample(
        (organizations, sample_org),
        (contacts, sample_ann),
        (deals, held),
        (deals, unheld),
        (deals, both),
        (activities, sample_note),
    )
    api.activity("moves to Bob", deal_id=held["id"])
    api.activity("lost with the deal", deal_id=unheld["id"])
    api.activity("lost with both", deal_id=both["id"])
    api.activity("lost with Ann", contact_id=sample_ann["id"])
    api.activity("stays", deal_id=own_deal["id"])
    # A sample record the owner has edited is still a sample record.
    api.patch(f"/organizations/{sample_org['id']}", {"name": "Edited"})
    api.post(f"/deals/{held['id']}/move", {"stage": "Won", "before_deal_id": None})

    expected = {"organizations": 1, "contacts": 1, "deals": 3, "activities": 1, "total": 6, "own_activities_lost": 3}
    assert api.get("/sample-data") == expected
    assert api.post("/sample-data/clear", {}) == expected
    assert api.get("/sample-data") == dict.fromkeys(expected, 0)

    assert [o["name"] for o in api.get("/organizations")] == [own_org["name"]]
    assert [(c["name"], c["organization_id"]) for c in api.get("/contacts")] == [("Own Bob", None)]
    [kept] = api.get("/deals")
    assert (kept["name"], kept["organization_id"], kept["contact_id"], kept["position"]) == ("Own deal", None, None, 0)
    assert [e["description"] for e in api.get(f"/contacts/{own_bob['id']}/timeline")] == ["moves to Bob"]
    assert [e["description"] for e in api.get(f"/deals/{own_deal['id']}/timeline")] == ["stays"]


def test_the_sample_count_reaches_zero_by_hand(api):
    with database.write() as connection:
        connection.execute(insert(contacts).values(name="Sample", status="Lead", is_sample=True))
    [contact] = api.get("/contacts")
    assert api.get("/sample-data")["total"] == 1
    api.delete(f"/contacts/{contact['id']}")
    assert api.get("/sample-data")["total"] == 0


def test_deleting_a_linked_record_isnt_a_change_by_someone(api):
    acme = api.organization()
    ann = api.contact(organization_id=acme["id"])
    deal = api.deal(contact_id=ann["id"])
    note = api.activity(deal_id=deal["id"])
    api.delete(f"/organizations/{acme['id']}", 204)
    api.delete(f"/deals/{deal['id']}", 204)
    assert api.get(f"/contacts/{ann['id']}")["last_changed_by"] is None
    [moved] = api.get(f"/contacts/{ann['id']}/timeline")
    assert (moved["id"], moved["added_by"], moved["last_changed_by"]) == (note["id"], "Jane Smith", None)


def test_clearing_takes_few_statements(start_app):
    api = start_app()
    sent = []
    event.listen(database._engine(database.url()), "before_cursor_execute", lambda *call: sent.append(call[2]))
    assert api.post("/sample-data/clear", {})["total"] == 305
    assert len(sent) <= 40, len(sent)
