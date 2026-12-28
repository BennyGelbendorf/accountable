# Look and feel

Part of the [spec](../spec.md). The layouts of the [dashboard](dashboard.md) and the [pipeline](pipeline.md) are in their own files.

For a laptop or desktop screen, in light mode or dark mode. Both have the same layout, type and words, and differ only in color. The look follows the brand skill (`.claude/skills/brand/SKILL.md`), which takes priority over any general design guidance. The dashboard and pipeline were built from mockup 3, `docs/mockups/3-color.html`. Where the mockup and the spec differ, the spec counts.

- **Navigation:** a rounded Sea Green panel on the left, with the current section in Midnight. There is no logo: the name is set in Instrument Sans. The "Dark mode" switch is at the bottom, just above "Clear sample data" while that is shown. The panel looks the same in both modes.

**Type:** Instrument Sans for headings and body. JetBrains Mono for money, percentages, dates and counts. Instrument Serif for one accent line on the dashboard and in empty states.

**Surfaces:** page `#F0F4F5` with white panels in light mode, and page `#04232E` with black panels in dark mode. Panels are rounded, with no outlines. In dark mode, what lies behind a dialog is shaded so that the dialog's edge is still clear. No borders on one edge of a panel, no line along the top of the page, and no decorative gradients.

**Color in light mode:**

| Use | Fill | Text on it | Shade for small text on white |
|---|---|---|---|
| Main buttons | Midnight `#073B4C` | White | `#073B4C` |
| New | Sea Green `#06D6A0` | Midnight | `#04745A` |
| Qualified | Marigold `#FFC145` | Midnight | `#8A5A00` |
| Proposal | Coral `#F78C6B` | Midnight | `#A8432A` |
| Negotiation, links, information | Cerulean `#118AB2` | White, large and bold only | `#0D6F90` |
| Won | Midnight `#073B4C` | White | `#073B4C` |
| Lost | Grey `#4A6B78` | White | `#4A6B78` |
| Late, overdue, delete | Raspberry `#EF476F` | White, large and bold only | `#C2264C` |

- There are six stages and five brand colors. The first four stages use the brand order. Raspberry is also the alert color, so it is kept for late and overdue: using it for Won would make good news look like a problem.
- White on Cerulean has a contrast of 3.96:1 and on Raspberry 3.62:1, below the usual minimum of 4.5:1 for small text. So small labels and buttons with white text use the darker shade as the fill.
- Body text is Midnight, and secondary text is `#4A6B78`. Every shade in the last column has a contrast of at least 5:1 on both white and the page background.
- Within a mode, a stage has the same color everywhere: board, tables, band and funnel. Only Won differs between the modes.
- Contact statuses: Lead is Marigold, Qualified is Cerulean, Customer is Sea Green.
- The revenue line is Cerulean, and the deals-won bars are Sea Green.
- The focus outline is Cerulean, or Midnight on the green navigation, where Cerulean is hard to see.

**Color in dark mode:** the fills and the text on them are as in light mode, except where Midnight is the fill. Midnight nearly disappears on the dark surfaces, so Sea Mist takes its place. The current section in the navigation is the one exception, and stays Midnight.

| Use | Fill | Text on it | Shade for small text on black |
|---|---|---|---|
| Main buttons, tooltips, messages | Sea Mist `#CDD8DB` | Midnight | `#CDD8DB` |
| New | Sea Green `#06D6A0` | Midnight | `#06D6A0` |
| Qualified | Marigold `#FFC145` | Midnight | `#FFC145` |
| Proposal | Coral `#F78C6B` | Midnight | `#F78C6B` |
| Negotiation, links, information | Cerulean `#118AB2` | White, large and bold only | `#3FB4DB` |
| Won | Sea Mist `#CDD8DB` | Midnight | `#CDD8DB` |
| Lost | Grey `#4A6B78` | White | `#9FB3BA` |
| Late, overdue, delete | Raspberry `#EF476F` | White, large and bold only | `#F7819C` |

- Body text is Sea Mist. Secondary text, and the example text in an empty field, is `#9FB3BA`. Every shade in the last column has a contrast of at least 5:1 on both black and the page background.
- Small labels and buttons with white text use the same darker fills as in light mode, `#0D6F90` and `#C2264C`. A message that something failed also stays `#C2264C` with white text.
- Contact statuses, the revenue line, the deals-won bars and the focus outline keep their light mode colors.

**Words:** plain business English, short labels, no exclamation marks. Buttons say what they do: "Add deal", "Mark done", "Delete contact". Money always shows its currency.

## Light and dark mode

- **R42.** A "Dark mode" switch at the bottom of the navigation, on every page, changes the whole app at once, including charts, dialogs, tooltips and messages. Light mode is the default. The choice is remembered after a reload and a restart, and the app opens in it without first showing the other mode.
- **Light or dark mode:** the choice is kept in the browser, not the database, so `npm run seed`, clearing the sample data and restoring a backup leave it alone. Each mode gives the same tokens its own values, and components use only the tokens.
