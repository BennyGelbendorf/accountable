# Status

The MVP is built, and `docs/spec.md` describes it. All seven phases of `docs/changes/mvp/plan.md` are done, except the check by a person listed under "Still to do".

Dark mode (R42) is built and merged, following `docs/changes/dark-mode/plan.md`. One nit is open under "Issues found in review".

Signing in, the shared database, search and the user menu (R42 to R49) are built and merged, following `docs/changes/multi-user/plan.md`. They haven't been tried on Supabase or Render yet: see "Still to do".

Pictures of contacts (R50 to R53) are built on the `avatar` branch, following `docs/changes/avatar/plan.md`. Nobody has used them by hand yet, and they haven't been tried on Supabase: see "Still to do".

## Setting it up

Install [Node.js](https://nodejs.org) 24.15 or later and [uv](https://docs.astral.sh/uv/getting-started/installation/).

**Supabase**, once for the team:

1. Create a project at [supabase.com](https://supabase.com). Under Authentication, Sign In / Providers, switch off "Allow new users to sign up".
2. Copy `.env.example` to `.env` and fill in the three settings. It says where each one is.
3. Add at least one person, as below.

The first start creates the tables, in a schema called `accountable`, and adds the sample data.

**Render**, once, to put it on the internet:

1. Push the repository to GitHub.
2. In Render, choose New, then Blueprint, and pick the repository. Render reads `render.yaml`, and asks for the same three settings as in `.env`.
3. Open the address it gives. On the free plan the app sleeps when nobody uses it, so the first visit after that takes about a minute.

## People

They are in Supabase's dashboard, under Authentication, Users.

- **Add:** choose "Add user", then "Create new user". Enter an email and a password, and keep "Auto confirm user" on. Give the person the password yourself. Their name in Accountable comes from the email, so use one like jane.smith@acme.com.
- **Remove:** delete the user. They can go on using Accountable for up to an hour. Records they added keep their name.
- **A forgotten password:** remove the person, and add them again with the same email and a new password. Their earlier records keep their name.

## Using Accountable

**Start:** open a terminal in this folder, run the command below, then open http://127.0.0.1:8009 in Chrome. It needs the internet.

```
npm run dev
```

> **Note:** this uses the same database as the app on Render, so you see and change the team's records. To try something out, use `npm run dev:test`. It has made-up people and a database of its own, new each time.

**Stop:** press Ctrl+C in that terminal. If Windows asks "Terminate batch job (Y/N)?", type `y`. Everything has already stopped by then.

**If it says a port is in use**, Accountable is probably open in another terminal. Close that one first.

### The team's data

- **Clear the sample data:** use "Clear sample data" at the bottom of the navigation. It clears it for the whole team, and keeps the records people added.
- **Start again with the sample data:** `npm run seed`

> **Warning:** `npm run seed` erases everyone's records, on Render too. It says how many people have added, and asks you to type `yes`. There is no backup to bring them back.

The sample data's dates are set on the day it is created, so after a few weeks many deals look late.

Earlier versions kept everything in `data/accountable.db`. That file is no longer used, and its records aren't copied to Supabase. It is still there if you had one.

## For developers

The commands are in `AGENTS.md`. The backend doesn't reload by itself: restart `npm run dev` after changing it.

- The first `npm run check` downloads gitleaks from GitHub into `.cache/`, and checks its checksum. After that it works offline.
- GitHub runs `npm run check:quick` on every push to any branch, after looking for secrets (`.github/workflows/ci.yml`). It leaves out the end-to-end tests and the speed check, so run `npm run check` yourself before a merge.
- `npm install` sets up the lefthook pre-commit hook, which takes about 8 seconds. `git commit --no-verify` skips it once.
- Claude Code's hook at the end of each turn takes up to a minute. It sends a failure back to Claude once, and writes the full output to `.cache/check-on-stop.log`. Other coding agents don't run it.
- Claude Code's hook for `.env` blocks its editing tools, and the usual shell commands that would change the file. It can't see a change made inside a script.
- The `reviewer` subagent's hook, `scripts/hooks/read-only.mjs`, has a list of the commands it may run. To allow another, add it there, with a check that its options can't write. The hook runs only once Claude Code trusts this folder.
- The `ui-check` subagent uses whatever the app is showing, so start it with `npm run dev:test`. It is told never to save or delete, but nothing enforces that.
- The tests use their own databases and ports, so they can run while the app is open. The end-to-end tests need Google Chrome.
- `E2E_SLOT=4` gives an end-to-end run its own ports and files, so it can run beside another. `npm run check` uses 1 to 3 for its three parts (`scripts/test-e2e-split.mjs`).
- `E2E_TRACE=1` records a trace of each end-to-end test that fails.
- A change to the tables needs a new file in `backend/migrations/versions/`, written like the one before it. A test fails if the migrations and `backend/database.py` don't make the same tables, or if a table is left without row-level security. `npm run dev` on that branch upgrades the team's database, so try it with `npm run dev:test` first.
- The tests run on SQLite. After changing a query, a migration or the lock, try it on Supabase too.

## Checks

Run on 2026-12-27, on Windows 11 with Node.js 26.15 and Chrome 159.

The first two rows are from 2026-12-30, on the `avatar` branch.

| Check | Result |
|---|---|
| `npm run check` | Passed: formatting, linting, types and secrets, then 296 frontend, 249 backend and 68 end-to-end tests, and the speed check. After the review fixes every part passed again, but not in one go: it ran on battery power, where one of the 68 end-to-end tests failed for being too slow, and passed when run again. Unit tests cover about 90% of the frontend or more by every measure, and 99% of the backend |
| `npm run test:speed` | Passes on mains power. On battery power it has failed twice: the dashboard took 1.4 to 1.5 seconds of the 1 allowed |
| A fresh copy of the project | Starts with the one command in 25 seconds, including downloads. Later starts take 2 to 4 seconds |
| Ctrl+C | Leaves no process or port in use |
| By eye | Screenshots: the dashboard and pipeline against the mockup at 1280 and 1440 pixels wide, with fonts, colors and positions measured, and the other main screens and dialogs. Also empty screens, long names and amounts of $9,999,999 |

| Success criterion in `docs/changes/mvp/intent.md` | Checked by |
|---|---|
| 1. Starts with one command, sample data on every screen | Fresh copy; `start` |
| 2. Add, find, sort, edit, delete, keep, reset | `organizations`, `contacts`, `deals`, `seed` |
| 3. Status filter and linked records | `records` |
| 4. Pipeline | `pipeline`, `pipeline-failure`, with real mouse drags |
| 5. Activities and follow-ups | `activities` |
| 6. Dashboard figures | `dashboard`, and figures worked out by hand in pytest |
| 7. Looks sharp and on brand | Screenshots compared with the mockup. The owner's opinion is still needed |
| 8. Used by a person | **Not yet.** Only automated tests and scripts have used it so far |
| 9. Clear sample data, empty screens | `clear-sample` |

### Dark mode

Run on 2026-12-28, on the same computer.

| Success criterion in `docs/changes/dark-mode/intent.md` | Checked by |
|---|---|
| 1. `npm run check` passes | Every part of it passes, run side by side to save time, with the speed check on its own: formatting, linting, types, secrets and tests |
| 2. The toggle works and is remembered after a reload | `dark-mode`, which also checks a new tab, a restart of the backend, opening without a white page, and the contrast of text |
| 3. Screenshots in both modes | `docs/changes/dark-mode/`, taken with the sample data |

- **Light mode is unchanged:** 25 screenshots of the screens, dialogs and messages at 1280 pixels wide, from before and after, are the same in every pixel apart from the switch.
- **Dark mode by eye:** the main screens, dialogs, messages, and empty, loading and failed states, from screenshots at 1280 pixels wide, with some at 1440. Nobody has used it by hand yet.

### Signing in, the shared database, search and the user menu

Run on 2026-12-28, on the same computer.

| Success criterion in `docs/changes/multi-user/intent.md` | Checked by |
|---|---|
| 1. `npm run check` passes and never touches Supabase | Every part, above. All but the speed check were also run with the three settings pointing at an address that doesn't exist |
| 2. Signed out, everything refuses | `test_signing_in.py`, which asks every route there is; `sign-in` |
| 3. Every record and activity shows who added it | `test_records.py`, `sign-in` with two people |
| 4. Search | `test_search.py`, `search` |
| 5. The theme is remembered, and System follows the device | `theme.test.ts`, `user-menu` |
| 6. The built app runs here as on Render | `npm run build` and `npm start` with the stand-in and SQLite. **Not yet on Supabase or Render** |

- **Postgres:** the backend tests also passed on a temporary Postgres on this computer, apart from four that check SQLite, the encrypted connection or that the tests refuse Postgres. Four copies of the app starting at once on a new database added the sample data once.
- **By eye:** screenshots at 1280 × 720 of the sign-in screen, a contact, the dashboard and search results in light mode, and the pipeline, menu and search results in dark mode.

### Pictures of contacts

Run on 2026-12-30, on the same computer.

| Success criterion in `docs/changes/avatar/intent.md` | Checked by |
|---|---|
| 1. `npm run check` passes and never touches Supabase | Every part of it passes, run one after another: formatting, linting, types and secrets, then 296 frontend, 249 backend and 68 end-to-end tests, and the speed check with a picture for all 500 contacts. The tests set their own database and refuse any other |
| 2. Pictures wherever a contact appears | `avatars`, `Avatar.test.tsx`, and the tests of each screen |
| 3. Initials for a contact without one | The same tests, and `test_sample_data.py` |
| 4. The built app runs here as on Render | **Not yet.** It upgrades the team's database, so it is the last step before the merge |

- **By eye:** screenshots of every screen that names a contact, at 1280 × 720 less the scrollbar, in both modes, with a long name.
- **Damaged files:** about 3,400 JPEG, PNG and WebP files damaged at random were each accepted or refused with a message. None caused an error.
- **Memory:** the largest pictures allowed take the backend to at most 365 MB on this computer, and Render has 512 MB. The most is a progressive CMYK JPEG of 6,000 × 6,000. Measured one at a time, for ordinary, progressive and CMYK JPEGs, PNGs with each kind of color and transparency, and WebP.

## Issues found in review

Found on 2026-12-28, reviewing the branch against `docs/REVIEW.md`.

| Issue | Status |
|---|---|
| Important: saving a deal form left open on the deal's page undid a stage change made in another window | Fixed, with a test |
| Important: setting a deal's organization to None while choosing a main contact was ignored | Fixed, with tests. R3 in the spec now says so |
| Nit: a deal value over the limit gave the limit in cents, though the field is in dollars | Fixed, with a test |
| The speed check failed, on battery and on mains power: screens with 500 records took up to 2.1 seconds, nearly all of it drawing rows | Fixed. Tables and the board draw what fits in the window first, then the rest. Searching no longer draws unchanged rows again |
| Pressing Tab quickly in a new deal form could skip Main contact, which was still loading, and change the stage instead | Fixed. The lists that forms choose from stay loaded |

Found in a second review on 2026-12-28.

| Issue | Status |
|---|---|
| Important: other websites served from this computer could read, change and erase the data, because Vite allowed them through to the backend | Fixed, with a test |
| Important: a date typed only in part was saved as no date, without a warning. A new follow-up was lost, and a deal's close date erased | Fixed, with a test. The form now asks for a complete date |
| Important: a search with no matches put a table's sorting back to Name | Fixed, with a test |
| Nit: `docs/TECH_STACK.md` said any Node.js 24 works, but 24.15 or later is needed | Fixed |

Found in a third review on 2026-12-28.

| Issue | Status |
|---|---|
| Important: a year typed with two digits was saved as the first century, such as 0027. A follow-up looked 730,118 days overdue, and a won deal was missing from the charts | Fixed, with tests. Dates before 2000 are refused, and R1 in the spec says so |
| Important: choosing a main contact who has no organization erased an organization set in another window while the form was open | Fixed, with a test |
| Important: a contact with a very long timeline could take just over a second to open, so the speed check failed now and then | Fixed. Most of that time belonged to the screens before it: the check took their headings for the new screen's, and looked only every half second. It now waits for each screen's own heading and looks often. Long timelines also draw what fits in the window first |
| Nit: an expected close date changed together with the stage, to Won or Lost, was lost on reopening the deal | Fixed, with tests. R7 in the spec says so |
| Nit: a done follow-up given a new date stayed done, so it wasn't on the dashboard | Fixed, with a test. A new date makes it not done, and R4 in the spec says so |
| Nit: after deleting a row, the keyboard focus went back to the top of the page | Fixed, with a test. It goes to the next row, or to the page when there is none |
| Nit: a very large number in an address gave a server error instead of the page that says the record is gone | Fixed, with a test |

Found in a fourth review on 2026-12-28.

| Issue | Status |
|---|---|
| Important: choosing a main contact with the keyboard could save the wrong organization, because it was filled in from the first contact passed on the way | Fixed, with tests. The organization follows the contact until the owner chooses one, and R3 in the spec says so |
| Nit: an expected close date with a two-digit year, followed by Won, was refused without saying which date to correct | Fixed, with a test. A date typed only in part before choosing Won no longer replaces the one the deal had either |
| Nit: after "Mark done" on the dashboard, the keyboard focus went back to the top of the page | Fixed, with tests. It goes to the next follow-up. The timeline had the same problem |
| The speed check had little room to spare: opening a screen straight after a full pipeline took up to 0.96 seconds of the 1 allowed | Fixed. Page changes no longer wait for the rest of a long list to be drawn, so it takes under 0.1 seconds |

Dark mode, reviewed on 2026-12-28. Nothing Important was found.

| Issue | Status |
|---|---|
| Nit: a card being dragged in dark mode is `#0B3442`, but the spec says cards are white or black | Open. `docs/specs/pipeline.md` needs to say so |

Found on 2026-12-28 by the `ui-check` and `reviewer` subagents.

| Issue | Status |
|---|---|
| Nit: follow-up dates, deal counts, and figures in the dashboard's tooltips, notes and "Show all" button weren't in JetBrains Mono | Fixed, with a test |
| Nit: `docs/IMPROVE.md` didn't say where in this file to record a mistake that has happened once | Fixed |
| In the Deals table at 1280 pixels wide, a late deal's close date lost part of its year | Fixed, with a test |
| Nit: in the same table, "Negotiation" was slightly too wide for its column, which left a stray mark in dark mode | Fixed, with a test |
| Nit: a long job title in the Contacts table was cut off, with no way to see the rest | Fixed, with a test. It shows in full on hover |

Found on 2026-12-28 while building the `multi-user` branch, by its own tests.

| Issue | Status |
|---|---|
| The tick in the theme menu stayed on the earlier choice until the page was reloaded | Fixed, with a test |
| After a session ended, the browser still sent requests without a token | Fixed, with a test |
| Supabase's table list warned that row-level security was off. Its public roles had no access to the tables, so nothing was exposed | Switched on by migration `0002`, with a test. Also tried on a temporary Postgres. The team's database gets it the next time the app starts on this branch |
| The keyboard test failed now and then: it pressed Enter before "Delete deal" was ready, which pressed Cancel | Fixed in the test. The app was right |

Found on 2026-12-28 by the `reviewer` subagent, on the `multi-user` branch.

| Issue | Status |
|---|---|
| Important: the top bar scrolled out of view on long pages | Fixed, with a test. What gets the keyboard focus stays clear of it too |
| Important: on Windows, an address such as `//host/share` made the file server look for a file on another computer, without signing in | Fixed, with a test |
| `npm run check` was slow, because it ran the end-to-end tests one after another. `AGENTS.md` had a faster way, but it took several commands and was missed | Fixed. `npm run check` now runs them in three parts at the same time |
| Claude Code's hook at the end of a turn failed, because `npm run check` was still running in the background and both write the frontend's coverage report | Fixed on 2026-12-30, after it happened again. The hook now writes its coverage to `.cache/`, so the two can overlap |
| Nit: `npm run seed` upgrades the tables before it asks for "yes", so answering "no" can still change them | Open |
| Nit: `.vscode/settings.json` can put `.env` into VS Code's terminals, and isn't in the plan or the spec | Open |
| Nit: if the Supabase project signs tokens with the older shared secret (HS256), people are signed out as soon as they sign in, with no message | Open. Check which signing keys the project uses |
| Nit: on Windows, time zones need `tzdata`, which is installed only because `psycopg` needs it | Open |

Found on 2026-12-30 while building the `avatar` branch.

| Issue | Status |
|---|---|
| Important: a WebP picture close to 6,000 × 6,000 pixels takes about 630 MB to unpack, and Render's free plan has 512 MB, so it could stop the app there. The file itself can be under 100 KB. The plan expected 150 MB, which is right only for the picture itself: Pillow's WebP reader keeps several copies | Fixed, with tests. A WebP can be up to 4,000 pixels, which takes about 320 MB, and R51 says so |
| A picture changed in another window while the contact's form was open showed as initials in the form | Fixed, with a test |
| 16-bit grey PNGs turned white, because Pillow cuts off the lighter shades when it converts them | Fixed, with a test |
| An end-to-end test sometimes found records from the run before. A backend stopped while saving leaves a SQLite journal, which `e2e/setup.ts` didn't delete, and SQLite put its old rows in the next run's copy | Fixed. It deletes the journals too |
| Nit, found by `ui-check`: on the dashboard, a contact's circle made its row in Recent activity 2 pixels taller, and the initials in it were hard to read | Fixed, with a test. The initials are 9.5 pixels, the most that fits two wide letters |
| Nit, found by `ui-check` and older than this branch: an open value over $9,999,999 was cut off in the Organizations table | Fixed, with a test. It is smaller, and shows in full on hover |
| Nit, the same: on a pipeline card, a late date in another year broke over two lines, and "Late" touched the probability | Fixed, with a test |
| Nit, the same: a very large total in the Negotiation column was small white text on Cerulean, which is hard to read | Fixed, with a test. It is on the darker shade |

Found on 2026-12-30 by the `reviewer` subagent, on the `avatar` branch. It ranked them all as nits.

| Issue | Status |
|---|---|
| A progressive CMYK JPEG of 6,000 × 6,000 pixels, only 0.5 MB as a file, takes the backend to 490 MB, so it could stop the app on Render, which has 512 MB. The measurements during the build left out progressive and CMYK JPEGs, and PNGs with other kinds of transparency | Fixed, with tests. Worse than a nit, once measured. A JPEG is shrunk while it is read, and two kinds of PNG can be up to 4,000 pixels, as R51 says. The most is now 365 MB |
| Nit: a 16-bit grey PNG with a see-through shade keeps that shade instead of turning white (R51) | Fixed, with a test. A large one can be up to 4,000 pixels, as R51 says |
| Nit: if someone else removes the picture while a contact's form is open, the form shows the initials but still offers "Change picture" and "Remove picture" (R50) | Fixed, with a test. The same happened the other way round, when someone else added a picture |
| Nit: after a picture changes, a screen with an older list may fetch it again, and show the initials for a moment | Fixed, with tests. The new picture takes the place of the old one in memory, whichever version is asked for |
| Nit: the smaller text for a long open value in the Organizations table isn't in the spec, and the plan says the pipeline doesn't change, though its cards and columns did | Fixed. `docs/specs/organizations.md` and the plan say so. `docs/specs/pipeline.md` already did |
| Nit, found by running the checks: on a slow computer, "two quick drags both stay" in `e2e/pipeline-failure.spec.ts` can fail, because it holds the first save for only 1.5 seconds while it does the second drag | Open. The app is right |

## Documents

Reorganized on 2026-12-28, ready for future changes. `docs/spec.md` describes the whole product, checked against the code, and each change has its own folder in `docs/changes/`. No code changed. The coding standards are in `docs/STANDARDS.md`, and `AGENTS.md` and `docs/REVIEW.md` point to them.

The spec was split by area on 2026-12-28, without changing what it says. `docs/spec.md` is now a summary and an index, and the detail is in `docs/specs/`.

## Still to do

- Run `npm run check` on mains power before merging the `avatar` branch, because its last full run was before the review fixes.
- Try signing in, the shared database and search on Supabase, then on Render, with the by-hand list under "Proof" in `docs/changes/multi-user/plan.md`.
- Try the `avatar` branch by hand, with the two lists under "By hand" in `docs/changes/avatar/plan.md`. The second is on Supabase and upgrades the team's database, so merge straight after it: until then the app on Render can't start again.
- Someone uses every section and action by hand in Chrome, with the console open (criterion 8).
- Someone uses dark mode by hand in Chrome, including the date picker and the lists in forms, which screenshots don't show open.
- Mac and Linux haven't been tested.

## Ideas for later

- Revenue won chart: fill the area under the line in green.
- Contacts table: show Edit and Delete on each row as icons instead of text.
- Dark mode: show the toggle as a moon icon instead of a regular switch.
