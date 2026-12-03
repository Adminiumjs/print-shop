/**
 * EVERY COLOUR PAIR A SKIN IS HELD TO, MEASURED ON POSTER'S OWN TOKENS.
 *
 * Poster is a built-in skin: its sheet sets the shared tokens over Press's
 * while the shop wears it. So the tokens a page in Poster reads are Press's
 * (`src/styles/tokens.css`) with Poster's blocks on top, as the cascade
 * resolves them, and that is what is measured, in both themes, at the WCAG
 * 2.2 thresholds: Maker Shop's Poster cases (its `looks/poster/tokens.test.ts`,
 * the same values), the kit's own pairs and Print Shop's (`src/testing/skin-measure.ts`
 * `tokenSuite`), and Poster's own below.
 */
import { describe, expect, it } from "vitest";

import { skinBlocks, tokenSuite, tokensFor } from "../../../testing/skin-measure.ts";
import { POSTER_LOOK } from "./index.tsx";

tokenSuite({
  id: "poster",
  name: "Poster",
  look: POSTER_LOOK,
  palette: {
    light: { "--bg": "#fff8e6", "--accent": "#1c3dd1", "--accent-2": "#ff6a3d", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc" },
    dark: { "--bg": "#0e0e11", "--accent": "#93a8ff", "--accent-2": "#ff8c66" },
  },
  faces: { display: '"Bricolage Grotesque", "Changa", ', heading: '"Bricolage Grotesque", "Changa", ', text: '"DM Sans", "Changa", ' },
  licences: ["OFL-BricolageGrotesque.txt", "OFL-DMSans.txt", "OFL-Changa.txt"],
  arabic: "Changa",
  // Hard offset shadows, no blur: printed, not lit.
  shadows: /^\d+px \d+px 0 var\(--shadow-color\)$/,
});

describe("Poster right to left", () => {
  it("mirrors every hard shadow, still drawn in the shadow colour", () => {
    const rtl = new Map(skinBlocks("poster").rtl.flatMap((m) => [...m]));
    const light = tokensFor("poster", "light");
    for (const s of ["--shadow", "--shadow-md", "--shadow-lg"]) expect(rtl.get(s), s).toBe(`-${light.get(s)!}`);
  });
});
