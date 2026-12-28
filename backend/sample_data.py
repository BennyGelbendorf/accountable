"""The sample records. The same names and amounts every time, with dates relative to a given day."""

from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import Connection, Table, delete, func, insert, select

from backend import clock, database, rules
from backend.database import activities, app_meta, contacts, deals, organizations

_LOADED = "sample_data_loaded"

# name, industry, website, notes
ORGANIZATIONS = [
    (
        "Tidewater Supply",
        "Wholesale",
        "tidewatersupply.example",
        "Two warehouses. Orders go through the operations team.",
    ),
    (
        "Harbor & Finch",
        "Professional services",
        "harborandfinch.example",
        "Architects. Moving to a larger office next year.",
    ),
    ("Northgate Haulage", "Transport", "northgatehaulage.example", "Runs 40 vans and 12 trucks."),
    ("Kestrel Bakery", "Food and drink", "kestrelbakery.example", "Five shops and a central kitchen."),
    ("Juniper Dental", "Healthcare", "juniperdental.example", None),
    ("Pinecrest Schools", "Education", "pinecrestschools.example", "Spending over $20,000 goes to the school board."),
    ("Alder Street Clinic", "Healthcare", "alderstreetclinic.example", "Best reached before 9 in the morning."),
    ("Brightwell Care", "Healthcare", "brightwellcare.example", "Eight care homes, each with its own manager."),
    ("Marlow Textiles", "Manufacturing", "marlowtextiles.example", None),
    ("Lumen Optics", "Retail", "lumenoptics.example", "Renews its support contract every January."),
    ("Copper Kettle", "Food and drink", "copperkettle.example", "Opening a third restaurant in the spring."),
    ("Orchard Foods", "Food and drink", "orchardfoods.example", "Needs cold storage before the summer."),
    ("Fenwick Tea", "Food and drink", "fenwicktea.example", None),
    ("Greenfield Gyms", "Leisure", "greenfieldgyms.example", "Four sites now, two more planned."),
    ("Whitford Farm", "Agriculture", "whitfordfarm.example", "Family business. Decisions are made together."),
    ("Calder Legal", "Professional services", "calderlegal.example", "Wants everything in writing."),
    ("Silverline Hotels", "Leisure", "silverlinehotels.example", "Refurbishes one hotel each winter."),
    ("Beacon Property", "Property", "beaconproperty.example", None),
    ("Rowan Print Works", "Manufacturing", "rowanprint.example", "Pays within 14 days."),
    ("Mosaic Travel", "Leisure", "mosaictravel.example", None),
    ("Ironbridge Tools", "Manufacturing", "ironbridgetools.example", "Asked for a price list twice a year."),
    ("Saltmarsh Brewery", "Food and drink", "saltmarshbrewery.example", "Busiest from May to September."),
    ("Clearwater Pools", "Leisure", "clearwaterpools.example", None),
    ("Oakhurst Nurseries", "Education", "oakhurstnurseries.example", "Three nurseries. Quiet in August."),
    ("Larkspur Homes", "Property", "larkspurhomes.example", "Building 30 homes on the old mill site."),
]

