import { base64Of } from "./files";
import { currentToken, NoConnection, renewedToken, signOut } from "./session";

/** A request that failed, with a message for the person and one for each field that needs another look. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

const NO_ANSWER = "Accountable isn't answering. Check your internet connection, then try again.";
const SIGNED_OUT = 401;
const SIGN_IN = "Sign in to use Accountable";

export type Method = "GET" | "POST" | "PATCH" | "DELETE";

/** Sends a request as the person signed in, and gives the answer if it worked. */
async function ask(method: Method, path: string, body?: unknown): Promise<Response> {
  const send = (token: string) =>
    fetch(`/api${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Time-Zone": Intl.DateTimeFormat().resolvedOptions().timeZone, // decides what "today" is
        ...(body !== undefined && { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  let response: Response;
  try {
    const token = await currentToken();
    if (!token) {
      await signOut(); // which shows the sign-in screen
      throw new ApiError(SIGNED_OUT, SIGN_IN);
    }
    response = await send(token);
    if (response.status === SIGNED_OUT) {
      const renewed = await renewedToken(token);
      if (renewed) response = await send(renewed);
      if (response.status === SIGNED_OUT) await signOut();
    }
  } catch (error) {
    // The browser says TypeError when there is no connection
    if (error instanceof NoConnection || error instanceof TypeError) throw new ApiError(0, NO_ANSWER);
    throw error;
  }
  if (response.ok) return response;
  const answer = await response.json().catch(() => null);
  throw new ApiError(response.status, answer?.message ?? NO_ANSWER, answer?.fields);
}

export async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const response = await ask(method, path, body);
  return response.status === 204 ? (undefined as T) : response.json().catch(() => null);
}

/** Gets a picture as an address for the page. A plain link to it wouldn't send the token. */
export async function requestPicture(path: string): Promise<string> {
  return `data:image/webp;base64,${await base64Of(await ask("GET", path))}`;
}
