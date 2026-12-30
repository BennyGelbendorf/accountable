"""The search box in the top bar: organizations, contacts and deals by name."""

from fastapi import APIRouter
from sqlalchemy import select

from backend import database, schemas
from backend.database import contact_avatars, contacts, deals, organizations
from backend.records import by_name

router = APIRouter(prefix="/api/search", tags=["search"])

_MOST_SHOWN = 5

_QUERIES = {
    "organizations": select(organizations.c.id, organizations.c.name),
    "contacts": select(
        contacts.c.id,
        contacts.c.name,
        organizations.c.name.label("organization_name"),
        contact_avatars.c.version.label("avatar_version"),
    )
    .outerjoin(organizations, organizations.c.id == contacts.c.organization_id)
    .outerjoin(contact_avatars, contact_avatars.c.contact_id == contacts.c.id),
    "deals": select(deals.c.id, deals.c.name, deals.c.stage, organizations.c.name.label("organization_name")).outerjoin(
        organizations, organizations.c.id == deals.c.organization_id
    ),
}


def find(rows: list[dict], text: str) -> dict:
    """The first rows whose name has every word, and how many there are.

    Done here and not by the database, because SQLite and Postgres treat the case of accented letters differently.
    """
    words = text.casefold().split()
    found = [row for row in rows if words and all(word in row["name"].casefold() for word in words)]
    return {"total": len(found), "results": sorted(found, key=by_name)[:_MOST_SHOWN]}


@router.get("", response_model=schemas.SearchResults)
def search(q: str = ""):
    with database.read() as connection:
        return {
            kind: find([dict(row) for row in connection.execute(query).mappings()], q)
            for kind, query in _QUERIES.items()
        }