# name, job title, organization, status
CONTACTS = [
    ("Joel Pratt", "Operations manager", "Tidewater Supply", "Customer"),
    ("Nadia Rahman", "Buyer", "Tidewater Supply", "Customer"),
    ("Walter Boyd", "Warehouse lead", "Tidewater Supply", "Lead"),
    ("Claire Finch", "Partner", "Harbor & Finch", "Customer"),
    ("Tomas Vela", "Office manager", "Harbor & Finch", "Qualified"),
    ("Sam Okafor", "Fleet manager", "Northgate Haulage", "Customer"),
    ("Greta Lund", "Finance director", "Northgate Haulage", "Customer"),
    ("Dev Patel", "Depot supervisor", "Northgate Haulage", "Lead"),
    ("Isla Kestrel", "Owner", "Kestrel Bakery", "Customer"),
    ("Ben Archer", "Head baker", "Kestrel Bakery", "Lead"),
    ("Dr. Amara Jones", "Practice owner", "Juniper Dental", "Customer"),
    ("Felix Stone", "Practice manager", "Juniper Dental", "Qualified"),
    ("Helen Marsh", "Business manager", "Pinecrest Schools", "Customer"),
    ("Paul Nowak", "Site manager", "Pinecrest Schools", "Customer"),
    ("Yuki Tanaka", "Head of IT", "Pinecrest Schools", "Qualified"),
    ("Dr. Mei Lin", "Clinical director", "Alder Street Clinic", "Customer"),
    ("Oscar Reid", "Reception lead", "Alder Street Clinic", "Lead"),
    ("Lucy Brightwell", "Managing director", "Brightwell Care", "Customer"),
    ("Aaron Cole", "Training coordinator", "Brightwell Care", "Qualified"),
    ("Fatima Noor", "Home manager", "Brightwell Care", "Lead"),
    ("Elena Marlow", "Creative director", "Marlow Textiles", "Customer"),
    ("Hugo Brandt", "Production manager", "Marlow Textiles", "Qualified"),
    ("Ruth Adler", "Head of operations", "Lumen Optics", "Customer"),
    ("Kieran Walsh", "Store manager", "Lumen Optics", "Customer"),
    ("Tom Barlow", "Owner", "Copper Kettle", "Customer"),
    ("Sofia Reyes", "Head chef", "Copper Kettle", "Qualified"),
    ("Grace Orchard", "Supply chain manager", "Orchard Foods", "Customer"),
    ("Milan Kovac", "Site engineer", "Orchard Foods", "Qualified"),
    ("Priya Nair", "Brand manager", "Fenwick Tea", "Customer"),
    ("Edward Fenwick", "Chairman", "Fenwick Tea", "Lead"),
    ("Marcus Greene", "Founder", "Greenfield Gyms", "Customer"),
    ("Tara Quinn", "Facilities manager", "Greenfield Gyms", "Customer"),
    ("Leo Santos", "Regional manager", "Greenfield Gyms", "Lead"),
    ("Hana Whitford", "Farm manager", "Whitford Farm", "Customer"),
    ("George Whitford", "Owner", "Whitford Farm", "Qualified"),
    ("Owen Calder", "Senior partner", "Calder Legal", "Customer"),
    ("Bridget Shaw", "Practice manager", "Calder Legal", "Customer"),
    ("Victor Lang", "Director of projects", "Silverline Hotels", "Qualified"),
    ("Naomi Price", "General manager", "Silverline Hotels", "Customer"),
    ("Callum Reeve", "Purchasing manager", "Silverline Hotels", "Lead"),
    ("Angela Moss", "Lettings director", "Beacon Property", "Qualified"),
    ("Ravi Shah", "Maintenance manager", "Beacon Property", "Lead"),
    ("Peter Rowan", "Owner", "Rowan Print Works", "Customer"),
    ("Dana Frost", "Print manager", "Rowan Print Works", "Lead"),
    ("Camille Durand", "Managing director", "Mosaic Travel", "Qualified"),
    ("Jonas Berg", "Marketing manager", "Mosaic Travel", "Lead"),
    ("Stella Iron", "Commercial director", "Ironbridge Tools", "Customer"),
    ("Neil Hopper", "Plant manager", "Ironbridge Tools", "Lead"),
    ("Maeve Doyle", "Head brewer", "Saltmarsh Brewery", "Customer"),
    ("Rory Finn", "Taproom manager", "Saltmarsh Brewery", "Lead"),
    ("Ivy Chen", "Owner", "Clearwater Pools", "Qualified"),
    ("Louis Grant", "Service manager", "Clearwater Pools", "Lead"),
    ("Abigail Hurst", "Director", "Oakhurst Nurseries", "Qualified"),
    ("Megan Ellis", "Nursery manager", "Oakhurst Nurseries", "Lead"),
    ("Simon Lark", "Development manager", "Larkspur Homes", "Qualified"),
    ("Zoe Bennett", "Sales manager", "Larkspur Homes", "Lead"),
    ("Theo Marsh", "Independent consultant", None, "Lead"),
    ("Carmen Ortiz", "Interior designer", None, "Qualified"),
    ("Philip Yates", "Event organizer", None, "Lead"),
    ("Anya Petrova", "Surveyor", None, "Lead"),
]

