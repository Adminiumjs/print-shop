/**
 * THE CUSTOMER SHEETS READ THEIR SHAPE, TYPE AND COLOUR FROM TOKENS.
 *
 * The shop's look is on the shared token set, so a skin, and later the
 * owner's theme, can move it by setting tokens: every radius, type size,
 * weight, face and colour in the shop's own sheets reads one. A literal typed
 * into a sheet is a part of the look no token reaches, and the next skin would
 * draw beside it. This fails on one.
 *
 * Allowed without a token: `0`, `50%` (a circle), `inherit`, `transparent`
 * and `currentColor`; a size or a radius within 3px of a step, written as that
 * step and its offset (`calc(var(--text-2xs) - 1.5px)`,
 * `calc(var(--radius-chip) + 2px)`): Press's sheets set sizes and corners
 * between and beyond the steps, and each is kept to the pixel it always was
 * while it still follows a scale a skin sets. `tokens.css` is where the values
 * live, so it is not scanned.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
/** The built-in skins' own sheets (`src/shop/skins/<id>/<id>.css`); their `tokens.css`, where their values live, is not scanned. */
const SKIN_SHEETS = readdirSync(join(ROOT, "src/shop/skins"), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => `src/shop/skins/${d.name}/${d.name}.css`);
const SHEETS = [...readdirSync(join(ROOT, "src/shop")).filter((f) => f.endsWith(".css")).map((f) => `src/shop/${f}`), "src/styles/base.css", ...SKIN_SHEETS];

interface Allowed {
  file: string;
  prop: string;
  value: string;
  why: string;
}

/** Every literal the sheets may keep, each with why. Never widen one to let a new value through. */
const ALLOWED: Allowed[] = [
  {
    file: "src/shop/shop.css",
    prop: "font-size",
    value: "calc(var(--text-2xl) + 4px)",
    why: "the screens' page heading (`.mp-h1`) at 28 px, halfway between two steps of the scale; written on the lower one so a skin's scale still moves it",
  },
  // The built-in skins' display sizes, beyond the scale's last step (44 px), as their comps draw them: each from the
  // scale's top step on a phone to the comp's size at 1280, never under it.
  { file: "src/shop/skins/poster/poster.css", prop: "font-size", value: "clamp(var(--text-4xl), 6.25vw, 80px)", why: "Poster's hero headline, 44 px on a phone to 80 px wide (comp: 80/44)" },
  { file: "src/shop/skins/poster/poster.css", prop: "font-size", value: "clamp(56px, 13vw, 168px)", why: "Poster's footer: the works' name set huge across the foot, decoration (`aria-hidden`)" },
  { file: "src/shop/skins/editorial/editorial.css", prop: "font-size", value: "clamp(calc(var(--text-4xl) - 4px), 5vw, 64px)", why: "Editorial's hero headline, 40 px on a phone to 64 px wide (comp: 64/40)" },
  { file: "src/shop/skins/letterpress/letterpress.css", prop: "font-size", value: "clamp(calc(var(--text-4xl) - 2px), 5.625vw, 72px)", why: "Letterpress's hero headline, 42 px on a phone to 72 px wide (comp: 72/42)" },
];

const TOKEN = {
  radius: /^var\(--radius-(card|control|chip|pill)\)$/,
  size: /^var\(--text-(2xs|xs|sm|md|base|lg|xl|2xl|3xl|4xl)\)$/,
  weight: /^var\(--weight-(normal|medium|semibold|bold|heavy)\)$/,
  face: /^var\(--(font-display|font-heading|font-text|font-mono|app-font-text|app-font-mono)\)$/,
};
const FREE = new Set(["0", "50%", "inherit"]);
/** A size at most 3px off a step of the scale. */
const SIZE_OFFSET = /^calc\(var\(--text-(2xs|xs|sm|md|base|lg|xl|2xl|3xl|4xl)\) [+-] (0\.5|1|1\.5|2|2\.5|3)px\)$/;
/** A corner at most 3px off a radius step (never off the pill). */
const RADIUS_OFFSET = /^calc\(var\(--radius-(card|control|chip)\) [+-] [123]px\)$/;

/** A colour written out: a hex, a colour function, or a colour's name. */
const NAMED =
  "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen".split(" ");
const COLOUR = new RegExp(`#[0-9a-f]{3,8}\\b|\\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\\(|(^|[\\s,(])(${NAMED.join("|")})(?=$|[\\s,);])`, "i");

interface Declaration {
  file: string;
  selector: string;
  prop: string;
  value: string;
}

