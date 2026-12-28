# Plan: dark mode

How to build what `intent.md` asks for, as `docs/spec.md` describes it: R42, and "Look and feel". Use the brand skill for all screen work. The spec wins if this plan disagrees with it.

**The approach:** every color becomes a token in `frontend/src/index.css`, and dark mode gives the same tokens other values under `[data-theme="dark"]` on the `<html>` element. Tailwind's classes already read these tokens as CSS variables, so the whole app changes when that one attribute does. There are no `dark:` classes, and no component needs to know the mode except the switch.

**No new dependencies.** The switch comes from Radix UI, which is already installed.

## Files that change

### Tokens

Today Midnight (`ink`) is used for text, for fills and for text on bright fills. In dark mode these need different colors, and so do some uses of `link`, `alert` and `soft`. So the tokens are split by job:

| Token | Job | Light | Dark |
|---|---|---|---|
| `page` | Page, form fields, row hover | `#F0F4F5` | `#04232E` |
| `panel` (new) | Panels, cards, dialogs. Replaces `bg-white` | `#FFFFFF` | `#000000` |
| `lifted` (new) | A card being dragged | `#FFFFFF` | `#0B3442` |
| `field` | Plain buttons, chart grid, loading shapes | `#E3EAEC` | `#0B3442` |
| `field-hover` (new) | Replaces `#d5dfe2` in `Button.tsx` | `#D5DFE2` | `#12455A` |
| `field-invalid` (new) | Replaces `#fbe9ee` in `fields.tsx` | `#FBE9EE` | `#3D1420` |
| `ink` | Body text; fill of main buttons, tooltips, messages and Won | `#073B4C` | `#CDD8DB` |
| `on-ink` (new) | Text on an `ink` fill | `#FFFFFF` | `#073B4C` |
| `midnight` (new) | Text on bright fills, and in the navigation | `#073B4C` | the same |
| `soft` | Secondary text | `#4A6B78` | `#9FB3BA` |
| `lost` (new) | Fill of the Lost stage | `#4A6B78` | the same |
| `link`, `alert` | Small text only | `#0D6F90`, `#C2264C` | `#3FB4DB`, `#F7819C` |
| `link-fill`, `alert-fill` (new) | Fills under small white text | `#0D6F90`, `#C2264C` | the same |
| `overlay` (new) | What lies behind a dialog | Midnight at 45% | Sea Mist at 20%, chosen by eye |
| `example` (new) | Example text in an empty field | Midnight at 50%, the browser's default | `#9FB3BA` |
| `green-dark`, `marigold-dark`, `coral-dark` | Small text in those colors | As today | The spec's shades for dark mode |

`green`, `marigold`, `coral`, `cerulean` and `raspberry` are the same in both modes. `text-white` stays where the fill is the same in both modes.

### New files

| File | Purpose |
|---|---|
| `frontend/src/shared/ThemeSwitch.tsx` | The labelled "Dark mode" switch. It sets the attribute and saves the choice in `localStorage` |
| `frontend/src/shared/ThemeSwitch.test.tsx` | See Proof |
| `frontend/src/colors.test.ts` | See Proof |
| `e2e/dark-mode.spec.ts` | See Proof |
| `docs/changes/dark-mode/*.png` | `dashboard-light`, `dashboard-dark`, `pipeline-light`, `pipeline-dark` |

### Existing files

