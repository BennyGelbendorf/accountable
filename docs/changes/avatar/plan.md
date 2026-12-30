# Plan: pictures of contacts

How to build what `intent.md` asks for, as `docs/spec.md` and `docs/specs/` describe it: R50 to R53 in `avatars.md`, and the changes to the other area files. Use the brand skill for all screen work. The spec wins if this plan disagrees with it, except for the corrections listed under Part F.

**The approach:**

- **Checking:** the backend decides from the file's contents, never from its name. It makes two new images and drops the original.
- **Storing:** the images are in a table of their own, `contact_avatars`, so no list ever reads them by accident. Lists carry only a version.
- **Showing:** one component draws every picture and every set of initials. Pictures are fetched with the token, only when they come into view, and kept in memory.

## Files that change

There are six parts. Each file belongs to one part only, so six agents can work at once without editing the same file. If a part needs a change in another part's file, it asks that part's agent.

What the parts agree on before they start:

| Agreed | Detail |
|---|---|
| Sending a picture | `avatar` in the body of `POST /contacts` and `PATCH /contacts/{id}`: the file as base64, with no `data:` in front. Null removes it, and leaving it out keeps it |
| A picture that is refused | 422 in the usual shape, with the message under `avatar` |
| Getting a picture | `GET /contacts/{id}/avatar` and `/contacts/{id}/thumbnail`: `image/webp`, or 404 |
| A contact in an answer, search results included | Gains `avatar_version`: text, or null when there is no picture |
| A deal in an answer | Gains `contact_avatar_version`. Deals in search results don't, because they don't name a contact |
| An activity in an answer | Gains `with_contact_id` and `contact_avatar_version`, for the contact in `contact_name`. `contact_id` is empty for an activity on a deal, so the picture and its color can't come from it |
| `<Avatar>` in `shared/Avatar.tsx` | Takes `id`, `name`, `version` and `size`: `page` (96 px), `form` (72), `list` (28) or `small` (20). The first two use the avatar, the others the thumbnail |
| `<ContactLink>` in the same file | The thumbnail and the link to the contact, or a dash when there is none. Takes `id`, `name` and `version` |

### New dependency

| Package | Part | Why |
|---|---|---|
| `pillow` | A | Reads, crops and saves the images. Reading image files that may be malicious shouldn't be written by hand, and Python has nothing built in for it. Doing it in the browser wouldn't protect anything, because a request can be sent without the form. It installs ready-made on Windows, Mac, Linux and Render, with WebP included |

The frontend needs nothing new.

### Part A: Backend

All of `backend/`, with `pyproject.toml` and `uv.lock`.

| File | Change |
|---|---|
| `avatars.py` (new) | Turns an uploaded file into the avatar and thumbnail, or refuses it with a message (R51). Saves, replaces and removes a contact's row. The two `GET` routes, with `no-store` and `nosniff` |
| `migrations/versions/0003_contact_avatars.py` (new) | Creates `contact_avatars`, and switches on row-level security for it on Postgres |
| `database.py` | The `contact_avatars` table. Its link to `contacts` deletes the row along with the contact, so `deleting.py` and `seed.py` don't change |
| `schemas.py` | `avatar` in `ContactUpdate`, and the new fields in answers. `FoundDeal` stops being based on `FoundContact`, so it doesn't gain a version |
| `contacts.py` | Takes `avatar` out of the values and prepares the images before the write starts, then saves everything in one transaction. Adds the version to the list |
| `deals.py`, `activities.py`, `search.py` | The new fields |
| `main.py` | Adds the new router |
| `tests/test_avatars.py` (new) | See Proof |
| `tests/test_deleting.py`, `test_sample_data.py`, `test_search.py`, `test_timelines.py` | See Proof |

`test_database.py` already compares every table with the migrations and looks for row-level security on each, so it covers the new one without a change. `test_signing_in.py` does the same for every route.

How `avatars.py` works, in this order:

1. Refuse a file over 2 MB, or text that isn't base64.
2. Open it with only Pillow's JPEG, PNG and WebP readers switched on. Pillow reads the size from the start of the file, so the size limits are checked before the image is unpacked.
3. Turn it the right way up, crop, shrink, and put anything see-through on white.
4. Save both images as WebP, with none of the file's other details.

