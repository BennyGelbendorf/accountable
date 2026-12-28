import { AlertDialog } from "radix-ui";
import { useState, type ReactNode } from "react";
import { ApiError } from "../api/client";
import { Button } from "./Button";
import { DIALOG, OVERLAY } from "./FormDialog";
import { useReturnFocus } from "./useReturnFocus";

/** Asks before removing something, which can't be undone. */
export function Confirmation({
  title,
  action,
  ready = true,
  onConfirm,
  onClose,
  children,
}: {
  title: string;
  action: string;
  ready?: boolean;
  onConfirm: () => Promise<void>;
  onClose: () => void;
  children: ReactNode;
}) {
  const { returnFocus, removed } = useReturnFocus();
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<string>();

  async function confirm() {
    setWorking(true);
    setProblem(undefined);
    try {
      await onConfirm();
      removed();
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      setProblem(error.message);
      setWorking(false);
    }
  }

  return (
    <AlertDialog.Root open onOpenChange={(open) => !open && !working && onClose()}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={OVERLAY} />
        <AlertDialog.Content className={`${DIALOG} w-[480px]`} onCloseAutoFocus={returnFocus}>
          <AlertDialog.Title className="text-[23px] wrap-anywhere">{title}</AlertDialog.Title>
          <AlertDialog.Description asChild>
            <div className="mt-3 grid min-h-[44px] gap-2">{children}</div>
          </AlertDialog.Description>
          {problem && (
            <p role="alert" className="mt-3 font-semibold text-alert">
              {problem}
            </p>
          )}
          <div className="mt-6 flex justify-end gap-2.5">
            <AlertDialog.Cancel asChild>
              <Button disabled={working}>Cancel</Button>
            </AlertDialog.Cancel>
            <Button look="danger" disabled={!ready || working} onClick={() => void confirm()}>
              {action}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
