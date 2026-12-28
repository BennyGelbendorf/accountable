# Plan: sign-in, search and a user menu

How to build what `intent.md` asks for, as `docs/spec.md` and `docs/specs/` describe it: R43 to R49, and the changes to the earlier requirements. Use the brand skill for all screen work. The spec wins if this plan disagrees with it, except for the one correction listed under Part E.

**The approach:**

- **Signing in:** the browser signs in with Supabase and sends its token with every request. The backend checks the token in one place, before any route runs, so a new route can't be left open by mistake.
- **Database:** the code stays the same for Postgres and SQLite. Only `backend/database.py` knows which one it is.
- **Tests:** they never skip signing in. A small stand-in for Supabase's sign-in runs on this computer with its own keys, and the app is pointed at it with the same settings as the real one.
- **Settings:** only Node reads `.env`, in `npm run dev`, `npm start`, `npm run build` and `npm run seed`. Python and the tests never open it, so the tests can't reach Supabase by accident.

## Files that change

There are five parts. Each file belongs to one part only, so five agents can work at once without editing the same file. If a part needs a change in another part's file, it asks that part's agent.

What the parts agree on before they start:

| Agreed | Detail |
|---|---|
| Settings | `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` |
| Request headers | `Authorization: Bearer <token>`, `X-Time-Zone: Europe/London` |
| Every record and activity in an answer | Gains `created_at`, `added_by` (a name, or "Sample data") and `last_changed_by` (a name or null) |
| `GET /api/me` | `{name, initials, email}` |
| `GET /api/search?q=` | `{organizations, contacts, deals}`, each `{total, results}`. A result has `id` and `name`, plus `organization_name` for contacts and deals, and `stage` for deals |
| Not signed in | 401 with the usual error shape. 503 if Supabase's public keys can't be fetched |
| The top bar's search box | Has the role `combobox`, so the tables' own `searchbox` stays the only one on a page and the existing tests still find it |

### New dependencies

| Package | Part | Why |
|---|---|---|
| `psycopg[binary]` | A | SQLAlchemy needs a driver to talk to Postgres |
| `pyjwt[crypto]` | A | Checks the token's signature. Security code like this shouldn't be written by hand |
| `alembic` | A | Runs the migrations. It is made by SQLAlchemy's authors, and works without raw SQL |
| `@supabase/supabase-js` | B | Signs in, renews the token and keeps open tabs in step |

Nothing else is added. The user menu comes from Radix UI, which is already installed. The stand-in uses Node's own web server and cryptography.

### Part A: Backend

All of `backend/`, with `pyproject.toml` and `uv.lock`.

| File | Change |
|---|---|
| `signing_in.py` (new) | Checks a token: an ES256 or RS256 signature from the project's public keys, the issuer, the audience, the expiry, and that it has an email and isn't anonymous. Remembers the keys, and fetches them again for an unknown key at most once a minute |
| `people.py` (new) | A name and initials from an email address (R46). Adds or updates the person's row. `GET /api/me` |
| `search.py` (new) | `GET /api/search` (R48, R49). Compares names in Python after `casefold`, so that both databases give the same answer |
| `frontend.py` (new) | Serves `frontend/dist` when it exists, and the app's page for any address that isn't a file or under `/api` |
| `migrations/` (new) | Alembic's `env.py`, and the first migration, which creates every table |
| `main.py` | Checks the token on everything under `/api` except `/health`, and sets the time zone. Allows Render's own host name, from `RENDER_EXTERNAL_HOSTNAME`. Switches off FastAPI's documentation pages. Adds the new routers |
| `clock.py` | `today()` uses the time zone of the current request, and UTC if there is none or it is unknown. Outside a request it uses the computer's own date, as now |
| `database.py` | Reads `DATABASE_URL`, and has no file to fall back on. On Postgres: the `accountable` schema, an encrypted connection, at most 5 connections, and a lock held in the database so that changes happen one at a time everywhere. The `people` table, `created_by` and `updated_by`. A larger number type for `value_cents`. `prepare()` runs the migrations |
| `records.py` | `add` and a new `change` record who did it. One helper adds the names to a query. Ids too large for Postgres still give "no longer exists" |
| `organizations.py`, `contacts.py`, `activities.py` | Pass on who is asking, and include the names. Lists sort names in Python, because the two databases sort them differently |
| `deals.py` | The same, and the stage-change entry records who moved the deal. Renumbering a column becomes one statement instead of one for each card |
| `deleting.py` | Clearing the sample data uses one statement for each kind of record, instead of several for each record. Its results stay the same |
| `dashboard.py` | Follow-ups and recent activity include who added them |
| `schemas.py` | The new fields in answers. Text containing a zero character is refused, because Postgres can't store it |
| `sample_data.py` | After loading, moves Postgres's own id counters past the sample ids |
| `seed.py` | On Postgres it always asks (R36). It never prints the password in `DATABASE_URL` |
| `tests/conftest.py` | Each test gets a copy of a ready-made database, its own keys and a signed-in person. Refuses any database that isn't SQLite |
| `tests/` | New: `test_signing_in.py`, `test_people.py`, `test_search.py`, `test_database.py`, `test_frontend.py`. Changed: `test_safety.py`, `test_sample_data.py`, `test_moving.py`, `test_records.py`, `test_timelines.py`, `test_deleting.py`, `test_dashboard.py` |

