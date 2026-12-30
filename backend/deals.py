from fastapi import APIRouter, HTTPException
from sqlalchemy import Connection, case, func, select, update

from backend import clock, database, rules, schemas
from backend.activities import timeline
from backend.database import activities, contact_avatars, contacts, deals, organizations
from backend.people import named, with_people
from backend.records import add, check_link, get_or_404
from backend.records import change as save_change
from backend.signing_in import Person, SignedIn

router = APIRouter(prefix="/api/deals", tags=["deals"])

_stage_order = case({name: index for index, name in enumerate(rules.STAGE_NAMES)}, value=deals.c.stage)


def list_deals(connection: Connection, *where) -> list[dict]:
    """Deals in the order of the board: by stage, then by place in the column."""
    today = clock.today()
    query = (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
            contact_avatars.c.version.label("contact_avatar_version"),
        )
        .outerjoin(organizations, organizations.c.id == deals.c.organization_id)
        .outerjoin(contacts, contacts.c.id == deals.c.contact_id)
        .outerjoin(contact_avatars, contact_avatars.c.contact_id == contacts.c.id)
        .where(*where)
        .order_by(_stage_order, deals.c.position)
    )
    return [
        {**named(row), "is_late": rules.is_late(row["stage"], row["close_date"], today)}
        for row in connection.execute(with_people(query, deals)).mappings()
    ]


def _read(connection: Connection, deal_id: int) -> dict:
    get_or_404(connection, deals, deal_id)
    return list_deals(connection, deals.c.id == deal_id)[0]


# Places in a column


def _column(connection: Connection, stage: str) -> list[int]:
    return list(
        connection.scalars(select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id))
    )


def _number(connection: Connection, deal_ids: list[int]) -> None:
    """Gives the deals their places, in one statement: each one crosses the internet to Supabase."""
    if deal_ids:
        place = case({deal_id: position for position, deal_id in enumerate(deal_ids)}, value=deals.c.id)
        connection.execute(
            update(deals).where(deals.c.id.in_(deal_ids), deals.c.position != place).values(position=place)
        )


def close_gaps(connection: Connection, stage: str) -> None:
    _number(connection, _column(connection, stage))


def _place(connection: Connection, deal_id: int, stage: str, before_deal_id: int | None) -> None:
    """Puts a deal that already has this stage before another one, or at the end."""
    column = [other for other in _column(connection, stage) if other != deal_id]
    column.insert(len(column) if before_deal_id is None else column.index(before_deal_id), deal_id)
    _number(connection, column)


def _place_at_top(connection: Connection, deal_id: int, stage: str) -> None:
    first = next((other for other in _column(connection, stage) if other != deal_id), None)
    _place(connection, deal_id, stage, first)


# Changes


def _fill_organization(
    connection: Connection, contact_id: int | None, organization_id: int | None, values: dict
) -> None:
    """Choosing a main contact fills in the organization if it is empty, unless it was set to none in the same change."""
    if contact_id is not None and organization_id is None and "organization_id" not in values:
        values["organization_id"] = connection.scalar(
            select(contacts.c.organization_id).where(contacts.c.id == contact_id)
        )


def _save(connection: Connection, deal: dict, changes: dict, person: Person) -> None:
    """Saves changes with everything that follows from them, including the stage-change entry."""
    values = rules.change_deal(deal, changes, clock.today())
    if not values:
        return
    save_change(connection, deals, deal["id"], values, person)
    stage = values.get("stage", deal["stage"])
    if stage != deal["stage"]:
        entry = {
            "type": "stage_change",
            "deal_id": deal["id"],
            "description": f"Moved from {deal['stage']} to {stage}",
            "occurred_at": clock.now(),
        }
        add(connection, activities, entry, person)
        close_gaps(connection, deal["stage"])


@router.get("", response_model=list[schemas.Deal])
def list_all():
    with database.read() as connection:
        return list_deals(connection)


@router.get("/{deal_id}", response_model=schemas.Deal)
def read_one(deal_id: int):
    with database.read() as connection:
        return _read(connection, deal_id)


@router.get("/{deal_id}/timeline", response_model=list[schemas.Activity])
def read_timeline(deal_id: int):
    with database.read() as connection:
        get_or_404(connection, deals, deal_id)
        return timeline(connection, activities.c.deal_id == deal_id)


@router.post("", response_model=schemas.Deal, status_code=201)
def create(body: schemas.DealCreate, person: SignedIn):
    values = rules.new_deal(body.sent(), clock.today())
    with database.write() as connection:
        check_link(connection, organizations, "organization_id", values)
        check_link(connection, contacts, "contact_id", values)
        _fill_organization(connection, values.get("contact_id"), values.get("organization_id"), values)
        end = connection.scalar(select(func.count()).where(deals.c.stage == values["stage"]))
        new_id = add(connection, deals, {**values, "position": end}, person)
        _place_at_top(connection, new_id, values["stage"])
        return _read(connection, new_id)


@router.patch("/{deal_id}", response_model=schemas.Deal)
def change(deal_id: int, body: schemas.DealUpdate, person: SignedIn):
    changes = body.sent()
    with database.write() as connection:
        deal = get_or_404(connection, deals, deal_id)
        check_link(connection, organizations, "organization_id", changes)
        check_link(connection, contacts, "contact_id", changes)
        if changes.get("contact_id", deal["contact_id"]) != deal["contact_id"]:
            _fill_organization(
                connection, changes["contact_id"], changes.get("organization_id", deal["organization_id"]), changes
            )
        _save(connection, deal, changes, person)
        stage = changes.get("stage", deal["stage"])
        if stage != deal["stage"]:
            _place_at_top(connection, deal_id, stage)
        return _read(connection, deal_id)


@router.post("/{deal_id}/move", response_model=schemas.Deal)
def move(deal_id: int, body: schemas.DealMove, person: SignedIn):
    """Puts a deal before another one in a column, or at the end when that is null."""
    with database.write() as connection:
        deal = get_or_404(connection, deals, deal_id)
        if body.before_deal_id == deal_id and body.stage == deal["stage"]:
            return _read(connection, deal_id)  # dropped where it was
        if body.before_deal_id is not None and body.before_deal_id not in _column(connection, body.stage):
            raise HTTPException(409, "The board has changed since it was loaded, so the deal wasn't moved")
        if body.stage != deal["stage"]:  # moving a card within its column doesn't count as changing the deal
            _save(connection, deal, {"stage": body.stage}, person)
        _place(connection, deal_id, body.stage, body.before_deal_id)
        return _read(connection, deal_id)
