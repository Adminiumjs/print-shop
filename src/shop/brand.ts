/**
 * THE WORKS' OWN LOOK ON THE SHOP, FROM ITS SETTINGS ROW: its logo and the line
 * under its name (drawn by the header and footer slots, `skin/points.tsx`) and
 * its accent colour in each theme (here). An owner reskins the shop on the
 * dashboard (Print Shop › Settings) with no build of their own; whatever they
 * leave empty stays as the shop ships (the press mark, the shop's tagline in
 * each language, Press's ink magenta).
 *
 * THE ACCENT IS HELD TO AA IN BOTH THEMES, WHATEVER IS TYPED, by the skin
 * kit's own hold (`holdOwnerTheme`), the one every app's theme layer uses: the
 * light accent is darkened until white reads on it and it reads as words on
 * every ground and on its own 10% tint, the dark one (the owner's, or else
 * the light one) lightened until it does on the dark grounds. A colour that
 * already reads is kept as it is; anything that is no colour is ignored. The
 * pair is written as `--accent-light` and `--accent-dark`, Press's own names
 * under `--accent`, so the contract button (`--app-contract-bg`) follows the
 * owner's brand too, and a skin never reaches it.
 */
import { holdOwnerTheme, type HeldTheme, type HoldLook } from "@adminiumjs/skin-kit";

import type { Works } from "./port.ts";

/** Press's colours as the hold reads them: `tokens.css`'s, flattened (`tokens.test.ts` holds the two together). */
export const PRESS_LOOK: HoldLook = {
  tokens: {
    light: {
      "--bg": "#f6f6f8",
      "--surface": "#ffffff",
      "--surface-2": "#fafafa",
      "--surface-3": "#f1f1f4",
      "--border-control": "#84848f",
      "--fg": "#191920",
      "--fg-muted": "#4a4a54",
      "--fg-subtle": "#5a5a65",
      "--accent-fg": "#ffffff",
      "--accent-2-fg": "#ffffff",
      "--pos": "#0b7d59",
      "--warn": "#a95800",
      "--danger": "#cf273c",
      "--info": "#1c59e0",
    },
    dark: {
      "--bg": "#0a0a0d",
      "--surface": "#141419",
      "--surface-2": "#1a1a20",
      "--surface-3": "#24242c",
      "--border-control": "#8b8b96",
      "--fg": "#f4f4f6",
      "--fg-muted": "#b7b7c3",
      "--fg-subtle": "#a1a1ad",
      "--accent-fg": "#0f0f14",
      "--accent-2-fg": "#0f0f14",
      "--pos": "#3ecf8e",
      "--warn": "#e0a458",
      "--danger": "#ff6b6b",
      "--info": "#6ea8ff",
    },
  },
  accent: { light: "#ba2165", dark: "#f9a8d4" },
};

/**
 * The owner's accent pair held over the skin the shop wears (Press's colours, or a built-in skin's: `skins/`), with
 * each colour as typed and as shown; null where the shop keeps the skin's own.
 */
export function heldAccent(works: Pick<Works, "accent" | "accentDark"> | null, look: HoldLook = PRESS_LOOK): HeldTheme["accentPair"] {
  return holdOwnerTheme(look, { accent: works?.accent ?? null, accentDark: works?.accentDark ?? null }).accentPair;
}

/**
 * The rule the works' look sets on the page, or null when it has none of its
 * own. Every value is a colour the hold wrote, never what was typed, so
 * nothing but these two properties can reach the page. Doubled (`:root:root`)
 * so it outweighs `tokens.css`'s own `:root` wherever the sheets land.
 */
export function brandCss(works: Pick<Works, "accent" | "accentDark"> | null, look: HoldLook = PRESS_LOOK): string | null {
  const pair = heldAccent(works, look);
  return pair === null ? null : `:root:root { --accent-light: ${pair.light}; --accent-dark: ${pair.dark}; }`;
}

/** Set the works' look on the page; gives back what puts the page as it was. */
export function applyBrand(works: Pick<Works, "accent" | "accentDark"> | null, look: HoldLook = PRESS_LOOK): () => void {
  if (typeof document === "undefined") return () => {};
  const css = brandCss(works, look);
  if (css === null) return () => {};
  const style = document.createElement("style");
  style.dataset["brand"] = "works";
  style.textContent = css;
  document.head.append(style);
  return () => style.remove();
}
