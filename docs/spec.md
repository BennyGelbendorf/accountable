# Spec: Accountable

What Accountable is and does today: the problem it solves, its requirements and its design. This is the authority on the product. A change that alters the product updates this document too.

The stack is in `docs/TECH_STACK.md`. How to run the app is in `docs/STATUS.md`.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Product

Accountable is a business management system. Today it is a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday essentials really well. It will grow into a full Business OS, including ERP.

**Who it's for:** the owner of a small business who also does the selling, and uses Accountable every day in place of a spreadsheet. They are busy and not technical, so adding a record is quick and what needs doing next is easy to see.

**Five sections:**

- **Dashboard**, the landing page: how sales are going, and what needs doing next.
- **Organizations**: the companies we do business with.
- **Contacts**: the people we deal with. A lead is a contact with the Lead status, so there is no separate list of leads.
- **Deals**: the potential sales, with their stage, value and close date.
- **Pipeline**: the deals as cards on a board, one column per stage.

It should feel sharp, modern and professional. The dashboard and the pipeline get the most polish; the other sections are complete and solid.

### Not included

- Sign-in, user accounts, several users, or a record of who did what
- Use from another computer
- A layout for phones
- Following the computer's own light or dark setting
- AI features
- Email, calendar or phone integrations. Email addresses and phone numbers are links that open the computer's own apps
- Currencies other than US dollars
- Reports beyond the dashboard
- Tags, custom fields, or changing the pipeline stages
- Importing or exporting data, or a backup feature. The owner backs up by copying the database file

## Requirements

Each requirement keeps its number. New ones continue from the last.

### Records

Only the fields marked * are required, so a record is quick to add. Names don't have to be unique.

| Record | Fields |
|---|---|
| Organization | Name*, website, industry, notes |
| Contact | Name*, email, phone, job title, organization, status* (Lead, Qualified, Customer; starts as Lead) |
| Deal | Name*, organization, main contact, stage* (starts as New), value in US dollars, probability* (0 to 100%), close date |
| Activity | Type* (Note, Call, Email), the one contact or deal it is logged on*, description*, when it happened* (starts as now), follow-up date, done |

- **R1.** Checks on what is entered:
  - Text is trimmed, and a blank name or description is refused. Descriptions and notes hold up to 5,000 characters, websites 500, and other text 200.
  - Emails and websites must be valid if given. A website without `http://` or `https://` gets `https://`; no other kind of link is accepted.
  - A value can be typed as `48000`, `48,000.50` or `$48,000`. It can't be negative or over $100,000,000,000. A probability is a whole number.
  - Dates can't be before 2000, so a year typed with two digits is refused. A date typed only in part is refused, not saved as empty.
- **R2.** A deal with no value counts as $0 in totals and shows "No value".
- **R3.** Choosing a main contact fills in the deal's organization if it is empty, unless the same edit sets it to none. In the form, an organization filled in this way follows the contact until another is chosen. The two aren't forced to match.
- **R4.** "Done" applies only to an activity with a follow-up date. Removing the date clears it, and so does changing it to another date.

### Deals and stages

- **R5.** The stages, in order, are New, Qualified, Proposal, Negotiation, Won and Lost. The first four are open.
- **R6.** Each stage has a usual probability: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. When the stage changes, the probability becomes the new stage's usual one. A probability set by hand stays until the next stage change. In the edit form, changing the stage updates the probability field, which can then be changed before saving. Won is always 100% and Lost always 0%.
- **R7.** Moving to Won or Lost sets the close date to today, unless the same edit gives another date. A closed deal must have a close date. Reopening it restores the expected date it had before, including one changed in the same edit that closed it, or leaves the date empty if it had none. So a card dropped in Won by mistake doesn't lose its date.
- **R8.** A deal created as Won or Lost uses the close date entered, or today.
- **R9.** Every stage change, from the board or a form, adds an entry such as "Moved from Proposal to Negotiation" to the deal's timeline. Creating a deal, or moving it within its column, adds none. These entries are the app's own record, so they can't be edited or deleted.
- **R10.** A deal is late when it is open and its close date is before today. A deal due today isn't late.
- **R11.** Expected revenue is value times probability, to the nearest cent. The board and dashboard totals add up open deals only. The Won column's expected revenue equals its value, and the Lost column's is $0.

"Today" is always the date on the owner's computer.

### Deleting

- **R12.** Deleting always asks first, names the record and gives the number of linked records affected, for example "Its 3 contacts and 2 deals will be kept, without an organization." It can't be undone.

