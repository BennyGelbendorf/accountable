"""Checks on incoming data, and the shape of answers.

In the Update classes a field left out stays as it is. Fields that can't be emptied
have no `| None`, so sending null for them is refused.
"""

import re
from datetime import date, datetime
from typing import Annotated, Any, Literal, cast
from urllib.parse import urlsplit

from pydantic import AfterValidator, AwareDatetime, BaseModel, BeforeValidator, ConfigDict, Field, StringConstraints

Stage = Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
Status = Literal["Lead", "Qualified", "Customer"]
LoggedType = Literal["note", "call", "email"]

_LARGEST_CENTS = 10**13
_EARLIEST_YEAR = 2000
_EMAIL = re.compile(r"[^@\s,;<>]+@[^@\s.,;<>]+(\.[^@\s.,;<>]+)+")
_HOST = re.compile(r"([\w-]+\.)+[^\W\d_][\w-]+")
_OTHER_SCHEME = re.compile(r"[a-z][a-z0-9+.-]*:(?!\d)", re.IGNORECASE)


# For a field that can be left out but never emptied. `sent` leaves it out, so this value is never used.
_LEFT_OUT = cast(Any, None)


def _blank_is_empty(value):
    return None if isinstance(value, str) and not value.strip() else value


def _check_email(value: str) -> str:
    if not _EMAIL.fullmatch(value):
        raise ValueError("Enter an email address such as name@example.com")
    return value


def _check_website(value: str) -> str:
    if not re.match(r"https?://", value, re.IGNORECASE):
        if _OTHER_SCHEME.match(value) or "://" in value:
            raise ValueError("Enter a website such as example.com")
        value = f"https://{value}"
    try:
        parts = urlsplit(value)
        valid = parts.port != 0 and bool(_HOST.fullmatch(parts.hostname or "")) and not re.search(r"[\s<>\"]", value)
    except ValueError:
        valid = False
    if not valid:
        raise ValueError("Enter a website such as example.com")
    return value


def _check_largest(cents: int) -> int:
    if cents > _LARGEST_CENTS:
        raise ValueError(f"Enter ${_LARGEST_CENTS // 100:,} or less")
    return cents


def _check_year(value: date) -> date:
    """A year typed as 26 arrives as 0026, which would be saved without anyone noticing."""
    if value.year < _EARLIEST_YEAR:
        raise ValueError(f"Enter a date in {_EARLIEST_YEAR} or later, with the year in full")
    return value


def _check_storable(value: str) -> str:
    """Postgres can't store a zero character."""
    if "\0" in value:
        raise ValueError("This has a character that can't be saved")
    return value


def _text(limit: int):
    return StringConstraints(strip_whitespace=True, min_length=1, max_length=limit)


