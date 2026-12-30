# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong. Two mistakes have come back, so look for them each time:
  - A form left open while the same record is changed or deleted in another window. Check what it then shows, and what it saves.
  - A limit that protects memory or speed, tried with only some of what it lets through. Ask for a measurement of the worst case in every format and variant, and compare it with what Render has.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't. The app also runs on people's own Windows computers, where any website they have open can send it requests. So check what a request from another website, or without signing in, can make it do there, and not only on Render.
- **Matches the spec and plan.md:** the change does what `docs/spec.md`, the area files in `docs/specs/` that it touches, and its `plan.md` say, with nothing missing and nothing extra. The index in `docs/spec.md` says which area files to read.
- **Described in the spec:** flag any code that does something neither `docs/spec.md` nor an area file describes, and any of these files that the change affects but leaves out of date.
- **Follows STANDARDS.md:** the change keeps to the coding standards in `docs/STANDARDS.md`.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
