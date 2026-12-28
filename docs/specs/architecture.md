# Architecture

Part of the [spec](../spec.md).

## How it fits together

`npm run dev` is the one command that starts the app, meant to work the same on Mac, Linux and Windows. It starts FastAPI on `127.0.0.1:8000` and Vite on `127.0.0.1:8009`, and prints the address to open. Vite passes `/api` to the backend. Both accept connections only from this computer.

Before starting, a small Node script (`scripts/dev.mjs`) checks for Node.js 24.15 or later and uv, stops with a message if a port is in use, and installs the npm packages if they are missing or out of date. `uv run` does the same for Python. Node.js and uv must be installed first, and the first start needs the internet. After that the app works offline. Ctrl+C stops both servers.

The backend owns every rule about data (stages, dates, deleting, dashboard figures). The frontend shows results and works out only what must change instantly: search, sort, the board's totals, and what follows from a stage or main contact chosen in a form. `shared/stages.json` holds the stage names, order and usual probabilities for both.

## Database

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

## API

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

## Frontend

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