The version is random text, new on each save. A counter would start again after a picture is removed, and a browser could show the old picture for the new one.

### Part B: Shared frontend

`frontend/src/api/`, `frontend/src/shared/`, and the files directly in `frontend/src/`.

| File | Change |
|---|---|
| `api/types.ts` | The new fields |
| `api/client.ts` and its test | A way to get an image. It shares the token, the renewal and the errors with `request` |
| `api/queries.ts` | `usePicture(id, version, size)`. A picture never goes out of date, so saving a record or returning to the window doesn't fetch it again, and older versions are dropped. Signing out already empties everything loaded |
| `shared/Avatar.tsx` and its test (new) | `Avatar` and `ContactLink`. The initials, the color from the contact's id, and the picture once it is in view and loaded. Hidden from screen readers |
| `shared/page.tsx` | `RecordHeading` can show a picture before the name |
| `shared/SearchBox.tsx` and its test | The thumbnail beside a contact |
| `colors.test.ts` | Contrast of the initials on all five fills |
| `test-tools.tsx`, `test-setup.ts` | The new fields in made-up records, and a stand-in for the browser's "is it in view" check, which the test environment doesn't have |

`index.css` doesn't change: the fills, Midnight and white already have tokens that are the same in both modes.

### Part C: Contact screens

`frontend/src/sections/contacts/`.

| File | Change |
|---|---|
| `PictureField.tsx` and its test (new) | "Add picture", "Change picture", "Remove picture", the preview, and the checks on type and size |
| `ContactForm.tsx` | The field, after the name, because the dialog puts the cursor in its first field. A form without a saved contact shows grey initials as the name is typed |
| `ContactPage.tsx` | The avatar beside the name |
| `ContactsPage.tsx` | The thumbnail in the name column, and column widths that make room for it |
| `contacts.test.tsx` | See Proof |

### Part D: Other screens

`frontend/src/sections/deals/`, `organizations/` and `dashboard/`.

| File | Change |
|---|---|
| `deals/DealsPage.tsx` | `ContactLink` in the main contact column, and column widths that make room for it |
| `deals/DealPage.tsx` and its test | `ContactLink` for the main contact |
| `organizations/OrganizationPage.tsx`, `organizations.test.tsx` | `ContactLink` in the list of contacts |
| `dashboard/ActivityLink.tsx`, `FollowUps.tsx`, `dashboard.test.tsx` | The small thumbnail before a contact's name, including the contact named after a deal. `RecentActivity.tsx` uses `ActivityLink`, so it doesn't change |

`DealForm.tsx` doesn't change.

Added while building, for faults that `ui-check` found and that have nothing to do with pictures: very long values in the Organizations table and in the pipeline's column headings, and late dates on the pipeline's cards.

### Part E: End-to-end tests

`e2e/`.

| File | Change |
|---|---|
| `avatars.spec.ts` (new) | See Proof |
| `tools.ts` | Makes test images in the browser, so none are kept in the repository. `rowNames` reads the link in the first cell, because the initials would otherwise be read as part of the name |
| `speed.spec.ts` | Gives all 500 contacts a picture of a realistic size |
| `search.spec.ts`, `keyboard.spec.ts`, `seed.spec.ts` | Only where the initials, the extra Tab stops or the pictures affect them |

### Part F: Documents

| File | Change |
|---|---|
| `docs/specs/architecture.md` | Two corrections: the names of the version fields, and that an activity also gives the id of the contact it names. Then anything that changes while building |
| `docs/TECH_STACK.md` | Pillow |
| `docs/STATUS.md` | What is done, and what is still to do |
| `AGENTS.md` | R1 to R53 |

## Order of work

Each phase ends with `npm run check` passing. The project owner makes the commits, and each phase is a good place for one. Use `npm run dev:test` until Phase 4: `npm run dev` would upgrade the team's database.

### Phase 1: Shared ground

One agent, before the parts split up:

1. Add Pillow, the migration, the table, and the new fields in `schemas.py` and in every answer.
2. Add the fields to `types.ts` and `test-tools.tsx`.
3. Add `Avatar` and `ContactLink` with their final props, showing initials only.

*Done when:* every existing test passes, and all parts can start from the same commit.

### Phase 2: Side by side

