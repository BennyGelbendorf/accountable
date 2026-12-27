from fastapi import APIRouter
from sqlalchemy import Connection, func, insert, select, update

from backend import database, schemas
from backend.activities import timeline
from backend.database import activities, contacts, deals, organizations
from backend.deals import list_deals
from backend.records import check_link, get_or_404

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


def list_contacts(connection: Connection, *where) -> list[dict]:
    query = (
        select(contacts, organizations.c.name.label("organization_name"))
        .outerjoin(organizations)
        .where(*where)
        .order_by(func.lower(contacts.c.name), contacts.c.id)
    )
    return [dict(row) for row in connection.execute(query).mappings()]


def _page(connection: Connection, contact_id: int) -> dict:
    get_or_404(connection, contacts, contact_id)
    [contact] = list_contacts(connection, contacts.c.id == contact_id)
    return {**contact, "deals": list_deals(connection, deals.c.contact_id == contact_id)}


@router.get("", response_model=list[schemas.Contact])
def list_all():
    with database.read() as connection:
        return list_contacts(connection)


@router.get("/{contact_id}", response_model=schemas.ContactPage)
def read_one(contact_id: int):
    with database.read() as connection:
        return _page(connection, contact_id)


@router.get("/{contact_id}/timeline", response_model=list[schemas.Activity])
def read_timeline(contact_id: int):
    """Everything logged on the contact, and on the deals where they are the main contact."""
    with database.read() as connection:
        get_or_404(connection, contacts, contact_id)
        return timeline(connection, (activities.c.contact_id == contact_id) | (deals.c.contact_id == contact_id))


@router.post("", response_model=schemas.ContactPage, status_code=201)
def create(body: schemas.ContactCreate):
    values = {"status": body.status, **body.sent()}
    with database.write() as connection:
        check_link(connection, organizations, "organization_id", values)
        new_id = connection.execute(insert(contacts).values(values)).inserted_primary_key.id
        return _page(connection, new_id)


@router.patch("/{contact_id}", response_model=schemas.ContactPage)
def change(contact_id: int, body: schemas.ContactUpdate):
    changes = body.sent()
    with database.write() as connection:
        get_or_404(connection, contacts, contact_id)
        check_link(connection, organizations, "organization_id", changes)
        if changes:
            connection.execute(update(contacts).where(contacts.c.id == contact_id).values(changes))
        return _page(connection, contact_id)
