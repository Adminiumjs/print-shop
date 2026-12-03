/**
 * A BUILT-IN SKIN'S COLOURS AS THE PAGE RESOLVES THEM, AND THE PAIRS EVERY
 * SKIN IS HELD TO, FOR ITS TESTS (never bundled: only the skins
 * `tokens.test.ts` and `skins.test.ts` import it).
 *
 * The cascade a shopper gets while a skin is worn: Press's blocks
 * (`src/styles/tokens.css`, light, then its dark ones), then the skin's
 * light blocks, then its dark one. Each value is resolved as the browser does
 * (var, color-mix premultiplied, rgba), and a colour drawn on a ground is
 * flattened onto it, the ground onto the page, the page onto white: the number
 * measured is the one a shopper sees. Maker Shop's skins measure themselves
 * the same way (its `looks/<id>/tokens.test.ts`); `tokenSuite` runs the same
 * cases, and the kit's own pairs (`aaPairs`) besides.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { aaPairs, appAaPairs, contrast, holdOwnerTheme, type AppAaPair, type HoldLook } from "@adminiumjs/skin-kit";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

export function declarationsIn(block: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(m[1]!, m[2]!.replace(/\s+/g, " ").trim());
  return out;
}

const blocks = (source: string, selector: RegExp) => [...source.matchAll(selector)].map((m) => declarationsIn(m[m.length - 1]!));

const PRESS = read("src/styles/tokens.css");
const PRESS_LIGHT = blocks(PRESS, /(?:^|\n):root\s*\{([^}]*)\}/g);
const PRESS_DARK = blocks(PRESS, /:root\[data-theme="dark"\]\s*\{([^}]*)\}/g);

export type Theme = "light" | "dark";
export type Rgba = { r: number; g: number; b: number; a: number };

/** A skin's own blocks, read from its `tokens.css`: its accent pair (`:where`), light, dark (chosen) and dark (the device's). */
export function skinBlocks(id: string) {
  const css = read(`src/shop/skins/${id}/tokens.css`);
  return {
    css,
    accents: blocks(css, new RegExp(`:root:where\\(\\[data-skin="${id}"\\]\\)\\s*\\{([^}]*)\\}`, "g")),
    light: blocks(css, new RegExp(`(?:^|\\n):root\\[data-skin="${id}"\\]\\s*\\{([^}]*)\\}`, "g")),
    dark: blocks(css, new RegExp(`:root\\[data-skin="${id}"\\]\\[data-theme="dark"\\]\\s*\\{([^}]*)\\}`, "g")),
    media: blocks(css, new RegExp(`@media \\(prefers-color-scheme: dark\\)\\s*\\{\\s*:root\\[data-skin="${id}"\\]:not\\(\\[data-theme="light"\\]\\)\\s*\\{([^}]*)\\}`, "g")),
    rtl: blocks(css, new RegExp(`:root\\[data-skin="${id}"\\]\\[dir="rtl"\\]\\s*\\{([^}]*)\\}`, "g")),
  };
}

/**
 * The page's values while the skin is worn, in the cascade's order: Press's light blocks; in dark, Press's dark
 * blocks; the skin's accent pair (as weighty as a plain `:root`, later); the skin's light block (more specific than
 * Press's `:root`, as specific as its dark one, and later); in dark, the skin's dark block, more specific than all.
 */
export function tokensFor(id: string, theme: Theme): Map<string, string> {
  const skin = skinBlocks(id);
  const layers = theme === "light" ? [PRESS_LIGHT, skin.accents, skin.light] : [PRESS_LIGHT, PRESS_DARK, skin.accents, skin.light, skin.dark];
  const table = new Map<string, string>();
  for (const layer of layers) for (const block of layer) for (const [k, v] of block) table.set(k, v);
  return table;
}

