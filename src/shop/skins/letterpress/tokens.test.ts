/**
 * EVERY COLOUR PAIR A SKIN IS HELD TO, MEASURED ON LETTERPRESS'S OWN TOKENS.
 *
 * Letterpress is Print Shop's own skin; its values are the comp's (its
 * `[data-skin=letterpress]` block and its Tokens screen, where 90 allowed
 * pairs read at AA in both themes). Measured here on the cascade a shopper
 * gets (Press's tokens, Letterpress's over them), light and dark: the
 * family's cases, the kit's own pairs and Print Shop's (`src/testing/skin-measure.ts`
 * `tokenSuite`), and Letterpress's own below.
 */
import { describe, expect, it } from "vitest";

import { measure, tokenSuite } from "../../../testing/skin-measure.ts";
import { LETTERPRESS_LOOK } from "./index.tsx";

tokenSuite({
  id: "letterpress",
  name: "Letterpress",
  look: LETTERPRESS_LOOK,
  palette: {
    light: { "--bg": "#f2ead8", "--surface": "#f9f4e8", "--accent": "#ab301a", "--accent-2": "#0091c8", "--fg": "#1d1a16", "--pos": "#2c6a37", "--warn": "#844a00", "--danger": "#a3261d", "--info": "#1f5590" },
    dark: { "--bg": "#16130f", "--accent": "#ff8a68", "--accent-2": "#5cc6ee", "--fg": "#f1e8d6" },
  },
  faces: { display: '"Zilla Slab", "IBM Plex Sans Arabic", ', heading: '"Zilla Slab", "IBM Plex Sans Arabic", ', text: '"IBM Plex Sans", "IBM Plex Sans Arabic", ' },
  licences: ["OFL-ZillaSlab.txt", "OFL-IBMPlexSans.txt", "OFL-IBMPlexSansArabic.txt"],
  arabic: "IBM Plex Sans Arabic",
  // Pressed in, never dropped: every shadow an inset impression.
  shadows: /^inset 0 /,
});

describe("Letterpress's paper and corners", () => {
  it("never lays white paper: every ground is warm", () => {
    for (const theme of ["light", "dark"] as const) {
      const { hex } = measure("letterpress", theme);
      for (const g of ["--bg", "--surface", "--surface-2", "--surface-3"]) expect(hex[g], `${theme} ${g}`).not.toBe("#ffffff");
    }
  });

  it("keeps its hand-set corners: two pixels, three on a control, four on a pill", () => {
    const light = measure("letterpress", "light").tokens;
    expect(["--radius-card", "--radius-control", "--radius-chip", "--radius-pill"].map((r) => light.get(r))).toEqual(["2px", "3px", "2px", "4px"]);
  });
});
