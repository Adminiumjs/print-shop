/**
 * THE BUILT-IN SKINS: which one the shop wears, what each draws, and what
 * none of them may reach.
 *
 *   - the works' choice, Press when it chose none or something unknown; the
 *     demo's `?skin=` only in the demo build;
 *   - Press keeps its id and draws every slot itself (N5, CD41); each other
 *     skin draws every slot of its own;
 *   - every rule a skin's sheet has is scoped to the skin; it sets no token
 *     outside its `tokens.css`;
 *   - no skin rule names the contract buttons, the legal band, the
 *     made-to-design line, the guarantee box, the model form or the figures
 *     above the order button (CD32–34, CD40), and none sets a face on a figure
 *     (the shop's mono, CD33);
 *   - every skin styles the legal pages' parts (headings, lists, links, "On
 *     this page", LW);
 *   - the settings offer exactly these skins, Press first.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { TABLES } from "../../manifest/tables.ts";
import { DEMO } from "../../surface.ts";
import { SLOT_IDS } from "../skin/props.ts";
import { isSkinId, SKIN_IDS, skinFor, skinOf } from "./index.ts";

const BUILT = ["poster", "editorial", "letterpress"] as const;
const PREFIX: Record<(typeof BUILT)[number], string> = { poster: "po-", editorial: "ed-", letterpress: "lp-" };
const css = (id: string) => readFileSync(join(process.cwd(), `src/shop/skins/${id}/${id}.css`), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** A rule's head: what stands before its `{`, an `@import` before it set aside. */
const headOf = (raw: string) => raw.slice(raw.lastIndexOf(";") + 1).trim();

/** Every rule's selectors in a sheet, `@font-face` and `@import` aside, each selector of a list apart (a list may run over lines). */
function selectors(id: string): string[] {
  const out: string[] = [];
  for (const m of css(id).matchAll(/([^{}]+)\{[^{}]*\}/g)) {
    const head = headOf(m[1]!);
    if (head.startsWith("@") || head === "") continue;
    for (const one of head.split(/,(?![^(]*\))/)) out.push(one.trim().replace(/\s+/g, " "));
  }
  return out;
}

/** Every declaration with its selector, `@font-face` blocks aside. */
function declarations(id: string): { selector: string; prop: string; value: string }[] {
  const out: { selector: string; prop: string; value: string }[] = [];
  for (const m of css(id).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const head = headOf(m[1]!);
    if (head.startsWith("@")) continue;
    for (const d of m[2]!.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)) for (const one of head.split(/,(?![^(]*\))/)) out.push({ selector: one.trim(), prop: d[1]!, value: d[2]!.trim() });
  }
  return out;
}

describe("the skin the shop wears", () => {
  it("is the works' choice, or Press", () => {
    expect(skinOf("letterpress", "")).toBe("letterpress");
    expect(skinOf("poster", "")).toBe("poster");
    expect(skinOf(null, "")).toBe("press");
    expect(skinOf("soft", "")).toBe("press");
    expect(skinOf(42, "")).toBe("press");
  });

  it("takes the address's skin only in the demo, and only one the shop has", () => {
    expect(skinOf("poster", "?skin=editorial")).toBe(DEMO ? "editorial" : "poster");
    expect(skinOf("poster", "?skin=off")).toBe("poster");
    expect(skinOf(null, "?skin=arch")).toBe("press");
  });

  it("knows its ids, Press first", () => {
    expect(SKIN_IDS).toEqual(["press", "poster", "editorial", "letterpress"]);
    expect(isSkinId("letterpress")).toBe(true);
    expect(isSkinId("look")).toBe(false);
  });
});

describe("what each skin draws", () => {
  it("leaves Press's own drawings and sheets as they are", () => {
    expect(skinFor("press").drawings).toEqual({});
    expect(skinFor("press").sheet).toBeUndefined();
  });

  for (const id of BUILT) {
    it(`${id} draws every slot, with a sheet of its own`, () => {
      expect(Object.keys(skinFor(id).drawings).sort()).toEqual([...SLOT_IDS].sort());
      expect(skinFor(id).sheet).toBeTypeOf("function");
    });
  }
});

describe("the skins' sheets", () => {
  for (const id of BUILT) {
    const all = selectors(id);

    it(`${id}: scopes every rule to the skin`, () => {
      expect(all.length).toBeGreaterThan(80);
      const scoped = new RegExp(`^:root(\\[dir="rtl"\\])?\\[data-skin="${id}"\\] `);
      expect(all.filter((s) => !scoped.test(s))).toEqual([]);
    });

    it(`${id}: never touches the contract buttons, the legal band, the made-to-design line, the guarantee box or the model form`, () => {
      const locked = /lg-contract|kit-contract|data-kit-contract|lg-band|data-kit-band|lg-locked|lg-made|lg-guarantee|lg-form|lg-points|lg-total-above|lg-wd/;
      // A rule may say it leaves one out (`:not(.lg-contract)`); it may never name one.
      expect(all.filter((s) => locked.test(s.replace(/:not\([^)]*\)/g, "")))).toEqual([]);
      // A rule on the shop's buttons leaves the contract button out.
      expect(all.filter((s) => /\.mp-button(?![\w-])/.test(s) && !s.includes(":not(.lg-contract)"))).toEqual([]);
    });

    it(`${id}: draws a face only from the skin's own tokens, and never on a figure`, () => {
      const faces = declarations(id).filter((d) => d.prop === "font-family");
      expect(faces.filter((d) => !/^var\(--font-(display|heading|text)\)$|^var\(--app-font-mono\)$/.test(d.value)).map((d) => `${d.selector} ${d.value}`)).toEqual([]);
      expect(faces.filter((d) => /mp-mono|sk-from-figure|-price|mp-count|mp-total/.test(d.selector)).map((d) => d.selector)).toEqual([]);
    });

    it(`${id}: sets no token outside its tokens.css`, () => {
      expect(css(id).replace(/@font-face\s*\{[^}]*\}/g, "")).not.toMatch(/(^|[\s;{])--[\w-]+\s*:/);
    });

    it(`${id}: styles the legal pages' parts and its own slots`, () => {
      for (const part of [".lg-text h2", ".lg-text h3", ".lg-text li::marker", ".lg-text a", ".lg-toc"]) expect(all.some((s) => s.endsWith(part)), part).toBe(true);
      expect(all.filter((s) => s.includes(`.${PREFIX[id]}`)).length).toBeGreaterThan(40);
    });
  }
});

describe("the settings' choice", () => {
  it("offers Press and the three skins, each named, empty being Press", () => {
    const settings = TABLES.find((t) => t.ref === "settings")!;
    const column = settings.columns.find((c) => c.ref === "skin")!;
    expect(column.type).toBe("enum");
    expect(column.enum).toEqual([...SKIN_IDS]);
    expect(column.nullable).toBe(true);
  });
});
