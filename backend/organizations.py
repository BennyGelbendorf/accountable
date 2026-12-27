from fastapi import APIRouter
from sqlalchemy import Connection, Select, case, func, insert, select, update

from backend import database, schemas
from backend.contacts import list_contacts
from backend.database import contacts, deals, organizations
from backend.deals import list_deals
from backend.records import get_or_404
from backend.rules import OPEN_STAGES

router = APIRouter(prefix="/api/organizations", tags=["organizations"])


def _query() -> Select:
    people = select(contacts.c.organization_id, func.count().label("number")).group_by(contacts.c.organization_id).subquery()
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
    return (
        select(
            organizations,
            func.coalesce(people.c.number, 0).label("contact_count"),
            func.coalesce(open_deals.c.number, 0).label("open_deal_count"),
            func.coalesce(open_deals.c.value, 0).label("open_value_cents"),
        )
        .outerjoin(people, people.c.organization_id == organizations.c.id)
        .outerjoin(open_deals, open_deals.c.organization_id == organizations.c.id)
        .order_by(func.lower(organizations.c.name), organizations.c.id)
    )


def _page(connection: Connection, organization_id: int) -> dict:
    get_or_404(connection, organizations, organization_id)
    row = connection.execute(_query().where(organizations.c.id == organization_id)).mappings().one()
    return {
        **row,
        "contacts": list_contacts(connection, contacts.c.organization_id == organization_id),
        "deals": list_deals(connection, deals.c.organization_id == organization_id),
    }


@router.get("", response_model=list[schemas.Organization])
def list_all():
    with database.read() as connection:
        return connection.execute(_query()).mappings().all()


@router.get("/{organization_id}", response_model=schemas.OrganizationPage)
def read_one(organization_id: int):
    with database.read() as connection:
        return _page(connection, organization_id)


@router.post("", response_model=schemas.OrganizationPage, status_code=201)
def create(body: schemas.OrganizationCreate):
    with database.write() as connection:
        new_id = connection.execute(insert(organizations).values(body.sent())).inserted_primary_key.id
        return _page(connection, new_id)


@router.patch("/{organization_id}", response_model=schemas.OrganizationPage)
def change(organization_id: int, body: schemas.OrganizationUpdate):
    with database.write() as connection:
        get_or_404(connection, organizations, organization_id)
        if changes := body.sent():
            connection.execute(update(organizations).where(organizations.c.id == organization_id).values(changes))
        return _page(connection, organization_id)
