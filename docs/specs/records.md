# Records

Part of the [spec](../spec.md). The rules that organizations, contacts, deals and activities share. Each has its own file for the rest.

## Entering a record

Only the fields marked * are required, so a record is quick to add. Names don't have to be unique.

- **R1.** Checks on what is entered:
  - Text is trimmed, and a blank name or description is refused. Descriptions and notes hold up to 5,000 characters, websites 500, and other text 200.
  - Emails and websites must be valid if given. A website without `http://` or `https://` gets `https://`; no other kind of link is accepted.
  - A value can be typed as `48000`, `48,000.50` or `$48,000`. It can't be negative or over $100,000,000,000. A probability is a whole number.
  - Pictures have checks of their own, in [avatars.md](avatars.md).
  - Dates can't be before 2000, so a year typed with two digits is refused. A date typed only in part is refused, not saved as empty.

"Today" is always the date where the person using Accountable is, from their browser's time zone. It decides late deals, follow-ups, close dates and the monthly figures, so people in different time zones can briefly see different figures.

## Who added a record

- **R47.** Every organization, contact, deal and activity keeps who added it and who last changed it.
  - A record's page shows both under its details, such as "Added by Jane Smith on Mar 3, 2026. Last changed by Omar Reyes." The second part is left out until someone changes it. An activity shows who added it wherever it is listed.
  - Editing a record changes who last changed it. So does moving a deal to another stage, and marking a follow-up done or not done. Moving a card within its column doesn't, and neither does what happens to a record when a linked one is deleted.
  - Sample records show "Sample data" as who added them. If someone edits one, it shows them as who last changed it.
  - The names stay after a person is removed from Supabase.
  - They come from who is signed in. Nobody can type or change them.

## Forms

- **Forms:** adding and editing use a dialog over the current screen, with the cursor in the first field. Clicking outside a form with unsaved changes, or pressing Escape, doesn't close it. Only changed fields are sent, along with what follows from them, so an edit doesn't undo a change made in another window.

## Tables: organizations, contacts and deals

- **R13.** Each has a search box, sortable headings, an Add button, and Edit and Delete on each row. Clicking a name opens the record. The table says how many of its records are shown.
- **R14.** This search is for one table, apart from the one in the top bar ([search.md](search.md)). It is case-insensitive and filters as you type. It finds the records that contain every word typed, in any of the text columns, including stage, status and the linked organization and contact names. Pictures of contacts, and the initials shown in their place, aren't searched.
- **R15.** Tables start sorted by name. Sorting goes by meaning: stages in pipeline order, statuses from Lead to Customer, money and dates by value, empty cells last in both directions.

## Record pages

- **R21.** Every record page has Edit, Delete and a link back to its table. Deleting goes to the table.

## Deleting

- **R12.** Deleting always asks first, names the record and gives the number of linked records affected, for example "Its 3 contacts and 2 deals will be kept, without an organization." It can't be undone.

What happens to the linked records is in the file for each kind of record.
