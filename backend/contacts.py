from fastapi import APIRouter
from sqlalchemy import Connection, select

from backend import avatars, database, schemas
from backend.activities import timeline
from backend.database import activities, contact_avatars, contacts, deals, organizations
from backend.deals import list_deals
from backend.people import named, with_people
from backend.records import add, by_name, check_link, get_or_404
from backend.records import change as save_change
from backend.signing_in import SignedIn

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


def list_contacts(connection: Connection, *where) -> list[dict]:
    query = (
        select(
            contacts,
            organizations.c.name.label("organization_name"),
            contact_avatars.c.version.label("avatar_version"),
        )
        .outerjoin(organizations, organizations.c.id == contacts.c.organization_id)
        .outerjoin(contact_avatars, contact_avatars.c.contact_id == contacts.c.id)
        .where(*where)
    )
    return sorted((named(row) for row in connection.execute(with_people(query, contacts)).mappings()), key=by_name)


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
def create(body: schemas.ContactCreate, person: SignedIn):
    values = {"status": body.status, **body.sent()}
    picture = avatars.prepare(values.pop("avatar", None))  # slow, so before the write, which holds up everyone's
    with database.write() as connection:
        check_link(connection, organizations, "organization_id", values)
        new_id = add(connection, contacts, values, person)
        avatars.replace(connection, new_id, picture)
        return _page(connection, new_id)


@router.patch("/{contact_id}", response_model=schemas.ContactPage)
def change(contact_id: int, body: schemas.ContactUpdate, person: SignedIn):
    changes = body.sent()
    changes_picture = "avatar" in changes
    picture = avatars.prepare(changes.pop("avatar", None))
    with database.write() as connection:
        get_or_404(connection, contacts, contact_id)
        check_link(connection, organizations, "organization_id", changes)
        if changes or changes_picture:
            save_change(connection, contacts, contact_id, changes, person)
        if changes_picture:
            avatars.replace(connection, contact_id, picture)
        return _page(connection, contact_id)