export function resolve(expr: string, tokens: Map<string, string>, seen = new Set<string>()): Rgba {
  const value = expr.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (hex !== null) {
    const h = hex[1]!.length === 3 ? [...hex[1]!].map((c) => c + c).join("") : hex[1]!;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
  }
  if (value === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  const rgba = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(value);
  if (rgba !== null) return { r: Number(rgba[1]), g: Number(rgba[2]), b: Number(rgba[3]), a: rgba[4] === undefined ? 1 : Number(rgba[4]) };
  const mix = /^color-mix\(\s*in\s+srgb\s*,\s*(.+?)\s+([\d.]+)%\s*,\s*(.+?)\s*\)$/i.exec(value);
  if (mix !== null) {
    // Premultiplied, as CSS mixes: the hue of a colour mixed toward transparent stays.
    const a = resolve(mix[1]!, tokens, seen);
    const p = Number(mix[2]) / 100;
    const b = resolve(mix[3]!, tokens, seen);
    const alpha = a.a * p + b.a * (1 - p);
    if (alpha === 0) return { r: 0, g: 0, b: 0, a: 0 };
    const ch = (x: number, y: number) => (x * a.a * p + y * b.a * (1 - p)) / alpha;
    return { r: ch(a.r, b.r), g: ch(a.g, b.g), b: ch(a.b, b.b), a: alpha };
  }
  const ref = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/.exec(value);
  if (ref !== null) {
    const name = ref[1]!;
    if (seen.has(name)) throw new Error(`${name} refers to itself`);
    const next = tokens.get(name);
    if (next !== undefined) return resolve(next, tokens, new Set([...seen, name]));
    if (ref[2] !== undefined) return resolve(ref[2], tokens, seen);
    throw new Error(`no value for ${name}`);
  }
  throw new Error(`this test cannot resolve the colour “${value}”`);
}

export function flatten(over: Rgba, under: Rgba): Rgba {
  return { r: over.r * over.a + under.r * (1 - over.a), g: over.g * over.a + under.g * (1 - over.a), b: over.b * over.a + under.b * (1 - over.a), a: 1 };
}

function luminance({ r, g, b }: Rgba): number {
  const c = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
}

export function ratio(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** A list's items at the top level: a comma inside parentheses does not split. */
export function topLevel(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let item = "";
  for (const ch of value) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(item.trim());
      item = "";
    } else item += ch;
  }
  return [...out, item.trim()];
}

