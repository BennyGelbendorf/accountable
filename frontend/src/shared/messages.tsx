import { Toast } from "radix-ui";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type Message = { id: number; text: string; failed: boolean };

const Show = createContext<(text: string, failed?: boolean) => void>(() => {});

/** `showMessage("Deal added")`, or `showMessage("...", true)` for something that went wrong. */
export const useMessage = () => useContext(Show);

let lastId = 0;

/** Short messages in the corner that confirm each save or delete. */
export function MessageProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const show = useCallback((text: string, failed = false) => {
    const message = { id: ++lastId, text, failed };
    setMessages((all) => [...all.slice(-2), message]);
  }, []);

  return (
    <Show value={show}>
      <Toast.Provider swipeDirection="right" label="Message">
        {children}
        {messages.map(({ id, text, failed }) => (
          <Toast.Root
            key={id}
            duration={failed ? 10_000 : 4_000}
            type={failed ? "foreground" : "background"}
            onOpenChange={(open) => !open && setMessages((all) => all.filter((message) => message.id !== id))}
            className={`flex items-center gap-4 rounded-xl px-4 py-3 font-semibold shadow-lg ${failed ? "bg-alert-fill text-white" : "bg-ink text-on-ink"}`}
          >
            <Toast.Description>{text}</Toast.Description>
            <Toast.Close className="ml-auto rounded text-sm font-normal underline outline-current!">Close</Toast.Close>
          </Toast.Root>
        ))}
        <Toast.Viewport
          label="Messages ({hotkey})"
          className="fixed right-5 bottom-5 z-50 grid w-[360px] gap-2 outline-none"
        />
      </Toast.Provider>
    </Show>
  );
}