# name, organization, stage, dollars, days until the close date, probability set by hand
OPEN_DEALS = [
    ("Warehouse shelving", "Tidewater Supply", "New", 18200, 68, None),
    ("Office fit-out", "Harbor & Finch", "New", 12400, 26, None),
    ("Fleet tracking trial", "Northgate Haulage", "New", 9500, -9, None),
    ("Website refresh", "Kestrel Bakery", "New", 6800, 38, None),
    ("Annual service plan", "Juniper Dental", "New", None, 52, None),
    ("Lobby furniture", "Silverline Hotels", "New", 15600, 80, None),
    ("Pool heating", "Clearwater Pools", "New", 11200, 59, 20),
    ("Security upgrade", "Pinecrest Schools", "Qualified", 31000, 61, None),
    ("Booking system", "Alder Street Clinic", "Qualified", 22000, 33, None),
    ("Staff training", "Brightwell Care", "Qualified", 14600, 19, None),
    ("Spring catalog", "Marlow Textiles", "Qualified", 8800, -5, None),
    ("Show home lighting", "Larkspur Homes", "Qualified", 16400, 74, None),
    ("Tablet tills", "Mosaic Travel", "Qualified", 7200, 45, 35),
    ("Support contract", "Lumen Optics", "Proposal", 36000, 4, None),
    ("Kitchen equipment", "Copper Kettle", "Proposal", 27500, 12, None),
    ("Cold storage unit", "Orchard Foods", "Proposal", 24300, 24, None),
    ("Packaging redesign", "Fenwick Tea", "Proposal", 19800, -12, None),
    ("Outdoor play area", "Oakhurst Nurseries", "Proposal", 13500, 41, 60),
    ("Multi-site rollout", "Greenfield Gyms", "Negotiation", 48000, 9, 80),
    ("Solar panels", "Whitford Farm", "Negotiation", 42500, 16, None),
    ("Print management", "Calder Legal", "Negotiation", 15900, -4, None),
    ("Bottling line parts", "Saltmarsh Brewery", "Negotiation", 21400, 30, None),
]

# name, organization, dollars, months ago, day of the month. Nothing was won 8 months ago.
WON_DEALS = [
    ("Delivery van lease", "Northgate Haulage", 22500, 0, 21),
    ("Reception refit", "Alder Street Clinic", 19400, 0, 9),
    ("Shop lighting", "Lumen Optics", 17300, 1, 19),
    ("Payroll setup", "Brightwell Care", 12600, 1, 5),
    ("Playground repair", "Pinecrest Schools", 28400, 2, 27),
    ("Oven replacement", "Kestrel Bakery", 15200, 2, 14),
    ("Label printing", "Orchard Foods", 11900, 2, 2),
    ("Gym flooring", "Greenfield Gyms", 24000, 3, 16),
    ("Archive scanning", "Calder Legal", 10500, 3, 4),
    ("Press maintenance", "Rowan Print Works", 7900, 3, 23),
    ("Irrigation parts", "Whitford Farm", 12300, 4, 20),
    ("Tea tins", "Fenwick Tea", 9900, 4, 6),
    ("Loading ramp", "Tidewater Supply", 18600, 5, 15),
    ("Tasting room bar", "Saltmarsh Brewery", 13200, 5, 8),
    ("Patio seating", "Copper Kettle", 14500, 6, 24),
    ("Fabric samples", "Marlow Textiles", 13700, 6, 11),
    ("Meeting room desks", "Harbor & Finch", 6200, 6, 3),
    ("X-ray room signs", "Juniper Dental", 21000, 7, 19),
    ("Care home bedding", "Brightwell Care", 8900, 7, 7),
    ("Sports hall sound", "Pinecrest Schools", 12800, 9, 18),
    ("Pallet racking", "Tidewater Supply", 11300, 9, 5),
    ("Lens cabinets", "Lumen Optics", 16200, 10, 17),
    ("Menu boards", "Copper Kettle", 7500, 10, 4),
    ("Office chairs", "Calder Legal", 9400, 11, 21),
    ("Tool racks", "Ironbridge Tools", 10800, 11, 12),
    ("Room key system", "Silverline Hotels", 17800, 12, 10),
    ("Changing room lockers", "Greenfield Gyms", 14900, 13, 15),
    ("Fuel cards", "Northgate Haulage", 8300, 14, 6),
    ("Counter display", "Kestrel Bakery", 5600, 15, 22),
    ("Barn roofing", "Whitford Farm", 26700, 16, 13),
    ("Waiting room seats", "Alder Street Clinic", 6900, 17, 9),
]

