import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { startSignedIn } from "./test-session";

vi.mock("@supabase/supabase-js", async (original) => {
  const { auth } = await import("./test-session");
  return { ...(await original<typeof import("@supabase/supabase-js")>()), createClient: () => ({ auth }) };
});

beforeEach(startSignedIn);

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
