import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { auth, sessionOf, tell } from "./test-session";
import { emptyDashboard, fakeBackend, makeDeal } from "./test-tools";

const open = (at = "/") =>
  render(
    <MemoryRouter initialEntries={[at]}>
      <App />
    </MemoryRouter>,
  );

const noSampleData = { organizations: 0, contacts: 0, deals: 0, activities: 0, total: 0, own_activities_lost: 0 };

const jane = { name: "Jane Smith", initials: "JS", email: "jane.smith@example.com" };

beforeEach(() => {
  vi.stubGlobal("scrollTo", vi.fn());
  fakeBackend({
    "GET /dashboard": emptyDashboard,
    "GET /organizations": [],
    "GET /contacts": [],
    "GET /deals": [],
    "GET /sample-data": noSampleData,
    "GET /me": jane,
    "GET /deals/99": () => ({ status: 404, body: { message: "This deal no longer exists" } }),
  });
});

test.each([
  ["/organizations", "Organizations"],
  ["/contacts", "Contacts"],
  ["/deals", "Deals"],
  ["/pipeline", "Pipeline"],
  ["/nowhere", "We can't find that page"],
  ["/deals/99", "We can't find that deal"],
])("%s opens its own page", async (address, heading) => {
  open(address);
  expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
});

test("the dashboard is the landing page", async () => {
  open();
  expect(await screen.findByText("No open deals")).toBeInTheDocument();
});

test("a new page opens at its top", async () => {
  open();
  expect(window.scrollTo).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("link", { name: "Contacts" }));
  await waitFor(() => expect(window.scrollTo).toHaveBeenCalledWith(0, 0));
});

const signInButton = () => screen.queryByRole("button", { name: "Sign in" });

test.each(["/", "/deals", "/deals/99", "/nowhere"])("signed out, %s shows only the sign-in screen", (address) => {
  tell("SIGNED_OUT", null);
  const asked = vi.fn();
  vi.stubGlobal("fetch", asked);
  open(address);
  expect(signInButton()).toBeInTheDocument();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
  expect(asked).not.toHaveBeenCalled();
});

test("signing in opens the page that was asked for", async () => {
  tell("SIGNED_OUT", null);
  auth.signInWithPassword.mockImplementation(async () => {
    tell("SIGNED_IN", sessionOf("jane"));
    return { error: null };
  });
  open("/contacts");
  await userEvent.type(screen.getByLabelText("Email"), "jane.smith@example.com");
  await userEvent.type(screen.getByLabelText("Password"), "right{Enter}");
  expect(await screen.findByRole("heading", { level: 1, name: "Contacts" })).toBeInTheDocument();
});

test("signing out in another tab removes the records, and the next person's are loaded again", async () => {
  let name = "Jane's desks";
  fakeBackend({
    "GET /deals": () => ({ body: [makeDeal({ name })] }),
    "GET /organizations": [],
    "GET /contacts": [],
    "GET /sample-data": noSampleData,
    "GET /me": jane,
  });
  open("/deals");
  expect(await screen.findByText("Jane's desks")).toBeInTheDocument();
  act(() => tell("SIGNED_OUT", null));
  expect(signInButton()).toBeInTheDocument();
  expect(document.body).not.toHaveTextContent("Jane's desks");
  name = "Omar's desks";
  act(() => tell("SIGNED_IN", sessionOf("omar")));
  expect(document.body).not.toHaveTextContent("Jane's desks"); // not even for a moment
  expect(await screen.findByText("Omar's desks")).toBeInTheDocument();
});
