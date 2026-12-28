export type Theme = "light" | "dark" | "system";

const SAVED = "accountable-theme"; // index.html reads it before the app starts
const page = document.documentElement; // the colors all follow its data-theme: see index.css
const device = () => window.matchMedia("(prefers-color-scheme: dark)");

function savedTheme(): Theme {
  try {
    const saved = localStorage.getItem(SAVED);
    return saved === "dark" || saved === "system" ? saved : "light";
  } catch {
    return "light"; // the browser refuses to store anything
  }
}

let theme = savedTheme();
export const chosenTheme = () => theme;

function apply() {
  if (theme === "dark" || (theme === "system" && device().matches)) page.dataset.theme = "dark";
  else delete page.dataset.theme;
}

export function chooseTheme(chosen: Theme) {
  theme = chosen;
  apply();
  try {
    localStorage.setItem(SAVED, chosen);
  } catch {
    // The choice still works, until the page is reloaded
  }
}

/** Called once, when the app starts: System changes with the device while the app is open. */
export function followDevice() {
  device().addEventListener("change", apply);
}
