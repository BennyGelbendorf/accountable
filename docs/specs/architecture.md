# Architecture

Part of the [spec](../spec.md).

## How it fits together

`npm run dev` is the one command that starts the app, meant to work the same on Mac, Linux and Windows. It starts FastAPI on `127.0.0.1:8000` and Vite on `127.0.0.1:8009`, and prints the address to open. Vite passes `/api` to the backend. Both accept connections only from this computer. It uses the database in `.env`, which is the one the app on Render uses, so it shows and changes the team's records. A branch that changes the tables upgrades that database when it starts, and the app on Render can't start again until it has the same change.

The browser signs in with Supabase directly, and gets a token. It sends the token to the backend with every request. Only the backend talks to the database.

Before starting, a small Node script (`scripts/dev.mjs`) checks for Node.js 24.15 or later and uv, stops with a message if a port is in use, and installs the npm packages if they are missing or out of date. `uv run` does the same for Python. Node.js and uv must be installed first, and the app needs the internet, for Supabase. If a setting is missing or the database can't be reached, it stops with a message that says which. `npm run dev:test` starts a test copy instead, described in [testing.md](testing.md). Ctrl+C stops both servers.

The backend owns every rule about data (stages, dates, deleting, dashboard figures). The frontend shows results and works out only what must change instantly: search, sort, the board's totals, and what follows from a stage or main contact chosen in a form. `shared/stages.json` holds the stage names, order and usual probabilities for both.

### Settings

They are in `.env`, which git ignores, and in Render's own settings for the deployed app. A setting in the environment wins over `.env`.

| Setting | Holds | Who sees it |
|---|---|---|
| `DATABASE_URL` | The address and password of the database. For Supabase, the session pooler's address, because Render can't reach the direct one | Only the backend. It is never logged, shown in a message or put in the frontend |
| `SUPABASE_URL` | The address of the Supabase project | The backend and the browser |
| `SUPABASE_PUBLISHABLE_KEY` | The key the browser signs in with. It is meant to be public | The browser |

No other Supabase key is used or needed.

### On Render

`render.yaml` describes one web service on the free plan, at its own `onrender.com` address, with the three settings left for the person to enter in Render. FastAPI serves the built frontend and the API from that address, as one process. An address that is neither a file nor under `/api` gets the app's page, so that links and reloads work. When it starts, it brings the tables up to date and adds the sample data to a new database. Render uses `GET /api/health` to tell whether it is running.

`npm run build` builds the frontend and `npm start` runs the app as Render does, so it can be tried on this computer first, at `http://127.0.0.1:8009`.

## Database

Postgres on Supabase, through SQLAlchemy Core, over an encrypted connection. The tests and `ui-check` use a SQLite file of their own, by setting `DATABASE_URL` to it. The code is the same for both, and so are the results, including foreign keys, sorting, search and very large numbers.

Each change is one transaction. Changes happen one at a time, even when the app runs in two places at once, such as on Render and on this computer.

The tables are in a schema of their own, `accountable`, and not in `public`. Supabase offers everything in `public` through its own API to anyone with the publishable key, which would let them past the backend and its checks. As a second barrier, row-level security is on for every table, with no policies. That leaves the tables to their owner, which is the backend, even if someone gives Supabase's public roles access by mistake.

| Table | Columns |
|---|---|
| `organizations` | id, name, website, industry, notes, is_sample, created_at, created_by, updated_by |
| `contacts` | id, name, email, phone, job_title, organization_id, status, is_sample, created_at, created_by, updated_by |
| `contact_avatars` | contact_id, avatar, thumbnail, version |
| `deals` | id, name, organization_id, contact_id, stage, value_cents, probability, close_date, expected_close_date, lost_from_stage, position, is_sample, created_at, created_by, updated_by |
| `activities` | id, type, contact_id, deal_id, description, occurred_at, follow_up_date, done, is_sample, created_at, created_by, updated_by |
| `people` | id, email |
| `app_meta` | key, value |

- `type` is `note`, `call`, `email` or `stage_change`. Exactly one of `contact_id` and `deal_id` is set, enforced by a check constraint.
- `contact_avatars` has a row only for a contact with a picture, which is deleted with the contact. `avatar` and `thumbnail` hold the two images themselves, as WebP. They have a table of their own so that lists of contacts are read without them. `version` is new each time the picture changes. Like every table, it has row-level security on, with no policies.
- `people` has a row for each person who has used the app, with the id Supabase gives them. It is added, or its email updated, when they open the app. Rows are never deleted, so a record can always say who added it. Passwords stay in Supabase.
- `created_by` and `updated_by` point to `people`. `created_by` is empty for sample records, and `updated_by` until someone changes the record.
- Money is whole cents, in a column big enough for the largest value allowed, so totals are exact. It is shown as `$48,000`, with cents only when there are some.
- `expected_close_date` holds the date to restore on reopening. It is set when an open deal closes and cleared when it reopens. Moving between Won and Lost leaves it alone.
- `lost_from_stage` is the last open stage of a closed deal, set for Won as well as Lost, so a deal that goes from Won to Lost still has it. The funnel uses it only for lost deals. It is cleared on reopening.
- `position` orders cards within a stage. A move renumbers the affected columns in the same transaction.
- `app_meta` records that sample data was loaded, so an emptied database is never refilled.
- The version of the tables is in `alembic_version`, a table that Alembic, which runs the migrations, keeps for itself. When the app starts it brings an older database up to date, in one transaction, and only one copy of the app does so at a time. It refuses to start on a newer one.
- `occurred_at` and `created_at` are stored in UTC and shown in local time. Close and follow-up dates are plain dates.

