# Sample data and reset

Part of the [spec](../spec.md). The rules for deleting are in [records.md](records.md), and in the file for each kind of record.

- **R34.** A new database is filled with sample data: 25 organizations in at least 6 industries, 60 contacts, 70 deals and 150 activities. It covers every status and stage, wins in most of the last 12 months, open deals closing over the next 3 months, 3 to 6 late deals, and follow-ups both overdue and upcoming. The same names and amounts appear each time. Sample contacts have no pictures, so they show initials. Dates are relative to the day it is created, by the clock of the computer that creates it, which is UTC on Render, so after a few weeks many deals look late.
- **R35.** "Clear sample data" sits at the bottom of the navigation while any sample records remain. Anyone can use it, and it clears them for the whole team, which the confirmation says. It confirms with counts, then follows the same rules as deleting:
  - A sample record that someone has edited is still a sample record, and is removed, along with any picture added to it.
  - The records people added are kept, and unlinked from the ones removed.
  - An activity that someone logged on a sample record is deleted if nothing else holds it. The confirmation gives the number.
  - Sample data never comes back on restart.
- **R36.** `npm run seed` replaces every record with the sample data, and deletes every picture. It leaves the people who can sign in alone. On Supabase it always asks first: it says that it erases the shared database for everyone, gives the number of records people have added, and needs a typed "yes". On a SQLite file, which only the tests and `ui-check` use, it asks only if the file holds records people have added, and otherwise runs straight away.
- **R38.** `docs/STATUS.md` explains how to set up Supabase and `.env`, add and remove people, start the app, put it on Render, and reset it, with a warning that this erases everyone's records and that there is no backup to bring them back.
