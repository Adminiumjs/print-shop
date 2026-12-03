/**
 * THE SKIN PANE'S DRAFT, WITHOUT DRAWING IT: read from the settings row,
 * changed field by field, checked, and turned into what "Make it live" writes
 * and what Preview hands the shop.
 */
import { describe, expect, it } from "vitest";

import { LOOK_COLUMNS } from "../shop/theme.ts";
import { changedParts, columnsOf, draftOf, hasProblems, previewOf, problemsOf, saveOf, takes, withSkin, type SkinDraft } from "./skin.ts";

/** A settings row as an install on this release serves it: every look column there, empty. */
const EMPTY_ROW: Record<string, unknown> = { id: 1, works_name: "Marlow Press", ...Object.fromEntries(LOOK_COLUMNS.map((c) => [c, null])) };
const ALL = takes(EMPTY_ROW);

describe("the draft", () => {
  it("reads an empty row as the skin's own, Press, the home page off and the announcement on", () => {
    const d = draftOf(EMPTY_ROW);
    expect(d).toMatchObject({ skin: "press", headingFace: "", textFace: "", shape: "", homePage: false, annOn: true, annText: "", annLinkKind: "", contact: [], links: [] });
    expect(d.sections.map((s) => s.section)).toEqual(["hero", "kinds", "benefits"]);
    // Saving it again writes nothing.
    expect(saveOf(d, d, ALL)).toEqual({});
  });

  it("reads a saved row back exactly as it was written", () => {
    const row: Record<string, unknown> = { ...EMPTY_ROW, skin: "letterpress", accent: "#ab301a", accent_dark: "#ff8a68", heading_face: "zilla-slab", shape: "square", home_page: true, home_sections: "kinds,-hero,benefits", announcement_on: false, announcement_text: "Closed on 1 May", announcement_link: "https://marlow.example/may", announcement_link_label: "Why", footer_contact: "3 Market Square\n01628 482 190", footer_links: "Instagram https://instagram.com/marlowpress" };
    const d = draftOf(row);
    expect(d).toMatchObject({ skin: "letterpress", headingFace: "zilla-slab", shape: "square", homePage: true, annOn: false, annLinkKind: "address", annAddress: "https://marlow.example/may", contact: ["3 Market Square", "01628 482 190"], links: [{ network: "Instagram", url: "https://instagram.com/marlowpress" }] });
    const written = columnsOf(d);
    for (const [column, value] of Object.entries(written)) if (value !== null) expect(row[column], column).toBe(value);
  });

  it("names a page of the shop's as a page, and anything else as an address", () => {
    expect(draftOf({ ...EMPTY_ROW, announcement_link: "delivery" }).annLinkKind).toBe("delivery");
    expect(draftOf({ ...EMPTY_ROW, announcement_link: "basket" })).toMatchObject({ annLinkKind: "address", annAddress: "basket" });
  });
});

describe("every field marks the pane changed (CD55)", () => {
  const base = draftOf(EMPTY_ROW);
  const cases: [string, Partial<SkinDraft>, string][] = [
    ["the skin", { skin: "poster" }, "skin"],
    ["a colour, even one that can't be saved", { colours: { ...base.colours, accent: { light: "#zz", dark: "" } } }, "colours"],
    ["a face", { textFace: "system" }, "faces"],
    ["the corners", { shape: "round" }, "shape"],
    ["the home page switch", { homePage: true }, "home"],
    ["a section hidden", { sections: base.sections.map((s, i) => (i === 2 ? { ...s, shown: false } : s)) }, "home"],
    ["a section moved", { sections: [base.sections[1]!, base.sections[0]!, base.sections[2]!] }, "home"],
    ["the announcement switch", { annOn: false }, "announcement"],
    ["the announcement's words", { annText: "x" }, "announcement"],
    ["its link", { annLinkKind: "delivery" }, "announcement"],
    ["its link's words", { annLabel: "x" }, "announcement"],
    ["a contact line", { contact: ["x"] }, "footer"],
    ["a footer link", { links: [{ network: "Instagram", url: "" }] }, "footer"],
  ];
  for (const [what, patch, part] of cases) {
    it(what, () => expect(changedParts({ ...base, ...patch }, base)).toEqual([part]));
  }
});

describe("what can't be saved keeps Make it live off", () => {
  const base = draftOf(EMPTY_ROW);

  it("is a colour that is no hex, in either theme", () => {
    const p = problemsOf({ ...base, colours: { ...base.colours, bg: { light: "beige", dark: "" }, surface: { light: "", dark: "#12" } } });
    expect(p.colours).toEqual([
      { colour: "bg", theme: "light" },
      { colour: "surface", theme: "dark" },
    ]);
    expect(hasProblems(p)).toBe(true);
  });

  it("is an announcement address the shop would not draw, or a link with no words", () => {
    expect(problemsOf({ ...base, annLinkKind: "address", annAddress: "javascript:alert(1)" }).annAddress).toBe(true);
    expect(problemsOf({ ...base, annLinkKind: "address", annAddress: "http://marlow.example" }).annAddress).toBe(true);
    expect(problemsOf({ ...base, annLinkKind: "address", annAddress: "delivery" }).annAddress).toBe(true);
    expect(problemsOf({ ...base, annLinkKind: "address", annAddress: "https://marlow.example", annLabel: "" }).annLabel).toBe(true);
    expect(hasProblems(problemsOf({ ...base, annLinkKind: "delivery", annLabel: "Delivery times" }))).toBe(false);
  });

  it("is a footer link that is no https: address, by its place", () => {
    const links = [
      { network: "Instagram", url: "https://instagram.com/marlow" },
      { network: "Facebook", url: "facebook.com/marlow" },
      { network: "Mastodon", url: "" },
    ];
    expect(problemsOf({ ...base, links }).links).toEqual([1]);
  });
});

describe("Make it live and Preview", () => {
  const base = draftOf(EMPTY_ROW);

  it("writes only the columns that changed", () => {
    const d = { ...withSkin(base, "editorial"), colours: { ...base.colours, accent: { light: "#1A2A55", dark: "" } }, homePage: true };
    expect(saveOf(d, base, ALL)).toEqual({ skin: "editorial", accent: "#1a2a55", home_page: true });
  });

  it("writes and previews only the columns an install's row has (V9: an install a release behind has none)", () => {
    const older = takes({ id: 1, works_name: "Marlow Press", skin: null, accent: null, accent_dark: null, home_page: false });
    const d = { ...withSkin(base, "poster"), annText: "Hello", colours: { ...base.colours, accent: { light: "#1a2a55", dark: "" }, bg: { light: "#fffdf0", dark: "" } } };
    expect(saveOf(d, base, older)).toEqual({ skin: "poster", accent: "#1a2a55" });
    expect(Object.keys(previewOf(d, older).settings).sort()).toEqual(["accent", "accent_dark", "home_page", "skin"]);
    expect(takes({ id: 1, works_name: "Marlow Press" }).size).toBe(0);
  });

  it("drops a face the new skin does not offer when the skin changes", () => {
    const d = withSkin({ ...withSkin(base, "letterpress"), headingFace: "zilla-slab", textFace: "manrope" }, "poster");
    expect([d.headingFace, d.textFace]).toEqual(["", "manrope"]);
  });
});
