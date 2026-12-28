# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/spec.md`: its requirements (R1 to R41) and design. `docs/plan.md`: how it was built, and why
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far, and how to run, reset and back up the app

Update `docs/STATUS.md` when you finish a piece of work

## Commands

- `npm run dev`: start the app
- `npm test`: type checks, then every unit and end-to-end test. It fails if any of them fails. Run it before calling a piece of work finished. One kind at a time: `npm run test:types`, `test:frontend`, `test:backend`, `test:e2e`
- `npm run test:speed`: only the speed check with 500 of each record. It is also part of `npm test`, and a busy computer can fail it unfairly
- `npm run seed`: erase everything and put the sample data back
