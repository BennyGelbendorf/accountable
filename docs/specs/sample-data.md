# Sample data, reset and backup

Part of the [spec](../spec.md). The rules for deleting are in [records.md](records.md), and in the file for each kind of record.

- **R34.** A new database is filled with sample data: 25 organizations in at least 6 industries, 60 contacts, 70 deals and 150 activities. It covers every status and stage, wins in most of the last 12 months, open deals closing over the next 3 months, 3 to 6 late deals, and follow-ups both overdue and upcoming. The same names and amounts appear each time. Dates are relative to the day it is created, so after a few weeks many deals look late.
- **R35.** "Clear sample data" sits at the bottom of the navigation while any sample records remain. It confirms with counts, then follows the same rules as deleting:
  - A sample record the owner has edited is still a sample record, and is removed.
  - The owner's own records are kept, and unlinked from the ones removed.
  - An activity the owner logged on a sample record is deleted if nothing else holds it. The confirmation gives the number.
  - Sample data never comes back on restart.
- **R36.** `npm run seed` replaces everything with the sample data. If the database holds any records the owner added, it says how many and asks for a typed "yes". Otherwise it runs straight away.
- **R38.** `docs/STATUS.md` explains how to start the app, reset it (with a warning that this erases the owner's data), find the database file, and back it up or restore it by copying that file while the app is stopped.
