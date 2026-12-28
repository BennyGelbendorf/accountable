import { Switch } from "radix-ui";
import { useId, useState } from "react";

const SAVED = "accountable-theme"; // index.html reads it before the app starts

/** The colors all follow this attribute: see index.css. */
const page = document.documentElement;

function choose(dark: boolean) {
  if (dark) page.dataset.theme = "dark";
  else delete page.dataset.theme;
  try {
    if (dark) localStorage.setItem(SAVED, "dark");
    else localStorage.removeItem(SAVED);
  } catch {
    // The browser refuses to store anything. The switch still works, until the page is reloaded.
  }
}

/** At the bottom of the navigation, on every page. */
export function ThemeSwitch() {
  const id = useId();
  const [dark, setDark] = useState(() => page.dataset.theme === "dark");
  return (
    <div className="flex items-center rounded-[10px] pr-2.5 text-sm font-semibold hover:bg-midnight/10">
      <label htmlFor={id} className="flex-1 cursor-pointer p-2.5">
        Dark mode
      </label>
      <Switch.Root
        id={id}
        checked={dark}
        onCheckedChange={(checked) => {
          choose(checked);
          setDark(checked);
        }}
        className="h-6 w-10 rounded-full bg-midnight/70 p-[3px] data-[state=checked]:bg-midnight"
      >
        <Switch.Thumb className="block size-[18px] rounded-full bg-green data-[state=checked]:translate-x-4" />
      </Switch.Root>
    </div>
  );
}
