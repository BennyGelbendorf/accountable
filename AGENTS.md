# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It is a short summary of the whole product as it stands, with an index of the area files in `docs/specs/`, which hold the requirements (R1 to R49) and the design. Then read only the area files that the current change touches.

Keep the spec up to date: when a change affects what an area file says, update that file in the same change, and `docs/spec.md` too if its summary or index is affected.

- `docs/changes/<branch name>/`: one folder for each change, with its `intent.md` (what we want and why) and `plan.md` (how to build it). Read only the folder for the current branch, if it has one. The others are history, and may be out of date
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them whenever you write or change code
- `docs/STATUS.md`: what's done so far, and how to run and reset the app
- `docs/IMPROVE.md`: how to improve the harness. Follow it at Deploy, after the review fixes and before the merge

Update `docs/STATUS.md` when you finish a piece of work

Before a change to the screens is merged, ask the person to use it by hand in Chrome, as `docs/specs/testing.md` requires, and list what to try. Your own tests and screenshots don't count as this

## Commands

- `npm run dev`: start the app. It uses the team's real records, on Supabase, and a change to the tables upgrades them for everyone. So try changes with `npm run dev:test` first
- `npm run dev:test`: the same with made-up people, whose password it prints, and a new SQLite file each time
- `npm run build`, then `npm start`: run the app as Render does. This uses the team's records too
- `npm run check`: formatting, linting, types, a search for secrets, then `npm test`. It fails if any of them fails. Run it before calling a piece of work finished. Fix what it finds, and ask before changing or switching off a rule. It carries on after a failure, so go by its exit code and not by the last lines
- `npm run check:quick`: the same without the end-to-end tests
- `npm run format`: fix the formatting
- `npm test`: type checks, then every unit and end-to-end test, and the speed check on its own at the end. Unit tests must cover at least 80% of the code. One kind at a time: `npm run test:types`, `test:frontend`, `test:backend`, `test:e2e:split`
- `npm run test:e2e -- start.spec.ts`: only the end-to-end tests in one file. For all of them use `npm run test:e2e:split`, which runs them in three parts at the same time and takes about half as long
- `npm run test:speed`: only the speed check with 500 of each record. It is also part of `npm test`, and a busy computer or battery power can fail it unfairly. If it fails, check that the computer is plugged in before looking for a cause in the code
- `npm run seed`: erase everyone's records and put the sample data back. There are no backups, so never run it, or answer its question, without being asked to

## Hooks

- Each commit formats the staged files, then runs the linting, types and secrets checks (`lefthook.yml`)
- In Claude Code, `npm run check:quick` runs when you finish a turn, and edits to `.env` are blocked (`.claude/settings.json` and `scripts/hooks/`)

## Subagents

In Claude Code, in `.claude/agents/`. Neither changes any code

- `reviewer`: reviews a branch with `docs/REVIEW.md`. A hook lets it run only commands that read
- `ui-check`: checks the running app in the browser against the brand skill and the spec. Start the app first, with `npm run dev:test`