export const hexOf = (c: Rgba) => `#${[c.r, c.g, c.b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;

export const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };

/** The colour tokens a skin sets, as the kit names them. */
export const COLOURS = ["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent", "--accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info"];

/** One theme of a worn skin, measured. */
export function measure(id: string, theme: Theme) {
  const tokens = tokensFor(id, theme);
  const color = (name: string) => resolve(`var(${name})`, tokens);
  const page = flatten(color("--bg"), WHITE);
  /** A ground as drawn: onto the page, the page onto white. */
  const ground = (name: string) => flatten(color(name), name === "--bg" ? WHITE : page);
  /** A colour drawn on a ground: its transparency flattened onto it. */
  const on = (fg: string, under: Rgba) => ratio(flatten(color(fg), under), under);
  const hex: Record<string, string> = {};
  for (const name of COLOURS) hex[name] = hexOf(ground(name));
  return { tokens, color, ground, on, hex };
}

/** Each `@font-face` in a skin's sheet: its family, its file, the letters it covers, how it shows. */
export function facesOf(id: string) {
  const sheet = read(`src/shop/skins/${id}/${id}.css`);
  return [...sheet.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => ({
    family: /font-family:\s*"([^"]+)"/.exec(m[1]!)![1]!,
    url: /url\("([^"]+)"\)/.exec(m[1]!)![1]!,
    range: /unicode-range:\s*([^;]+);/.exec(m[1]!)?.[1] ?? "",
    display: /font-display:\s*(\w+)/.exec(m[1]!)?.[1],
  }));
}

/** What a skin's own test says of it beside the shared cases. */
export interface SkinSpec {
  id: string;
  name: string;
  look: HoldLook;
  /** Its own palette, as its comp or its family sets it. */
  palette: { light: Record<string, string>; dark: Record<string, string> };
  /** The start of each face stack: the skin's own family, then its Arabic companion. */
  faces: { display: string; heading: string; text: string };
  /** Its licences, beside its files in `public/fonts/<id>/`. */
  licences: readonly string[];
  /** Its Arabic face, served for Arabic letters only. */
  arabic: string;
  /** What every shadow it sets looks like. */
  shadows: RegExp;
}

/**
 * Print Shop's own pairs on a skin: its accent on its tint (the chosen option, the basket button; the contract's
 * `aaPairs`), a family tile's words and marks on the tile (the configurator's mark, a basket line's), and the
 * contract button's words on it, whatever the skin's accent (the owner's held accent outweighs both).
 */
const PRINT_PAIRS: AppAaPair[] = [{ fg: "--accent", on: "--accent-soft", need: 4.5 }];

/** The shared cases, for one skin, in both themes, at the WCAG 2.2 thresholds. */
export function tokenSuite(spec: SkinSpec): void {
  const SKIN = skinBlocks(spec.id);
  const GROUNDS = ["--bg", "--surface", "--surface-2", "--surface-3"];
  const TEXTS = ["--fg", "--fg-muted", "--fg-subtle", "--accent", "--pos", "--warn", "--danger", "--info"];
  const STATUSES = ["--pos", "--warn", "--danger", "--info"];
  const measured: { theme: string; pair: string; ratio: number; floor: number }[] = [];

  for (const theme of ["light", "dark"] as const) {
    describe(`${spec.name}'s tokens, ${theme}`, () => {
      const { tokens, color, ground, on, hex } = measure(spec.id, theme);
      const hold = (pair: string, value: number, floor: number) => {
        measured.push({ theme, pair, ratio: value, floor });
        expect(value, `${theme}: ${pair}`).toBeGreaterThanOrEqual(floor);
      };

      it("sets the skin's own palette, not Press's", () => {
        for (const [name, value] of Object.entries(spec.palette[theme])) expect(hex[name], name).toBe(value);
      });

      for (const g of GROUNDS) {
        it(`reads every text token on ${g} at 4.5:1`, () => {
          for (const t of TEXTS) hold(`${t} on ${g}`, on(t, ground(g)), 4.5);
        });
        it(`draws a control's border and the focus ring on ${g} at 3:1`, () => {
          hold(`--border-control on ${g}`, on("--border-control", ground(g)), 3);
          hold(`--focus-ring on ${g}`, on("--focus-ring", ground(g)), 3);
        });
      }

      it("reads each accent's own text on it at 4.5:1, and draws a ring inside it at 3:1", () => {
        hold("--accent-fg on --accent", on("--accent-fg", ground("--accent")), 4.5);
        hold("--accent-2-fg on --accent-2", on("--accent-2-fg", ground("--accent-2")), 4.5);
        hold("ring --accent-fg in --accent", on("--accent-fg", ground("--accent")), 3);
      });

      for (const s of STATUSES) {
        it(`reads ${s} on its chip at 4.5:1: the kit's 12% chip and the skin's own ${s}-soft`, () => {
          const surface = ground("--surface");
          hold(`${s} on its 12% chip`, ratio(color(s), flatten({ ...color(s), a: 0.12 }, surface)), 4.5);
          hold(`${s} on ${s}-soft`, on(s, flatten(color(`${s}-soft`), surface)), 4.5);
        });
      }

      it("reads white on the photo scrim over a white photo at 4.5:1, and the scrim is at least .60", () => {
        const scrim = color("--scrim-photo");
        expect(scrim.a).toBeGreaterThanOrEqual(0.6);
        hold("--scrim-fg on --scrim-photo over white", ratio(color("--scrim-fg"), flatten(scrim, WHITE)), 4.5);
      });

      it("reads the accent on --accent-soft at 4.5:1", () => {
        hold("--accent on --accent-soft", on("--accent", flatten(color("--accent-soft"), ground("--surface"))), 4.5);
      });

      it("reads a family tile's words on every tile at 4.5:1, flat in the skin's own colour (only Press wears the gradients)", () => {
        for (const family of ["card", "paper", "mail", "sticker", "image", "banner", "other"]) {
          const tile = flatten(color(`--mp-tile-${family}`), ground("--surface"));
          hold(`--mp-on-tile on --mp-tile-${family}`, ratio(flatten(color("--mp-on-tile"), tile), tile), 4.5);
        }
      });

      it("draws the contract button's words on it at 4.5:1 and its ring at 3:1 on every ground", () => {
        const bg = flatten(color("--app-contract-bg"), ground("--surface"));
        hold("--app-contract-fg on --app-contract-bg", ratio(color("--app-contract-fg"), bg), 4.5);
        for (const g of GROUNDS) hold(`--app-contract-ring on ${g}`, on("--app-contract-ring", ground(g)), 3);
      });

      it("reads every pair the kit holds a skin to, and Print Shop's own", () => {
        const all = { light: measure(spec.id, "light").hex, dark: measure(spec.id, "dark").hex };
        const pairs = [...aaPairs(all), ...appAaPairs(all, PRINT_PAIRS)].filter((p) => p.theme === theme);
        expect(pairs.length).toBeGreaterThan(40);
        expect(pairs.filter((p) => p.ratio < p.need).map((p) => `${p.fg} on ${p.on} ${p.ratio.toFixed(2)} < ${String(p.need)}`)).toEqual([]);
        for (const p of pairs) measured.push({ theme, pair: `kit: ${p.fg} on ${p.on}`, ratio: p.ratio, floor: p.need });
      });

      it("keeps the shadow colour at .6 or under and every shadow drawn in it", () => {
        expect(color("--shadow-color").a).toBeLessThanOrEqual(0.6);
        for (const s of ["--shadow", "--shadow-md", "--shadow-lg"]) {
          expect(tokens.get(s), s).toMatch(spec.shadows);
          for (const layer of topLevel(tokens.get(s)!)) expect(layer, `${s}: ${layer}`).toMatch(/var\(--shadow-color\)/);
        }
      });

      it("writes every colour it sets as #rrggbb and its radii in the kit's grammar", () => {
        const own = new Map([...SKIN.light, ...(theme === "dark" ? SKIN.dark : [])].flatMap((m) => [...m]));
        for (const t of ["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info"]) expect(own.get(t), t).toMatch(/^#[0-9a-f]{6}$/);
        for (const r of ["--radius-card", "--radius-control", "--radius-chip", "--radius-pill"]) expect(tokens.get(r), r).toMatch(/^(\d{1,2}px|999px)$/);
      });

      it("holds the owner's accent to the skin's grounds: whatever is typed reads on them", () => {
        for (const typed of ["#ffd23f", "#f9c6d3", "#78350f", "#3366ff", "#f0f0f0", "#111111"]) {
          const pair = holdOwnerTheme(spec.look, { accent: typed }).accentPair!;
          const accent = pair[theme];
          for (const g of ["--accent-fg", "--bg", "--surface", "--surface-2", "--surface-3"]) {
            const r = contrast(accent, hex[g]!);
            measured.push({ theme, pair: `owner's ${typed} on ${g}`, ratio: r, floor: 4.5 });
            expect(r, `${typed} → ${accent} on ${g}`).toBeGreaterThanOrEqual(4.5);
          }
        }
      });

      it("is the colours the owner's accent is held to (its `HoldLook`)", () => {
        for (const [name, value] of Object.entries(spec.look.tokens[theme])) expect(value, `${theme} ${name}`).toBe(hex[name]);
        expect(spec.look.accent[theme]).toBe(hex["--accent"]);
      });
    });
  }

  describe(`${spec.name}'s dark theme`, () => {
    it("gives the same values for the device's preference as for the shopper's choice", () => {
      expect(SKIN.media.length).toBe(1);
      expect(SKIN.dark.length).toBe(1);
      expect(SKIN.media[0]!.size).toBeGreaterThan(20);
      expect(Object.fromEntries(SKIN.media[0]!)).toEqual(Object.fromEntries(SKIN.dark[0]!));
    });

    it("sets again every token Press's dark changes, so Press's dark never shows through", () => {
      const pressDark = new Set(PRESS_DARK.flatMap((m) => [...m.keys()]));
      const light = new Set(SKIN.light.flatMap((m) => [...m.keys()]));
      const dark = new Set(SKIN.dark.flatMap((m) => [...m.keys()]));
      expect([...pressDark].filter((k) => light.has(k) && !dark.has(k))).toEqual([]);
    });

    it("leaves the owner's accent names to its `:where` block alone, at the owner's rule's weight", () => {
      const named = (list: Map<string, string>[]) => list.some((m) => m.has("--accent-light") || m.has("--accent-dark"));
      expect(named(SKIN.light) || named(SKIN.dark) || named(SKIN.media)).toBe(false);
      expect(SKIN.accents.length).toBe(1);
    });
  });

  describe(`${spec.name}'s faces`, () => {
    const light = tokensFor(spec.id, "light");
    const faces = facesOf(spec.id);

    it("names its own faces, never the app's", () => {
      expect(light.get("--font-display")).toMatch(new RegExp(`^${spec.faces.display}`));
      expect(light.get("--font-heading")).toMatch(new RegExp(`^${spec.faces.heading}`));
      expect(light.get("--font-text")).toMatch(new RegExp(`^${spec.faces.text}`));
      for (const block of [...SKIN.light, ...SKIN.dark]) for (const k of ["--app-font-text", "--app-font-mono", "--font-mono"]) expect(block.has(k), k).toBe(false);
    });

    it("names only families its own sheet serves, and generic keywords", () => {
      const served = new Set(faces.map((f) => `"${f.family}"`));
      const generic = new Set(["Georgia", "serif", "sans-serif", "system-ui", "Rockwell"]);
      for (const t of ["--font-display", "--font-heading", "--font-text"]) {
        const stray = light.get(t)!.split(",").map((f) => f.trim()).filter((f) => !served.has(f) && !generic.has(f));
        expect(stray, t).toEqual([]);
      }
    });

    it("serves each face from its own file, swapped in, with its licence beside it", () => {
      expect(faces.length).toBeGreaterThan(3);
      for (const face of faces) {
        expect(face.url).toMatch(new RegExp(`^/fonts/${spec.id}/[a-z0-9-]+\\.woff2$`));
        expect(existsSync(join(process.cwd(), "public", face.url)), face.url).toBe(true);
        expect(face.display, face.url).toBe("swap");
      }
      for (const licence of spec.licences) {
        const text = readFileSync(join(process.cwd(), `public/fonts/${spec.id}`, licence), "utf8");
        expect(text, licence).toContain("SIL Open Font License, Version 1.1");
      }
    });

    it("serves its Arabic face for Arabic letters only", () => {
      const arabic = faces.filter((f) => f.family === spec.arabic);
      expect(arabic.length).toBeGreaterThan(0);
      for (const face of arabic) {
        expect(face.range).toMatch(/^U\+0600-06FF/);
        expect(face.range).not.toMatch(/U\+00|U\+01|U\+02/);
      }
    });
  });

  describe(`${spec.name}'s worst pairs`, () => {
    it("are printed, each theme's lowest three", () => {
      for (const theme of ["light", "dark"]) {
        const worst = measured
          .filter((m) => m.theme === theme)
          .sort((a, b) => a.ratio - a.floor - (b.ratio - b.floor))
          .slice(0, 3);
        // eslint-disable-next-line no-console
        console.log(`${spec.name} ${theme}, worst: ${worst.map((w) => `${w.pair} ${w.ratio.toFixed(2)} (≥${String(w.floor)})`).join("; ")}`);
      }
      expect(measured.length).toBeGreaterThan(100);
    });
  });
}
