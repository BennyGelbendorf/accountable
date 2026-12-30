# Look and feel

Part of the [spec](../spec.md). The layouts of the [dashboard](dashboard.md) and the [pipeline](pipeline.md) are in their own files.

For a laptop or desktop screen, in light mode or dark mode. Both have the same layout, type and words, and differ only in color. The look follows the brand skill (`.claude/skills/brand/SKILL.md`), which takes priority over any general design guidance. The dashboard and pipeline were built from mockup 3, `docs/mockups/3-color.html`. Where the mockup and the spec differ, the spec counts.

- **Navigation:** a rounded Sea Green panel on the left, with the current section in Midnight. There is no logo: the name is set in Instrument Sans. "Clear sample data" is at the bottom while it is shown. The panel looks the same in both modes.
- **Top bar:** on the page background, with no panel and no line under it. The search box is a rounded panel color field at the left. The user menu's button is a circle at the right with the person's initials, in the main button colors.
- **Search results and user menu:** a rounded panel that opens under its control, with a soft shadow and no outline. It is white in light mode and `#0B3442` in dark mode, so its edge shows over the black panels. The highlighted row has the page color behind it. The chosen theme has a tick as well as a color.
- **Contact pictures:** a circle, with no outline, to the left of the name. It is 96 pixels across at the top of the contact page, 72 in the contact form, 20 on the dashboard, where the names are in small text, and 28 everywhere else. The rows of a table stay the same height. Initials are in Instrument Sans, in the colors below.
- **Sign-in screen:** the Sea Green panel on the left with only the name in it, and the form in a panel in the middle of the rest. It has two fields and one main button, "Sign in".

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
- Initials of contacts without a picture: Sea Green, Marigold or Coral with Midnight letters, or the darker Cerulean `#0D6F90` with white letters. A contact still being added has Grey `#4A6B78` with white letters. Raspberry is left out because it means late or overdue, and Midnight because it nearly disappears in dark mode. The color only helps to tell people apart, and says nothing about their status.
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
- Contact statuses, the revenue line, the deals-won bars, the focus outline and contacts' initials keep their light mode colors. Pictures aren't dimmed or changed.

**Words:** plain business English, short labels, no exclamation marks. Buttons say what they do: "Add deal", "Mark done", "Delete contact". Money always shows its currency.

## Light and dark mode

- **R42.** The user menu, on every page, has the theme: Light, Dark or System. The choice changes the whole app at once, including charts, dialogs, tooltips and messages. Contacts' pictures and initials look the same in both modes. System follows the device's setting, and changes with it while the app is open. Light is used until someone chooses. The choice is remembered after a reload, a restart and signing out, and the app opens in the right mode without first showing the other one. The sign-in screen follows it too.
- **Light or dark mode:** the choice is kept in the browser, not the database, so it belongs to the browser and not to the person. `npm run seed` and clearing the sample data leave it alone. A choice of dark made with the earlier switch still counts. Each mode gives the same tokens its own values, and components use only the tokens.
