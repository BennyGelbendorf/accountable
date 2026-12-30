# Search

Part of the [spec](../spec.md). The search box in the top bar. Each table also has its own, in [records.md](records.md).

- **R48.** It finds organizations, contacts and deals by name, on every page.
  - A record is found if its name contains every word typed, in any order. Part of a word is enough.
  - Upper and lower case make no difference, for accented letters too: "é" finds "É". Characters such as % and _ stand for themselves.
  - It looks only at names, never at pictures. The tables' own search looks at the other columns too.
- **R49.** Results appear under the box as you type, from the first letter.
  - They are in groups, Organizations, Contacts and Deals, each sorted by name. A group with no matches is left out.
  - A contact also shows its picture or initials ([avatars.md](avatars.md)) and its organization, and a deal its organization and stage, to tell records with the same name apart.
  - Each group shows the first 5, and says how many more there are, such as "12 more". Typing more narrows them down.
  - Clicking a result opens the record, closes the list and empties the box. The up and down arrow keys move through the results, Enter opens the highlighted one, and Escape closes the list. The first result is highlighted to begin with.
  - With no matches it says so, such as "Nothing called acmee". If the search fails, it says that too.
  - Results always match what is in the box now, even if an earlier search answers late.