- **A:** `avatars.py` and its tests, then saving through the contact routes.
- **B:** getting images, `usePicture`, pictures in `Avatar`, the search box.
- **C:** the picture field and the contact screens.
- **D:** the other screens.
- **E:** the test images and `avatars.spec.ts`. It can be written now, but passes only in Phase 3.
- **F:** the corrections to the spec.

*Done when:* each part's own unit tests pass.

### Phase 3: Bring them together

1. Run every end-to-end test, then the speed check with a picture for every contact.
2. Look at the contacts and deals tables at 1280 × 720, with long names, and settle the column widths.
3. Run `ui-check` in both modes, and fix what it finds.

*Done when:* R50 to R53 work on every screen, and `npm run check` passes.

### Phase 4: Finish

1. **F:** finish the documents. Then review, fix, and follow `docs/IMPROVE.md`.
2. The owner tries every changed screen by hand in Chrome, with `npm run dev:test`.
3. Last, and only when the branch is ready to merge: `npm run build` and `npm start`, signed in against Supabase. This upgrades the team's database.
4. Merge straight away, so that Render has the same version.

*Done when:* all four success criteria in `intent.md` are met.

## Risks

| Risk | What we do |
|---|---|
| **The app on Render can't start after Phase 4, step 3, until the merge is deployed.** Its older version refuses a newer database. It would keep running, but on the free plan it stops after 15 minutes without use | Do that step last and merge straight after. If something is wrong, fix it and go forward: there is no way back to the older tables. The migration only adds a table, so no existing record is touched |
| **An image built to use up memory.** A small file can unpack into an enormous image, and Render's free plan has 512 MB | The size is checked before unpacking. At the largest size allowed, 6,000 × 6,000, one image takes about 150 MB, so only one is worked on at a time |
| **A malicious file** | Only three readers are switched on, the file is never kept, and what we serve is always an image we made. Pillow itself can have security problems, so it needs keeping up to date |
| **A slow upload blocks everyone's saving**, because changes happen one at a time | The images are made before the write starts |
| **The contacts table misses the 1 second limit.** It draws all 500 rows, each with a picture | Fetch only what is in view, share one "in view" check between all rows, and show initials until then. The speed check has a picture for every contact |
| **Pictures hold up other requests on Render.** The browser sends up to 6 at once, and the database allows 5 connections | Each is one short query. Try fast scrolling on the built app in Phase 4. If it is slow, fetch several thumbnails in one request |
| **Every save fetches every picture again,** because saving refreshes whatever is on screen | Pictures are left out of that refresh, and a test counts the requests |
| **Removing a picture isn't saved.** The form sends only fields that changed, and "no picture" could look the same as the starting value | The field starts with the version of the current picture, so null counts as a change. Tested |
| **iPhone photos are refused or lie on their side.** Some JPEGs hold several images, and many store their rotation separately | Take the first image and apply the rotation. Tested with both |
| **Names are cut off sooner.** The picture takes about 36 px of a column. The main contact column in the deals table is the tightest | New column widths, checked at 1280 × 720. The full name still shows on hover |
| **Existing tests read the initials as part of a name** | `rowNames` reads the link. Unit tests look for links by name, which skips them |
| **Focus is lost when "Remove picture" disappears** | It moves to "Add picture" (R41) |
| **A picture is removed elsewhere while it is being loaded here.** The browser logs the 404 as a console error | Accepted: it is rare, and the initials show |
| **Colors look slightly duller** in some phone photos, because the file's color details are dropped with the rest | Accepted. Look at a real phone photo by hand |

### Decided against

- **Sending the file separately from the form:** a contact could be saved without its picture, and the rule that changes are sent only as JSON would need an exception.
- **Putting thumbnails inside the lists:** 500 of them would add over a megabyte to a list that is fetched again each time the window regains focus.
- **Links to pictures that work without the token:** anyone with the link could see them.
- **Supabase's file storage:** the intent asks for the pictures to be in the database.

## Proof

`npm run check` passes with and without a `.env` file, and never touches Supabase. The backend tests refuse any database that isn't SQLite, and the end-to-end tests fail on any outside request.

### Unit tests: backend