`rules.py` and `shared/stages.json` don't change.

### Part B: Running the app, and end-to-end tests

`package.json`, `package-lock.json`, `frontend/package.json`, `frontend/vite.config.ts`, `scripts/`, `e2e/`, `render.yaml` and `.env.example`.

| File | Change |
|---|---|
| `package.json` | `dev`, `seed`, `build` and `start` read `.env` with Node's `--env-file-if-exists`, where a setting already in the environment wins. New: `build`, `start`, `dev:test` |
| `frontend/package.json`, `package-lock.json` | `@supabase/supabase-js` |
| `frontend/vite.config.ts` | Puts `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` into the frontend, by name, and nothing else |
| `scripts/dev.mjs` | Stops with a message if a setting is missing. Doesn't pass `DATABASE_URL` to Vite. With `--test`, starts the stand-in and fills a new SQLite file in `.cache/` with the sample data |
| `scripts/start.mjs` (new) | Runs the built app: on this computer at `127.0.0.1:8000`, and on Render at the port it gives |
| `scripts/seed.mjs` (new) | Runs the seed command with the settings |
| `render.yaml` (new) | One free web service with the Python runtime, which also includes Node.js. The build and start commands, the versions, `/api/health` as the health check, and the three settings with no values |
| `.env.example` (new) | The three names, with an explanation and no values |
| `e2e/stand-in.ts` (new) | The stand-in: signs in made-up people with a password, renews tokens, signs out and gives out its public keys |
| `e2e/settings.ts`, `setup.ts`, `app.ts`, `playwright.config.ts` | Start the stand-in on its own port for each `E2E_SLOT`. Use `DATABASE_URL` in place of `ACCOUNTABLE_DB`. Every test starts signed in, through a saved session. Requests to the stand-in are allowed, and nothing else outside the app |
| `e2e/sign-in.spec.ts`, `e2e/search.spec.ts` (new) | See Proof |
| `e2e/dark-mode.spec.ts` | Becomes `user-menu.spec.ts` in Phase 3 |
| `e2e/seed.spec.ts`, `speed.spec.ts`, `start.spec.ts`, `clear-sample.spec.ts`, `activities.spec.ts`, `records.spec.ts`, `keyboard.spec.ts` | The new settings, signing in, wording, who added a record, and the extra Tab stops |

`.github/workflows/ci.yml` doesn't change: it needs no secrets.

### Part C: The frame of the app

`frontend/index.html`, the files directly in `frontend/src/`, `frontend/src/api/`, `frontend/src/sections/sign-in/`, and the files in `frontend/src/shared/` named here.

| File | Change |
|---|---|
| `api/session.ts` (new) | The only file that uses Supabase's library: sign in, sign out on this browser only, the current token, and changes to the session. Ignores tokens in the page's address |
| `api/client.ts` | Sends the token and time zone. On a 401 it renews the token and tries once more, then shows the sign-in screen |
| `api/queries.ts` | `useMe` and `useSearch`. Removes the setting that assumed everything runs on this computer |
| `api/types.ts` | The new fields and answers |
| `sections/sign-in/SignIn.tsx` and its test (new) | The sign-in screen (R43) |
| `App.tsx`, `App.test.tsx`, `main.tsx` | The sign-in screen until there is a session, then the app with its top bar. Signing out empties everything loaded |
| `shared/TopBar.tsx` (new) | Holds the search box, and the user menu from Phase 3 |
| `shared/SearchBox.tsx` and its test (new) | R48 and R49 |
| `shared/UserMenu.tsx`, `shared/theme.ts` and their tests (new) | R42 and R45 |
| `shared/ThemeSwitch.tsx`, `ThemeSwitch.test.tsx` | Deleted in Phase 3 |
| `index.html` | The script in the head also understands "system" |
| `shared/ClearSampleData.tsx`, `shared/Navigation.test.tsx` | Says that it clears the records for the whole team, and speaks of records people added |
| `index.css`, `colors.test.ts` | Contrast of text on `lifted`, which the menu and results use. Its value stays the same |
| `test-tools.tsx`, `test-setup.ts` | A signed-in person, and the new fields in made-up records |