# name, organization, dollars, months ago, day of the month, lost from
LOST_DEALS = [
    ("Route planner", "Northgate Haulage", 26000, 0, 11, "Negotiation"),
    ("Online ordering", "Kestrel Bakery", 13500, 1, 24, "Proposal"),
    ("Showroom refit", "Marlow Textiles", 34000, 2, 8, "Proposal"),
    ("Tenant portal", "Beacon Property", 19500, 2, 20, "Qualified"),
    ("Winter brochure", "Mosaic Travel", 5400, 3, 12, "New"),
    ("Phone system", "Harbor & Finch", 8200, 4, 13, "Qualified"),
    ("Forklift hire", "Ironbridge Tools", 14200, 5, 26, "Negotiation"),
    ("Conference suite", "Silverline Hotels", 38500, 6, 17, "Proposal"),
    ("Greenhouse heaters", "Whitford Farm", 17600, 7, 28, "Qualified"),
    ("Slide replacement", "Clearwater Pools", 9800, 8, 14, "New"),
    ("Digital signage", "Greenfield Gyms", 12100, 9, 25, "Proposal"),
    ("Loyalty cards", "Copper Kettle", 4300, 10, 19, "Qualified"),
    ("Minibus lease", "Oakhurst Nurseries", 21700, 11, 9, "Negotiation"),
    ("Site cabins", "Larkspur Homes", 16900, 13, 7, "Proposal"),
    ("Staff uniforms", "Lumen Optics", 7400, 15, 18, "Qualified"),
    ("Warehouse heating", "Tidewater Supply", 23800, 16, 21, "Proposal"),
    ("Email archive", "Calder Legal", 6100, 17, 16, "New"),
]

# what to do, deal, days until due, type, days since it was logged
FOLLOW_UPS = [
    ("Send the revised quote", "Packaging redesign", -11, "email", 18),
    ("Call about contract terms", "Print management", -6, "call", 13),
    ("Ask who signs off the budget", "Spring catalog", -5, "call", 12),
    ("Check the trial went well", "Fleet tracking trial", -3, "note", 10),
    ("Confirm the renewal price", "Support contract", 0, "email", 6),
    ("Agree the installation date", "Multi-site rollout", 2, "call", 5),
    ("Share two customer references", "Booking system", 3, "email", 9),
    ("Visit to measure the kitchen", "Kitchen equipment", 8, "note", 7),
    ("Send the solar survey", "Solar panels", 10, "email", 8),
    ("Introduce the training lead", "Staff training", 12, "note", 11),
    ("Call to book a site visit", "Warehouse shelving", 16, "call", 14),
    ("Check the delivery dates for parts", "Bottling line parts", 19, "call", 15),
    ("Send the play area drawings", "Outdoor play area", 23, "email", 16),
    ("Ask about the spring opening", "Lobby furniture", 30, "note", 17),
]

# text, deal, type, days ago
RECENT = [
    ("Marcus wants all four sites open by March", "Multi-site rollout", "call", 1),
    ("Sent the renewal terms for next year", "Support contract", "email", 3),
    ("Prefers the larger unit if it fits the yard", "Cold storage unit", "note", 4),
    ("Talked through the lease and agreed the price", "Delivery van lease", "call", 7),
    ("Asked for two references", "Booking system", "email", 9),
    ("School board meets in the last week of the month", "Security upgrade", "note", 10),
    ("Left a message with the office", "Print management", "call", 12),
]

