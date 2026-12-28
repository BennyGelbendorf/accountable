/** True when every word typed is somewhere in the texts, whatever the case. */
export function matches(query: string, texts: (string | null)[]) {
  const all = texts.filter(Boolean).join("\n").toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => all.includes(word));
}
