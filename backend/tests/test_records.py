from datetime import UTC, datetime, timedelta

import pytest

from backend.tests.conftest import OMAR


def test_names_are_trimmed_and_blank_ones_refused(api):
    for kind in ("organizations", "contacts", "deals"):
        record = api.post(f"/{kind}", {"name": "  Acme  "})
        assert record["name"] == "Acme"
        for body in ({"name": "   "}, {"name": None}, {}):
            assert api.error_for("POST", f"/{kind}", body) == {"name": "This is needed"}
        for body in ({"name": ""}, {"name": None}):
            assert api.error_for("PATCH", f"/{kind}/{record['id']}", body) == {"name": "This is needed"}


def test_other_required_fields(api):
    contact = api.contact()
    assert contact["status"] == "Lead"
    for bad in (None, "Boss"):
        assert "status" in api.error_for("PATCH", f"/contacts/{contact['id']}", {"status": bad})
    deal = api.deal()
    assert (deal["stage"], deal["probability"]) == ("New", 10)
    for field in ("stage", "probability"):
        assert field in api.error_for("PATCH", f"/deals/{deal['id']}", {field: None})
    assert set(api.error_for("POST", "/activities", {"contact_id": contact["id"]})) == {"type", "description"}


@pytest.mark.parametrize("email", ["nope", "a@b", "a b@c.com", "a@b..com", "@b.com"])
def test_bad_emails_are_refused(api, email):
    assert "email" in api.error_for("POST", "/contacts", {"name": "Ann", "email": email})


@pytest.mark.parametrize(
    "website",
    [
        "javascript:alert(1)",
        "JavaScript://x.com/%0aalert(1)",
        "ftp://x.com",
        "mailto:a@b.com",
        "data:text/html,x",
        "nope",
        "two words.com",
        "http://",
        "https://a.com:99999",
    ],
)
def test_bad_websites_are_refused(api, website):
    assert "website" in api.error_for("POST", "/organizations", {"name": "Acme", "website": website})


@pytest.mark.parametrize(
    ("typed", "saved"),
    [
        ("example.com", "https://example.com"),
        ("http://example.com/a?b=1", "http://example.com/a?b=1"),
        (" HTTPS://x.co.uk ", "HTTPS://x.co.uk"),
        ("example.com:8080", "https://example.com:8080"),
        ("  ", None),
    ],
)
def test_good_websites(api, typed, saved):
    assert api.organization(website=typed)["website"] == saved


def test_optional_text_can_be_emptied(api):
    contact = api.contact(email="ann@example.com", phone=" 123 ")
    assert (contact["email"], contact["phone"]) == ("ann@example.com", "123")
    assert api.patch(f"/contacts/{contact['id']}", {"email": ""})["email"] is None


def test_numbers_out_of_range_are_refused(api):
    assert api.error_for("POST", "/deals", {"name": "D", "value_cents": -1}) == {"value_cents": "Enter 0 or more"}
    assert api.error_for("POST", "/deals", {"name": "D", "probability": 101}) == {"probability": "Enter 100 or less"}
    assert api.error_for("POST", "/deals", {"name": "D", "probability": -1}) == {"probability": "Enter 0 or more"}


def test_the_largest_value_is_given_in_dollars(api):
    assert api.deal(value_cents=10**13)["value_cents"] == 10**13
    assert api.error_for("POST", "/deals", {"name": "D", "value_cents": 10**13 + 1}) == {
        "value_cents": "Enter $100,000,000,000 or less"
    }


def test_money_is_exact_to_the_cent(api):
    organization = api.organization()
    for cents in (10, 20, 999_999_999_99):
        api.deal(value_cents=cents, organization_id=organization["id"])
    assert api.get(f"/organizations/{organization['id']}")["open_value_cents"] == 999_999_999_99 + 30


