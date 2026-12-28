import { createClient, isAuthError, isAuthRetryableFetchError, type Session } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";

const SAVED = "accountable-session"; // the browser keeps the session under this name

const { auth } = createClient(import.meta.env.SUPABASE_URL, import.meta.env.SUPABASE_PUBLISHABLE_KEY, {
  // By default a link could sign someone in as another person, through a token in the page's address.
  auth: { storageKey: SAVED, detectSessionInUrl: false },
});

/** The id of whoever the saved session belongs to. It may have ended, which the first request finds out. */
function savedPerson(): string | null {
  try {
    const saved: Session | null = JSON.parse(localStorage.getItem(SAVED) ?? "null");
    return saved?.user.id ?? null;
  } catch {
    return null;
  }
}

let person = savedPerson();
const listeners = new Set<() => void>();

// Also told about the other tabs. A missing session doesn't always mean signed out: it is
// missing as well when it needs renewing and the connection has failed, but then it is still saved.
auth.onAuthStateChange((event, session) => {
  const next = session?.user.id ?? (event === "SIGNED_OUT" ? null : savedPerson());
  if (next === person) return;
  person = next;
  listeners.forEach((tell) => tell());
});

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** The id of whoever is signed in, or null. */
export const useSignedIn = () => useSyncExternalStore(subscribe, () => person);

/** Supabase couldn't be reached, so it isn't known whether the session is still good. */
export class NoConnection extends Error {}

function tokenOf({ data, error }: { data: { session: Session | null }; error: unknown }) {
  if (isAuthRetryableFetchError(error)) throw new NoConnection();
  return data.session?.access_token;
}

/** The token to send with a request, renewed if it is about to run out. Undefined when the session has ended. */
export const currentToken = async () => tokenOf(await auth.getSession());

/** A token to use in place of one that was refused. */
export async function renewedToken(refused: string) {
  const current = await currentToken();
  return current === refused ? tokenOf(await auth.refreshSession()) : current; // another request may have renewed it
}

/** Signs out in every tab of this browser. Other devices stay signed in. */
export async function signOut() {
  await auth.signOut({ scope: "local" });
}

export type Problem = "no match" | "too many tries" | "no connection" | "other";

/** Signs in, or says what went wrong. */
export async function signIn(email: string, password: string): Promise<Problem | undefined> {
  const { error } = await auth.signInWithPassword({ email, password });
  if (!error) return;
  if (isAuthRetryableFetchError(error)) return "no connection";
  if (isAuthError(error) && error.status === 429) return "too many tries";
  return error.code === "invalid_credentials" ? "no match" : "other";
}
