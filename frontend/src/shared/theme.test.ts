import { afterEach, beforeEach, expect, test, vi } from "vitest";

const page = document.documentElement;
let isDark = false;
let changed = () => {};

beforeEach(() => {
  isDark = false;
  vi.stubGlobal("matchMedia", () => ({
    get matches() {
      return isDark;
    },
    addEventListener: (_event: string, listener: () => void) => (changed = listener),
  }));
});
afterEach(() => delete page.dataset.theme);

/** The app as it is after a reload, with what the browser kept. */
async function reload(saved?: string) {
  vi.resetModules();
  if (saved) localStorage.setItem("accountable-theme", saved);
  return import("./theme");
}

test("light until someone chooses, whatever the device is set to", async () => {
  isDark = true;
  expect((await reload()).chosenTheme()).toBe("light");
});

test.each(["light", "dark", "system"] as const)("%s is remembered", async (theme) => {
  (await reload()).chooseTheme(theme);
  expect((await reload()).chosenTheme()).toBe(theme);
});

test("dark, chosen with the earlier switch, still counts", async () => {
  expect((await reload("dark")).chosenTheme()).toBe("dark");
  expect((await reload("something else")).chosenTheme()).toBe("light");
});

test("system follows the device, also when that changes", async () => {
  const { chooseTheme, followDevice } = await reload();
  followDevice();
  chooseTheme("system");
  expect(page).not.toHaveAttribute("data-theme");
  isDark = true;
  changed();
  expect(page).toHaveAttribute("data-theme", "dark");
  chooseTheme("light");
  changed();
  expect(page).not.toHaveAttribute("data-theme");
});

test("still works when the browser refuses to store the choice", async () => {
  const refuse = () => {
    throw new DOMException("Refused", "SecurityError");
  };
  vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse, clear: () => {} });
  const { chooseTheme, chosenTheme } = await reload();
  chooseTheme("dark");
  expect(page).toHaveAttribute("data-theme", "dark");
  expect(chosenTheme()).toBe("dark");
});