/** Every declaration in a sheet, comments out, `@font-face` blocks skipped (their weights and families describe a file). */
function declarations(file: string): Declaration[] {
  const css = readFileSync(join(ROOT, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const out: Declaration[] = [];
  for (const block of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = block[1]!.trim().split("\n").at(-1)!.trim();
    if (selector.startsWith("@font-face")) continue;
    for (const d of block[2]!.matchAll(/([\w-]+)\s*:\s*([^;]+?)\s*(?:!important)?\s*(?:;|$)/g)) out.push({ file, selector, prop: d[1]!, value: d[2]!.replace(/\s+/g, " ").trim() });
  }
  return out;
}

const allowed = (d: Declaration) => ALLOWED.some((a) => (a.file === "*" || a.file === d.file) && a.prop === d.prop && a.value === d.value);

/** What is wrong with a declaration, or null when it reads its token. */
function problem(d: Declaration): string | null {
  if (allowed(d)) return null;
  const { prop, value } = d;
  if (prop === "border-radius") return value.split(/ (?![^(]*\))/).every((v) => FREE.has(v) || TOKEN.radius.test(v) || RADIUS_OFFSET.test(v)) ? null : "a radius not on --radius-*";
  if (prop.endsWith("radius")) return "a radius longhand: write border-radius on --radius-*";
  if (prop === "font-size") return FREE.has(value) || TOKEN.size.test(value) || SIZE_OFFSET.test(value) ? null : "a size not on --text-*";
  if (prop === "font-weight") return FREE.has(value) || TOKEN.weight.test(value) ? null : "a weight not on --weight-*";
  if (prop === "font-family") return FREE.has(value) || TOKEN.face.test(value) ? null : "a face not on --font-* or --app-font-*";
  if (prop === "font") return value === "inherit" ? null : "the font shorthand: set its parts on tokens";
  if (COLOUR.test(value)) return "a colour not on a token";
  return null;
}

describe("the customer sheets", () => {
  it("are all scanned", () => {
    expect(SHEETS).toEqual(
      expect.arrayContaining(["src/shop/shop.css", "src/shop/after.css", "src/shop/legal.css", "src/shop/customiser-look.css", "src/styles/base.css", "src/shop/skins/poster/poster.css", "src/shop/skins/editorial/editorial.css", "src/shop/skins/letterpress/letterpress.css"]),
    );
  });

  for (const file of SHEETS) {
    it(`${file} reads every radius, size, weight, face and colour from a token`, () => {
      const found = declarations(file)
        .map((d) => ({ d, why: problem(d) }))
        .filter((x) => x.why !== null)
        .map(({ d, why }) => `${d.selector} { ${d.prop}: ${d.value} } — ${why}`);
      expect(found).toEqual([]);
    });
  }

  it("uses every allowed literal at least once, so a stale entry is deleted", () => {
    const all = SHEETS.flatMap(declarations);
    const unused = ALLOWED.filter((a) => !all.some((d) => (a.file === "*" || a.file === d.file) && a.prop === d.prop && a.value === d.value));
    expect(unused).toEqual([]);
  });

  it("draws the made-to-design line and the contract buttons in the app's own text face, which no skin token reaches", () => {
    const legal = declarations("src/shop/legal.css");
    for (const selector of [".lg-locked", ".lg-contract"]) {
      expect(legal.find((d) => d.selector === selector && d.prop === "font-family")?.value, selector).toBe("var(--app-font-text)");
    }
  });
});

describe("the guard itself", () => {
  const check = (prop: string, value: string) => problem({ file: "src/shop/x.css", selector: ".x", prop, value });
  it("catches each kind of literal", () => {
    expect(check("border-radius", "12px")).not.toBeNull();
    expect(check("border-radius", "var(--radius-card) 4px")).not.toBeNull();
    expect(check("border-radius", "calc(var(--radius-pill) - 1px)")).not.toBeNull();
    expect(check("border-radius", "calc(var(--radius-chip) + 4px)")).not.toBeNull();
    expect(check("border-top-left-radius", "var(--radius-card)")).not.toBeNull();
    expect(check("font-size", "13.5px")).not.toBeNull();
    expect(check("font-size", "clamp(18px, 2vw, var(--text-xl))")).not.toBeNull();
    expect(check("font-size", "calc(var(--text-xl) + 4px)")).not.toBeNull();
    expect(check("font-size", "calc(var(--radius-card) + 1px)")).not.toBeNull();
    expect(check("font-weight", "700")).not.toBeNull();
    expect(check("font-family", "Manrope, sans-serif")).not.toBeNull();
    expect(check("font-family", "var(--font-sans)")).not.toBeNull();
    expect(check("font", "600 13px Manrope")).not.toBeNull();
    expect(check("color", "#fff")).not.toBeNull();
    expect(check("background", "linear-gradient(white, var(--bg))")).not.toBeNull();
    expect(check("box-shadow", "0 1px 2px rgba(0, 0, 0, 0.4)")).not.toBeNull();
    expect(check("--tint", "#8b9096")).not.toBeNull();
  });
  it("lets the tokens and the free values through", () => {
    expect(check("border-radius", "var(--radius-card) var(--radius-card) 0 0")).toBeNull();
    expect(check("border-radius", "calc(var(--radius-chip) - 1px)")).toBeNull();
    expect(check("border-radius", "calc(var(--radius-card) - 2px) calc(var(--radius-card) - 2px) 0 0")).toBeNull();
    expect(check("border-radius", "50%")).toBeNull();
    expect(check("font-weight", "var(--weight-heavy)")).toBeNull();
    expect(check("font-family", "var(--app-font-mono)")).toBeNull();
    expect(check("font-size", "calc(var(--text-2xs) - 1.5px)")).toBeNull();
    expect(check("color", "color-mix(in srgb, var(--mp-on-tile) 80%, transparent)")).toBeNull();
    expect(check("border", "1px solid transparent")).toBeNull();
    expect(check("white-space", "nowrap")).toBeNull();
  });
});
