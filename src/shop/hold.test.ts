/**
 * THE OWNER'S THEME IS HELD TO AA OVER EVERY SKIN, IN BOTH THEMES, WHATEVER IS TYPED.
 *
 * The works' Skin pane takes any six hex digits for the accent, the second
 * accent, the page background and the surface, in light and dark. The shop
 * never draws what was typed: `brand.ts` holds each colour over the worn skin
 * (Press, Poster, Editorial, Letterpress, or a works' own package over one),
 * with the skin kit's `holdOwnerTheme`. Held here, for every skin, in both
 * themes, over colours chosen to break a careless hold (white, black, a pale
 * yellow, a neon, a mid grey, the skin's own colours swapped between themes):
 *
 *   - every text token reads at 4.5:1 and a control's edge at 3:1 on every ground;
 *   - the accent reads as words on every ground and on its own soft fill, and
 *     its own words read on it;
 *   - THE CONTRACT BUTTON ("Order and pay"): its words, the shop's own and no
 *     skin's (white in light, near-black in dark), read on the held accent at
 *     4.5:1, and its ring (the accent) shows at 3:1 on every ground: CD32, read
 *     as "its colour follows the worn skin's accent";
 *   - the second accent's words read on it;
 *   - a colour that is already readable is kept exactly as typed;
 *   - only a skin's own faces (and Manrope and the device's three) are taken, a
 *     heading-only face never as text, and the corners are the kit's;
 *   - nothing typed reaches the page's CSS;
 *   - over a works' own package the colours are held to the package's tokens.
 */
import { AA_EDGE, AA_TEXT, contrast, HOLD_EDGES, HOLD_TEXTS, mix, SHAPE_RADII, type OwnerTheme } from "@adminiumjs/skin-kit";
import { describe, expect, it } from "vitest";

import { brandCss, CONTRACT_FG, holdTheme, packageLook } from "./brand.ts";
import { FACE_CATALOGUE, LOOKS, SKIN_IDS } from "./skins/looks.ts";
import { ownerThemeOf } from "./theme.ts";

const THEMES = ["light", "dark"] as const;
const GROUNDS = ["--bg", "--surface", "--surface-2", "--surface-3"] as const;

/** Owners chosen to break a hold: each colour pushed to where text stops reading. */
const OWNERS: Record<string, OwnerTheme> = {
  "nothing set": {},
  "white everywhere": { accent: "#ffffff", accentDark: "#ffffff", accent2: "#ffffff", accent2Dark: "#ffffff", bg: "#ffffff", bgDark: "#ffffff", surface: "#ffffff", surfaceDark: "#ffffff" },
  "black everywhere": { accent: "#000000", accentDark: "#000000", accent2: "#000000", accent2Dark: "#000000", bg: "#000000", bgDark: "#000000", surface: "#000000", surfaceDark: "#000000" },
  "a pale yellow accent": { accent: "#ffe066", accent2: "#fff3b0" },
  "a neon accent, dark left empty": { accent: "#39ff14" },
  "mid grey everything": { accent: "#7a7a7a", accentDark: "#7a7a7a", accent2: "#808080", bg: "#8a8a8a", bgDark: "#6f6f6f", surface: "#999999", surfaceDark: "#5c5c5c" },
  "the light grounds typed for dark": { bgDark: "#f6f6f8", surfaceDark: "#ffffff", accentDark: "#ba2165" },
  "the dark grounds typed for light": { bg: "#0a0a0d", surface: "#141419", accent: "#f9a8d4" },
  "a deep navy brand": { accent: "#0b1f4b", accentDark: "#0b1f4b", accent2: "#ff6a3d", bg: "#eef3f6", surface: "#ffffff" },
};

describe.each(SKIN_IDS)("the owner's theme over %s", (skin) => {
  const look = LOOKS[skin];

  for (const [name, owner] of Object.entries(OWNERS)) {
    for (const theme of THEMES) {
      it(`holds ${name}, ${theme}`, () => {
        const held = holdTheme(look, owner);
        const t = held.tokens[theme];
        const accent = t["--accent"];
        const fail: string[] = [];
        const need = (what: string, ratio: number, floor: number) => {
          if (ratio < floor) fail.push(`${what} ${ratio.toFixed(2)} < ${String(floor)}`);
        };
        for (const g of GROUNDS) {
          for (const text of HOLD_TEXTS) need(`${text} on ${g}`, contrast(t[text]!, t[g]!), AA_TEXT);
          for (const edge of HOLD_EDGES) need(`${edge} on ${g}`, contrast(t[edge]!, t[g]!), AA_EDGE);
          need(`--accent on ${g}`, contrast(accent, t[g]!), AA_TEXT);
          // The contract button's ring is the accent: it shows on every ground.
          need(`the contract button's ring on ${g}`, contrast(accent, t[g]!), AA_EDGE);
        }
        // The accent on its own soft fill over the surface, as the contract derives it (`derived`, `aaPairs`).
        need(`--accent on its ${String(look.soft[theme] * 100)}% fill`, contrast(accent, mix(accent, t["--surface"]!, look.soft[theme] * 100)), AA_TEXT);
        need("--accent-fg on --accent", contrast(t["--accent-fg"]!, accent), AA_TEXT);
        need("the contract button's own words on it", contrast(CONTRACT_FG[theme], accent), AA_TEXT);
        need("--accent-2-fg on --accent-2", contrast(t["--accent-2-fg"]!, t["--accent-2"]!), AA_TEXT);
        expect(fail).toEqual([]);
      });
    }
  }

  it("keeps a colour that already reads exactly as typed, and leaves the skin's own where nothing is", () => {
    const own = holdTheme(look, {});
    expect(own.accentPair).toBeNull();
    expect(own.vars).toEqual({ light: {}, dark: {} });
    expect(own.common).toEqual({});
    // Colours that already read, typed: nothing moves (a deep ink accent in light, a pale one in dark, the skin's own grounds).
    const typed = holdTheme(look, { accent: "#1a2a55", accentDark: "#e4e9f7", bg: look.tokens.light["--bg"], bgDark: look.tokens.dark["--bg"] });
    expect(typed.tokens.light["--accent"]).toBe("#1a2a55");
    expect(typed.tokens.dark["--accent"]).toBe("#e4e9f7");
    expect(typed.tokens.light["--bg"]).toBe(look.tokens.light["--bg"]);
    expect(typed.tokens.dark["--bg"]).toBe(look.tokens.dark["--bg"]);
  });

  it("takes only the skin's own faces, Manrope and the device's three, and never a heading-only face as text", () => {
    for (const face of Object.keys(FACE_CATALOGUE)) {
      const held = holdTheme(look, { headingFace: face, textFace: face });
      expect(held.faces.heading, `${face} as a heading`).toBe(look.faces.heading.includes(face as never) ? face : null);
      const asText = look.faces.text.includes(face as never) && FACE_CATALOGUE[face]!.script !== true;
      expect(held.faces.text, `${face} as text`).toBe(asText ? face : null);
      if (held.faces.heading !== null) expect(held.common["--font-heading"]).toBe(FACE_CATALOGUE[face]!.stack);
    }
    expect(holdTheme(look, { textFace: "zilla-slab" }).faces.text).toBeNull();
  });

  it("sets the corners as the kit's radius tokens", () => {
    for (const shape of ["square", "soft", "round"] as const) expect(holdTheme(look, { shape }).common).toEqual(SHAPE_RADII[shape]);
    expect(holdTheme(look, { shape: "blob" }).common).toEqual({});
  });
});

