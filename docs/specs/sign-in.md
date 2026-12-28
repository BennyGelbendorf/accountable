# Signing in and people

Part of the [spec](../spec.md). How the backend checks who is asking is in [architecture.md](architecture.md), and who added a record is in [records.md](records.md).

## Signing in

- **R43.** Until someone signs in, every address shows only the sign-in screen, and no records are loaded.
  - It asks for an email and password. After signing in, the page that was asked for opens.
  - If they are wrong it says "That email and password don't match", without saying which is wrong. The email stays and the cursor goes to the password.
  - If Supabase can't be reached, or there were too many tries, it says so.
  - It says "Can't sign in? Ask the person who runs Accountable." There is no sign-up page and no password reset.
- **R44.** People stay signed in after a reload and after closing the browser. If the session ends, the sign-in screen appears, and signing in returns to the same page. If only the connection fails, the person stays signed in and sees that the screen couldn't load.

## User menu

- **R45.** A button with the person's initials, at the right of the top bar on every page, opens a menu with:
  - their name and email
  - the theme: Light, Dark or System (R42, in [look-and-feel.md](look-and-feel.md))
  - "Sign out", which shows the sign-in screen in every open tab of that browser, and removes the records from it. Other devices stay signed in.

  The arrow keys move through the menu, Enter chooses and Escape closes it. The button's label says whose menu it is.

## People

- **R46.** A person's name comes from their email address, and can't be changed in the app.
  - It is the part before the @, without anything from a + on. Dots, underscores and hyphens separate its words, and each word gets a capital. So jane.smith@acme.com is "Jane Smith" and info@acme.com is "Info".
  - The initials are the first letters of the first and last words, such as JS, or one letter for a single word.

People are added and removed in Supabase's dashboard, with an email and a password. Signing up is switched off in Supabase, because leaving out a sign-up page doesn't stop anyone with the publishable key from using Supabase's own sign-up. Everyone who can sign in can do everything.

Someone who is removed can't sign in again, but can go on using Accountable until their token runs out, within an hour.
