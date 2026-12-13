/**
 * Every language says every string, and says it with the same pieces:
 * the same placeholders as English, one plural form per plural category of the
 * language (as `Intl` names them, in CLDR's order: what Adminium checks a `|`
 * word against), and no string left in English unless it is the same word
 * there too (a cognate, a unit, the brand or a trade term such as CMYK or
 * SRA3, named below — a new one fails until named).
 *
 * It reads the screens' words the app keeps in `translations/` (`shared`,
 * `customer`, `staff`) directly rather than the merged bundle, so neither an
 * add-on's registered strings nor the legal kit's lines decide what it checks.
 */
import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

// @ts-expect-error — a build script, plain JavaScript with no types of its own.
import { readFolder } from "../../scripts/words/folder.mjs";
import { pluralOrder } from "./index.tsx";
import { LOCALE_TAGS, type ShippedTag } from "./locales.ts";

const ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const FOLDER = readFolder(ROOT) as { words: Record<string, Record<string, Record<string, string>>> };
const BUNDLES = Object.fromEntries(
  LOCALE_TAGS.map((t) => [t, Object.assign({}, ...["shared", "customer", "staff"].map((part) => FOLDER.words[part]?.[t] ?? {}))]),
) as Record<ShippedTag, Record<string, string>>;

/** How many `|` forms a language's plural strings carry: one per plural category `Intl` names for it. */
const FORMS: Record<ShippedTag, number> = { "en-US": 2, "de-DE": 2, "fr-FR": 3, "da-DK": 2, "cs-CZ": 4, "zh-CN": 1, "zh-TW": 1, "ar-EG": 6 };

it("names as many plural forms per language as Intl does", () => {
  for (const tag of LOCALE_TAGS) expect(pluralOrder(tag).length, tag).toBe(FORMS[tag]);
});

/** Strings that are the same word in English and in the language (the skin's "Skin", "Text", "Link", "Live" among them). */
const SAME_AS_ENGLISH: Partial<Record<ShippedTag, string[]>> = {
  "de-DE": ["after.samples.name", "after.samples.optional", "chrome.brand", "common.mm", "common.sqm", "shop.artwork.req.cmyk", "shop.check.colour.cmyk", "shop.config.look.matt", "shop.config.material", "shop.m2", "shop.mm", "shop.quote.part.material", "works.addOns.details", "works.materials.sra3", "works.materials.unitMetres", "works.prices.express", "works.prices.perM2", "works.proofSheet.size", "works.shelf.sheets", "works.spec.material", "works.spec.matt", "works.pay.online", "works.pay.onlineRow", "legal.wd.k.name", "skin.ann.link", "skin.ann.text", "skin.live", "skin.nav", "skin.pick.title", "skin.title", "skin.type.text"],
  "fr-FR": ["after.lookup.email", "after.proof.page1", "shop.rv.page.pageN", "chrome.brand", "common.mm", "common.sqm", "shop.basket.express", "shop.checkout.email", "shop.config.options", "shop.m2", "shop.mm", "shop.quote.total", "works.actions.title", "works.addOns.cat.email", "works.addOns.version", "works.impose.title", "works.materials.sra3", "works.materials.unitMetres", "works.menu", "works.prices.express", "works.prices.perM2", "works.shelf.sheets", "pay.total", "skin.colour.accent", "skin.colour.accent2", "skin.colour.surface", "skin.nav", "skin.part.skin", "skin.pick.title", "skin.title"],
  "cs-CZ": ["after.lookup.email", "chrome.brand", "common.mm", "common.sqm", "shop.artwork.req.cmyk", "shop.check.colour.cmyk", "shop.checkout.email", "shop.m2", "shop.mm", "works.addOns.cat.email", "works.materials.sra3", "works.materials.unitMetres", "works.prices.perM2", "works.proofSheet.size", "works.shelf.sheets", "works.pay.online", "works.pay.onlineRow", "skin.ann.text", "skin.type.text"],
  "da-DK": ["after.delivery.over", "after.lookup.email", "chrome.brand", "common.mm", "common.sqm", "shop.artwork.req.cmyk", "shop.check.colour.cmyk", "shop.checkout.email", "shop.config.finish", "shop.m2", "shop.mm", "shop.products.fromFor", "works.addOns.cat.email", "works.addOns.version", "works.materials.sra3", "works.materials.unitMetres", "works.menu", "works.nav.designs", "works.prices.perM2", "works.proofSheet.send", "works.proofSheet.size", "works.role.prepress", "works.shelf.sheets", "works.shipments.label", "works.stage.prepress", "works.pay.online", "works.pay.onlineRow", "skin.ann.link", "skin.colour.accent", "skin.live", "skin.nav", "skin.part.skin", "skin.pick.title", "skin.title"],
  "zh-CN": ["chrome.brand", "shop.artwork.req.cmyk", "works.materials.sra3", "works.proofSheet.size", "works.shelf.sheets"],
  "zh-TW": ["chrome.brand", "shop.artwork.req.cmyk", "works.materials.sra3", "works.proofSheet.size", "works.shelf.sheets"],
  "ar-EG": ["chrome.brand", "shop.artwork.req.cmyk", "shop.check.colour.cmyk", "works.materials.sra3", "works.shelf.sheets"],
};

