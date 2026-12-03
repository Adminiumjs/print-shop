/**
 * THE WORKS' OWN LOOK ON THE SHOP, FROM ITS SETTINGS ROW: its logo and the line
 * under its name (drawn by the header and footer slots, `skin/points.tsx`),
 * the built-in skin it wears, and its theme over that skin (`theme.ts`: the
 * accent, the second accent, the page background and the surface, each in
 * both themes; the faces; the corners). Whatever is left empty is the skin's.
 * The owner sets them on the works' Skin pane (`src/studio/screens/Skin.tsx`).
 *
 * EVERY COLOUR IS HELD TO AA IN BOTH THEMES, WHATEVER IS TYPED, by the skin
 * kit's `holdOwnerTheme` over the worn skin's own colours (`skins/looks.ts`,
 * held equal to each skin's `tokens.css` by its `tokens.test.ts`): a ground
 * moves toward the skin's own until every text token and control edge reads on
 * it, the accent darkens (light) or lightens (dark) until it reads as words on
 * every ground, on its own soft fill and under its own words, the second
 * accent until its words read on it. A colour that is no hex is no colour; a
 * face off the skin's own list is no face. Nothing typed reaches the page: only
 * the values worked out here, as CSS custom properties in a sheet of their own,
 * never a `style`.
 *
 * THE CONTRACT BUTTON ("Order and pay", "Accept and pay") keeps its face, its
 * shape and its words, which no skin and no owner reaches (CD32); its colour is
 * the accent in force (`--app-contract-bg` is `--accent-light` / `-dark`), so
 * it follows the worn skin and the owner's accent. Its words are the shop's own
 * (white in light, near-black in dark), so the accent is held once more until
 * they read on it at 4.5:1 (`holdTheme`); `brand.test.tsx` proves it over every
 * skin in both themes.
 *
 * OVER A WORKS' OWN SKIN PACKAGE (plan 83 CD30, as Bookings rules it): the
 * owner's colours and corners apply over a package too, held to the package's
 * own colours (its tokens, over the built-in skin's where it leaves one empty),
 * so the accent's words, the grounds and the text the package draws still read.
 * The faces do not: a package declares no list of faces an owner may choose
 * from (kit vocabulary 1.1), so its own faces stand.
 */
import { contrast, holdAccent, holdOwnerTheme, parseHex, type HeldTheme, type HoldLook, type OwnerTheme, type ResolvedTokens } from "@adminiumjs/skin-kit";

import { FACE_CATALOGUE, PRESS_LOOK, type SkinLook } from "./skins/looks.ts";

export { PRESS_LOOK };

type Theme = "light" | "dark";

/** The contract button's own words in each theme (`--app-contract-fg`, `src/styles/tokens.css`): never a skin's. */
export const CONTRACT_FG: Readonly<Record<Theme, string>> = { light: "#ffffff", dark: "#0f0f14" };

const GROUNDS = ["--bg", "--surface", "--surface-2", "--surface-3"] as const;

/** The soft share a look's accent fill takes (the kit's default where a look names none). */
const softOf = (look: HoldLook): Readonly<Record<Theme, number>> => (look as Partial<SkinLook>).soft ?? { light: 0.1, dark: 0.2 };

/**
 * The owner's theme held over a look (the kit's `holdOwnerTheme`), with the accent held once more where the contract
 * button's own words would not read on it. What the shop draws and what the works' pane shows as "Shown as".
 */
export function holdTheme(look: HoldLook, owner: OwnerTheme, options: { packageWorn?: boolean } = {}): HeldTheme {
  const theme = options.packageWorn === true ? { ...owner, headingFace: null, textFace: null } : owner;
  const soft = softOf(look);
  const held = holdOwnerTheme(look, theme, { faces: FACE_CATALOGUE, accentSoft: soft });
  let moved = false;
  const pair = { light: held.tokens.light["--accent"], dark: held.tokens.dark["--accent"] };
  for (const t of ["light", "dark"] as const) {
    if (contrast(CONTRACT_FG[t], pair[t]) >= 4.5) continue;
    const grounds = GROUNDS.map((g) => held.tokens[t][g]!);
    pair[t] = holdAccent(pair[t], t, [CONTRACT_FG[t]], grounds, soft[t]);
    held.tokens[t]["--accent"] = pair[t];
    moved = true;
  }
  return moved ? { ...held, accentPair: pair } : held;
}

