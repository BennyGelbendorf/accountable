# Organizations

Part of the [spec](../spec.md). Fields marked * are required. The rules shared by every record are in [records.md](records.md).

## Fields

| Record | Fields |
|---|---|
| Organization | Name*, website, industry, notes |

## Table

| Table | Columns |
|---|---|
| Organizations | Name, industry, website, contacts (count), open deals (count), open value |

An open value too long for its column at the usual size is smaller, and shows in full on hover.

## Record page

- **R17.** Organization: details, notes, the number and value of its open deals, its contacts, with their pictures or initials ([avatars.md](avatars.md)), its deals, and who added it.

## Deleting

| Deleting | What happens to the rest |
|---|---|
| Organization | Contacts and deals are kept, with no organization |