# For everything else. {name} is the person's first name.
_LOGGED = [
    ("call", "Introduced ourselves and asked what they need"),
    ("email", "Sent the brochure and price list"),
    ("note", "Happy with their supplier for now, open to a better price"),
    ("call", "Went through the requirements with {name}"),
    ("email", "Thanked {name} for the meeting and sent the notes"),
    ("note", "{name} prefers email to phone calls"),
    ("call", "Answered questions about delivery times"),
    ("email", "Sent a first estimate"),
    ("note", "Budget is agreed at the start of each quarter"),
    ("call", "Talked about payment terms"),
    ("email", "Shared photos of a similar job"),
    ("note", "Met {name} at the trade show"),
    ("call", "{name} asked us to call back next month"),
    ("email", "Confirmed the order details"),
    ("note", "Would like one invoice for everything"),
    ("call", "Checked everything arrived on time"),
    ("email", "Asked for feedback on the last order"),
]
_TOTAL_ACTIVITIES = 150


def load_if_new(connection: Connection) -> None:
    """Fills a new database once. An emptied one is never filled again."""
    if database.get_meta(connection, _LOADED) is None:
        load(connection, clock.today(), clock.now())


def unmark(connection: Connection) -> None:
    connection.execute(delete(app_meta).where(app_meta.c.key == _LOADED))


def load(connection: Connection, today: date, now: datetime) -> None:
    """Adds the sample records and the marker. The caller's transaction makes it all or nothing."""
    database.set_meta(connection, _LOADED, today.isoformat())
    for table, rows in zip((organizations, contacts, deals, activities), build(today, now), strict=True):
        connection.execute(insert(table), [{**row, "is_sample": True, "created_at": now} for row in rows])
        if database.is_shared():
            _count_on_from_sample_ids(connection, table)


def _count_on_from_sample_ids(connection: Connection, table: Table) -> None:
    """The rows bring their own ids, which Postgres doesn't notice: it would give the first new record id 1 again."""
    counter = func.pg_get_serial_sequence(table.name, "id")
    connection.execute(select(func.setval(counter, func.max(table.c.id))))


def build(today: date, now: datetime) -> tuple[list[dict], list[dict], list[dict], list[dict]]:
    organization_rows = [
        {"id": number, "name": name, "industry": industry, "website": f"https://{website}", "notes": notes}
        for number, (name, industry, website, notes) in enumerate(ORGANIZATIONS, 1)
    ]
    websites = {name: website for name, _, website, _ in ORGANIZATIONS}
    organization_ids = {row["name"]: row["id"] for row in organization_rows}

    contact_rows = []
    main_contacts: dict[str, dict] = {}
    for number, (name, job_title, organization, status) in enumerate(CONTACTS, 1):
        mailbox = name.removeprefix("Dr. ").lower().replace(" ", ".")
        row = {
            "id": number,
            "name": name,
            "email": f"{mailbox}@{websites.get(organization, 'mail.example')}",
            "phone": f"(555) 01{number // 10}-{1000 + number * 137}",
            "job_title": job_title,
            "organization_id": organization_ids.get(organization),
            "status": status,
        }
        contact_rows.append(row)
        if organization is not None:
            main_contacts.setdefault(organization, row)

    deal_rows = _deals(today, organization_ids, main_contacts)
    return organization_rows, contact_rows, deal_rows, _activities(today, now, deal_rows, contact_rows)


def _in_month(today: date, months_ago: int, day: int) -> date:
    """A day in an earlier month, or one so far this month."""
    month = rules.months_ending(today, months_ago + 1)[0]
    return min(month.replace(day=day), today)


