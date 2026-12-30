import { useEffect, useRef, useState } from "react";
import { usePicture, type PictureSize } from "../api/queries";
import { Dash, RecordLink } from "./page";
import { whenInView } from "./whenInView";

/** The same in light and dark mode. Which one a contact has says nothing about it. */
export const FILLS = [
  "bg-green text-midnight",
  "bg-marigold text-midnight",
  "bg-coral text-midnight",
  "bg-link-fill text-white",
];
export const NOT_SAVED_FILL = "bg-lost text-white";

const SIZES = {
  page: { image: "avatar", look: "size-24 text-[34px]" },
  form: { image: "avatar", look: "size-[72px] text-[26px]" },
  list: { image: "thumbnail", look: "size-7 text-[11px]" },
  small: { image: "thumbnail", look: "-my-1 mr-1 size-5 text-[9.5px] tracking-[-0.06em]! align-middle" }, // in a line of text, no taller for it
} satisfies Record<string, { image: PictureSize; look: string }>;

/** The first letters of the first and last words, leaving out signs such as brackets. */
export function initialsOf(name: string) {
  const words = name.normalize("NFC").match(/[\p{L}\p{N}]\S*/gu) ?? [];
  const chosen = words.length > 1 ? [words[0]!, words.at(-1)!] : words;
  return chosen.map((word) => [...word][0]!.toUpperCase()).join("");
}

type Props = {
  /** Left out for a contact that hasn't been saved, which has no color yet. */
  id?: number;
  name: string;
  /** Of the contact's picture, or null when it has none. */
  version: string | null;
  size: keyof typeof SIZES;
  /** The address of a picture to show in place of the saved one. */
  preview?: string;
};

/** A contact's picture, or its initials. The name is always beside it, so screen readers skip it. */
export function Avatar({ id, name, version, size, preview }: Props) {
  const { image, look } = SIZES[size];
  const fill = id === undefined ? NOT_SAVED_FILL : FILLS[id % FILLS.length];
  return (
    <span
      aria-hidden="true"
      className={`relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full leading-none font-semibold tracking-normal whitespace-nowrap select-none ${look} ${fill}`}
    >
      {initialsOf(name)}
      {preview ? (
        <Picture address={preview} />
      ) : (
        id !== undefined && version !== null && <SavedPicture key={version} {...{ id, version }} size={image} />
      )}
    </span>
  );
}

/** Fetched once it comes into view. Until then, and if that fails, the initials show. */
function SavedPicture({ id, version, size }: { id: number; version: string; size: PictureSize }) {
  const place = useRef<HTMLSpanElement>(null);
  const [isInView, setInView] = useState(false);
  const { data } = usePicture(id, version, size, isInView);
  useEffect(() => whenInView(place.current!, () => setInView(true)), []);
  return (
    <span ref={place} className="absolute inset-0">
      {data && <Picture address={data} />}
    </span>
  );
}

/** Covers the initials. White shows through what is see-through, as in the picture that is saved. */
function Picture({ address }: { address: string }) {
  const [broken, setBroken] = useState<string>();
  if (broken === address) return null;
  return (
    <img
      src={address}
      alt=""
      draggable={false}
      onError={() => setBroken(address)}
      className="absolute inset-0 size-full bg-(--color-white) object-cover"
    />
  );
}

/** A contact's thumbnail and a link to it, or a dash when there is no contact. */
export function ContactLink({ id, name, version }: { id: number | null; name: string | null; version: string | null }) {
  if (id === null || name === null) return <Dash />;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Avatar {...{ id, name, version }} size="list" />
      <RecordLink to={`/contacts/${id}`} name={name} className="min-w-0 overflow-hidden text-ellipsis" />
    </span>
  );
}