### Part D: Who added a record, on the screens

The rest of `frontend/src/sections/`, and `frontend/src/shared/` files not named in Part C.

| File | Change |
|---|---|
| `shared/AddedBy.tsx` and its test (new) | "Added by Jane Smith on Mar 3, 2026. Last changed by Omar Reyes." |
| `organizations/OrganizationPage.tsx`, `contacts/ContactPage.tsx`, `deals/DealPage.tsx` | Show it under the details |
| `activities/Timeline.tsx`, `dashboard/RecentActivity.tsx`, `dashboard/FollowUps.tsx` | The name of who added each entry |
| `organizations.test.tsx`, `contacts.test.tsx`, `Timeline.test.tsx`, `dashboard.test.tsx`, `DealPage.test.tsx` (new) | See Proof |

### Part E: Documents and subagents

| File | Change |
|---|---|
| `docs/specs/architecture.md` | One correction: Alembic keeps the version of the tables in its own table, not in `app_meta`. Then anything that changes while building |
| `docs/TECH_STACK.md` | Supabase, Render and the new packages, in place of "for now it runs locally" |
| `docs/STATUS.md` | R38: setting up, adding and removing people, Render, and resetting. What to do about a forgotten password: remove the person in Supabase's dashboard and add them again with the same email. Records they added keep their name |
| `AGENTS.md` | The new commands, R1 to R49, and that `npm run dev` uses the team's records |
| `.claude/agents/ui-check.md` | Use `npm run dev:test`, and sign in as a made-up person |

## Order of work

Each phase ends with `npm run check` passing. The project owner makes the commits; each phase is a good place for one.

### Phase 1: Sign-in and the database

1. **Shared ground, before the parts split up.** Part A adds its packages and the new fields in `schemas.py`. Part B adds `supabase-js`. Part C adds the fields to `types.ts` and `test-tools.tsx`. Commit this, so that all five parts start from the same place.
2. **Side by side:**
   - **A:** the database first (settings, migrations, people, who added what, fewer statements), then the token check and the time zone. Bring the two slow tests under a second.
   - **B:** the stand-in and `npm run dev:test`, then the end-to-end tests signed in.
   - **C:** `session.ts`, the client and the sign-in screen.
   - **D:** `AddedBy` and the names on every screen.
   - **E:** the correction to the spec, and `ui-check`.
3. **Bring them together:** run every existing end-to-end test, signed in, against the stand-in.
4. **Try it on Supabase:** the owner fills in `.env`, adds a person in the dashboard and runs `npm run dev`. The first start creates the tables and loads the sample data. Then work through "By hand" under Proof.

*Done when:* nobody gets past the sign-in screen or any API route without signing in, everything else works as before on both databases, and every record and activity shows who added it.

### Phase 2: Search

1. **A:** `search.py` with its tests.
2. **C:** the top bar and the search box. The search waits 150 milliseconds after the last key, and ignores an answer to earlier text.
3. **B:** `search.spec.ts`, and the changes the top bar needs in `keyboard.spec.ts`.
4. Check the pipeline and dashboard at 1280 × 720, now that the top bar takes some of the height.

*Done when:* R48 and R49 work with the mouse and the keyboard, on every page.

### Phase 3: The user menu

1. **C:** `theme.ts`, then `UserMenu`, then the script in `index.html`. Remove `ThemeSwitch`.
2. **B:** turn `dark-mode.spec.ts` into `user-menu.spec.ts`, keeping its contrast checks.
3. Run `ui-check` in both modes, and fix what it finds.

*Done when:* R42 and R45 work on every page, and signing out leaves no records in any open tab.

### Phase 4: Render, and finish

1. **A and B:** `frontend.py`, `npm run build`, `npm start` and `render.yaml`. Run the built app here, signed in against Supabase.
2. The owner creates the service on Render from `render.yaml` and enters the settings. Check its address, a reload on `/deals`, and a start after it has been asleep.
3. **E:** finish the documents. Then review, and follow `docs/IMPROVE.md`.
4. The owner tries every changed screen by hand in Chrome.