def _deals(today: date, organization_ids: dict, main_contacts: dict) -> list[dict]:
    usual = {stage["name"]: stage["probability"] for stage in rules.STAGES}
    rows: list[dict] = []
    next_place = dict.fromkeys(rules.STAGE_NAMES, 0)

    def add(name, organization, stage, dollars, close_date, probability=None, expected=None, last_open_stage=None):
        rows.append(
            {
                "id": len(rows) + 1,
                "name": name,
                "organization_id": organization_ids[organization],
                "contact_id": main_contacts[organization]["id"],
                "stage": stage,
                "value_cents": None if dollars is None else dollars * 100,
                "probability": usual[stage] if probability is None else probability,
                "close_date": close_date,
                "expected_close_date": expected,
                "lost_from_stage": last_open_stage,
                "position": next_place[stage],
            }
        )
        next_place[stage] += 1

    for name, organization, stage, dollars, days, probability in OPEN_DEALS:
        add(name, organization, stage, dollars, today + timedelta(days=days), probability)
    for name, organization, dollars, months_ago, day in WON_DEALS:
        closed = _in_month(today, months_ago, day)
        add(
            name,
            organization,
            "Won",
            dollars,
            closed,
            expected=closed + timedelta(days=10),
            last_open_stage="Negotiation",
        )
    for name, organization, dollars, months_ago, day, lost_from in LOST_DEALS:
        closed = _in_month(today, months_ago, day)
        add(
            name, organization, "Lost", dollars, closed, expected=closed + timedelta(days=21), last_open_stage=lost_from
        )
    return rows


def _activities(today: date, now: datetime, deal_rows: list[dict], contact_rows: list[dict]) -> list[dict]:
    rows: list[dict] = []
    deal_by_name = {deal["name"]: deal for deal in deal_rows}
    people = {contact["id"]: contact["name"].removeprefix("Dr. ").split()[0] for contact in contact_rows}

    def at(day: date) -> datetime:
        """A time in working hours on that day, but never later than now."""
        minutes = 9 * 60 + len(rows) * 47 % (8 * 60)
        local = datetime.combine(day, time(minutes // 60, minutes % 60)).astimezone()
        return min(local.astimezone(UTC), now - timedelta(minutes=1))

    def add(kind, description, day, *, deal=None, contact=None, follow_up=None, done=False):
        rows.append(
            {
                "type": kind,
                "description": description,
                "occurred_at": at(day),
                "deal_id": deal and deal["id"],
                "contact_id": contact and contact["id"],
                "follow_up_date": follow_up,
                "done": done,
            }
        )

    for text, name, due, kind, logged in FOLLOW_UPS:
        add(kind, text, today - timedelta(days=logged), deal=deal_by_name[name], follow_up=today + timedelta(days=due))
    for text, name, kind, days in RECENT:
        add(kind, text, today - timedelta(days=days), deal=deal_by_name[name])

    # How each deal reached its stage, one step at a time
    for number, deal in enumerate(deal_rows):
        if rules.is_open(deal["stage"]):
            index = rules.OPEN_STAGES.index(deal["stage"])
            if index:
                step = f"Moved from {rules.OPEN_STAGES[index - 1]} to {deal['stage']}"
                add(
                    "stage_change",
                    step,
                    today - timedelta(days=1 if deal["name"] == "Multi-site rollout" else 5 + number),
                    deal=deal,
                )
        else:
            add(
                "stage_change",
                f"Moved from {deal['lost_from_stage']} to {deal['stage']}",
                deal["close_date"],
                deal=deal,
            )

    # Earlier notes, calls and emails, shared between deals and contacts
    number = 0
    while len(rows) < _TOTAL_ACTIVITIES:
        kind, text = _LOGGED[number % len(_LOGGED)]
        days = 14 + number * 5
        asked, done = (today - timedelta(days=days - 7), True) if number % 6 == 0 else (None, False)
        if number % 2:
            contact = contact_rows[number * 7 % len(contact_rows)]
            add(
                kind,
                text.format(name=people[contact["id"]]),
                today - timedelta(days=days),
                contact=contact,
                follow_up=asked,
                done=done,
            )
        else:
            deal = deal_rows[number * 3 % len(deal_rows)]
            before = min(today - timedelta(days=days), deal["close_date"] - timedelta(days=6))
            add(kind, text.format(name=people[deal["contact_id"]]), before, deal=deal, follow_up=asked, done=done)
        number += 1
    return rows
