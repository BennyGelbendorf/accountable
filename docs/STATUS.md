# Status

The MVP in `docs/spec.md` is built. All seven phases of `docs/plan.md` are done, except the check by a person listed under "Still to do".

## Using Accountable

**Before the first start**, install [Node.js](https://nodejs.org) 24.15 or later and [uv](https://docs.astral.sh/uv/getting-started/installation/). The first start needs the internet to download packages. After that it works offline.

**Start:** open a terminal in this folder, run the command below, then open http://127.0.0.1:8009 in Chrome.

```
npm run dev
```

**Stop:** press Ctrl+C in that terminal. If Windows asks "Terminate batch job (Y/N)?", type `y`. Everything has already stopped by then.

**If it says a port is in use**, Accountable is probably open in another terminal. Close that one first.

### Your data

Everything is in one file, `data/accountable.db`, in this folder. It isn't in git.

- **Back up:** stop Accountable, then copy that file somewhere safe.
- **Restore:** stop Accountable, then copy your backup over that file, with the same name.
- **Clear the sample data:** use "Clear sample data" at the bottom of the navigation. It keeps the records you added.
- **Start again with the sample data:** `npm run seed`

> **Warning:** `npm run seed` erases everything, including your own records. If there are any, it says how many and asks you to type `yes`. Back up first.

The sample data's dates are set on the day it is created, so after a few weeks many deals look late.

## For developers

The commands are in `AGENTS.md`. The backend doesn't reload by itself: restart `npm run dev` after changing it.

- The tests use their own databases and ports, so they can run while the app is open. The end-to-end tests need Google Chrome.
- `E2E_SLOT=1` (or 2, 3) gives an end-to-end run its own ports and files, so several can run at once, each with some of the test files.
- `E2E_TRACE=1` records a trace of each end-to-end test that fails.
- A change to the tables needs a migration and a new `SCHEMA_VERSION` in `backend/database.py`.

## Checks

Run on 2026-12-27, on Windows 11 with Node.js 26.15 and Chrome 159.

| Check | Result |
|---|---|
| `npm test` | Passes in about 2 minutes: types, 83 frontend, 115 backend and 28 end-to-end tests, including the speed check |
| `npm run test:speed` | With 500 of each record, every screen is ready in under 0.5 seconds. Typing 8 letters in the search takes 0.4 seconds |
| A fresh copy of the project | Starts with the one command in 25 seconds, including downloads. Later starts take 2 to 4 seconds |
| Ctrl+C | Leaves no process or port in use |
| Offline | Starts with downloads blocked, and the tests fail on any request to the internet. Not tried with the computer's network switched off |
| By eye | Screenshots: the dashboard and pipeline against the mockup at 1280 and 1440 pixels wide, with fonts, colors and positions measured, and the other main screens and dialogs. Also empty screens, long names and amounts of $9,999,999 |

| Success criterion in `docs/intent.md` | Checked by |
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

## Still to do

- Someone uses every section and action by hand in Chrome, with the console open (criterion 8).
- Mac and Linux haven't been tested.