def test_main_contact_fills_an_empty_organization_only(api):
    acme, other = api.organization("Acme"), api.organization("Other")
    ann = api.contact("Ann", organization_id=acme["id"])
    assert api.deal(contact_id=ann["id"])["organization_name"] == "Acme"
    assert api.deal(contact_id=ann["id"], organization_id=other["id"])["organization_name"] == "Other"
    empty, chosen = api.deal(), api.deal(organization_id=other["id"])
    assert api.patch(f"/deals/{empty['id']}", {"contact_id": ann["id"]})["organization_name"] == "Acme"
    assert api.patch(f"/deals/{chosen['id']}", {"contact_id": ann["id"]})["organization_name"] == "Other"
    # None chosen together with the contact is kept.
    assert api.deal(contact_id=ann["id"], organization_id=None)["organization_name"] is None
    assert (
        api.patch(f"/deals/{api.deal()['id']}", {"contact_id": ann["id"], "organization_id": None})["organization_name"]
        is None
    )
    # The two aren't forced to match, so it can be emptied again.
    assert api.patch(f"/deals/{empty['id']}", {"organization_id": None})["organization_name"] is None


def test_an_activity_needs_exactly_one_contact_or_deal(api):
    ann, deal = api.contact(), api.deal()
    body = {"type": "call", "description": "Hi"}
    assert "deal_id" in api.error_for("POST", "/activities", body)
    assert "deal_id" in api.error_for("POST", "/activities", {**body, "contact_id": ann["id"], "deal_id": deal["id"]})
    assert api.post("/activities", {**body, "deal_id": deal["id"]})["deal_name"] == "Deal"
    assert "type" in api.error_for("POST", "/activities", {**body, "type": "stage_change", "deal_id": deal["id"]})


def test_done_goes_with_a_follow_up_date(api):
    ann = api.contact()
    activity = api.activity(contact_id=ann["id"], follow_up_date="2026-01-05")
    path = f"/activities/{activity['id']}"
    assert activity["done"] is False
    assert api.patch(path, {"done": True})["done"] is True
    assert api.patch(path, {"done": False})["done"] is False
    api.patch(path, {"done": True})
    cleared = api.patch(path, {"follow_up_date": None})
    assert (cleared["done"], cleared["follow_up_date"]) == (False, None)
    assert "done" in api.error_for("PATCH", path, {"done": True})
    assert "done" in api.error_for(
        "POST", "/activities", {"type": "note", "description": "x", "contact_id": ann["id"], "done": True}
    )


def test_a_done_follow_up_with_a_new_date_is_to_do_again(api):
    activity = api.activity(contact_id=api.contact()["id"], follow_up_date="2026-01-05", done=True)
    path = f"/activities/{activity['id']}"
    assert api.patch(path, {"follow_up_date": "2026-01-05", "description": "Same date"})["done"] is True
    assert api.patch(path, {"follow_up_date": "2026-02-05"})["done"] is False
    assert api.patch(path, {"follow_up_date": "2026-03-05", "done": True})["done"] is True


def test_a_year_typed_with_two_digits_is_refused(api):
    message = "Enter a date in 2000 or later, with the year in full"
    ann = api.contact()
    assert api.error_for("POST", "/deals", {"name": "D", "close_date": "0026-12-27"}) == {"close_date": message}
    logged = {"type": "note", "description": "x", "contact_id": ann["id"]}
    assert api.error_for("POST", "/activities", {**logged, "follow_up_date": "0027-12-30"}) == {
        "follow_up_date": message
    }
    assert api.error_for("POST", "/activities", {**logged, "occurred_at": "0026-12-27T10:00:00Z"}) == {
        "occurred_at": message
    }
    assert api.deal(close_date="2000-01-01")["close_date"] == "2000-01-01"


def test_numbers_too_large_for_the_database_are_missing_records(api):
    huge = 10**20
    for path in (
        f"/organizations/{huge}",
        f"/contacts/{huge}",
        f"/deals/{huge}",
        f"/deals/{huge}/timeline",
        f"/deals/-{huge}",
    ):
        assert "no longer exists" in api.get(path, 404)["message"]
    assert "contact_id" in api.error_for("POST", "/deals", {"name": "D", "contact_id": huge})


