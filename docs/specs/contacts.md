# Contacts

Part of the [spec](../spec.md). Fields marked * are required. The rules shared by every record are in [records.md](records.md).

## Fields

| Record | Fields |
|---|---|
| Contact | Name*, email, phone, job title, organization, status* (Lead, Qualified, Customer; starts as Lead), picture ([avatars.md](avatars.md)) |

## Table

- **R16.** Contacts can be filtered by status (All, Lead, Qualified, Customer), together with the search.

| Table | Columns |
|---|---|
| Contacts | Name (with the picture or initials), job title, organization, email, phone, status |

## Record page

- **R18.** Contact: picture or initials, details, status, organization, deals, timeline and who added it. The timeline has everything logged on the contact, plus everything in the timelines of deals where they are the main contact, labelled with the deal and linked to it.

## Deleting

| Deleting | What happens to the rest |
|---|---|
| Contact | Deals are kept, with no main contact. Activities logged on the contact are deleted; those logged on its deals stay with the deals. Its picture is deleted |
