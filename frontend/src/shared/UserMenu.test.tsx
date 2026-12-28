import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { auth } from "../test-session";
import { fakeBackend, show } from "../test-tools";
import { UserMenu } from "./UserMenu";

const jane = { name: "Jane Smith", initials: "JS", email: "jane.smith@example.com" };

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal(
    "ResizeObserver",
    vi.fn(
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    ),
  );
});

test("shows whose menu it is", async () => {
  fakeBackend({ "GET /me": jane });
  show(<UserMenu />);
  const button = await screen.findByRole("button", { name: "Menu for Jane Smith" });
  expect(button).toHaveTextContent("JS");
  await userEvent.click(button);
  expect(screen.getByRole("menu")).toHaveTextContent("Jane Smithjane.smith@example.com");
});

test("the theme can be chosen with the keyboard", async () => {
  fakeBackend({ "GET /me": jane });
  show(<UserMenu />);
  const user = userEvent.setup();
  (await screen.findByRole("button", { name: /Jane/ })).focus();
  await user.keyboard("{Enter}");
  expect(screen.getByRole("menuitemradio", { checked: true })).toHaveTextContent("Light");
  await user.keyboard("{ArrowDown}");
  await waitFor(() => expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveFocus());
  await user.keyboard("{Enter}");
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  await user.keyboard("{Enter}");
  expect(screen.getByRole("menuitemradio", { checked: true })).toHaveTextContent("Dark");
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
});

test("signs out on this browser only, even if the name couldn't be loaded", async () => {
  fakeBackend({ "GET /me": () => ({ status: 422, body: null }) });
  show(<UserMenu />);
  await userEvent.click(screen.getByRole("button", { name: "Your menu" }));
  await userEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
  expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
});