def test_missing_records_give_404(api):
    for path in (
        "/organizations/9",
        "/contacts/9",
        "/deals/9",
        "/contacts/9/timeline",
        "/deals/9/timeline",
        "/deals/9/delete-impact",
    ):
        assert "no longer exists" in api.get(path, 404)["message"]
    for path in ("/organizations/9", "/contacts/9", "/deals/9", "/activities/9"):
        api.patch(path, {}, 404)
        api.delete(path, 404)


def test_links_to_missing_records_name_the_field(api):
    assert api.error_for("POST", "/contacts", {"name": "A", "organization_id": 9}) == {
        "organization_id": "This organization no longer exists"
    }
    assert api.error_for("POST", "/deals", {"name": "A", "contact_id": 9}) == {
        "contact_id": "This contact no longer exists"
    }


def test_unknown_fields_are_refused(api):
    assert "is_sample" in api.error_for("POST", "/contacts", {"name": "A", "is_sample": True})


def test_the_organizations_list_counts_open_deals_only(api):
    acme, quiet = api.organization("Acme"), api.organization("Quiet")
    api.contact("Ann", organization_id=acme["id"])
    api.contact("Bob", organization_id=acme["id"])
    for stage, cents in (("New", 100), ("Proposal", 250), ("New", None), ("Won", 1000), ("Lost", 2000)):
        api.deal(stage=stage, value_cents=cents, organization_id=acme["id"])
    listed = {
        row["name"]: (row["contact_count"], row["open_deal_count"], row["open_value_cents"])
        for row in api.get("/organizations")
    }
    assert listed == {"Acme": (2, 3, 350), "Quiet": (0, 0, 0)}
    page = api.get(f"/organizations/{acme['id']}")
    assert ([c["name"] for c in page["contacts"]], len(page["deals"])) == (["Ann", "Bob"], 5)
    assert api.get(f"/organizations/{quiet['id']}")["deals"] == []


def test_who_added_and_who_last_changed_a_record(api):
    omar = api.signed_in_as(OMAR)
    for kind in ("organizations", "contacts", "deals"):
        record = api.post(f"/{kind}", {"name": "A"})
        assert (record["added_by"], record["last_changed_by"]) == ("Jane Smith", None)
        assert datetime.now(UTC) - datetime.fromisoformat(record["created_at"]) < timedelta(minutes=1)
        path = f"/{kind}/{record['id']}"
        assert omar.patch(path, {})["last_changed_by"] is None  # nothing was changed
        omar.patch(path, {"name": "B"})
        for shown in (api.get(path), api.get(f"/{kind}")[0]):
            assert (shown["added_by"], shown["last_changed_by"]) == ("Jane Smith", "Omar Reyes")


def test_marking_a_follow_up_done_is_a_change(api):
    note = api.activity(contact_id=api.contact()["id"], follow_up_date="2026-01-05")
    changed = api.signed_in_as(OMAR).patch(f"/activities/{note['id']}", {"done": True})
    assert (changed["added_by"], changed["last_changed_by"]) == ("Jane Smith", "Omar Reyes")


@pytest.mark.parametrize("field", ["created_by", "updated_by", "added_by", "last_changed_by"])
def test_a_request_cant_name_a_person(api, field):
    contact = api.contact()
    assert field in api.error_for("POST", "/contacts", {"name": "A", field: OMAR})
    assert field in api.error_for("PATCH", f"/contacts/{contact['id']}", {field: OMAR})


def test_a_character_postgres_cant_save_is_refused(api):
    message = "This has a character that can't be saved"
    assert api.error_for("POST", "/organizations", {"name": "A\0", "notes": "B\0"}) == {
        "name": message,
        "notes": message,
    }


def test_lists_are_sorted_by_name_whatever_the_case(api):
    for name in ("zebra", "Apple", "mango", "Élan"):
        api.organization(name)
        api.contact(name)
    for kind in ("organizations", "contacts"):
        assert [record["name"] for record in api.get(f"/{kind}")] == ["Apple", "mango", "zebra", "Élan"]


def test_ids_beyond_what_postgres_can_look_up_are_missing_records(api):
    assert "no longer exists" in api.get(f"/deals/{2**31}", 404)["message"]
