/**
 * The name a review shows, as Adminium cuts it from one whole name (the review word's `shownName: { full }`): its
 * first word, and its last word's initial ("Harbour Bakery" shows as "Harbour B."). The demo's reviews show it as a
 * real install's would.
 *
 * DEMO BUILD ONLY — nothing in a real build imports it.
 */
export function shownNameOfFull(full: unknown): string {
  const words = typeof full === "string" ? full.trim().split(/\s+/).filter((word) => word !== "") : [];
  const given = words[0] ?? "";
  const family = words.length > 1 ? words[words.length - 1]! : "";
  const initial = family === "" ? "" : `${[...family][0]!.toLocaleUpperCase()}.`;
  const shown = given === "" ? "" : initial === "" ? given : `${given} ${initial}`;
  return [...shown].slice(0, 80).join("");
}
