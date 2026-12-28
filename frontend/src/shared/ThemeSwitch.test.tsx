import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { ThemeSwitch } from "./ThemeSwitch";

const page = document.documentElement;
const theSwitch = () => screen.getByRole("switch", { name: "Dark mode" });

afterEach(() => {
  localStorage.clear();
  delete page.dataset.theme;
});

test("is off when nothing is saved", () => {
  render(<ThemeSwitch />);
  expect(theSwitch()).not.toBeChecked();
  expect(page).not.toHaveAttribute("data-theme");
});

test("changes the page and saves the choice, both ways", async () => {
  render(<ThemeSwitch />);
  await userEvent.click(theSwitch());
  expect(theSwitch()).toBeChecked();
  expect(page).toHaveAttribute("data-theme", "dark");
  expect(localStorage.getItem("accountable-theme")).toBe("dark");

  await userEvent.click(screen.getByText("Dark mode"));
  expect(theSwitch()).not.toBeChecked();
  expect(page).not.toHaveAttribute("data-theme");
  expect(localStorage.getItem("accountable-theme")).toBeNull();
});

test("is on when the page opened in dark mode", () => {
  page.dataset.theme = "dark";
  render(<ThemeSwitch />);
  expect(theSwitch()).toBeChecked();
});

test("still works when the browser refuses to store the choice", async () => {
  const refuse = () => {
    throw new DOMException("Refused", "SecurityError");
  };
  vi.stubGlobal("localStorage", { setItem: refuse, removeItem: refuse, clear: () => {} });
  render(<ThemeSwitch />);
  await userEvent.click(theSwitch());
  expect(page).toHaveAttribute("data-theme", "dark");
  await userEvent.click(theSwitch());
  expect(page).not.toHaveAttribute("data-theme");
});
