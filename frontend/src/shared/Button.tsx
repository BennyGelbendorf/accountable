import type { ComponentProps } from "react";

const LOOKS = {
  primary: "bg-ink text-on-ink hover:bg-ink/90 px-4 py-2.5",
  plain: "bg-field hover:bg-field-hover px-4 py-2.5",
  danger: "bg-alert-fill text-white hover:bg-alert-fill/90 px-4 py-2.5",
  link: "text-link hover:underline text-sm",
  "link-danger": "text-alert hover:underline text-sm",
};

export type Look = keyof typeof LOOKS;

export const buttonClass = (look: Look) => `rounded-[9px] font-semibold whitespace-nowrap ${LOOKS[look]}`;

export function Button({ look = "plain", className = "", ...props }: ComponentProps<"button"> & { look?: Look }) {
  return <button type="button" className={`${buttonClass(look)} ${className}`} {...props} />;
}