| Deleting | What happens to the rest |
|---|---|
| Organization | Contacts and deals are kept, with no organization |
| Contact | Deals are kept, with no main contact. Activities logged on the contact are deleted; those logged on its deals stay with the deals |
| Deal | Organization and contact are kept. Notes, calls and emails move to the main contact, or are deleted if there is none. Stage-change entries are deleted, because they mean nothing without the deal |
| Activity | Nothing else changes |

### Tables: Organizations, Contacts, Deals

- **R13.** Each has a search box, sortable headings, an Add button, and Edit and Delete on each row. Clicking a name opens the record. The table says how many of its records are shown.
- **R14.** Search is case-insensitive and filters as you type. It finds the records that contain every word typed, in any of the text columns, including stage, status and the linked organization and contact names.
- **R15.** Tables start sorted by name. Sorting goes by meaning: stages in pipeline order, statuses from Lead to Customer, money and dates by value, empty cells last in both directions.
- **R16.** Contacts can be filtered by status (All, Lead, Qualified, Customer), together with the search.

| Table | Columns |
|---|---|
| Organizations | Name, industry, website, contacts (count), open deals (count), open value |
| Contacts | Name, job title, organization, email, phone, status |
| Deals | Name, organization, main contact, stage, value, probability, close date (marked if late) |

### Record pages

- **R17.** Organization: details, notes, the number and value of its open deals, its contacts and its deals.
- **R18.** Contact: details, status, organization, deals and timeline. The timeline has everything logged on the contact, plus everything in the timelines of deals where they are the main contact, labelled with the deal and linked to it.
- **R19.** Deal: details, stage, organization, main contact and timeline. A late deal is marked.
- **R20.** Timelines run newest first. From a contact or deal you can log an activity, edit or delete it, and mark its follow-up done or not done.
- **R21.** Every record page has Edit, Delete and a link back to its table. Deleting goes to the table.

### Pipeline

- **R22.** One column per stage. A card shows the deal's value, name, organization, close date and probability, and is marked if late. Clicking it opens the deal. Each column scrolls by itself.
- **R23.** A card can be dropped anywhere in any column, and its place is kept after a refresh and a restart. Cards can also be moved with the keyboard: Space picks a card up and drops it, the arrow keys move it, Escape cancels, and Enter opens the deal.
- **R24.** The board shows the total value and expected revenue of open deals. Each column shows its number of deals, value and expected revenue. All of them change as soon as a card is dropped. If saving fails, the card and figures go back and a message says so.
- **R25.** Each column has an Add button that opens the deal form at that stage. New deals, and deals whose stage was changed in a form, go to the top of their column.

### Dashboard

- **R26. Headline figures:** open pipeline, expected revenue, revenue won this month (compared with last month), and overdue follow-ups (with how late the oldest is).
- **R27. Revenue won:** line chart by month, for the last 12 months including this one. The best month and this month have their amounts written on the chart, or only the best month if the two would overlap.
- **R28. Deals won:** bar chart of the count, over the same months. A deal counts in the month of its close date, and months with no wins show as zero.
- **R29. Open pipeline:** number of deals, value and expected revenue for each open stage. Each stage links to the pipeline.
- **R30. Sales funnel:** the value that reached New, Qualified, Proposal, Negotiation and Won, with a sentence saying how much of the value that entered the pipeline has been won. A deal counts in its current stage and every one before it; a lost deal counts up to the stage it was lost from, or New if it was created as Lost. It covers open deals and those closed in the same 12 months as the charts.
- **R31. Follow-ups:** everything not done, overdue first, then by date. It shows the first 8 and a "Show all" control. Each links to its record and can be marked done there. One due today is "Due today", not overdue.
- **R32. Recent activity:** the latest 10 entries that have already happened, including stage changes, each linked to its record.
- **R33.** Tooltips on the charts, the open pipeline and the funnel give exact figures. The dashboard is up to date each time it is opened or the window regains focus, and so is every other screen.

### Data

- **R34.** A new database is filled with sample data: 25 organizations in at least 6 industries, 60 contacts, 70 deals and 150 activities. It covers every status and stage, wins in most of the last 12 months, open deals closing over the next 3 months, 3 to 6 late deals, and follow-ups both overdue and upcoming. The same names and amounts appear each time. Dates are relative to the day it is created, so after a few weeks many deals look late.
- **R35.** "Clear sample data" sits at the bottom of the navigation while any sample records remain. It confirms with counts, then follows the same rules as deleting:
  - A sample record the owner has edited is still a sample record, and is removed.
  - The owner's own records are kept, and unlinked from the ones removed.
  - An activity the owner logged on a sample record is deleted if nothing else holds it. The confirmation gives the number.
  - Sample data never comes back on restart.
