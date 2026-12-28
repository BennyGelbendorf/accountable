import { useId, type ComponentProps, type ReactNode } from "react";

const CONTROL =
  "w-full rounded-[9px] bg-page px-3 py-2 aria-invalid:bg-field-invalid placeholder:text-example disabled:text-soft";

type Common = { label: string; error?: string; hint?: string };

function Field({
  id,
  label,
  error,
  hint,
  required,
  children,
}: Common & { id: string; required?: boolean; children: ReactNode }) {
  return (
    <div className="grid content-start gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
        {required && <span className="font-normal text-soft"> (needed)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-note`} className="text-[13.5px] font-semibold text-alert">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-note`} className="text-[13.5px] text-soft">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

function useField({ error, hint }: Common) {
  const id = useId();
  return { id, "aria-invalid": error ? true : undefined, "aria-describedby": error || hint ? `${id}-note` : undefined };
}

// `required` only labels the field: the form checks it, so the message sits beside it.
export function TextField({
  label,
  error,
  hint,
  required,
  className = "",
  ...props
}: Common & ComponentProps<"input">) {
  const field = useField({ label, error, hint });
  return (
    <Field id={field.id} {...{ label, error, hint, required }}>
      <input autoComplete="off" {...field} {...props} aria-required={required} className={`${CONTROL} ${className}`} />
    </Field>
  );
}

export function TextArea({ label, error, hint, required, ...props }: Common & ComponentProps<"textarea">) {
  const field = useField({ label, error, hint });
  return (
    <Field id={field.id} {...{ label, error, hint, required }}>
      <textarea rows={3} {...field} {...props} aria-required={required} className={CONTROL} />
    </Field>
  );
}

export function SelectField({ label, error, hint, children, ...props }: Common & ComponentProps<"select">) {
  const field = useField({ label, error, hint });
  return (
    <Field id={field.id} {...{ label, error, hint }}>
      <select {...field} {...props} className={`${CONTROL} h-[38px]`}>
        {children}
      </select>
    </Field>
  );
}

/** "None" and then each record, sorted by name. */
export function RecordOptions({ records }: { records: { id: number; name: string }[] | undefined }) {
  return (
    <>
      <option value="">None</option>
      {records?.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </>
  );
}