const EN = BUNDLES["en-US"];
const params = (text: string) => new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!));

describe("en-US", () => {
  it("writes its plural strings in two forms", () => {
    expect(Object.keys(EN).filter((key) => EN[key]!.includes("|") && EN[key]!.split("|").length !== FORMS["en-US"])).toEqual([]);
  });
});

describe.each(LOCALE_TAGS.filter((t) => t !== "en-US"))("%s", (tag) => {
  const bundle = BUNDLES[tag];

  it("carries every English key", () => {
    expect(Object.keys(EN).filter((k) => bundle[k] === undefined || bundle[k] === "")).toEqual([]);
  });

  it("uses English's placeholders and no others", () => {
    const wrong: string[] = [];
    for (const [key, en] of Object.entries(EN)) {
      const text = bundle[key] ?? "";
      const want = params(en);
      const got = params(text);
      // A plural form may say its number in words ("قطعة واحدة"), so {count} may be missing.
      for (const p of want) if (p !== "count" && !got.has(p)) wrong.push(`${key}: no {${p}}`);
      for (const p of got) if (!want.has(p)) wrong.push(`${key}: {${p}} is not English's`);
    }
    expect(wrong).toEqual([]);
  });

  it("writes one plural form per plural category of the language", () => {
    const wrong = Object.keys(EN)
      .filter((key) => EN[key]!.includes("|"))
      .filter((key) => (bundle[key] ?? "").split("|").length !== FORMS[tag]);
    expect(wrong).toEqual([]);
  });

  it("leaves nothing in English but the named same words", () => {
    const same = Object.keys(EN).filter((k) => bundle[k] === EN[k] && /\p{L}/u.test(EN[k]!.replace(/\{\w+\}/g, "")));
    expect(same.sort()).toEqual([...(SAME_AS_ENGLISH[tag] ?? [])].sort());
  });
});

/** Labels that sit side by side and must never read the same. */
const SIDE_BY_SIDE = [
  ["chrome.nav.products", "chrome.nav.order", "chrome.nav.findus", "shop.nav.reorder", "shop.nav.follow"],
  ["shop.footer.before", "shop.footer.proofs", "shop.footer.quotes", "shop.footer.again"],
  ["works.nav.today", "works.nav.jobs", "works.nav.materials", "works.nav.prices", "works.nav.shipments", "works.nav.addOns"],
] as const;

describe.each(LOCALE_TAGS)("%s: side-by-side labels", (tag) => {
  it("are all different", () => {
    for (const group of SIDE_BY_SIDE) {
      const words = group.map((key) => BUNDLES[tag][key]);
      expect(words.every((w) => typeof w === "string"), group.join(", ")).toBe(true);
      expect(new Set(words).size, group.join(", ")).toBe(group.length);
    }
  });
});
