This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24.15 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in Postgres on Supabase, using SQLAlchemy Core with psycopg and no raw SQL, and fills it with the sample data when the database is new. Alembic runs the migrations. The tests use SQLite.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Pillow checks, crops and saves the pictures of contacts. Keep it up to date (`uv lock --upgrade-package pillow`), because it reads files that may be malicious.

Supabase provides sign-in and the database. The browser signs in with `@supabase/supabase-js`, and the backend checks the token with PyJWT. One Supabase project is used for development and for the app on Render, which `render.yaml` describes.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together, with the team's records
- `npm run dev:test` does the same with made-up people and a new SQLite file
- `npm run build` and `npm start` build and run the app as Render does
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the database to the sample data
- `npm run check` runs every check and all the tests

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

The checks are:

- Frontend: Prettier, ESLint and tsc. ESLint uses the recommended TypeScript, React Hooks and accessibility rules
- Backend: ruff for formatting and linting, and ty for types
- Both: a cyclomatic complexity of at most 15 for each function, and unit tests that cover at least 80%
- Secrets: gitleaks, over the git history and the files
- On every push: GitHub Actions runs gitleaks, then `npm run check:quick`, which leaves out the end-to-end tests
- Before each commit: lefthook runs the formatting, linting, types and secrets checks, without the tests

typescript-eslint doesn't work with TypeScript 7 yet, so `package.json` has two versions: `@typescript/native` is TypeScript 7 and provides `tsc`, and `typescript` is version 6, used only by ESLint.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, with a stand-in for Supabase's sign-in, so `npm test` needs nothing else running and no internet.

The tests use databases of their own, so running them never changes the team's records.
