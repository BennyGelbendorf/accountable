# Activities

Part of the [spec](../spec.md). Fields marked * are required. The rules shared by every record are in [records.md](records.md). What a contact's timeline includes is in [contacts.md](contacts.md), and stage-change entries are in [deals.md](deals.md).

## Fields

| Record | Fields |
|---|---|
| Activity | Type* (Note, Call, Email), the one contact or deal it is logged on*, description*, when it happened* (starts as now), follow-up date, done |

- **R4.** "Done" applies only to an activity with a follow-up date. Removing the date clears it, and so does changing it to another date.

## Timelines

- **R20.** Timelines run newest first, and each entry shows who added it. From a contact or deal you can log an activity, edit or delete it, and mark its follow-up done or not done, whoever added it.

## Deleting

| Deleting | What happens to the rest |
|---|---|
| Activity | Nothing else changes |