| File | Change |
|---|---|
| `frontend/src/index.css` | The tokens above for both modes. The focus outline in the navigation uses `midnight` |
| `frontend/index.html` | A short script in the head sets the saved mode before anything is drawn. One style rule sets `color-scheme: dark`, so the browser's own parts, such as the blank page, date pickers, lists and scrollbars, are dark too |
| `frontend/src/App.tsx` | `ThemeSwitch` above `ClearSampleData` in the navigation |
| `shared/Navigation.tsx`, `shared/ClearSampleData.tsx` | `midnight` for text, the current section and hover |
| `shared/Button.tsx`, `shared/fields.tsx`, `shared/NotFound.tsx` | `on-ink`, `alert-fill`, `field-hover`, `field-invalid` |
| `shared/FormDialog.tsx` | `panel` and `overlay`. `Confirmation.tsx` uses the same classes, so it follows |
| `shared/messages.tsx` | `on-ink`, or white on `alert-fill` for a failure. The outline of Close takes the text color |
| `shared/Panel.tsx`, `shared/DataTable.tsx`, `shared/states.tsx` | `panel` |
| `shared/Label.tsx` | Takes the text color in place of `light`, because the text on Won differs between the modes |
| `sections/deals/stages.ts` | Tokens in place of the hex codes, and a text color in place of `light` |
| `sections/deals/labels.tsx`, `sections/contacts/StatusLabel.tsx`, `sections/activities/DueLabel.tsx` | `alert-fill`, `link-fill`, and `midnight` on bright fills |
| `sections/contacts/ContactsPage.tsx` | The status filter: `on-ink` and `panel` |
| `sections/dashboard/DashboardPage.tsx`, `charts.tsx`, `Tip.tsx`, `PipelineBand.tsx`, `SalesFunnel.tsx` | `panel`, including the white ring around chart points; `on-ink`; the stage's text color |
| `sections/pipeline/PipelinePage.tsx`, `Column.tsx`, `Card.tsx` | `panel`, `lifted`, the stage's text color. The tint is mixed from the token, because `${fill}33` works only with a hex code |
| `docs/spec.md` | Already describes dark mode. Correct any shade that changes while building |
| `docs/STATUS.md`, `AGENTS.md` | What was done and checked; "R1 to R42" |

Paths starting with `shared/` or `sections/` are in `frontend/src/`. The backend, the database, the API and the root `shared/stages.json` don't change.

## Order of work

Tokens come first, with no visible change, so that "light mode looks exactly as it does today" is proved before dark mode exists. Each phase ends with `npm run check` passing. The project owner makes the commits; each phase is a good place for one.

### Phase 1: Tokens, with no visible change

1. Before changing any code, take light screenshots of every screen, plus an open form, a delete confirmation, a tooltip, a message and a form with errors. Use a copy of the sample database and a fixed time.
2. Write `colors.test.ts` and see it fail on today's stray colors.
3. Add the new tokens with their light values only, then move every component to them.
4. Take the screenshots again and compare them pixel by pixel.

*Done when:* there is no difference in any screenshot, and no color is written outside `index.css`.

### Phase 2: Dark values and the switch

1. Add the dark values to `index.css`, and extend `colors.test.ts` to check their contrast.
2. Build `ThemeSwitch` with its tests, and add it to the navigation.
3. Add the script and the `color-scheme` rule to `index.html`.
4. Write the end-to-end tests for switching, remembering and opening in the chosen mode.

*Done when:* the switch works on every page, and the choice survives a reload and a restart.

### Phase 3: Every screen by eye

1. Go through each screen in dark mode in Chrome at 1280 and 1440 pixels wide: tables, record pages, forms, confirmations, messages, tooltips, and empty, loading and error states.
2. Settle what numbers can't: the shade behind a dialog, a card being dragged, a column being dragged over, and Lost.
3. Write the remaining end-to-end tests, including the contrast check across screens.

*Done when:* every screen matches Look and feel in both modes, with no console errors.

### Phase 4: Finish

1. Compare light mode with the Phase 1 screenshots again. Only the switch may differ.
2. Save the four screenshots, using the sample data.
3. Update `docs/STATUS.md`, `AGENTS.md` and any shade in `docs/spec.md` that changed.
4. Run `npm run check`.

*Done when:* all three success criteria in `intent.md` are met.

## Risks

The likeliest mistake is text that inherits its color. Text on Sea Green, Marigold and Coral has no color of its own today: it takes Midnight from the page. In dark mode the page's text is Sea Mist, which is hard to read on those fills.

