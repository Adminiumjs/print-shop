/**
 * EVERY COLOUR PAIR A SKIN IS HELD TO, MEASURED ON PRESS'S OWN TOKENS.
 *
 * Print Shop's look is on the shared token set the skin kit uses, and the kit
 * refuses a skin whose pairs read under AA. Press is the shop's built-in
 * look, so it is held to the same pairs, here, in both themes:
 *
 *   - the text tokens on the four grounds, 4.5:1 (the accent among them: it
 *     is drawn as words, in links, the chosen option and the step counter);
 *   - a control's own edge and the focus ring on the four grounds, 3:1;
 *   - the accents' own words on them, 4.5:1;
 *   - each status tone on Press's own chip (`--*-soft`, the source's fixed
 *     tones), 4.5:1;
 *   - white on the photo scrim, over a white photo, 4.5:1;
 *   - the accent on its own 10% tint over each ground, 4.5:1 (the app's own
 *     pair: the chosen option, the basket button).
 *
 * It resolves the token chain from `tokens.css` itself (var, color-mix,
 * rgba), flattens any transparency onto the ground it sits on, and computes
 * the WCAG ratio: what it asserts is the number a person would see. Then it
 * hands the same values to the skin kit's own checks (`aaFailures`,
 * `holdAccent`, `appFaceProblem`), so Press passes what a skin must.
 *
 * One kit pair is left out on purpose: the status tone on the kit's DERIVED
 * chip (the tone at 12% over --surface). The kit derives that chip from a
 * worn skin's own tones; Press draws its own fixed chips (CD41: today's look
 * kept 1:1), which are measured instead.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { aaFailures, appFaceProblem, holdAccent, rgbToHex, type ResolvedTokens } from "@adminiumjs/skin-kit";
import { describe, expect, it } from "vitest";

import { PRESS_LOOK } from "../shop/brand.ts";

const SOURCE = readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function declarationsIn(block: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(m[1]!, m[2]!.replace(/\s+/g, " ").trim());
  return out;
}

/** Light: every top-level `:root` block. Dark: those, then every `:root[data-theme="dark"]` block, as the cascade resolves them. */
function tokensFor(theme: "light" | "dark"): Map<string, string> {
  const table = new Map<string, string>();
  for (const m of SOURCE.matchAll(/(^|\n):root\s*\{([^}]*)\}/g)) for (const [k, v] of declarationsIn(m[2]!)) table.set(k, v);
  if (theme === "dark") for (const m of SOURCE.matchAll(/:root\[data-theme="dark"\]\s*\{([^}]*)\}/g)) for (const [k, v] of declarationsIn(m[1]!)) table.set(k, v);
  return table;
}

/** The values each block of one kind declares, merged in order. */
function blocks(pattern: RegExp): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of SOURCE.matchAll(pattern)) for (const [k, v] of declarationsIn(m[1]!)) out.set(k, v);
  return out;
}

type Rgba = { r: number; g: number; b: number; a: number };