_Storable = AfterValidator(_check_storable)
RequiredName = Annotated[str, _text(200), _Storable]
Description = Annotated[str, _text(5000), _Storable]
ShortText = Annotated[Annotated[str, _text(200), _Storable] | None, BeforeValidator(_blank_is_empty)]
LongText = Annotated[Annotated[str, _text(5000), _Storable] | None, BeforeValidator(_blank_is_empty)]
Email = Annotated[
    Annotated[str, _text(200), _Storable, AfterValidator(_check_email)] | None, BeforeValidator(_blank_is_empty)
]
Website = Annotated[
    Annotated[str, _text(500), _Storable, AfterValidator(_check_website)] | None, BeforeValidator(_blank_is_empty)
]
Cents = Annotated[int, Field(strict=True, ge=0), AfterValidator(_check_largest)]
Percent = Annotated[int, Field(strict=True, ge=0, le=100)]
PlainDate = Annotated[date, AfterValidator(_check_year)]
Moment = Annotated[AwareDatetime, AfterValidator(_check_year)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")

    def sent(self) -> dict:
        """Only the fields that were sent."""
        return self.model_dump(exclude_unset=True)


class OrganizationUpdate(Input):
    name: RequiredName = _LEFT_OUT
    website: Website = None
    industry: ShortText = None
    notes: LongText = None


class OrganizationCreate(OrganizationUpdate):
    name: RequiredName


class ContactUpdate(Input):
    name: RequiredName = _LEFT_OUT
    email: Email = None
    phone: ShortText = None
    job_title: ShortText = None
    organization_id: int | None = None
    status: Status = "Lead"
    avatar: str | None = None  # a picture's file as base64. Checked in avatars.py


class ContactCreate(ContactUpdate):
    name: RequiredName


class DealUpdate(Input):
    name: RequiredName = _LEFT_OUT
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage = "New"
    value_cents: Cents | None = None
    probability: Percent = _LEFT_OUT
    close_date: PlainDate | None = None
    expected_close_date: PlainDate | None = None  # the date to restore on reopening; only for a closed deal


class DealCreate(DealUpdate):
    name: RequiredName


class DealMove(Input):
    stage: Stage
    before_deal_id: int | None


class ActivityUpdate(Input):
    type: LoggedType = _LEFT_OUT
    description: Description = _LEFT_OUT
    occurred_at: Moment = _LEFT_OUT
    follow_up_date: PlainDate | None = None
    done: bool = False


class ActivityCreate(ActivityUpdate):
    type: LoggedType
    description: Description
    contact_id: int | None = None
    deal_id: int | None = None


# Answers


class Record(BaseModel):
    """Who added it and who last changed it, on every record and activity."""

    created_at: datetime
    added_by: str
    last_changed_by: str | None


class Organization(Record):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    open_deal_count: int
    open_value_cents: int


class Contact(Record):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: Status
    avatar_version: str | None  # null when there is no picture


class Deal(Record):
    id: int
    name: str
    organization_id: int | None
    organization_name: str | None
    contact_id: int | None
    contact_name: str | None
    contact_avatar_version: str | None
    stage: Stage
    value_cents: int | None
    probability: int
    close_date: date | None
    expected_close_date: date | None
    position: int
    is_late: bool


class OrganizationPage(Organization):
    contacts: list[Contact]
    deals: list[Deal]


class ContactPage(Contact):
    deals: list[Deal]


class Activity(Record):
    id: int
    type: Literal["note", "call", "email", "stage_change"]
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    done: bool
    contact_id: int | None
    deal_id: int | None
    deal_name: str | None
    # Who it is with: the contact, or the deal's main contact
    with_contact_id: int | None
    contact_name: str | None
    contact_avatar_version: str | None


class DeleteImpact(BaseModel):
    """What deleting a record does to the ones linked to it."""

    contacts_kept: int = 0
    deals_kept: int = 0
    activities_moved: int = 0
    activities_deleted: int = 0
    moved_to: str | None = None


class SampleData(BaseModel):
    organizations: int
    contacts: int
    deals: int
    activities: int
    total: int
    own_activities_lost: int  # notes people added that nothing else would hold


class Me(BaseModel):
    name: str
    initials: str
    email: str


class FoundOrganization(BaseModel):
    id: int
    name: str


class FoundContact(FoundOrganization):
    organization_name: str | None
    avatar_version: str | None


class FoundDeal(FoundOrganization):
    organization_name: str | None
    stage: Stage


class Found[Kind](BaseModel):
    total: int
    results: list[Kind]


class SearchResults(BaseModel):
    organizations: Found[FoundOrganization]
    contacts: Found[FoundContact]
    deals: Found[FoundDeal]


class Pipeline(BaseModel):
    stage: Stage
    count: int
    value_cents: int
    expected_cents: int


class Month(BaseModel):
    month: date
    revenue_cents: int
    count: int


class FunnelStage(BaseModel):
    stage: Stage
    value_cents: int


class Dashboard(BaseModel):
    open_value_cents: int
    expected_cents: int
    won_this_month_cents: int
    won_last_month_cents: int
    overdue_count: int
    pipeline: list[Pipeline]
    months: list[Month]
    funnel: list[FunnelStage]
    follow_ups: list[Activity]
    recent: list[Activity]