*Done when:* all six success criteria in `intent.md` are met.

## Risks

The likeliest trouble is what the tests can't see: they run on SQLite, and the app runs on Postgres. The first five risks come from reading today's code with that in mind.

| Risk | What we do |
|---|---|
| **The first record added on Postgres fails.** The sample data brings its own ids, and Postgres's counters don't notice, so it would try to use id 1 again | `sample_data.py` moves the counters on after loading. Adding a record of each kind is on the by-hand list |
| **Moving a card takes seconds.** Today it sends one statement for each card in the column, and clearing the sample data sends hundreds. Each one now crosses the internet | One statement for a whole column, and one for each kind of record. A test counts the statements, so it fails if they start to grow with the data |
| **A large deal value fails.** The column's type holds up to about $21 million on Postgres, and the spec allows $100 billion | The larger number type, for the column and its totals |
| **Names sort differently, and accented letters match differently, on the two databases** | Sort and search in Python |
| **Something else differs on Postgres** | The by-hand list on Supabase after Phase 1, and again on the built app in Phase 4 |
| **A route is left open** | The check runs before every route. A test goes through every route the app has, so new ones are covered too |
| **A forged token is accepted** | Only the two public-key signature types are allowed, never the type named in the token itself. Tests use tokens that are altered, expired, unsigned, from another project, or signed with the wrong key |
| **Someone floods the app with unknown keys** to make it call Supabase again and again | It fetches the keys at most once a minute |
| **Supabase's own API shows our tables** to anyone with the publishable key | They are in the `accountable` schema, which that API doesn't offer. Checked by hand after Phase 1 |
| **A secret reaches the browser or a log** | Vite gets only the two public settings. A test looks for `DATABASE_URL` in the built files, and errors about the connection never include the address |
| **The stand-in is used for real** | It lives in `e2e/`, listens only on this computer, and isn't started by `npm start` or on Render |
| **One shared database:** a branch that changes the tables upgrades the live one, and there are no backups | Try table changes with `npm run dev:test` first. This change creates the tables once, in Phase 1, before anyone relies on them. `npm run seed` always asks |
| **The app starts twice at once,** such as on Render and here | The database's own lock covers migrations and loading the sample data |
| **Signing out ends the person's sessions on other devices,** which is how Supabase's library works by default | Ask it for this browser only |
| **The connection drops and people are signed out** | Only a refused token shows the sign-in screen. A failed request doesn't |
| **Supabase closes connections that have been idle,** and Render can only reach the session pooler | Test each connection before use, and explain in `.env.example` which address to copy |
| **A special character in the database password** breaks the address | A clear message, and a note in `.env.example` |
| **End-to-end tests get slower** by signing in each time | They start with a saved session. Only `sign-in.spec.ts` uses the form |
| **Unit tests over a second.** Two are now, at 2.4 and 1.4 seconds | Fewer statements, fewer requests in those two tests, and a ready-made database to copy |

### Decided against

- **Letting the browser read Supabase's tables directly.** The rules about data would then live in two places.
- **Asking Supabase about every token.** It would add a trip across the internet to every request. The cost is that someone who has been removed can go on for up to an hour, as the spec says.
- **A setting that switches off sign-in for tests.** One mistake would open the live app.
- **Running the tests on Postgres.** Everyone would need to install it, and the intent asks for SQLite.
- **A library for the search box.** It is one field with a list. Tests cover its keyboard use.

## Proof

### Unit tests: backend (pytest)

| File | Checks |
|---|---|
| `test_signing_in.py` (new) | Every route except `/health` returns 401 with no token. So does a token that is altered, expired, unsigned, signed with another key, from another project, for another audience, anonymous or without an email. A good one works. New keys are picked up, at most one fetch a minute. 503 when the keys can't be fetched |
| `test_people.py` (new) | Names and initials: `jane.smith`, `info`, `jane+crm`, `omar_reyes`, `anne-marie.o`, capitals and accents. The row is added once, and its email updated |
| `test_search.py` (new) | Part of a name, any case, É and é, words in any order, `%` and `_` as themselves, no match, blank text, the first 5 with the right total, linked names and stage |
| `test_database.py` (new) | The migration makes exactly the tables the code expects. Running it twice changes nothing. A newer database is refused with a clear message. The Postgres settings are right: schema, encryption, driver and number type, checked without connecting. No message contains the password |
| `test_frontend.py` (new) | A file, the app's page for `/deals/3`, JSON 404 for an unknown `/api` address, and no way to a file outside the folder |
| `test_records.py` | Who added and who last changed a record of each kind. A request that names a person is refused. A large value and a very large id. A zero character is refused |
| `test_timelines.py`, `test_dashboard.py` | Names on entries. "Today" and the month in Auckland and Los Angeles at the same moment. An unknown time zone counts as UTC |
| `test_moving.py`, `test_deleting.py` | The mover is on the stage-change entry. Moving within a column, or deleting a linked record, doesn't change who last changed it. The number of statements is the same for 5 cards and 50. All earlier results are unchanged |
| `test_sample_data.py` | Sample records say "Sample data". On Postgres the seed command asks even when only sample records are left. On SQLite it works as now |
| `test_safety.py` | Render's host name is accepted, others refused. The documentation pages are gone. The tests refuse a database that isn't SQLite |

