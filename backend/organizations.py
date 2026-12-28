from fastapi import APIRouter
from sqlalchemy import BigInteger, Connection, Select, case, cast, func, select

from backend import database, schemas
from backend.contacts import list_contacts
from backend.database import contacts, deals, organizations
from backend.deals import list_deals
from backend.people import named, with_people
from backend.records import add, by_name, get_or_404
from backend.records import change as save_change
from backend.rules import OPEN_STAGES
from backend.signing_in import SignedIn

router = APIRouter(prefix="/api/organizations", tags=["organizations"])


def _query() -> Select:
    their_contacts = (
        select(contacts.c.organization_id, func.count().label("number")).group_by(contacts.c.organization_id).subquery()
    )
    is_open = deals.c.stage.in_(OPEN_STAGES)
    open_deals = (
        select(
            deals.c.organization_id,
            func.sum(case((is_open, 1), else_=0)).label("number"),
            func.sum(case((is_open, func.coalesce(deals.c.value_cents, 0)), else_=0)).label("value"),
        )
        .group_by(deals.c.organization_id)
        .subquery()
    )
    query = (
        select(
            organizations,
            func.coalesce(their_contacts.c.number, 0).label("contact_count"),
            func.coalesce(open_deals.c.number, 0).label("open_deal_count"),
            # Postgres adds whole numbers up to a decimal
            cast(func.coalesce(open_deals.c.value, 0), BigInteger).label("open_value_cents"),
        )
        .outerjoin(their_contacts, their_contacts.c.organization_id == organizations.c.id)
        .outerjoin(open_deals, open_deals.c.organization_id == organizations.c.id)
    )
    return with_people(query, organizations)


def _page(connection: Connection, organization_id: int) -> dict:
    get_or_404(connection, organizations, organization_id)
    row = connection.execute(_query().where(organizations.c.id == organization_id)).mappings().one()
    return {
        **named(row),
        "contacts": list_contacts(connection, contacts.c.organization_id == organization_id),
        "deals": list_deals(connection, deals.c.organization_id == organization_id),
    }


@router.get("", response_model=list[schemas.Organization])
def list_all():
    with database.read() as connection:
        return sorted((named(row) for row in connection.execute(_query()).mappings()), key=by_name)


@router.get("/{organization_id}", response_model=schemas.OrganizationPage)
def read_one(organization_id: int):
    with database.read() as connection:
        return _page(connection, organization_id)


@router.post("", response_model=schemas.OrganizationPage, status_code=201)
def create(body: schemas.OrganizationCreate, person: SignedIn):
    with database.write() as connection:
        new_id = add(connection, organizations, body.sent(), person)
        return _page(connection, new_id)


@router.patch("/{organization_id}", response_model=schemas.OrganizationPage)
def change(organization_id: int, body: schemas.OrganizationUpdate, person: SignedIn):
    with database.write() as connection:
        get_or_404(connection, organizations, organization_id)
        if changes := body.sent():
            save_change(connection, organizations, organization_id, changes, person)
        return _page(connection, organization_id)