| File | What it proves |
|---|---|
| `test_avatars.py` | **Saving (R50):** a picture can be added with a new contact, added later, changed and removed. Leaving `avatar` out keeps it. Only one row is left after a change, with a new version, also after removing and adding again. It changes who last changed the contact |
| | **Accepted (R51):** JPEG, PNG and WebP, each saved as WebP at 512 and 96 pixels. Exactly 2 MB, 128 pixels and 6,000 pixels |
| | **Refused (R51):** one byte over 2 MB, 127 pixels, 6,001 pixels, GIF, SVG, HTML named as an image, a file cut short, an empty file, and text that isn't base64. Each has a clear message under `avatar`, and leaves the old picture and the other fields as they were |
| | **Made safe (R51):** the center is kept, rotation is applied, see-through becomes white, only the first frame is kept. Location details and script text hidden in a file aren't in what is saved |
| | **Too large to unpack:** a small file that claims an enormous size is refused without being unpacked |
| | **Getting one:** the right type and headers, and 404 for a contact with no picture and for one that doesn't exist |
| | **In answers:** the version and contact id are right for contacts, an organization's contacts, deals, and activities on a contact and on a deal. No list contains an image |
| `test_signing_in.py` (no change) | The two new routes refuse a missing, expired, altered or foreign token |
| `test_deleting.py`, `test_sample_data.py` | Deleting a contact, clearing the sample data and `npm run seed` leave no pictures behind. Sample contacts have none |
| `test_search.py`, `test_timelines.py` | The new fields. A deal in search results has no version |
| `test_database.py` (no change) | The migration matches the code, and the new table has row-level security |

### Unit tests: frontend

| File | What it proves |
|---|---|
| `Avatar.test.tsx` | Initials for one, two and three words, lower case and accented names. The same color after a change of name (R52). Initials while loading and after a failure. Nothing is fetched without a version or out of view. The right size is asked for. Hidden from screen readers |
| `client.test.ts` | Getting an image sends the token, and renews it once |
| `PictureField.test.tsx` | The buttons with and without a picture, the preview, a wrong type and a file over 2 MB refused at once, and focus after removing |
| `contacts.test.tsx` | The form sends `avatar` only when it changed, and null when removed. A message from the backend shows beside the field, and what was typed stays. The cursor starts in the name. Searching for initials finds nothing |
| `SearchBox.test.tsx` | A contact has a thumbnail. Organizations and deals don't |
| `DealPage.test.tsx`, `organizations.test.tsx`, `dashboard.test.tsx` | The right contact's picture or initials, including the contact named after a deal in a follow-up |
| `colors.test.ts` | Initials have a contrast of at least 4.5:1 on every fill |

### End-to-end tests

`avatars.spec.ts`, in Chrome, failing on any console error or outside request:

1. **Add, change, remove (R50):** add a contact with a picture, see it on the contact page, change it, then remove it and see the initials. Each is still right after a reload and a restart of the backend.
2. **Closing without saving (R50):** a chosen picture isn't kept.
3. **Refused (R51):** a text file named `.png` and an image that is too small each show their message, and the old picture stays.
4. **Everywhere (R52, R53):** a contact with a picture and one without show correctly in the contacts and deals tables, the contact, organization and deal pages, the dashboard and the search results. The "Main contact" list shows names only.
5. **Both modes:** the picture and the initials have the same pixels in light and dark mode.
6. **Not fetched again:** saving another record and returning to the window ask for no picture a second time.
7. **Signing out:** no picture is left on the page or in the browser's stored files.
8. **Keyboard (R41):** choose, change and remove a picture without the mouse.

Also:

- `speed.spec.ts`: every screen within 1 second, with 500 contacts that all have a picture (R39).
- Every existing end-to-end test still passes.

### By hand

The tests can't show how it looks, and don't run on Postgres. The owner tries these in Chrome with the console open.

**With `npm run dev:test`, in both modes:**

- Add a real photo from a phone, a see-through PNG logo, and a very wide picture.
- Look at every screen in R53, with long names, at 1280 × 720.
- Check that the initials' colors aren't confusing beside the status labels.

**With `npm run build` and `npm start`, against Supabase (criterion 4):**

- Add, change and remove a picture on a contact made for the test, then delete the contact.
- Scroll quickly through the contacts table.
- In Supabase's dashboard, check that `contact_avatars` is in the `accountable` schema with row-level security on.
