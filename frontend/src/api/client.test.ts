import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { renderHook } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { auth, sessionOf, tell } from "../test-session";
import { request, requestPicture } from "./client";
import { useSignedIn } from "./session";

const isSignedIn = () => renderHook(useSignedIn).result.current !== null;
const fetched = vi.fn<typeof fetch>();
const answer = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });
const tokens = () => fetched.mock.calls.map(([, init]) => new Headers(init!.headers).get("Authorization"));

beforeEach(() => {
  fetched.mockReset();
  vi.stubGlobal("fetch", fetched);
});

test("sends the token and the time zone", async () => {
  fetched.mockResolvedValue(answer(200, [1]));
  expect(await request("GET", "/deals")).toEqual([1]);
  expect(tokens()).toEqual(["Bearer token-of-jane"]);
  const headers = new Headers(fetched.mock.calls[0]![1]!.headers);
  expect(headers.get("X-Time-Zone")).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
});

test("a refused token is renewed once, and the request sent again", async () => {
  fetched.mockResolvedValueOnce(answer(401)).mockResolvedValueOnce(answer(200, "saved"));
  expect(await request("POST", "/deals", { name: "A" })).toBe("saved");
  expect(tokens()).toEqual(["Bearer token-of-jane", "Bearer renewed"]);
  expect(isSignedIn()).toBe(true);
});

test("a picture is asked for with the token, which is renewed once", async () => {
  fetched.mockResolvedValueOnce(answer(401)).mockResolvedValueOnce(new Response(new Uint8Array([255, 0, 7])));
  expect(await requestPicture("/contacts/6/avatar")).toBe(`data:image/webp;base64,${btoa("\xff\0\x07")}`);
  expect(fetched.mock.calls.map(([url]) => url)).toEqual(Array(2).fill("/api/contacts/6/avatar"));
  expect(tokens()).toEqual(["Bearer token-of-jane", "Bearer renewed"]);
  fetched.mockResolvedValue(answer(404, { message: "This contact has no picture" }));
  await expect(requestPicture("/contacts/6/avatar")).rejects.toMatchObject({ status: 404 });
});

test("a token another request has renewed is used as it is", async () => {
  fetched.mockImplementationOnce(async () => {
    tell("TOKEN_REFRESHED", sessionOf("jane", "newer"));
    return answer(401);
  });
  fetched.mockResolvedValueOnce(answer(200, "saved"));
  expect(await request("GET", "/deals")).toBe("saved");
  expect(tokens()).toEqual(["Bearer token-of-jane", "Bearer newer"]);
  expect(auth.refreshSession).not.toHaveBeenCalled();
});

test("signs out, on this browser only, when the new token is refused too", async () => {
  fetched.mockImplementation(async () => answer(401, { message: "Sign in to use Accountable" }));
  await expect(request("GET", "/deals")).rejects.toMatchObject({ status: 401 });
  expect(fetched).toHaveBeenCalledTimes(2);
  expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(isSignedIn()).toBe(false);
});

test("signs out when the session has ended", async () => {
  fetched.mockImplementation(async () => answer(401));
  const error = new AuthApiError("Not found", 400, "refresh_token_not_found");
  auth.refreshSession.mockResolvedValue({ data: { session: null }, error });
  await expect(request("GET", "/deals")).rejects.toMatchObject({ status: 401 });
  expect(fetched).toHaveBeenCalledTimes(1);
  expect(isSignedIn()).toBe(false);
});

test("asks for nothing once the session has ended", async () => {
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  await expect(request("GET", "/deals")).rejects.toMatchObject({ status: 401 });
  expect(fetched).not.toHaveBeenCalled();
  expect(isSignedIn()).toBe(false);
});

const lost = { data: { session: null }, error: new AuthRetryableFetchError("Failed to fetch", 0) };

test("a lost connection signs nobody out", async () => {
  const failure = { status: 0, message: expect.stringContaining("Check your internet connection") };
  fetched.mockRejectedValue(new TypeError("Failed to fetch"));
  await expect(request("GET", "/deals")).rejects.toMatchObject(failure);
  fetched.mockResolvedValue(answer(401));
  auth.refreshSession.mockResolvedValue(lost);
  await expect(request("GET", "/deals")).rejects.toMatchObject(failure);
  auth.getSession.mockResolvedValue(lost);
  await expect(request("GET", "/deals")).rejects.toMatchObject(failure);
  expect(isSignedIn()).toBe(true);
});

test("opening the app without a connection leaves a saved session alone", async () => {
  localStorage.setItem("accountable-session", JSON.stringify(sessionOf("jane")));
  tell("INITIAL_SESSION", null);
  expect(isSignedIn()).toBe(true);
  localStorage.setItem("accountable-session", "not a session");
  tell("INITIAL_SESSION", null);
  expect(isSignedIn()).toBe(false);
});
