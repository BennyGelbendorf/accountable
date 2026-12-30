"""Activities, and the timelines made from them."""

from fastapi import APIRouter, HTTPException
from sqlalchemy import Connection, func, select

from backend import clock, database, schemas
from backend.database import activities, contact_avatars, contacts, deals
from backend.people import named, with_people
from backend.records import add, check_link, get_or_404
from backend.records import change as save_change
from backend.rules import FieldError
from backend.signing_in import SignedIn

router = APIRouter(prefix="/api/activities", tags=["activities"])


_NEWEST_FIRST = (activities.c.occurred_at.desc(), activities.c.id.desc())


def timeline(connection: Connection, *where, order_by=_NEWEST_FIRST, limit: int | None = None) -> list[dict]:
    """Activities with the names of what they are linked to, newest first unless told otherwise."""
    query = (
        select(
            activities,
            deals.c.name.label("deal_name"),
            contacts.c.id.label("with_contact_id"),
            contacts.c.name.label("contact_name"),
            contact_avatars.c.version.label("contact_avatar_version"),
        )
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
        .outerjoin(contacts, contacts.c.id == func.coalesce(activities.c.contact_id, deals.c.contact_id))
        .outerjoin(contact_avatars, contact_avatars.c.contact_id == contacts.c.id)
        .where(*where)
        .order_by(*order_by)
        .limit(limit)
    )
    return [named(row) for row in connection.execute(with_people(query, activities)).mappings()]


def get_logged(connection: Connection, activity_id: int) -> dict:
    """An activity that someone logged. Entries the app writes itself can't be changed."""
    activity = get_or_404(connection, activities, activity_id)
    if activity["type"] == "stage_change":
        raise HTTPException(409, "Stage changes are recorded by Accountable and can't be edited or deleted")
    return activity


def _check_done(values: dict, follow_up_date) -> None:
    """Done applies only to an activity with a follow-up date."""
    if follow_up_date is not None:
        return
    if values.get("done") and "follow_up_date" not in values:
        raise FieldError("done", "Only an activity with a follow-up date can be marked done")
    values["done"] = False


@router.post("", response_model=schemas.Activity, status_code=201)
def create(body: schemas.ActivityCreate, person: SignedIn):
    values = {"occurred_at": clock.now(), **body.sent()}
    if (body.contact_id is None) == (body.deal_id is None):
        raise FieldError("deal_id", "Choose one contact or one deal")
    _check_done(values, body.follow_up_date)
    with database.write() as connection:
        check_link(connection, contacts, "contact_id", values)
        check_link(connection, deals, "deal_id", values)
        new_id = add(connection, activities, values, person)
        return timeline(connection, activities.c.id == new_id)[0]


@router.patch("/{activity_id}", response_model=schemas.Activity)
def change(activity_id: int, body: schemas.ActivityUpdate, person: SignedIn):
    changes = body.sent()
    with database.write() as connection:
        activity = get_logged(connection, activity_id)
        if changes.get("follow_up_date", activity["follow_up_date"]) != activity["follow_up_date"]:
            changes.setdefault("done", False)  # a new date is something new to do
        _check_done(changes, changes.get("follow_up_date", activity["follow_up_date"]))
        if changes:
            save_change(connection, activities, activity_id, changes, person)
        return timeline(connection, activities.c.id == activity_id)[0]
