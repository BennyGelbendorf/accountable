"""`npm run seed`: replaces everything in the database with the sample data."""

from sqlalchemy import Connection, delete, func, select

from backend import clock, database, sample_data
from backend.database import activities, contacts, deals, organizations


def count_own_records(connection: Connection) -> int:
    """Records people have added. Entries the app wrote about a stage change don't count."""
    tables = (organizations, contacts, deals, activities)
    total = sum(connection.execute(select(func.count()).where(~table.c.is_sample)).scalar_one() for table in tables)
    written_by_app = select(func.count()).where(~activities.c.is_sample, activities.c.type == "stage_change")
    return total - connection.execute(written_by_app).scalar_one()


def main() -> None:
    database.prepare()
    shared = database.is_shared()
    where = f"{database.description()}, for everyone who uses it," if shared else database.description()
    print(f"This erases every record in {where} and puts the sample data back.")
    with database.read() as connection:
        own = count_own_records(connection)
    if own or shared:
        print(f"It holds {own} {'record' if own == 1 else 'records'} people have added, which can't be brought back.")
        try:
            answer = input('Type "yes" to erase everything: ')
        except EOFError:
            answer = ""
        if answer.strip().lower() != "yes":
            print("Nothing was changed.")
            return
    with database.write() as connection:
        for table in (activities, deals, contacts, organizations):
            connection.execute(delete(table))
        sample_data.unmark(connection)
        sample_data.load(connection, clock.today(), clock.now())
    print("Done. The database now holds only the sample data.")


if __name__ == "__main__":
    main()
