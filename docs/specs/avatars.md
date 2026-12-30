# Avatars

Part of the [spec](../spec.md). The pictures of contacts, and the initials shown for a contact without one. How they are stored and sent is in [architecture.md](architecture.md). The initials of the person signed in are in [sign-in.md](sign-in.md).

A contact's picture comes in two sizes: the avatar, and a smaller thumbnail for where there is less room. On screen both are called a "picture".

## Adding, changing and removing

- **R50.** A contact can have one picture, which is optional. It is a field of the contact form, both when adding and when editing.
  - The form shows the picture, or the initials, with "Add picture", or "Change picture" and "Remove picture" if there is one. The cursor still starts in the name.
  - The form shows a picture as soon as it is chosen. Like any other field, it is saved with "Save", and closing the form without saving leaves the contact as it was.
  - Until a picture is chosen or removed in the form, its picture and buttons follow the contact, even when it changes in another window.
  - Changing or removing a picture deletes the old one for good. So does deleting the contact.
  - It counts as editing the contact, so it changes who last changed it (R47).
- **R51.** A picture is checked before it is saved. One that is refused leaves the contact's current picture alone, and a message beside the field says what is wrong and what is allowed.
  - It must be a JPEG, PNG or WebP image of at most 2 MB. The type is worked out from what is in the file, not from its name, and a file that can't be read as an image is refused.
  - Its shorter side must be at least 128 pixels, and its longer side at most 6,000. It is at most 4,000 for the kinds that take more memory to read: WebP, a grey PNG with transparency, and an RGB or 16-bit grey PNG with one see-through color.
  - It is turned the right way up, cropped to a square from the center, and saved again as an avatar of 512 × 512 pixels and a thumbnail of 96 × 96. Anything see-through becomes white, so the picture looks the same in both modes. Only the first frame of a moving image is kept.
  - The original file is never kept, so nothing hidden in it, such as code or the place a photo was taken, is saved.
  - The form checks the type and the size of the file as soon as it is chosen. The backend makes every check, whatever the form did.

## Contacts without a picture

- **R52.** A contact without a picture shows its initials on a colored circle. This includes every contact from before there were pictures, and the sample contacts.
  - The initials are the first letters of the first and last words of the name, as capitals, or one letter for a single word. They follow the name when it changes.
  - Each contact keeps the same color, even if its name changes. The colors are in [look-and-feel.md](look-and-feel.md).
  - While a contact is being added, the form shows the initials of the name as it is typed, on a grey circle, which is empty until there is a name. The contact gets its color when it is saved.
  - Nothing is stored for them.
  - The initials also show while a picture is loading, or if it can't be loaded.

## Where they appear

- **R53.** The picture or initials appear beside a contact's name wherever the app shows it as part of a record or a list:

| Place | Size |
|---|---|
| Contact page, beside the name at the top | Avatar |
| Contact form | Avatar |
| Contacts table, in the name column | Thumbnail |
| Deals table and deal page, beside the main contact | Thumbnail |
| Organization page, in its list of contacts | Thumbnail |
| Dashboard, beside a contact named in follow-ups or recent activity | Thumbnail |
| Search results in the top bar | Thumbnail |

- The "Main contact" list in the deal form shows names only, because a browser's own list can't show pictures. Sentences that name a contact, such as messages and delete confirmations, don't show one either.
- The name is always there too, so a screen reader reads the name and skips the picture.
- Searching, sorting and filtering ignore pictures.
