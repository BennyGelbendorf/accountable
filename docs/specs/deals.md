# Deals

Part of the [spec](../spec.md). Fields marked * are required. The rules shared by every record are in [records.md](records.md). The board is in [pipeline.md](pipeline.md).

## Fields

| Record | Fields |
|---|---|
| Deal | Name*, organization, main contact, stage* (starts as New), value in US dollars, probability* (0 to 100%), close date |

- **R2.** A deal with no value counts as $0 in totals and shows "No value".
- **R3.** Choosing a main contact fills in the deal's organization if it is empty, unless the same edit sets it to none. In the form, an organization filled in this way follows the contact until another is chosen. The two aren't forced to match.

## Deals and stages

- **R5.** The stages, in order, are New, Qualified, Proposal, Negotiation, Won and Lost. The first four are open.
- **R6.** Each stage has a usual probability: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. When the stage changes, the probability becomes the new stage's usual one. A probability set by hand stays until the next stage change. In the edit form, changing the stage updates the probability field, which can then be changed before saving. Won is always 100% and Lost always 0%.
- **R7.** Moving to Won or Lost sets the close date to today, unless the same edit gives another date. A closed deal must have a close date. Reopening it restores the expected date it had before, including one changed in the same edit that closed it, or leaves the date empty if it had none. So a card dropped in Won by mistake doesn't lose its date.
- **R8.** A deal created as Won or Lost uses the close date entered, or today.
- **R9.** Every stage change, from the board or a form, adds an entry such as "Moved from Proposal to Negotiation" to the deal's timeline, with the name of the person who moved it. Creating a deal, or moving it within its column, adds none. These entries are the app's own record, so they can't be edited or deleted.
- **R10.** A deal is late when it is open and its close date is before today. A deal due today isn't late.
- **R11.** Expected revenue is value times probability, to the nearest cent. The board and dashboard totals add up open deals only. The Won column's expected revenue equals its value, and the Lost column's is $0.

## Table

| Table | Columns |
|---|---|
| Deals | Name, organization, main contact (with their picture or initials), stage, value, probability, close date (marked if late) |

## Record page

- **R19.** Deal: details, stage, organization, main contact with their picture or initials ([avatars.md](avatars.md)), timeline and who added it. A late deal is marked.

## Deleting

| Deleting | What happens to the rest |
|---|---|
| Deal | Organization and contact are kept. Notes, calls and emails move to the main contact, or are deleted if there is none. Stage-change entries are deleted, because they mean nothing without the deal |