| Risk | What we do |
|---|---|
| Inherited text becomes unreadable on bright fills: navigation, band, funnel, column headings, "Due today" | Set `midnight` on each of them. The end-to-end contrast check looks for any we miss |
| A funnel label beside its shape sits on the panel, not on the fill | It keeps the body text color. Only a label inside the shape takes the stage's text color |
| Light mode changes slightly while moving to tokens | The pixel comparison in Phases 1 and 4 |
| A white flash on opening. `npm run dev` loads the styles with JavaScript, so the page is blank for a moment first | The script in the head runs before anything is drawn, and `color-scheme` makes the blank page dark without the styles |
| Tailwind leaves out a token it doesn't see used | Write token names in full, never put together from parts |
| Black dialogs over black panels lose their edge, and shadows don't show on dark surfaces | A lighter `overlay` in dark mode, judged by eye in Phase 3 |
| A dragged card disappears against the other black cards | The `lifted` color |
| The browser refuses `localStorage` | The switch still works, but the choice isn't remembered. Tested |
| The script in `index.html` and `ThemeSwitch` use different names for the saved choice | The end-to-end reload test fails if they differ |
| One more Tab stop breaks keyboard use or its tests | `keyboard.spec.ts` runs unchanged, and the switch gets its own keyboard test |
| Screenshots put the owner's real data in git | Take them from the test copy of the sample data, never from `data/accountable.db` |

### Decided against

- **Tailwind's `dark:` classes.** They would put a second color in every component, which the intent rules out.
- **Saving the choice in the database.** It would need a new endpoint, and the page would wait for an answer before it could be drawn.
- **Changing other open windows at once.** They follow on their next reload. The spec doesn't ask for more.
- **Permanent screenshot tests.** Dates in the sample data move every day and fonts differ between computers, so they would fail for no good reason.

## Proof

### Unit tests (Vitest)

`frontend/src/colors.test.ts` reads the source files as text:

- Every token whose value must differ in dark mode has a dark value.
- In both modes, `ink`, `soft`, `link` and `alert` have a contrast of at least 5:1 on `page` and `panel`. So do the dark shades of green, marigold and coral.
- In dark mode, body text has at least 5:1 on `field`, `field-hover`, `field-invalid`, `lifted` and all six column tints.
- Text on fills has at least 5:1: `on-ink` on `ink`, `midnight` on green, marigold and coral, and white on `link-fill`, `alert-fill` and `lost`. White on Cerulean is for large, bold text only, so it needs 3:1.
- No component contains a hex color, `bg-white` or `bg-black`.

`frontend/src/shared/ThemeSwitch.test.tsx`:

- It is a switch named "Dark mode", and is off when nothing is saved.
- Switching it on sets the attribute and saves the choice. Switching it off undoes both.
- It shows as on when the page opened in dark mode.
- It still works when `localStorage` throws an error.

The existing unit tests pass without changes to what they check.

### End-to-end tests (Playwright)

`e2e/dark-mode.spec.ts`:

| Test | Checks |
|---|---|
| Light is the default | Also when the computer itself is set to dark |
| The switch works and is remembered | The page's color changes at once, and stays after a reload, in a new tab and after the backend restarts. Switching back is remembered too |
| It is on every page | The dashboard, the three tables, a record page of each kind, the pipeline and the not-found page |
| It opens in the chosen mode | With the app's JavaScript held back, the blank page is already dark |
| Everything follows | Chart grid and labels, a tooltip, a form, a delete confirmation, a saved message and a failed one |
| Text is readable | In dark mode, all visible text on each main screen and in a form has at least 5:1 against what is behind it, or 3:1 if large and bold. Funnel labels are checked against their stage's color |
| Keyboard | Tab reaches the switch with a visible focus, and Space changes it |

Every one of these also fails on a console error or a request to the internet, as the existing tests do. The existing end-to-end tests run unchanged in light mode, including the speed check.

### By hand

- Light mode compared pixel by pixel with the screenshots from before the change.
- Each changed screen checked by eye in both modes, as the spec requires, with the console open.

### Success criteria

| Criterion in `intent.md` | Proved by |
|---|---|
| 1. `npm run check` passes | Run at the end of each phase |
| 2. The toggle works and is remembered after a reload | `dark-mode.spec.ts` |
| 3. Screenshots in both modes | The four files saved in Phase 4 |
