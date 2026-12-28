import type { AuthChangeEvent, AuthError, Session } from "@supabase/supabase-js";
import { vi } from "vitest";

type Listener = (event: AuthChangeEvent, session: Session | null) => void;
const listeners: Listener[] = [];

export const sessionOf = (id: string, access_token = `token-of-${id}`) => ({ access_token, user: { id } }) as Session;

const answer = (session: Session | null, error: AuthError | null = null) => ({ data: { session }, error });

/** Takes the place of the part of Supabase's library that signs people in. Each test starts with Jane signed in. */
export const auth = {
  onAuthStateChange: (listener: Listener) => void listeners.push(listener),
  getSession: vi.fn(),
  refreshSession: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
};

/** Tells the app what Supabase's library would, such as when another tab signs out. */
export function tell(event: AuthChangeEvent, session: Session | null) {
  auth.getSession.mockResolvedValue(answer(session));
  listeners.forEach((listener) => listener(event, session));
}

export function startSignedIn() {
  auth.refreshSession.mockReset().mockResolvedValue(answer(sessionOf("jane", "renewed")));
  auth.signInWithPassword.mockReset();
  auth.signOut.mockReset().mockImplementation(async () => {
    tell("SIGNED_OUT", null);
    return { error: null };
  });
  tell("SIGNED_IN", sessionOf("jane"));
}
