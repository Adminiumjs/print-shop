/**
 * EVERY COLOUR PAIR A SKIN IS HELD TO, MEASURED ON EDITORIAL'S OWN TOKENS.
 *
 * Editorial's tokens are scoped to the skin (`tokens.css` beside this file),
 * over Press's (`src/styles/tokens.css`): what Editorial leaves alone is
 * Press's. So the table measured is the cascade a shopper gets, light and
 * dark: Maker Shop's Editorial cases (its `looks/editorial/tokens.test.ts`, the
 * same values), the kit's own pairs and Print Shop's (`src/testing/skin-measure.ts`
 * `tokenSuite`), and Editorial's own below.
 */
import { describe, expect, it } from "vitest";

import { measure, tokenSuite } from "../../../testing/skin-measure.ts";
import { EDITORIAL_LOOK } from "./index.tsx";

tokenSuite({
  id: "editorial",
  name: "Editorial",
  look: EDITORIAL_LOOK,
  palette: {
    light: { "--bg": "#f4f0e8", "--accent": "#8a1d14", "--accent-2": "#1f3a5f", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc" },
    dark: { "--bg": "#12110e", "--accent": "#f2a091", "--accent-2": "#a9c2e3" },
  },
  faces: { display: '"Fraunces", "Markazi Text", ', heading: '"Fraunces", "Markazi Text", ', text: '"Libre Franklin", "Markazi Text", ' },
  licences: ["OFL-Fraunces.txt", "OFL-LibreFranklin.txt", "OFL-MarkaziText.txt"],
  arabic: "Markazi Text",
  // Rules, not boxes: a hairline under a card, one soft drop under an overlay.
  shadows: /^0 (1px 0|18px 40px -24px) /,
});

describe("Editorial's shape", () => {
  it("keeps its corners square: the comp's 2 px everywhere", () => {
    const light = measure("editorial", "light").tokens;
    for (const r of ["--radius-card", "--radius-control", "--radius-chip", "--radius-pill"]) expect(light.get(r), r).toBe("2px");
  });
});