- **R36.** `npm run seed` replaces everything with the sample data. If the database holds any records the owner added, it says how many and asks for a typed "yes". Otherwise it runs straight away.
- **R37.** Every section has an empty state that says what goes there and offers to add the first record. Charts and lists with no data say so.
- **R38.** `docs/STATUS.md` explains how to start the app, reset it (with a warning that this erases the owner's data), find the database file, and back it up or restore it by copying that file while the app is stopped.

### Quality

- **R39.** With 500 of each record, every screen is ready within 1 second on an ordinary laptop, and search keeps up with typing.
- **R40.** It works in current Google Chrome at 1280 × 720 and larger, with no console errors and no requests to the internet.
- **R41.** Everything can be used from the keyboard with a visible focus. When a dialog closes, focus goes back to where it was; when a row is removed, it goes to the next one, or to the page when there is none. Color is never the only signal: stages, statuses and late deals also have a label.

### Light and dark mode

- **R42.** A "Dark mode" switch at the bottom of the navigation, on every page, changes the whole app at once, including charts, dialogs, tooltips and messages. Light mode is the default. The choice is remembered after a reload and a restart, and the app opens in it without first showing the other mode.

## Design

### How it fits together

`npm run dev` is the one command that starts the app, meant to work the same on Mac, Linux and Windows. It starts FastAPI on `127.0.0.1:8000` and Vite on `127.0.0.1:8009`, and prints the address to open. Vite passes `/api` to the backend. Both accept connections only from this computer.

Before starting, a small Node script (`scripts/dev.mjs`) checks for Node.js 24.15 or later and uv, stops with a message if a port is in use, and installs the npm packages if they are missing or out of date. `uv run` does the same for Python. Node.js and uv must be installed first, and the first start needs the internet. After that the app works offline. Ctrl+C stops both servers.

The backend owns every rule about data (stages, dates, deleting, dashboard figures). The frontend shows results and works out only what must change instantly: search, sort, the board's totals, and what follows from a stage or main contact chosen in a form. `shared/stages.json` holds the stage names, order and usual probabilities for both.

### Database

SQLite through SQLAlchemy Core, in `data/accountable.db`, which git ignores. The `ACCOUNTABLE_DB` environment variable points tests at their own file. Foreign keys are switched on, and each change is one transaction, one at a time. It uses SQLite's default journal, not WAL, so copying one file while the app is stopped is a complete backup.

| Table | Columns |
|---|---|
| `organizations` | id, name, website, industry, notes, is_sample, created_at |
| `contacts` | id, name, email, phone, job_title, organization_id, status, is_sample, created_at |
| `deals` | id, name, organization_id, contact_id, stage, value_cents, probability, close_date, expected_close_date, lost_from_stage, position, is_sample, created_at |
| `activities` | id, type, contact_id, deal_id, description, occurred_at, follow_up_date, done, is_sample, created_at |
| `app_meta` | key, value |

- `type` is `note`, `call`, `email` or `stage_change`. Exactly one of `contact_id` and `deal_id` is set, enforced by a check constraint.
- Money is whole cents, so totals are exact. It is shown as `$48,000`, with cents only when there are some.
- `expected_close_date` holds the date to restore on reopening. It is set when an open deal closes and cleared when it reopens. Moving between Won and Lost leaves it alone.
- `lost_from_stage` is the last open stage of a closed deal, set for Won as well as Lost, so a deal that goes from Won to Lost still has it. The funnel uses it only for lost deals. It is cleared on reopening.
- `position` orders cards within a stage. A move renumbers the affected columns in the same transaction.
- `app_meta` records that sample data was loaded, so an emptied database is never refilled. It also holds the version of the tables: the app refuses to start on a database with another version.
- `occurred_at` and `created_at` are stored in UTC and shown in local time. Close and follow-up dates are plain dates.

A contact's timeline is a query, not a copy, so it follows the deal if its main contact changes.

### API

JSON under `/api`. Lists return every record, which is fine at this scale, with linked names and counts included.

| Endpoint | Purpose |
|---|---|
| `GET, POST /organizations`, `/contacts`, `/deals` | List, create |
| `GET, PATCH, DELETE /organizations/{id}`, `/contacts/{id}`, `/deals/{id}` | Read, change, delete. Organizations and contacts come with their linked records |
| `GET /organizations/{id}/delete-impact`, and the same for contacts and deals | Counts for the delete confirmation |
| `POST /deals/{id}/move` | `{stage, before_deal_id}`; null means the end of the column |
| `GET /contacts/{id}/timeline`, `/deals/{id}/timeline` | Timeline entries |
| `POST /activities`, `PATCH, DELETE /activities/{id}` | Log, change, mark done, delete |
| `GET /dashboard` | All dashboard figures and lists |
| `GET /sample-data`, `POST /sample-data/clear` | Counts for the confirmation; clear |
| `GET /health` | Says the backend is running, for the start script and the tests |

- A `PATCH` changes only the fields it is sent. Unknown fields are refused.
- Every error has the same shape: a message, and one for each field that needs another look, shown beside it.
- Invalid input returns 422, and a missing record 404. Changing or deleting a stage-change entry returns 409, and so does moving a deal before one that is no longer in that column.
- Deals include `is_late`, worked out by the backend.
- Other websites open in the browser can't read or change the data. There is no CORS access, on the backend or through Vite. Changes with content must be sent as JSON (otherwise 415), and requests for an unknown host name are refused (400).

### Frontend

React and TypeScript with these libraries:

| Need | Library |
|---|---|
| Pages and links | React Router |
| Loading, saving and refreshing data | TanStack Query |
| Tables | TanStack Table |
| Forms | React Hook Form |
| Charts | Recharts |
| Drag and drop, with keyboard support | `@hello-pangea/dnd` |
| Dialogs, tooltips and messages | Radix UI |
| Styles, with the colors of both modes as named tokens in one place | Tailwind CSS |
| Fonts, bundled so they work offline | Fontsource |

| Address | Screen |
|---|---|
| `/` | Dashboard |
| `/organizations`, `/organizations/:id` | Table, record |
| `/contacts`, `/contacts/:id` | Table, record |
| `/deals`, `/deals/:id` | Table, record |
| `/pipeline` | Board |

- **Navigation:** a fixed panel on the left lists the five sections. Pages open at their top, and going back returns to the same place.
- **Light or dark mode:** the choice is kept in the browser, not the database, so `npm run seed`, clearing the sample data and restoring a backup leave it alone. Each mode gives the same tokens its own values, and components use only the tokens.
- **Forms:** adding and editing use a dialog over the current screen, with the cursor in the first field. Clicking outside a form with unsaved changes, or pressing Escape, doesn't close it. Only changed fields are sent, along with what follows from them, so an edit doesn't undo a change made in another window.
- **Messages:** a short message confirms each save or delete, and says when something couldn't be saved.
- **Loading:** placeholders have the shape of the content, and a failed load offers "Try again". Long tables, timelines and columns draw what fits in the window first, then the rest.
- **Not found:** an unknown address or deleted record gets a page with a link back.
- **Moves on the board** are saved one after another. The board shows its own copy until the last one is saved.

### Look and feel

For a laptop or desktop screen, in light mode or dark mode. Both have the same layout, type and words, and differ only in color. The look follows the brand skill (`.claude/skills/brand/SKILL.md`), which takes priority over any general design guidance. The dashboard and pipeline were built from mockup 3, `docs/mockups/3-color.html`. Where the mockup and this document differ, this document counts.

- **Navigation:** a rounded Sea Green panel on the left, with the current section in Midnight. There is no logo: the name is set in Instrument Sans. The "Dark mode" switch is at the bottom, just above "Clear sample data" while that is shown. The panel looks the same in both modes.
- **Dashboard, top to bottom:** the open pipeline as the largest figure, with the other three headline figures beside it; a band of the four open stages, each as wide as its value, with its deals and expected revenue underneath; revenue won and deals won; follow-ups and recent activity; the sales funnel.
- **Sales funnel:** centered, from New at the top to Won at the bottom. Each stage is as wide at the top as the value that reached it, and narrows to the width of the next. The name and value are written inside, or beside the shape when it is too narrow to hold them.
- **Pipeline:** six equal columns. Each has a solid heading in the stage color with its name, value and an Add button, then its count and expected revenue on a light tint. Cards are the panel color, white or black, with the value first.
- **Stages with no value:** a stage in the band keeps enough width to show its name and value, even at $0.

**Type:** Instrument Sans for headings and body. JetBrains Mono for money, percentages, dates and counts. Instrument Serif for one accent line on the dashboard and in empty states.

**Surfaces:** page `#F0F4F5` with white panels in light mode, and page `#04232E` with black panels in dark mode. Panels are rounded, with no outlines. In dark mode, what lies behind a dialog is shaded so that the dialog's edge is still clear. No borders on one edge of a panel, no line along the top of the page, and no decorative gradients.

**Color in light mode:**

| Use | Fill | Text on it | Shade for small text on white |
|---|---|---|---|
| Main buttons | Midnight `#073B4C` | White | `#073B4C` |
| New | Sea Green `#06D6A0` | Midnight | `#04745A` |
| Qualified | Marigold `#FFC145` | Midnight | `#8A5A00` |
| Proposal | Coral `#F78C6B` | Midnight | `#A8432A` |
| Negotiation, links, information | Cerulean `#118AB2` | White, large and bold only | `#0D6F90` |
| Won | Midnight `#073B4C` | White | `#073B4C` |
| Lost | Grey `#4A6B78` | White | `#4A6B78` |
| Late, overdue, delete | Raspberry `#EF476F` | White, large and bold only | `#C2264C` |

- There are six stages and five brand colors. The first four stages use the brand order. Raspberry is also the alert color, so it is kept for late and overdue: using it for Won would make good news look like a problem.
- White on Cerulean has a contrast of 3.96:1 and on Raspberry 3.62:1, below the usual minimum of 4.5:1 for small text. So small labels and buttons with white text use the darker shade as the fill.
- Body text is Midnight, and secondary text is `#4A6B78`. Every shade in the last column has a contrast of at least 5:1 on both white and the page background.
- Within a mode, a stage has the same color everywhere: board, tables, band and funnel. Only Won differs between the modes.
- Contact statuses: Lead is Marigold, Qualified is Cerulean, Customer is Sea Green.
- The revenue line is Cerulean, and the deals-won bars are Sea Green.
- The focus outline is Cerulean, or Midnight on the green navigation, where Cerulean is hard to see.

**Color in dark mode:** the fills and the text on them are as in light mode, except where Midnight is the fill. Midnight nearly disappears on the dark surfaces, so Sea Mist takes its place. The current section in the navigation is the one exception, and stays Midnight.

| Use | Fill | Text on it | Shade for small text on black |
|---|---|---|---|
| Main buttons, tooltips, messages | Sea Mist `#CDD8DB` | Midnight | `#CDD8DB` |
| New | Sea Green `#06D6A0` | Midnight | `#06D6A0` |
| Qualified | Marigold `#FFC145` | Midnight | `#FFC145` |
| Proposal | Coral `#F78C6B` | Midnight | `#F78C6B` |
| Negotiation, links, information | Cerulean `#118AB2` | White, large and bold only | `#3FB4DB` |
| Won | Sea Mist `#CDD8DB` | Midnight | `#CDD8DB` |
| Lost | Grey `#4A6B78` | White | `#9FB3BA` |
| Late, overdue, delete | Raspberry `#EF476F` | White, large and bold only | `#F7819C` |

- Body text is Sea Mist. Secondary text, and the example text in an empty field, is `#9FB3BA`. Every shade in the last column has a contrast of at least 5:1 on both black and the page background.
- Small labels and buttons with white text use the same darker fills as in light mode, `#0D6F90` and `#C2264C`. A message that something failed also stays `#C2264C` with white text.
- Contact statuses, the revenue line, the deals-won bars and the focus outline keep their light mode colors.

**Words:** plain business English, short labels, no exclamation marks. Buttons say what they do: "Add deal", "Mark done", "Delete contact". Money always shows its currency.

## How it's checked

`npm test` runs the type checks and all three kinds of test. The tests never touch the owner's database.

- **Backend (pytest, `backend/tests/`):** every rule in R1 to R12, dashboard figures against a small data set worked out by hand, month and "today" boundaries, clearing, seeding and restarting.
- **Frontend (Vitest, beside the code):** search, sort and filter, board totals, forms and their errors, money and date formats, empty states.
- **End to end (Playwright, in Chrome, `e2e/`):** the journeys below, failing on any console error or outside request.

| Area | Requirements | End-to-end tests |
|---|---|---|
| Starting, and safety from other websites | R34, R40 | `start` |
| Tables, forms and deleting | R1, R12 to R16 | `organizations`, `contacts`, `deals`, `records` |
| Record pages | R17 to R19, R21 | `records` |
| Pipeline | R5 to R11, R22 to R25 | `pipeline`, `pipeline-failure` |
| Activities and follow-ups | R4, R9, R18, R20, R31 | `activities` |
| Dashboard | R26 to R33 | `dashboard` |
| Sample data, reset and empty screens | R35 to R37 | `clear-sample`, `seed` |
| Speed, with 500 of each record | R39 | `speed` |
| Keyboard | R41 | `keyboard`, `pipeline` |
| Light and dark mode | R42 | `dark-mode` |

Passing tests is necessary, but it isn't enough. Before a change to the screens is called done, someone uses it by hand in Chrome, the way the owner would, with the console open, and checks each changed screen by eye, in both modes, against Look and feel.
