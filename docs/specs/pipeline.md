# Pipeline

Part of the [spec](../spec.md). The rules for stages, late deals and expected revenue are in [deals.md](deals.md).

## Board

- **R22.** One column per stage. A card shows the deal's value, name, organization, close date and probability, and is marked if late. Clicking it opens the deal. Each column scrolls by itself.
- **R23.** A card can be dropped anywhere in any column, and its place is kept after a refresh and a restart. Cards can also be moved with the keyboard: Space picks a card up and drops it, the arrow keys move it, Escape cancels, and Enter opens the deal.
- **R24.** The board shows the total value and expected revenue of open deals. Each column shows its number of deals, value and expected revenue. All of them change as soon as a card is dropped. If saving fails, the card and figures go back and a message says so.
- **R25.** Each column has an Add button that opens the deal form at that stage. New deals, and deals whose stage was changed in a form, go to the top of their column.
- **Moves on the board** are saved one after another. The board shows its own copy until the last one is saved.

## Look

- **Pipeline:** six equal columns. Each has a solid heading in the stage color with its name, value and an Add button, then its count and expected revenue on a light tint. Cards are the panel color, white or black, with the value first. A column value too long for the usual size is smaller, on the darker shade that small labels of the stage have. When a card's close date, late mark and probability don't fit on one line, they take two.
