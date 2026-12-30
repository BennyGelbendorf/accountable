# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. List what went wrong on this change: the review's findings, what the person corrected, what the checks caught, and what was slow or had to be run again. For each one, ask which test, check or subagent should have caught it sooner, and why it didn't. Try or measure anything the review only suspected, so that what you record is a fact. If it turns out worse than its severity says, tell the person.
2. Look for each one in earlier changes too, under "Issues found in review" and "Still to do" in `docs/STATUS.md`. Compare causes, not wording: the same mistake can show up on another screen or in another format. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. If the correction is already written down and was missed, don't write it again: make it what the usual command does, or move it to where it will be read. Record a mistake that has happened once under "Issues found in review", even if something other than a review found it, so that the next round finds it.
3. Try every command you add or change before you write it down. For a check, also make it fail once, to see that it reports the failure.
4. Remove anything out of date, such as old test counts and times in `docs/STATUS.md`, and rules that a check now covers.
5. Tell the person what you changed and which mistakes led to it, and what is still open before the merge.
6. Improve this file, so that the next round makes a better change. Keep this as the last step.
