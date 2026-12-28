# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands: the problem, the requirements (R1 to R42) and the design.

- `docs/changes/<branch name>/`: one folder for each change, with its `intent.md` (what we want and why) and `plan.md` (how to build it). Read only the folder for the current branch, if it has one. The others are history, and may be out of date
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them whenever you write or change code
- `docs/STATUS.md`: what's done so far, and how to run, reset and back up the app
- `docs/IMPROVE.md`: how to improve the harness. Follow it at Deploy, after the review fixes and before the merge

Update `docs/STATUS.md` when you finish a piece of work

## Commands

- `npm run dev`: start the app
- `npm run check`: formatting, linting, types, a search for secrets, then `npm test`. It fails if any of them fails. Run it before calling a piece of work finished. Fix what it finds, and ask before changing or switching off a rule
- `npm run check:quick`: the same without the end-to-end tests
- `npm run format`: fix the formatting
- `npm test`: type checks, then every unit and end-to-end test. Unit tests must cover at least 80% of the code. One kind at a time: `npm run test:types`, `test:frontend`, `test:backend`, `test:e2e`
- `npm run test:speed`: only the speed check with 500 of each record. It is also part of `npm test`, and a busy computer can fail it unfairly
- `npm run seed`: erase everything and put the sample data back

## Hooks

- Each commit formats the staged files, then runs the linting, types and secrets checks (`lefthook.yml`)
- In Claude Code, `npm run check:quick` runs when you finish a turn, and edits to `.env` are blocked (`.claude/settings.json` and `scripts/hooks/`)
