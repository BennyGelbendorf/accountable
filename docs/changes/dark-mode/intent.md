# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions

- **Toggle:** a labelled "Dark mode" switch at the bottom of the navigation, just above "Clear sample data" while that is shown.
- **Navigation:** stays Sea Green in dark mode, with Midnight text and the current section in Midnight, as in light mode.
- **Midnight as a fill:** it nearly disappears on the dark surfaces, so in dark mode the Won stage, main buttons, tooltips and messages use Sea Mist `#CDD8DB` with Midnight text. Won therefore differs between the modes, but is the same color everywhere within each one. The current section in the navigation is the exception, and stays Midnight.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
