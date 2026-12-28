import { DropdownMenu } from "radix-ui";
import { useMe } from "../api/queries";
import { signOut } from "../api/session";
import { chooseTheme, chosenTheme, type Theme } from "./theme";

const THEMES: { theme: Theme; name: string }[] = [
  { theme: "light", name: "Light" },
  { theme: "dark", name: "Dark" },
  { theme: "system", name: "System" },
];
const ITEM = "flex cursor-pointer items-center rounded-[9px] px-2.5 py-1.5 outline-none! data-[highlighted]:bg-page";

/** At the right of the top bar. It works before the name has loaded, so that anyone can always sign out. */
export function UserMenu() {
  const { data: me } = useMe();
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        aria-label={me ? `Menu for ${me.name}` : "Your menu"}
        className="size-10 rounded-full bg-ink text-sm font-semibold text-on-ink hover:bg-ink/90"
      >
        {me?.initials}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-20 w-[240px] rounded-[14px] bg-lifted p-2 shadow-xl outline-none!"
        >
          {me && (
            <div className="px-2.5 pt-1 pb-2.5 wrap-anywhere">
              <p className="font-semibold">{me.name}</p>
              <p className="text-[13.5px] text-soft">{me.email}</p>
            </div>
          )}
          <DropdownMenu.Label className="px-2.5 pt-1 pb-0.5 text-[13.5px] font-semibold text-soft">
            Theme
          </DropdownMenu.Label>
          <Themes />
          <DropdownMenu.Item className={`${ITEM} mt-2`} onSelect={() => void signOut()}>
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

/** Apart from the menu, so that it reads the choice each time the menu opens. */
function Themes() {
  return (
    <DropdownMenu.RadioGroup value={chosenTheme()} onValueChange={(theme) => chooseTheme(theme as Theme)}>
      {THEMES.map(({ theme, name }) => (
        <DropdownMenu.RadioItem
          key={theme}
          value={theme}
          className={`${ITEM} justify-between data-[state=checked]:font-semibold data-[state=checked]:text-link`}
        >
          {name}
          <DropdownMenu.ItemIndicator>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M5 13l4 4L19 7" />
            </svg>
          </DropdownMenu.ItemIndicator>
        </DropdownMenu.RadioItem>
      ))}
    </DropdownMenu.RadioGroup>
  );
}
