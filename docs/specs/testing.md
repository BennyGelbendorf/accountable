# How it's checked

Part of the [spec](../spec.md).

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

Passing tests is necessary, but it isn't enough. Before a change to the screens is called done, someone uses it by hand in Chrome, the way the owner would, with the console open, and checks each changed screen by eye, in both modes, against [Look and feel](look-and-feel.md).
