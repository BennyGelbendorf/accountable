import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { FILLS, NOT_SAVED_FILL } from "./shared/Avatar";

const styles = readFileSync(join(import.meta.dirname, "index.css"), "utf8");

/** The color tokens set in one block of index.css that are plain hex codes. */
function tokens(block: RegExp): Record<string, string> {
  const [, body = ""] = block.exec(styles) ?? [];
  return Object.fromEntries(
    [...body.matchAll(/--color-([\w-]+): (#[\da-f]{6});/g)].map(([, name, hex]) => [name, hex]),
  );
}

const light = tokens(/@theme \{([^}]*)\}/);

const components = import.meta.glob<string>(["./**/*.{ts,tsx}", "!./**/*.test.*"], {
  query: "?raw",
  import: "default",
  eager: true,
});

test("finds the tokens and the components", () => {
  expect(light.page).toBe("#f0f4f5");
  expect(Object.keys(components).length).toBeGreaterThan(40);
});

test.each(Object.entries(components))("%s has no color of its own", (_, code) => {
  // text-white is fine, on a fill that is the same in both modes
  expect(code.match(/#[\da-f]{3,8}\b|\b(bg|fill|stroke)-(white|black)\b|\bdark:[a-z]/gi)).toBeNull();
});

/** WCAG's contrast between two colors, from 1 to 21. */
function contrast(one: string, other: string) {
  const [lighter, darker] = [one, other].map(luminance).sort((a, b) => b - a);
  return (lighter! + 0.05) / (darker! + 0.05);
}

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

function luminance(hex: string) {
  const [red, green, blue] = channels(hex).map((value) => {
    const part = value / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
}

/** The light tint of a pipeline column: a fifth of its stage's color over the page. */
function tint(fill: string, page: string) {
  const under = channels(page);
  const mixed = channels(fill).map((value, index) => Math.round(value * 0.2 + under[index]! * 0.8));
  return `#${mixed.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

const changes = tokens(/\[data-theme="dark"\] \{([^}]*)\}/);
const modes = { light, dark: { ...light, ...changes } };
const onDark = ["field", "field-hover", "field-invalid", "lifted"];
const stageFills = ["green", "marigold", "coral", "cerulean", "ink", "lost"];

test("dark mode sets every token whose color must differ, and no unknown ones", () => {
  const surfaces = ["page", "panel", "lifted", "field", "field-hover", "field-invalid"];
  const words = ["ink", "on-ink", "soft", "example", "link", "alert", "green-dark", "marigold-dark", "coral-dark"];
  expect(Object.keys(changes).sort()).toEqual([...surfaces, ...words].sort());
  for (const name of Object.keys(changes)) expect(changes[name], name).not.toBe(light[name]);
  expect(styles.match(/--color-overlay:/g)).toHaveLength(2); // see-through, so not a plain hex code
});

test.each(Object.entries(modes))("text is easy to read in %s mode", (_, colors) => {
  const pairs = [
    ...["ink", "soft", "link", "alert", "green-dark", "marigold-dark", "coral-dark"].flatMap((text) => [
      [text, "page"],
      [text, "panel"],
    ]),
    ["on-ink", "ink"],
    ["midnight", "green"],
    ["midnight", "marigold"],
    ["midnight", "coral"],
  ];
  for (const [text, fill] of pairs)
    expect(contrast(colors[text!]!, colors[fill!]!), `${text} on ${fill}`).toBeGreaterThanOrEqual(5);
  for (const fill of ["link-fill", "alert-fill", "lost"])
    expect(contrast("#ffffff", colors[fill]!), `white on ${fill}`).toBeGreaterThanOrEqual(5);
  expect(contrast("#ffffff", colors.cerulean!), "large white text on cerulean").toBeGreaterThanOrEqual(3);
});

test.each(Object.entries(modes))("the menu and the search results are easy to read in %s mode", (_, colors) => {
  for (const text of ["ink", "soft", "link"])
    for (const fill of ["lifted", "page"])
      // the page color marks the highlighted row
      expect(contrast(colors[text!]!, colors[fill]!), `${text} on ${fill}`).toBeGreaterThanOrEqual(5);
});

test("initials are easy to read, and the same in both modes", () => {
  const fills = [...FILLS, NOT_SAVED_FILL].map((look) => /^bg-([\w-]+) text-([\w-]+)$/.exec(look)!.slice(1));
  expect(fills).toHaveLength(5);
  for (const [fill, text] of fills) {
    expect(contrast(light[text!] ?? "#ffffff", light[fill!]!), `${text} on ${fill}`).toBeGreaterThanOrEqual(4.5);
    expect([fill, text].filter((name) => name! in changes)).toEqual([]);
  }
});

test("body text is easy to read on the other dark surfaces", () => {
  const { ink, page } = modes.dark;
  expect(contrast(modes.dark.example!, page!), "example text in a field").toBeGreaterThanOrEqual(5);
  for (const name of onDark) expect(contrast(ink!, modes.dark[name]!), name).toBeGreaterThanOrEqual(5);
  for (const name of stageFills)
    expect(contrast(ink!, tint(modes.dark[name]!, page!)), `tint of ${name}`).toBeGreaterThanOrEqual(5);
});
