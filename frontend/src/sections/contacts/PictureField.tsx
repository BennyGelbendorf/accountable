import { useId, useRef, type ChangeEvent } from "react";
import { useController, useWatch, type UseFormReturn } from "react-hook-form";
import { base64Of } from "../../api/files";
import type { Contact } from "../../api/types";
import { Avatar } from "../../shared/Avatar";
import { Button } from "../../shared/Button";
import { Note } from "../../shared/fields";
import type { ContactValues } from "./ContactForm";

const MOST_BYTES = 2 * 1024 * 1024; // the same as in backend/avatars.py, which also checks everything else
const ALLOWED = "Choose a JPEG, PNG or WebP picture of up to 2 MB";
const TOO_BIG = `This file is over 2 MB. ${ALLOWED}`;
const UNREADABLE = `This file can't be read as a picture. ${ALLOWED}`;

/** How each type of file starts. Its name can't be trusted. */
const STARTS: [type: string, start: RegExp][] = [
  ["image/jpeg", /^\xff\xd8\xff/],
  ["image/png", /^\x89PNG\r\n/],
  ["image/webp", /^RIFF[^]{4}WEBP/],
];
const TYPES = STARTS.map(([type]) => type).join();

/** The chosen file as an address for the page, or what is wrong with it. */
async function read(file: File): Promise<{ address: string } | { problem: string }> {
  if (file.size > MOST_BYTES) return { problem: TOO_BIG };
  try {
    const base64 = await base64Of(file);
    const start = atob(base64.slice(0, 16));
    const [type] = STARTS.find(([, pattern]) => pattern.test(start)) ?? [];
    return type ? { address: `data:${type};base64,${base64}` } : { problem: UNREADABLE };
  } catch {
    return { problem: UNREADABLE }; // it was moved or deleted after it was chosen
  }
}

/** What to send for the field's value: only the base64 of a chosen file. */
export const pictureToSend = (value: string) => value.slice(value.indexOf(",") + 1);

type Props = { contact?: Contact; form: UseFormReturn<ContactValues> };

/**
 * Its value is the address of a picture that was just chosen, null to remove the one the contact has,
 * or empty to leave it alone. Then the field follows the contact, which can change in another window.
 */
export function PictureField({ contact, form }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const name = useWatch({ control: form.control, name: "name" });
  const { field, fieldState } = useController({ control: form.control, name: "avatar" });
  const { value } = field;
  const saved = contact?.avatar_version ?? null;
  const hasPicture = value === "" ? saved !== null : value !== null;
  const error = fieldState.error?.message;

  const change = (next: string | null) => {
    form.clearErrors("avatar");
    field.onChange(next);
  };

  async function choose({ target }: ChangeEvent<HTMLInputElement>) {
    const [file] = target.files ?? [];
    target.value = ""; // so that choosing the same file again counts
    if (!file) return;
    const result = await read(file);
    if ("address" in result) change(result.address);
    else form.setError("avatar", { message: result.problem });
  }

  return (
    <div role="group" aria-labelledby={`${id}-label`} className="flex items-center gap-4">
      <Avatar
        id={contact?.id}
        name={name}
        version={value === null ? null : saved}
        preview={value || undefined}
        size="form"
      />
      <div className="grid gap-1.5">
        <span id={`${id}-label`} className="text-sm font-semibold">
          Picture
        </span>
        <div className="flex items-center gap-4">
          <input ref={input} type="file" accept={TYPES} aria-label="Picture file" onChange={choose} hidden />
          <Button
            ref={(element) => {
              button.current = element;
              field.ref(element); // gets the focus when the picture is refused
            }}
            className="text-sm"
            aria-describedby={`${id}-note`}
            onClick={() => input.current?.click()}
          >
            {hasPicture ? "Change picture" : "Add picture"}
          </Button>
          {hasPicture && (
            <Button
              look="link-danger"
              onClick={() => {
                change(saved === null ? "" : null);
                button.current?.focus(); // this button goes away
              }}
            >
              Remove picture
            </Button>
          )}
        </div>
        <Note id={id} error={error} hint="JPEG, PNG or WebP, up to 2 MB" />
      </div>
    </div>
  );
}