A contact's timeline is a query, not a copy, so it follows the deal if its main contact changes.

## API

JSON under `/api`. Every route except `/health` needs a signed-in person. Lists return every record, which is fine at this scale, with linked names and counts included.

| Endpoint | Purpose |
|---|---|
| `GET, POST /organizations`, `/contacts`, `/deals` | List, create |
| `GET, PATCH, DELETE /organizations/{id}`, `/contacts/{id}`, `/deals/{id}` | Read, change, delete. Organizations and contacts come with their linked records |
| `GET /contacts/{id}/avatar`, `/contacts/{id}/thumbnail` | The contact's picture in each size, or 404 if there is none |
| `GET /organizations/{id}/delete-impact`, and the same for contacts and deals | Counts for the delete confirmation |
| `POST /deals/{id}/move` | `{stage, before_deal_id}`; null means the end of the column |
| `GET /contacts/{id}/timeline`, `/deals/{id}/timeline` | Timeline entries |
| `POST /activities`, `PATCH, DELETE /activities/{id}` | Log, change, mark done, delete |
| `GET /dashboard` | All dashboard figures and lists |
| `GET /sample-data`, `POST /sample-data/clear` | Counts for the confirmation; clear |
| `GET /search?q=` | Organizations, contacts and deals whose name matches: the first 5 of each, and how many there are |
| `GET /me` | The signed-in person's name, initials and email |
| `GET /health` | Says the backend is running, for the start script, the tests and Render. It says nothing else, and is the only route open to everyone |

- A `PATCH` changes only the fields it is sent. Unknown fields are refused.
- **Pictures** are sent as text (base64) in the `avatar` field when creating or changing a contact, so they are saved with the other fields in one transaction, and changes are still only ever sent as JSON. Leaving the field out keeps the picture, and null removes it. The backend checks and saves the picture again with Pillow, by the rules in [avatars.md](avatars.md). It does so before the change starts, so that a slow picture doesn't hold up anyone else's saving, and one at a time, because an unpacked picture takes a lot of memory.
- Wherever the API names a contact, it also gives the `version` of their picture, or null if there is none, but never the picture itself. For a contact this is `avatar_version`, and for a deal or an activity `contact_avatar_version`. An activity also gives `with_contact_id`, the id of the contact it names, because `contact_id` is empty when it was logged on a deal. Deals in search results don't name a contact, so they have neither. The browser gets pictures separately, with the token, for the contacts in view. It keeps them in memory, without asking again, until a new version replaces them or the person signs out. They are sent with `Cache-Control: no-store`, so that none are left on the computer after signing out, and as `image/webp` with `X-Content-Type-Options: nosniff`, so that the browser never treats one as anything but an image.
- Every error has the same shape: a message, and one for each field that needs another look, shown beside it.
- Invalid input returns 422, and a missing record 404. Changing or deleting a stage-change entry returns 409, and so does moving a deal before one that is no longer in that column.
- Deals include `is_late`, worked out by the backend. Records and activities include the names of who added them and who last changed them.
- **Who is asking:** the token is in the `Authorization` header. The backend checks its signature against the project's public keys, and that it is from this project, for a signed-in person and still in date. It takes the person from the token and from nowhere else: a request that names a person is refused, as any unknown field is. A missing or bad token returns 401. If Supabase's public keys can't be fetched, it returns 503 and lets nobody in.
- **Time zone:** the browser sends its time zone's name with each request, in the `X-Time-Zone` header, and the backend works out "today" from it. If it is missing or unknown, UTC is used.
- Other websites open in the browser can't read or change the data. There is no CORS access, on the backend or through Vite. Changes with content must be sent as JSON (otherwise 415), and requests for a host name other than this computer or the app's own Render address are refused (400).
- FastAPI's own documentation pages are switched off.

## Frontend

React and TypeScript with these libraries:

| Need | Library |
|---|---|
| Pages and links | React Router |
| Signing in and keeping the session | Supabase's JavaScript library |
| Loading, saving and refreshing data | TanStack Query |
| Tables | TanStack Table |
| Forms | React Hook Form |
| Charts | Recharts |
| Drag and drop, with keyboard support | `@hello-pangea/dnd` |
| Dialogs, menus, tooltips and messages | Radix UI |
| Styles, with the colors of both modes as named tokens in one place | Tailwind CSS |
| Fonts, bundled so that nothing is fetched from another website | Fontsource |
