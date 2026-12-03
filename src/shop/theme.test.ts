/**
 * THE THEME LAYER'S COLUMNS, READ AS THE SHOP AND A PREVIEW READ THEM.
 *
 * Whatever an owner types (or a preview carries) is read through these before
 * a shopper sees anything: a colour that is no hex is no colour, a face off the
 * list is none, the home page's sections are every section once, the
 * announcement and the footer links only ever link where the shop checked.
 */
import { describe, expect, it } from "vitest";

import { SETTINGS_SELECT } from "../manifest/public.ts";
import { TABLES } from "../manifest/tables.ts";
import {
  announcementOf,
  announcementTarget,
  contactLinesOf,
  footerLinksOf,
  footerLinksText,
  lookOf,
  NEW_THEME_COLUMNS,
  LOOK_COLUMNS,
  ownerThemeOf,
  PREVIEW_SHAPE,
  sectionsOf,
  sectionsText,
  shownSections,
  THEME_COLUMNS,
} from "./theme.ts";

describe("the colours, faces and corners", () => {
  it("reads each colour as #rrggbb, and anything else as the skin's own", () => {
    const owner = ownerThemeOf({ accent: "#BA2165", accent_dark: "f9a8d4", accent_2: "#abc", page_bg: "red", surface_bg: "#12345", surface_bg_dark: "url(x)" });
    expect([owner.accent, owner.accentDark, owner.accent2, owner.bg, owner.surface, owner.surfaceDark]).toEqual(["#ba2165", "#f9a8d4", "#aabbcc", null, null, null]);
  });

  it("reads a face only by a known id, and the corners only as one of the three", () => {
    expect(ownerThemeOf({ heading_face: "fraunces", text_face: "Comic Sans", shape: "round" })).toMatchObject({ headingFace: "fraunces", textFace: null, shape: "round" });
    expect(ownerThemeOf({ shape: "blob" }).shape).toBeNull();
  });
});

describe("the home page's sections", () => {
  it("are every section once, in the owner's order, a hidden one marked", () => {
    expect(sectionsOf("benefits,-hero")).toEqual([
      { section: "benefits", shown: true },
      { section: "hero", shown: false },
      { section: "kinds", shown: true },
    ]);
    expect(shownSections("kinds,-hero,benefits,kinds,team")).toEqual(["kinds", "benefits"]);
    expect(sectionsOf(null).map((r) => r.section)).toEqual(["hero", "kinds", "benefits"]);
  });

  it("keep nothing while they are Press's own order, all shown", () => {
    expect(sectionsText(sectionsOf(""))).toBeNull();
    expect(sectionsText(sectionsOf("kinds,hero"))).toBe("kinds,hero,benefits");
    expect(sectionsText(sectionsOf("-benefits"))).toBe("-benefits,hero,kinds");
  });
});

describe("the announcement", () => {
  it("is the owner's line, while it is written and not switched off", () => {
    expect(announcementOf({ announcement_text: "  Proofs   by e-mail\twithin the hour " })).toEqual({ text: "Proofs by e-mail within the hour", link: null });
    expect(announcementOf({ announcement_text: "Closed on Monday", announcement_on: false })).toBeNull();
    expect(announcementOf({ announcement_text: "Closed on Monday", announcement_on: 0 })).toBeNull();
    expect(announcementOf({ announcement_text: "   " })).toBeNull();
    expect(announcementOf({})).toBeNull();
  });

  it("links one of the shop's pages, an https: or a mailto: address, and only with words", () => {
    expect(announcementOf({ announcement_text: "x", announcement_link: "delivery", announcement_link_label: "Delivery times" })?.link).toEqual({ label: "Delivery times", to: "delivery" });
    expect(announcementOf({ announcement_text: "x", announcement_link: "https://marlow.example/news", announcement_link_label: "News" })?.link).toEqual({ label: "News", to: "https://marlow.example/news" });
    expect(announcementOf({ announcement_text: "x", announcement_link: "mailto:hello@marlow.example", announcement_link_label: "Write" })?.link?.to).toBe("mailto:hello@marlow.example");
    expect(announcementOf({ announcement_text: "x", announcement_link: "delivery" })?.link).toBeNull();
    for (const bad of ["javascript:alert(1)", "http://marlow.example", "//evil.example", "/delivery", "basket", "terms", "product:cards", "data:text/html,x", "https://user:pw@marlow.example"]) {
      expect(announcementTarget(bad), bad).toBeNull();
    }
  });
});

describe("the footer's own lines and links", () => {
  it("keeps up to four plain lines", () => {
    expect(contactLinesOf("3 Market Square\n\n  +44 1628   555 0100 \nhello@marlow.example\nfour\nfive")).toEqual(["3 Market Square", "+44 1628 555 0100", "hello@marlow.example", "four"]);
  });

  it("keeps a known network with an https: address, up to six, and nothing else", () => {
    const typed = ["Instagram https://instagram.com/marlowpress", "Mastodon http://social.example/@marlow", "Myspace https://myspace.example/marlow", "LinkedIn javascript:alert(1)", "Facebook https://facebook.com/marlowpress"].join("\n");
    expect(footerLinksOf(typed)).toEqual([
      { network: "Instagram", to: "https://instagram.com/marlowpress" },
      { network: "Facebook", to: "https://facebook.com/marlowpress" },
    ]);
    expect(footerLinksText([{ network: "Instagram", url: " https://instagram.com/marlowpress " }, { network: "Facebook", url: "" }])).toBe("Instagram https://instagram.com/marlowpress");
  });
});

describe("the preview and the served row", () => {
  it("carries the skin, the home page and every theme column, each through the saved row's own check", () => {
    expect(Object.keys(PREVIEW_SHAPE.columns).sort()).toEqual([...LOOK_COLUMNS].sort());
    const ok = (column: string, value: string | boolean | null) => PREVIEW_SHAPE.columns[column]!(value);
    expect([ok("skin", "letterpress"), ok("skin", "fennick"), ok("accent", "#ba2165"), ok("accent", "red"), ok("home_page", true), ok("home_page", "yes")]).toEqual([true, false, true, false, true, false]);
    expect([ok("heading_face", "zilla-slab"), ok("heading_face", "Arial"), ok("shape", "soft"), ok("home_sections", "kinds,-hero"), ok("home_sections", "<b>")]).toEqual([true, false, true, true, false]);
    expect([ok("announcement_link", "delivery"), ok("announcement_link", "javascript:x"), ok("announcement_text", "x".repeat(161))]).toEqual([true, false, false]);
  });

  it("serves every new column to the shop, and the settings row has each", () => {
    const settings = TABLES.find((t) => t.ref === "settings")!;
    for (const column of THEME_COLUMNS) {
      expect(settings.columns.some((c) => c.ref === column), column).toBe(true);
      expect(SETTINGS_SELECT, column).toContain(column);
    }
    expect(NEW_THEME_COLUMNS).not.toContain("accent");
  });

  it("takes from a row only the look's columns it has", () => {
    expect(lookOf({ id: 1, works_name: "Marlow", skin: "poster", accent: "#ba2165" })).toEqual({ skin: "poster", accent: "#ba2165" });
    expect(lookOf({ id: 1 })).toEqual({});
  });
});
