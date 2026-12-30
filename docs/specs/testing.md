# How it's checked

Part of the [spec](../spec.md).

`npm test` runs the type checks and all three kinds of test. The tests never touch Supabase or the team's records, with or without the settings in `.env`, and they need no internet and no secrets.

They set all three settings themselves: a SQLite file, and a small stand-in for Supabase's sign-in that runs on this computer, with made-up people and its own keys. The app checks the stand-in's tokens exactly as it checks Supabase's, so it has no switch that skips signing in. The test setup stops if the database isn't a SQLite file. The stand-in is part of the tests, not of the built app.

`npm run dev:test` starts the app the same way, with the sample data in a file of its own. `ui-check` uses it, so it never sees a real password or the team's records.

Every unit test, frontend and backend, takes less than a second on this computer, because GitHub's computers are much slower.

- **Backend (pytest, `backend/tests/`):** every rule in R1 to R12, dashboard figures against a small data set worked out by hand, month and "today" boundaries, clearing, seeding and restarting, search, names, who added each record, time zones, pictures (each limit, files that only claim to be images, hidden details removed, and the old one deleted), and every route refusing a missing, expired, altered or foreign token.
- **Frontend (Vitest, beside the code):** search, sort and filter, board totals, forms and their errors, money and date formats, empty states, the sign-in screen, the user menu, the search box, and contacts' pictures and initials.
- **End to end (Playwright, in Chrome, `e2e/`):** the journeys below, signed in as a made-up person, failing on any console error or outside request.

| Area | Requirements | End-to-end tests |
|---|---|---|
| Starting, the top bar staying in view, and safety from other websites | R34, R40 | `start` |
| Tables, forms and deleting | R1, R12 to R16 | `organizations`, `contacts`, `deals`, `records` |
| Record pages | R17 to R19, R21 | `records` |
| Pictures and initials of contacts | R50 to R53 | `avatars` |
| Pipeline | R5 to R11, R22 to R25 | `pipeline`, `pipeline-failure` |
| Activities and follow-ups | R4, R9, R18, R20, R31 | `activities` |
| Dashboard | R26 to R33 | `dashboard` |
| Sample data, reset and empty screens | R35 to R37 | `clear-sample`, `seed` |
| Speed, with 500 of each record and a picture for every contact | R39 | `speed` |
| Keyboard | R41 | `keyboard`, `pipeline` |
| Theme and user menu | R42, R45 | `user-menu` |
| Signing in and out, names, who added each record | R43, R44, R46, R47 | `sign-in` |
| Search in the top bar | R48, R49 | `search` |

Passing tests is necessary, but it isn't enough. They run on SQLite and the stand-in, so a change to the database, signing in or how the app starts is also tried on this computer against Supabase, with `npm run build` and `npm start`.

Before a change to the screens is called done, someone uses it by hand in Chrome, the way the team would, with the console open, and checks each changed screen by eye, in both modes, against [Look and feel](look-and-feel.md).
