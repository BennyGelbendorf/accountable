import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { startSignedIn } from "./test-session";
import { view, ViewStandIn } from "./test-view";

vi.mock("@supabase/supabase-js", async (original) => {
  const { auth } = await import("./test-session");
  return { ...(await original<typeof import("@supabase/supabase-js")>()), createClient: () => ({ auth }) };
});

beforeEach(startSignedIn);
beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", ViewStandIn);
  view.isInView = true;
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
