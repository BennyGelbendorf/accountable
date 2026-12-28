# The app as a whole

Part of the [spec](../spec.md). What applies to every screen. Colors and type are in [look-and-feel.md](look-and-feel.md).

## Addresses

| Address | Screen |
|---|---|
| `/` | Dashboard |
| `/organizations`, `/organizations/:id` | Table, record |
| `/contacts`, `/contacts/:id` | Table, record |
| `/deals`, `/deals/:id` | Table, record |
| `/pipeline` | Board |

## On every screen

- **Navigation:** a fixed panel on the left lists the five sections. Pages open at their top, and going back returns to the same place.
- **Messages:** a short message confirms each save or delete, and says when something couldn't be saved.
- **Loading:** placeholders have the shape of the content, and a failed load offers "Try again". Long tables, timelines and columns draw what fits in the window first, then the rest.
- **Not found:** an unknown address or deleted record gets a page with a link back.
- **R37.** Every section has an empty state that says what goes there and offers to add the first record. Charts and lists with no data say so.

## Quality

- **R39.** With 500 of each record, every screen is ready within 1 second on an ordinary laptop, and search keeps up with typing.
- **R40.** It works in current Google Chrome at 1280 × 720 and larger, with no console errors and no requests to the internet.
- **R41.** Everything can be used from the keyboard with a visible focus. When a dialog closes, focus goes back to where it was; when a row is removed, it goes to the next one, or to the page when there is none. Color is never the only signal: stages, statuses and late deals also have a label.
