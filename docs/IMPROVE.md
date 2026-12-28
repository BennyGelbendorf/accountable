# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. List what went wrong on this change: the review's findings, what the person corrected, what the checks caught, and what was slow or had to be run again.
2. Look for each one in earlier changes too, under "Issues found in review" and "Still to do" in `docs/STATUS.md`. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Record a mistake that has happened once under "Issues found in review", even if something other than a review found it, so that the next round finds it.
3. Try every command you add or change before you write it down.
4. Remove anything out of date, such as old test counts and times in `docs/STATUS.md`, and rules that a check now covers.
5. Tell the person what you changed and which mistakes led to it, and what is still open before the merge.
6. Improve this file, so that the next round makes a better change. Keep this as the last step.