function resolve(expr: string, tokens: Map<string, string>, seen = new Set<string>()): Rgba {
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

function flatten(over: Rgba, under: Rgba): Rgba {
  return { r: over.r * over.a + under.r * (1 - over.a), g: over.g * over.a + under.g * (1 - over.a), b: over.b * over.a + under.b * (1 - over.a), a: 1 };
}

function luminance({ r, g, b }: Rgba): number {
  const c = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
}

function ratio(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** A list's items at the top level: a comma inside parentheses does not split. */
function topLevel(value: string): string[] {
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

const hexOf = ({ r, g, b }: Rgba) => rgbToHex([r, g, b]);

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const GROUNDS = ["--bg", "--surface", "--surface-2", "--surface-3"];
const TEXTS = ["--fg", "--fg-muted", "--fg-subtle", "--accent", "--pos", "--warn", "--danger", "--info"];
const STATUSES = ["--pos", "--warn", "--danger", "--info"];

/** Press's colours in one theme, every one flattened onto the page as a person sees it, as the kit reads them. */
function asKit(theme: "light" | "dark"): Record<string, string> {
  const tokens = tokensFor(theme);
  const page = flatten(resolve("var(--bg)", tokens), WHITE);
  const out: Record<string, string> = {};
  for (const name of [...GROUNDS, ...TEXTS, "--border-control", "--accent-fg", "--accent-2", "--accent-2-fg"]) out[name] = hexOf(flatten(resolve(`var(${name})`, tokens), page));
  out["--scrim-photo"] = tokens.get("--scrim-photo")!;
  return out;
}

for (const theme of ["light", "dark"] as const) {
  describe(`Press's tokens, ${theme}`, () => {
    const tokens = tokensFor(theme);
    const color = (name: string) => resolve(`var(${name})`, tokens);
    /** A colour as drawn on a ground: its transparency flattened onto the ground. */
    const on = (fg: string, ground: Rgba) => ratio(flatten(color(fg), ground), ground);
    const ground = (name: string) => flatten(color(name), flatten(color("--bg"), WHITE));

    for (const g of GROUNDS) {
      it(`reads every text token on ${g} at 4.5:1`, () => {
        const low = TEXTS.map((t) => [t, on(t, ground(g))] as const).filter(([, r]) => r < 4.5);
        expect(low.map(([t, r]) => `${t} ${r.toFixed(2)}`)).toEqual([]);
      });
      it(`draws a control's edge and the focus ring on ${g} at 3:1`, () => {
        expect(on("--border-control", ground(g))).toBeGreaterThanOrEqual(3);
        expect(on("--focus-ring", ground(g))).toBeGreaterThanOrEqual(3);
      });
      it(`reads the accent on its own tint over ${g} at 4.5:1`, () => {
        expect(on("--accent", flatten(color("--accent-soft"), ground(g)))).toBeGreaterThanOrEqual(4.5);
      });
    }

    it("reads each accent's own words on it at 4.5:1", () => {
      expect(on("--accent-fg", ground("--accent"))).toBeGreaterThanOrEqual(4.5);
      expect(on("--accent-2-fg", ground("--accent-2"))).toBeGreaterThanOrEqual(4.5);
    });

    for (const s of STATUSES) {
      it(`reads ${s} on Press's own ${s}-soft chip at 4.5:1`, () => {
        expect(on(s, flatten(color(`${s}-soft`), ground("--surface")))).toBeGreaterThanOrEqual(4.5);
      });
    }

    it("reads white on the photo scrim over a white photo at 4.5:1, and the scrim is at least .60", () => {
      const scrim = color("--scrim-photo");
      expect(scrim.a).toBeGreaterThanOrEqual(0.6);
      expect(ratio(color("--scrim-fg"), flatten(scrim, WHITE))).toBeGreaterThanOrEqual(4.5);
    });

    it("keeps the shadow colour at .6 or under and every shadow on it", () => {
      expect(color("--shadow-color").a).toBeLessThanOrEqual(0.6);
      for (const s of ["--shadow", "--shadow-md", "--shadow-lg"]) {
        for (const layer of topLevel(tokens.get(s)!)) expect(layer, `${s}: ${layer}`).toMatch(/var\(--shadow-color\)/);
      }
    });

    it("reads a refused file's name on its deeper glass over --surface-3 at 4.5:1", () => {
      const glass = flatten(color("--mp-refused-glass"), ground("--surface-3"));
      const words = flatten(resolve("color-mix(in srgb, var(--mp-on-tile) 95%, transparent)", tokens), glass);
      expect(ratio(words, glass)).toBeGreaterThanOrEqual(4.5);
    });

    it("draws the contract button's words on its own colour at 4.5:1, and its ring on every ground at 3:1", () => {
      expect(on("--app-contract-fg", ground("--app-contract-bg"))).toBeGreaterThanOrEqual(4.5);
      for (const g of GROUNDS) expect(on("--app-contract-ring", ground(g)), g).toBeGreaterThanOrEqual(3);
    });

    it("keeps the contract button's colours out of every skin token's reach", () => {
      // Each resolves through the app's own tokens only: never a token a skin may set.
      const SKIN = new Set(["--accent", "--accent-fg", "--focus-ring", "--bg", "--surface", "--surface-2", "--surface-3", "--fg", "--border-control"]);
      for (const name of ["--app-contract-bg", "--app-contract-fg", "--app-contract-edge", "--app-contract-ring", "--app-contract-radius"]) {
        const refs = [...(tokens.get(name) ?? "").matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]!);
        expect(refs.filter((r) => SKIN.has(r)), name).toEqual([]);
      }
    });

    it("writes the colours a skin may set as #rrggbb where they are new to the set", () => {
      for (const t of ["--border-control", "--accent-2", "--accent-2-fg", "--scrim-fg"]) expect(tokens.get(t), t).toMatch(/^#[0-9a-f]{6}$/);
    });

    it("leaves the accent where the kit's hold would leave an owner's", () => {
      const kit = asKit(theme);
      const held = holdAccent(kit["--accent"]!, theme, [kit["--accent-fg"]!], ["--surface", "--bg", "--surface-2", "--surface-3"].map((g) => kit[g]!));
      expect(held).toBe(kit["--accent"]);
    });
  });
}

describe("the skin kit's own checks", () => {
  it("find no pair under AA in Press, but the derived chip Press does not draw", () => {
    const tokens: ResolvedTokens = { light: asKit("light"), dark: asKit("dark") };
    const failures = aaFailures(tokens).filter((p) => !/-soft$/.test(p.on));
    expect(failures.map((p) => `${p.theme} ${p.fg} on ${p.on} ${p.ratio.toFixed(2)}`)).toEqual([]);
  });

  it("hold an owner's accent over Press's own colours, as this file sets them", () => {
    for (const theme of ["light", "dark"] as const) {
      const kit = asKit(theme);
      for (const [name, value] of Object.entries(PRESS_LOOK.tokens[theme])) expect(value, `${theme} ${name}`).toBe(kit[name]);
      expect(PRESS_LOOK.accent[theme], `${theme} accent`).toBe(kit["--accent"]);
    }
  });

  it("take the app's own faces as literal family lists", () => {
    const light = tokensFor("light");
    expect(appFaceProblem(light.get("--app-font-text"))).toBeNull();
    expect(appFaceProblem(light.get("--app-font-mono"))).toBeNull();
  });
});

describe("the O1 fixes", () => {
  // The default look's AA failures, ruled fixed in A1 (comp map O1): each value as it was and as it is.
  const light = tokensFor("light");
  it("darkens the light accent from #db2777, which read 4.08:1 on --surface-3 and 3.5:1 on its tint", () => {
    expect(light.get("--accent-light")).toBe("#ba2165");
  });
  it("puts a tile's chips on 36% glass (32% left a size at 4.27:1 on ochre) and a refused file's name on 55% (2.69:1)", () => {
    expect(light.get("--mp-tile-glass")).toBe("color-mix(in srgb, var(--mp-tile-shade) 36%, transparent)");
    expect(light.get("--mp-refused-glass")).toBe("color-mix(in srgb, var(--mp-tile-shade) 55%, transparent)");
  });
  it("draws a control's edge in #84848f (light) and #8b8b96 (dark), not --border-strong's 1.3:1", () => {
    expect(light.get("--border-control")).toBe("#84848f");
    expect(tokensFor("dark").get("--border-control")).toBe("#8b8b96");
  });
});

describe("the dark theme", () => {
  it("gives the same values for the device's preference as for the shopper's choice", () => {
    const media = blocks(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)\s*\{([^}]*)\}/g);
    const chosen = blocks(/:root\[data-theme="dark"\]\s*\{([^}]*)\}/g);
    expect(Object.fromEntries(media)).toEqual(Object.fromEntries(chosen));
  });
});

