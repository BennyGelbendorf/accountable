"""Activities, and the timelines made from them."""

from fastapi import APIRouter, HTTPException
from sqlalchemy import Connection, func, insert, select, update

from backend import clock, database, schemas
from backend.database import activities, contacts, deals
from backend.records import check_link, get_or_404
from backend.rules import FieldError

router = APIRouter(prefix="/api/activities", tags=["activities"])


def timeline(connection: Connection, *where, order_by=(activities.c.occurred_at.desc(), activities.c.id.desc()), limit: int | None = None) -> list[dict]:
    """Activities with the names of what they are linked to, newest first unless told otherwise."""
    query = (
        select(activities, deals.c.name.label("deal_name"), contacts.c.name.label("contact_name"))
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
        .outerjoin(contacts, contacts.c.id == func.coalesce(activities.c.contact_id, deals.c.contact_id))
        .where(*where)
        .order_by(*order_by)
        .limit(limit)
    )
    return [dict(row) for row in connection.execute(query).mappings()]


def get_logged(connection: Connection, activity_id: int) -> dict:
    """An activity the owner logged. Entries the app writes itself can't be changed."""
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
def create(body: schemas.ActivityCreate):
    values = {"occurred_at": clock.now(), **body.sent()}
    if (body.contact_id is None) == (body.deal_id is None):
        raise FieldError("deal_id", "Choose one contact or one deal")
    _check_done(values, body.follow_up_date)
    with database.write() as connection:
        check_link(connection, contacts, "contact_id", values)
        check_link(connection, deals, "deal_id", values)
        new_id = connection.execute(insert(activities).values(values)).inserted_primary_key.id
        return timeline(connection, activities.c.id == new_id)[0]


@router.patch("/{activity_id}", response_model=schemas.Activity)
def change(activity_id: int, body: schemas.ActivityUpdate):
    changes = body.sent()
    with database.write() as connection:
        activity = get_logged(connection, activity_id)
        if changes.get("follow_up_date", activity["follow_up_date"]) != activity["follow_up_date"]:
            changes.setdefault("done", False)  # a new date is something new to do
        _check_done(changes, changes.get("follow_up_date", activity["follow_up_date"]))
        if changes:
            connection.execute(update(activities).where(activities.c.id == activity_id).values(changes))
        return timeline(connection, activities.c.id == activity_id)[0]