### Unit tests: frontend (Vitest)

| File | Checks |
|---|---|
| `SignIn.test.tsx` (new) | Wrong password keeps the email and moves the cursor. Supabase unreachable, too many tries, and the button while signing in |
| `client.test.ts` (new) | Sends the token and time zone. Renews once on a 401, then signs out. A lost connection doesn't sign anyone out |
| `App.test.tsx` | Signed out, every address shows the sign-in screen and nothing is requested. Signing in opens the page asked for. Signing out empties what was loaded |
| `SearchBox.test.tsx` (new) | Groups, "12 more", nothing found, a failed search, a late answer ignored, arrow keys, Enter and Escape |
| `UserMenu.test.tsx`, `theme.test.ts` (new) | Name, email and initials. Light by default, each choice saved, System follows a change on the device, an earlier choice of dark still counts, and a browser that refuses to store anything |
| `AddedBy.test.tsx` (new) | With and without a last change, and sample data |
| `organizations`, `contacts`, `DealPage`, `Timeline`, `dashboard` tests | Who added the record or entry is shown |
| `Navigation.test.tsx`, `colors.test.ts` | The new wording, and text on the menu's background |

### End-to-end tests (Playwright)

| File | Checks |
|---|---|
| `sign-in.spec.ts` (new) | Signed out, each kind of page shows the sign-in screen, and the API refuses. Wrong password, then the right one, opens the page asked for. Still signed in after a reload and in a new tab. A session that ends comes back to the same page. Two people: each record, change and stage move shows the right name |
| `search.spec.ts` (new) | Finds an organization, a contact and a deal by part of a name in another case, and opens each one. The same with only the keyboard |
| `user-menu.spec.ts` (from `dark-mode.spec.ts`) | The menu on every page. Each theme, remembered after a reload and a restart. System follows the device while open. No white page first. Contrast in dark mode, with the menu and results open. Signing out in one tab signs out the other |
| `start.spec.ts` | Builds the frontend with a made-up `DATABASE_URL`, and finds neither its name nor its value in the built files |
| Existing files | Pass signed in, with the changes listed under Part B, including the speed check |

Every test still fails on a console error or on a request to anywhere but the app and the stand-in.

### By hand, on Supabase

After Phase 1, and again on the built app in Phase 4:

1. Sign in. Add, edit and delete one organization, contact, deal and activity, with one deal worth $100,000,000,000.
2. Move cards between columns and within one. Each move should be saved in about a second.
3. Ask Supabase's own API for the `organizations` table with only the publishable key. It should refuse.
4. Run `npm run seed` and answer "no". Nothing should change.
5. Clear the sample data, then run `npm run seed` and answer "yes", while the only records are test ones.

In Phase 4, someone also uses each changed screen in Chrome in both modes with the console open: signing in and out, search, the menu, record pages, timelines and the dashboard.

### Success criteria

| Criterion in `intent.md` | Proved by |
|---|---|
| 1. `npm run check` passes and never touches Supabase | Run with the three settings pointing at an address that doesn't exist, and again without them |
| 2. Signed out, everything refuses | `test_signing_in.py`, `App.test.tsx`, `sign-in.spec.ts`. `/api/health` is the one exception, as the spec says |
| 3. Every record and activity shows who added it | `test_records.py`, the screens' unit tests, `sign-in.spec.ts` |
| 4. Search | `test_search.py`, `search.spec.ts` |
| 5. The theme is remembered, and System follows the device | `theme.test.ts`, `user-menu.spec.ts` |
| 6. The built app runs here as on Render | The by-hand list in Phase 4 |
| Every unit test takes under a second | `pytest --durations=5` and Vitest's own times, at the end of each phase |