/**
 * The owner's accent pair held over the skin the shop wears (Press's colours, or a built-in skin's), or null where
 * the shop keeps the skin's own.
 */
export function heldAccent(works: Pick<OwnerTheme, "accent" | "accentDark"> | null, look: HoldLook = PRESS_LOOK): HeldTheme["accentPair"] {
  return holdTheme(look, { accent: works?.accent ?? null, accentDark: works?.accentDark ?? null }).accentPair;
}

/**
 * The colours the owner's theme is held to while a works' own skin package is worn: the package's tokens (as the kit
 * applied them), over the built-in skin's for any it leaves out or sets as no hex. Its accent is its own.
 */
export function packageLook(look: HoldLook, tokens: ResolvedTokens | null): HoldLook {
  if (tokens === null) return look;
  const over = (theme: Theme) => Object.fromEntries(Object.entries(look.tokens[theme]).map(([name, own]) => [name, parseHex(tokens[theme][name]) ?? own]));
  return {
    ...look,
    tokens: { light: over("light"), dark: over("dark") },
    accent: { light: parseHex(tokens.light["--accent"]) ?? look.accent.light, dark: parseHex(tokens.dark["--accent"]) ?? look.accent.dark },
  };
}

const rule = (selector: string, vars: Record<string, string>) => `${selector} { ${Object.entries(vars).map(([name, value]) => `${name}: ${value};`).join(" ")} }`;

/** Four `:root`s: outweighs `tokens.css`'s `:root`, a built-in skin's `:root[data-skin][data-theme]` and a package's `:root[data-kit-skin][data-theme]`. */
const ROOT = ":root:root:root:root";

/**
 * The works' theme as rules on the page's root, or null while the skin's own stands whole. The accent pair as Press
 * names it (`--accent-light`, `--accent-dark`: `--accent` and the contract button follow), each theme's other colours
 * on the theme the page says it is in (and on the device's preference while it says neither), the faces and the
 * corners whatever the theme. Every value is one the hold wrote, never what was typed.
 */
export function brandCss(owner: OwnerTheme | null, look: HoldLook = PRESS_LOOK, options: { packageWorn?: boolean } = {}): string | null {
  if (owner === null) return null;
  const held = holdTheme(look, owner, options);
  const rules: string[] = [];
  if (held.accentPair !== null) rules.push(rule(ROOT, { "--accent-light": held.accentPair.light, "--accent-dark": held.accentPair.dark }));
  for (const t of ["light", "dark"] as const) {
    const vars = held.vars[t];
    if (Object.keys(vars).length === 0) continue;
    rules.push(rule(`${ROOT}[data-theme="${t}"]`, vars));
    rules.push(`@media (prefers-color-scheme: ${t}) { ${rule(`${ROOT}:not([data-theme])`, vars)} }`);
  }
  if (Object.keys(held.common).length > 0) rules.push(rule(ROOT, held.common));
  return rules.length === 0 ? null : rules.join("\n");
}

/** A sheet of its own on the page (no inline style): adopted where the browser can, a `<style>` element otherwise. */
function putCss(css: string): () => void {
  const doc = document as Document & { adoptedStyleSheets?: CSSStyleSheet[] };
  try {
    if (Array.isArray(doc.adoptedStyleSheets) && typeof CSSStyleSheet === "function" && "replaceSync" in CSSStyleSheet.prototype) {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
      return () => {
        doc.adoptedStyleSheets = (doc.adoptedStyleSheets ?? []).filter((s) => s !== sheet);
      };
    }
  } catch {
    // an older browser: the element below
  }
  const style = document.createElement("style");
  style.dataset["brand"] = "works";
  style.textContent = css;
  document.head.append(style);
  return () => style.remove();
}

/** The rules the page carries now (for tests, and the visual run's probes); null while the skin's own stands whole. */
let applied: string | null = null;
export const appliedBrandCss = (): string | null => applied;

/** Set the works' theme on the page; gives back what puts the page as it was. */
export function applyBrand(owner: OwnerTheme | null, look: HoldLook = PRESS_LOOK, options: { packageWorn?: boolean } = {}): () => void {
  if (typeof document === "undefined") return () => {};
  const css = brandCss(owner, look, options);
  if (css === null) return () => {};
  const take = putCss(css);
  applied = css;
  return () => {
    take();
    if (applied === css) applied = null;
  };
}
