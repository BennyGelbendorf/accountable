"""Deleting records, what the confirmations say about it, and clearing the sample data."""

from fastapi import APIRouter
from sqlalchemy import Connection, delete, func, select, update

from backend import database, schemas
from backend.activities import get_logged
from backend.database import activities, contacts, deals, organizations
from backend.deals import close_gaps
from backend.records import get_or_404

router = APIRouter(prefix="/api", tags=["deleting"])

_is_stage_change = activities.c.type == "stage_change"


def _count(connection: Connection, *where) -> int:
    return connection.execute(select(func.count()).where(*where)).scalar_one()


# Organizations: contacts and deals are kept, with no organization


@router.get("/organizations/{organization_id}/delete-impact", response_model=schemas.DeleteImpact)
def organization_impact(organization_id: int):
    with database.read() as connection:
        get_or_404(connection, organizations, organization_id)
        return {
            "contacts_kept": _count(connection, contacts.c.organization_id == organization_id),
            "deals_kept": _count(connection, deals.c.organization_id == organization_id),
        }


def _delete_organization(connection: Connection, organization_id: int) -> None:
    for table in (contacts, deals):
        connection.execute(update(table).where(table.c.organization_id == organization_id).values(organization_id=None))
    connection.execute(delete(organizations).where(organizations.c.id == organization_id))


@router.delete("/organizations/{organization_id}", status_code=204)
def delete_organization(organization_id: int) -> None:
    with database.write() as connection:
        get_or_404(connection, organizations, organization_id)
        _delete_organization(connection, organization_id)


# Contacts: deals are kept, with no main contact. What was logged on the contact goes.


@router.get("/contacts/{contact_id}/delete-impact", response_model=schemas.DeleteImpact)
def contact_impact(contact_id: int):
    with database.read() as connection:
        get_or_404(connection, contacts, contact_id)
        return {
            "deals_kept": _count(connection, deals.c.contact_id == contact_id),
            "activities_deleted": _count(connection, activities.c.contact_id == contact_id),
        }


def _delete_contact(connection: Connection, contact_id: int) -> None:
    connection.execute(update(deals).where(deals.c.contact_id == contact_id).values(contact_id=None))
    connection.execute(delete(activities).where(activities.c.contact_id == contact_id))
    connection.execute(delete(contacts).where(contacts.c.id == contact_id))


@router.delete("/contacts/{contact_id}", status_code=204)
def delete_contact(contact_id: int) -> None:
    with database.write() as connection:
        get_or_404(connection, contacts, contact_id)
        _delete_contact(connection, contact_id)


# Deals: notes, calls and emails move to the main contact, or go if there is none. Stage changes go.


@router.get("/deals/{deal_id}/delete-impact", response_model=schemas.DeleteImpact)
def deal_impact(deal_id: int):
    with database.read() as connection:
        deal = get_or_404(connection, deals, deal_id)
        logged = _count(connection, activities.c.deal_id == deal_id, ~_is_stage_change)
        if deal["contact_id"] is None:
            return {"activities_deleted": logged}
        name = connection.scalar(select(contacts.c.name).where(contacts.c.id == deal["contact_id"]))
        return {"activities_moved": logged, "moved_to": name}


def _delete_deal(connection: Connection, deal: dict) -> None:
    of_deal = activities.c.deal_id == deal["id"]
    if deal["contact_id"] is not None:
        connection.execute(
            update(activities).where(of_deal, ~_is_stage_change).values(contact_id=deal["contact_id"], deal_id=None)
        )
    connection.execute(delete(activities).where(of_deal))
    connection.execute(delete(deals).where(deals.c.id == deal["id"]))


@router.delete("/deals/{deal_id}", status_code=204)
def delete_deal(deal_id: int) -> None:
    with database.write() as connection:
        deal = get_or_404(connection, deals, deal_id)
        _delete_deal(connection, deal)
        close_gaps(connection, deal["stage"])


@router.delete("/activities/{activity_id}", status_code=204)
def delete_activity(activity_id: int) -> None:
    with database.write() as connection:
        get_logged(connection, activity_id)
        connection.execute(delete(activities).where(activities.c.id == activity_id))


# Sample data


def _sample_ids(table):
    return select(table.c.id).where(table.c.is_sample)


def _count_sample_data(connection: Connection) -> dict:
    counts = {
        table.name: _count(connection, table.c.is_sample) for table in (organizations, contacts, deals, activities)
    }
    # Nothing else holds a note on a sample contact, or on a sample deal whose main contact is missing or a sample.
    unheld_deals = select(deals.c.id).where(
        deals.c.is_sample, deals.c.contact_id.is_(None) | deals.c.contact_id.in_(_sample_ids(contacts))
    )
    lost = _count(
        connection,
        ~activities.c.is_sample,
        ~_is_stage_change,
        activities.c.contact_id.in_(_sample_ids(contacts)) | activities.c.deal_id.in_(unheld_deals),
    )
    return {**counts, "total": sum(counts.values()), "own_activities_lost": lost}


@router.get("/sample-data", response_model=schemas.SampleData)
def read_sample_data():
    with database.read() as connection:
        return _count_sample_data(connection)


@router.post("/sample-data/clear", response_model=schemas.SampleData)
def clear_sample_data():
    """Removes the sample records by the same rules as deleting each one. Answers with what was removed."""
    with database.write() as connection:
        removed = _count_sample_data(connection)
        # Activities go first and contacts after deals, so the owner's own notes move where they can.
        connection.execute(delete(activities).where(activities.c.is_sample))
        sample_deals = [dict(row) for row in connection.execute(select(deals).where(deals.c.is_sample)).mappings()]
        for deal in sample_deals:
            _delete_deal(connection, deal)
        for stage in {deal["stage"] for deal in sample_deals}:
            close_gaps(connection, stage)
        for contact_id in connection.scalars(_sample_ids(contacts)).all():
            _delete_contact(connection, contact_id)
        for organization_id in connection.scalars(_sample_ids(organizations)).all():
            _delete_organization(connection, organization_id)
        return removed