describe("the theme on the page", () => {
  it("writes only values the hold worked out, never what was typed", () => {
    const typed = { accent: "red; } body { display: none", accent_dark: "url(https://x.example)", page_bg: "#ffffff;--x:1", surface_bg: "expression(alert(1))", heading_face: "Comic Sans", text_face: "</style><script>", shape: "round; color: red" };
    const css = brandCss(ownerThemeOf(typed), LOOKS.press);
    expect(css).toBeNull();
    const held = brandCss(ownerThemeOf({ accent: "#ffcc00", page_bg: "#fffdf0", heading_face: "fraunces", shape: "round" }), LOOKS.editorial)!;
    const values = [...held.matchAll(/--[\w-]+:\s*([^;]+);/g)].map((m) => m[1]!.trim());
    expect(values.length).toBeGreaterThan(5);
    for (const value of values) expect(value).toMatch(/^(#[0-9a-f]{6}|\d+px|"[A-Za-z ]+"(, "?[A-Za-z -]+"?)*)$/);
    expect(held).toContain('--font-heading: "Fraunces"');
    expect(held).toContain("--radius-card: 24px");
  });

  it("writes the dark theme's colours only on the dark theme, and the light one's only on the light", () => {
    const css = brandCss({ bg: "#fff3e0", bgDark: "#101820" }, LOOKS.poster)!;
    expect(css).toMatch(/:root:root:root:root\[data-theme="light"\] \{ [^}]*--bg: #fff3e0/);
    expect(css).toMatch(/:root:root:root:root\[data-theme="dark"\] \{ [^}]*--bg: #101820/);
    expect(css).toMatch(/@media \(prefers-color-scheme: dark\) \{ :root:root:root:root:not\(\[data-theme\]\) \{ [^}]*--bg: #101820/);
  });
});

describe("over a works' own skin package", () => {
  /** A package's tokens as the kit applied them: a dark green accent and its own grounds, one token left out. */
  const pkg = {
    light: { "--accent": "#0b4f6c", "--accent-fg": "#ffffff", "--bg": "#eef3f6", "--surface": "#ffffff", "--fg": "#0d1b2a" },
    dark: { "--accent": "#7cc4e4", "--accent-fg": "#0c141b", "--bg": "#0c141b", "--surface": "#121c25", "--fg": "#eef3f6" },
  };

  it("holds the owner's colours to the package's tokens, and keeps the package's faces", () => {
    for (const skin of SKIN_IDS) {
      const look = packageLook(LOOKS[skin], pkg as never);
      expect(look.tokens.light["--bg"]).toBe("#eef3f6");
      expect(look.accent).toEqual({ light: "#0b4f6c", dark: "#7cc4e4" });
      // A token the package leaves out is the built-in skin's.
      expect(look.tokens.light["--surface-3"]).toBe(LOOKS[skin].tokens.light["--surface-3"]);
      const held = holdTheme(look, { accent: "#ffe066", surface: "#000000", headingFace: "manrope" }, { packageWorn: true });
      for (const theme of THEMES) {
        const t = held.tokens[theme];
        for (const g of GROUNDS) {
          expect(contrast(t["--fg"]!, t[g]!), `${skin} ${theme} --fg on ${g}`).toBeGreaterThanOrEqual(AA_TEXT);
          expect(contrast(t["--accent"], t[g]!), `${skin} ${theme} --accent on ${g}`).toBeGreaterThanOrEqual(AA_TEXT);
        }
        expect(contrast(CONTRACT_FG[theme], t["--accent"]), `${skin} ${theme} the contract button`).toBeGreaterThanOrEqual(AA_TEXT);
      }
      expect(held.faces).toEqual({ heading: null, text: null });
    }
  });
});
