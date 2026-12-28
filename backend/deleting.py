"""Deleting records, what the confirmations say about it, and clearing the sample data."""

from fastapi import APIRouter
from sqlalchemy import ColumnElement, Connection, delete, func, select, update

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


# These three delete every record that fits a condition, with the same few statements for one record or a hundred.


def _delete_organizations(connection: Connection, which: ColumnElement[bool]) -> None:
    ids = select(organizations.c.id).where(which)
    for table in (contacts, deals):
        connection.execute(update(table).where(table.c.organization_id.in_(ids)).values(organization_id=None))
    connection.execute(delete(organizations).where(which))


@router.delete("/organizations/{organization_id}", status_code=204)
def delete_organization(organization_id: int) -> None:
    with database.write() as connection:
        get_or_404(connection, organizations, organization_id)
        _delete_organizations(connection, organizations.c.id == organization_id)


# Contacts: deals are kept, with no main contact. What was logged on the contact goes.


@router.get("/contacts/{contact_id}/delete-impact", response_model=schemas.DeleteImpact)
def contact_impact(contact_id: int):
    with database.read() as connection:
        get_or_404(connection, contacts, contact_id)
        return {
            "deals_kept": _count(connection, deals.c.contact_id == contact_id),
            "activities_deleted": _count(connection, activities.c.contact_id == contact_id),
        }


def _delete_contacts(connection: Connection, which: ColumnElement[bool]) -> None:
    ids = select(contacts.c.id).where(which)
    connection.execute(update(deals).where(deals.c.contact_id.in_(ids)).values(contact_id=None))
    connection.execute(delete(activities).where(activities.c.contact_id.in_(ids)))
    connection.execute(delete(contacts).where(which))


@router.delete("/contacts/{contact_id}", status_code=204)
def delete_contact(contact_id: int) -> None:
    with database.write() as connection:
        get_or_404(connection, contacts, contact_id)
        _delete_contacts(connection, contacts.c.id == contact_id)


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


def _delete_deals(connection: Connection, which: ColumnElement[bool]) -> None:
    stages = connection.scalars(select(deals.c.stage).where(which).distinct()).all()
    with_contact = select(deals.c.id).where(which, deals.c.contact_id.is_not(None))
    main_contact = select(deals.c.contact_id).where(deals.c.id == activities.c.deal_id).scalar_subquery()
    connection.execute(
        update(activities)
        .where(activities.c.deal_id.in_(with_contact), ~_is_stage_change)
        .values(contact_id=main_contact, deal_id=None)
    )
    connection.execute(delete(activities).where(activities.c.deal_id.in_(select(deals.c.id).where(which))))
    connection.execute(delete(deals).where(which))
    for stage in stages:
        close_gaps(connection, stage)


@router.delete("/deals/{deal_id}", status_code=204)
def delete_deal(deal_id: int) -> None:
    with database.write() as connection:
        get_or_404(connection, deals, deal_id)
        _delete_deals(connection, deals.c.id == deal_id)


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
        # Activities go first and contacts after deals, so the notes people added move where they can.
        connection.execute(delete(activities).where(activities.c.is_sample))
        _delete_deals(connection, deals.c.is_sample)
        _delete_contacts(connection, contacts.c.is_sample)
        _delete_organizations(connection, organizations.c.is_sample)
        return removed
