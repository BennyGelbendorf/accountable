import { Dialog } from "radix-ui";
import { useRef, type ReactNode } from "react";
import { useFormState, type FieldErrors, type FieldValues, type Path, type UseFormReturn } from "react-hook-form";
import { ApiError } from "../api/client";
import { Button } from "./Button";
import { useReturnFocus } from "./useReturnFocus";

export const DIALOG =
  "fixed top-1/2 left-1/2 z-40 max-h-[92vh] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[20px] bg-panel p-7 shadow-2xl outline-none!";
export const OVERLAY = "fixed inset-0 z-30 bg-overlay";

type Props<Values extends FieldValues> = {
  title: string;
  saveLabel: string;
  form: UseFormReturn<Values>;
  /** Saves the values. When it fails, the messages are shown beside their fields. */
  onSave: (values: Values) => Promise<void>;
  onClose: () => void;
  children: ReactNode;
};

/** A form over the current screen, with the cursor in the first field. */
export function FormDialog<Values extends FieldValues>({
  title,
  saveLabel,
  form,
  onSave,
  onClose,
  children,
}: Props<Values>) {
  const { returnFocus } = useReturnFocus();
  const content = useRef<HTMLDivElement>(null);
  const { isDirty, isSubmitting, errors } = useFormState({ control: form.control });
  // The browser gives a date typed only in part as empty, so it would be saved as no date.
  const unfinishedDates = () =>
    [...(content.current?.querySelectorAll("input") ?? [])]
      .filter((input) => input.validity.badInput)
      .map(({ name }) => name as Path<Values>);
  const showUnfinished = (names: Path<Values>[], shouldFocus: boolean) =>
    names.forEach((name, index) =>
      form.setError(
        name,
        { message: "Enter a complete date, or clear it" },
        { shouldFocus: shouldFocus && index === 0 },
      ),
    );
  const keepChanges = (event: Event) => {
    if (isDirty || isSubmitting || unfinishedDates().length) event.preventDefault();
  };

  async function save(values: Values) {
    const unfinished = unfinishedDates();
    if (unfinished.length) return showUnfinished(unfinished, true);
    try {
      await onSave(values);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      const beside = Object.entries(error.fields).filter(([name]) => name in form.getValues());
      beside.forEach(([name, message], index) =>
        form.setError(name as Path<Values>, { message }, { shouldFocus: index === 0 }),
      );
      if (!beside.length) form.setError("root", { message: Object.values(error.fields)[0] ?? error.message });
    }
  }
  const showOtherProblems = (found: FieldErrors<Values>) =>
    showUnfinished(
      unfinishedDates().filter((name) => !(name in found)),
      false,
    );

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={OVERLAY} />
        <Dialog.Content
          ref={content}
          aria-describedby={undefined}
          className={`${DIALOG} w-[560px]`}
          onInteractOutside={keepChanges}
          onEscapeKeyDown={keepChanges}
          onCloseAutoFocus={returnFocus}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            content.current?.querySelector<HTMLElement>("input, select, textarea")?.focus();
          }}
        >
          <Dialog.Title className="mb-5 text-[23px]">{title}</Dialog.Title>
          <form
            onSubmit={(event) => {
              event.stopPropagation();
              void form.handleSubmit(save, showOtherProblems)(event);
            }}
            noValidate
          >
            <div className="grid grid-cols-2 gap-x-4 gap-y-4">{children}</div>
            {errors.root && (
              <p role="alert" className="mt-4 font-semibold text-alert">
                {errors.root.message}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2.5">
              <Button onClick={onClose}>Cancel</Button>
              <Button look="primary" type="submit" disabled={isSubmitting}>
                {saveLabel}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Across both columns of the form. */
export const Wide = ({ children }: { children: ReactNode }) => <div className="col-span-2">{children}</div>;

/** The values that changed, with empty text as null. `also` names fields to send even if they look the same. */
export function changedValues<Values extends Record<string, unknown>>(
  values: Values,
  dirty: Partial<Record<keyof Values, unknown>>,
  also: (keyof Values)[] = [],
) {
  const chosen = Object.entries(values).filter(([name]) => dirty[name] || also.includes(name));
  return Object.fromEntries(
    chosen.map(([name, value]) => [name, typeof value === "string" && !value.trim() ? null : value]),
  ) as Partial<Record<keyof Values, unknown>>;
}