describe("the shared names", () => {
  const light = tokensFor("light");
  it("defines every name the kit's token set lists", () => {
    const names = [
      ...["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent", "--accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info"],
      ...["--shadow-color", "--shadow", "--shadow-md", "--shadow-lg", "--radius-card", "--radius-control", "--radius-chip", "--radius-pill", "--font-display", "--font-heading", "--font-text", "--font-mono", "--scrim-photo", "--scrim-fg"],
      ...["--text-2xs", "--text-xs", "--text-sm", "--text-md", "--text-base", "--text-lg", "--text-xl", "--text-2xl", "--text-3xl", "--text-4xl"],
      ...["--weight-normal", "--weight-medium", "--weight-semibold", "--weight-bold", "--weight-heavy", "--app-font-text", "--app-font-mono"],
    ];
    expect(names.filter((n) => !light.has(n))).toEqual([]);
  });

  it("keeps the type scale rising and the radii in the kit's grammar", () => {
    const px = (n: string) => Number(/^(\d+(?:\.\d+)?)px$/.exec(light.get(n)!)?.[1]);
    const scale = ["--text-2xs", "--text-xs", "--text-sm", "--text-md", "--text-base", "--text-lg", "--text-xl", "--text-2xl", "--text-3xl", "--text-4xl"].map(px);
    expect(scale.every((v, i) => i === 0 || v > scale[i - 1]!)).toBe(true);
    for (const r of ["--radius-card", "--radius-control", "--radius-chip", "--radius-pill"]) expect(light.get(r), r).toMatch(/^(\d{1,2}px|999px)$/);
  });
});
