# Intent: add user avatar to contacts

## Problem

Contacts are not familiar enough by their own name which is making end user to forget who they are.

## Proposed outcome

Add avatar (or thumbnail whenever there is not enough room) to contacts whenever they are displayed on screen contacts form , contacts edit form and any other place. if there's no avatar or thumbnail used, initials also can be used. we should be able to edit contact avatar as any other field with system constraints (dimensions, image size, file type).

## Constraints

- Avatar should be added as blobs to the DB and allow deletion , update and add operations.
- Avatar image update should not be allowed, if it does not comply with images constraints (file size max 2 MB , image types allowed image/jpeg, image/png, image/webp).
- Image upload should be verified to prevent malicious code or injection.
- Existing contacts should be default with their own avatar: their initials, as under Decisions.
- Search should not apply on Avatar or thumbnail.
- Avatar and thumbnails should not change due to dark mode.
- When a user uploads a new avatar, delete the previous file.
- No new dependencies unless the plan makes the case for one.

## Decisions

- **Uploaded images:** the backend crops the center to a square and saves it again as a 512 px avatar and a 96 px thumbnail. Only these two are kept, never the original file, so anything hidden in it, such as code or location data, is dropped. Very small or enormous images are refused, with limits set in the plan.
- **New dependency:** Pillow, to check, crop and save the images. The plan makes the case for it.
- **Default avatar:** the contact's initials on a circle, in a color from the brand palette picked by contact. It is always the same for that contact, in light and dark mode. Nothing is stored for it, and sample contacts use it too.
- **Where they appear:** the contacts and deals tables, the contact, organization and deal pages, the contact form, the dashboard and the top bar's search results.
- **The one exception:** the "Main contact" dropdown in the deal form keeps names only, because a browser's own dropdown can't show pictures.

## Not in this change

- Pictures in the "Main contact" dropdown.
- Row-Level Security (RLS) policies already enforced on target system.

## Success criteria

1. npm run check passes and never touches Supabase, with or without the settings in .env.
2. Avatar and thumbnail appear on every page a contact appears, apart from the "Main contact" dropdown in the deal form.
3. Contact without avatar should be given with a default one (initials).
4. The built app runs on this computer the way Render runs it, signed in against Supabase.
