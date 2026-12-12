/**
 * THE SCRIPTS THAT MOVE AN APP'S WORDS INTO ITS `translations/` FOLDER.
 *
 * `scripts/words/` reads each way an app has kept its words (area modules,
 * manifest labels keyed by English) and writes the folder. What they must never
 * do is decide a word: two sources disagreeing stops them, a `|` word shows
 * the same form for every number it showed before, a word a kit owns stays
 * the kit's, a copy ledger is carried over only for the words it was read
 * for, and a second run changes nothing, before and after the old modules are
 * gone. Each is held here on a
 * small app written for the test, so the scripts are trusted before they touch
 * a real one.
 */
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, describe, expect, it } from "vitest";

// @ts-expect-error — build scripts, plain JavaScript with no types of their own.
import { drift, plan, write } from "../../scripts/words/convert.mjs";
// @ts-expect-error — as above.
import { inLanguageForms, pipeForms } from "../../scripts/words/pipe.mjs";
// @ts-expect-error — as above.
import { keyStarts, partsOf, sideOf } from "../../scripts/words/parts.mjs";
// @ts-expect-error — as above.
import { acrossLanguages, copyFiles, fingerprint, statusFiles, withCopy } from "../../scripts/words/status.mjs";
// @ts-expect-error — as above.
import { read as readAreas } from "../../scripts/words/area-modules.mjs";
// @ts-expect-error — as above.
import { read as readLabels } from "../../scripts/words/manifest-labels.mjs";

const scratch = mkdtempSync(join(tmpdir(), "words-scripts-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

function app(name: string, files: Record<string, string>): string {
  const dir = join(scratch, name);
  for (const [path, text] of Object.entries(files)) {
    const file = join(dir, path);
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, text);
  }
  return dir;
}

const SIDES = { customer: ["src/diner/"], staff: ["src/kitchen/"] };

const CONFIG = {
  plural: "pipe",
  pluralOrder: { "en-US": ["one", "other"], "fr-FR": ["one", "other"], "cs-CZ": ["one", "few", "other"] },
  screens: { layout: "areas", dir: "src/i18n/strings", areas: ["shell", "shop"] },
  manifest: { layout: "english-keyed", modules: [{ file: "src/manifest/words.ts", name: "WORDS" }] },
  scan: { root: "src", skip: ["src/i18n", "src/manifest"] },
  sides: SIDES,
  status: { from: "src/i18n/review-status.json", what: { screens: "translations/ — the screens" } },
  locked: [],
  sensitive: [],
  accessibleNames: [],
};

const SHOP = {
  "src/i18n/strings/shell.ts": `export const shell = {
  "en-US": { "shell.title": "Shop", "shell.home": "Home" },
  "fr-FR": { "shell.title": "Boutique", "shell.home": "Accueil" },
  "cs-CZ": { "shell.home": "Domů", "shell.title": "Obchod" },
};\n`,
  "src/i18n/strings/shop.ts": `const EN = { "cart.items": "{count} item|{count} items", "cart.left": "{count} left|{count} left", "board.col.new": "New", "board.col.done": "Done", "unused.word": "Nobody" };
export const shop = {
  "en-US": EN,
  "fr-FR": { "cart.items": "{count} article|{count} articles", "cart.left": "Plus que {count}", "board.col.new": "Nouveau", "board.col.done": "Fait", "unused.word": "Personne" },
  "cs-CZ": { "cart.items": "{count} položka|{count} položky|{count} položek", "cart.left": "Zbývá {count}", "board.col.new": "Nové", "board.col.done": "Hotovo" },
};\n`,
  "src/manifest/words.ts": `export const WORDS = { "Orders": { "fr-FR": "Commandes", "cs-CZ": "Objednávky" } };\n`,
  "src/i18n/review-status.json": JSON.stringify({ note: "Drafts.", surfaces: { screens: "old place", emails: "emails.ts" }, languages: { "fr-FR": { screens: { reviewed: true, by: "Anne" }, emails: { reviewed: false, by: null } }, "cs-CZ": { screens: { reviewed: false, by: null }, emails: { reviewed: false, by: null } } } }),
  "src/diner/Cart.tsx": `t("cart.items"); t("cart.left"); t("shell.home");\n`,
  "src/kitchen/Board.tsx": 't(`board.col.${column}`); t("shell.home");\n',
  "src/app/Shell.tsx": `t("shell.title");\n`,
  "src/diner/Cart.test.tsx": `t("board.col.new");\n`,
};

describe("the parts: a key goes where it is shown", () => {
  it("tells a side's files by their paths, and any other file is both sides'", () => {
    expect(sideOf("src/diner/Cart.tsx", SIDES)).toBe("customer");
    expect(sideOf("src/kitchen/Board.tsx", SIDES)).toBe("staff");
    expect(sideOf("src/app/App.tsx", SIDES)).toBe("both");
  });

  it("reads the starts of keys a screen builds", () => {
    expect([...keyStarts('t(`track.step.${s}`); t("kitchen.col." + c); t(`plain`)')].sort()).toEqual(["kitchen.col.", "track.step."]);
  });

  it("files one side's keys there, both sides' and the unnamed in shared", () => {
    const keys = ["cart.items", "board.col.new", "shell.home", "shell.title", "unused.word"];
    const { part } = partsOf(keys, [
      { path: "src/diner/Cart.tsx", text: 't("cart.items"); t("shell.home")' },
      { path: "src/kitchen/Board.tsx", text: 't(`board.col.${c}`); t("shell.home")' },
      { path: "src/app/Shell.tsx", text: 't("shell.title")' },
    ], SIDES);
    expect(part).toEqual({ "cart.items": "customer", "board.col.new": "staff", "shell.home": "shared", "shell.title": "shared", "unused.word": "shared" });
  });
});

describe("plural forms: the language's own categories, each showing what it showed", () => {
  it("names the categories as Intl does", () => {
    expect(pipeForms("fr-FR")).toEqual(["one", "many", "other"]);
    expect(pipeForms("cs-CZ")).toEqual(["one", "few", "many", "other"]);
    expect(pipeForms("zh-CN")).toEqual(["other"]);
    expect(pipeForms("not a tag")).toEqual(["other"]);
  });

  it("gives a category the old table lacked the last form, and every category the one form a word had", () => {
    expect(inLanguageForms("{count} article|{count} articles", "{count} item|{count} items", "fr-FR", ["one", "other"])).toBe("{count} article|{count} articles|{count} articles");
    expect(inLanguageForms("Plus que {count}", "{count} left|{count} left", "fr-FR", ["one", "other"])).toBe("Plus que {count}|Plus que {count}|Plus que {count}");
    expect(inLanguageForms("a|b|c", "x|y", "cs-CZ", ["one", "few", "other"])).toBe("a|b|c|c");
    expect(inLanguageForms("Plain", "Plain", "cs-CZ", ["one", "few", "other"])).toBe("Plain");
    // Already in the language's forms: unchanged.
    expect(inLanguageForms("a|b|c|d", "x|y", "cs-CZ", pipeForms("cs-CZ"))).toBe("a|b|c|d");
  });
});

describe("the codemods never decide a word", () => {
  it("refuses two areas giving one key two texts", async () => {
    const dir = app("clash", {
      "src/i18n/strings/a.ts": `export const a = { "en-US": { "x.y": "One" } };\n`,
      "src/i18n/strings/b.ts": `export const b = { "en-US": { "x.y": "Two" } };\n`,
    });
    await expect(readAreas(dir, { dir: "src/i18n/strings", areas: ["a", "b"] })).rejects.toThrow('"x.y" is "One" in a, and "Two" here');
  });

  it("refuses a translated key the area's English does not have", async () => {
    const dir = app("stray", { "src/i18n/strings/a.ts": `export const a = { "en-US": { "x.y": "One" }, "de-DE": { "x.z": "Eins" } };\n` });
    await expect(readAreas(dir, { dir: "src/i18n/strings", areas: ["a"] })).rejects.toThrow('"x.z" (de-DE) is not in the area\'s English');
  });

  it("refuses two label modules translating one English two ways", async () => {
    const dir = app("labels", {
      "src/manifest/a.ts": `export const A = { "Name": { "cs-CZ": "Jméno" } };\n`,
      "src/manifest/b.ts": `export const B = { "Name": { "cs-CZ": "Název" } };\n`,
    });
    await expect(readLabels(dir, { modules: [{ file: "src/manifest/a.ts", name: "A" }, { file: "src/manifest/b.ts", name: "B" }] })).rejects.toThrow('"Name" (cs-CZ) is "Jméno" in an earlier module');
  });
});

describe("the review ledger, a file per language", () => {
  it("keeps the note, each surface's place, who read it, under `surfaces` (no part is called that)", () => {
    const files = statusFiles({ note: "Drafts.", surfaces: { screens: "old", legal: "texts.ts" }, languages: { "de-DE": { screens: { reviewed: true, by: "Jo" }, legal: { reviewed: false, by: null } } } }, { what: { screens: "translations/" } });
    expect(JSON.parse(files["translations/status/de-DE.json"])).toEqual({ note: "Drafts.", surfaces: { screens: { what: "translations/", reviewed: true, by: "Jo" }, legal: { what: "texts.ts", reviewed: false, by: null } } });
  });

  it("refuses a language that says nothing of a surface", () => {
    expect(() => statusFiles({ surfaces: { screens: "s", legal: "l" }, languages: { "de-DE": { screens: { reviewed: false, by: null } } } })).toThrow("nothing of de-DE's legal");
  });
});

describe("a whole app, converted", () => {
  const dir = app("shop", SHOP);

  it("writes the folder: the parts by side, the manifest by English, the plural forms, the partial language, the ledger", async () => {
    const { files } = (await plan(dir, CONFIG)) as { files: Record<string, string> };
    write(dir, files);
    const read = (path: string) => JSON.parse(files[`translations/${path}`]!) as Record<string, unknown>;
    expect(read("index.json")).toMatchObject({ languages: ["en-US", "fr-FR", "cs-CZ"], partial: ["cs-CZ"], parts: ["staff", "customer", "shared", "manifest"], plural: "pipe" });
    expect(read("customer/en-US.json")).toEqual({ "cart.items": "{count} item|{count} items", "cart.left": "{count} left|{count} left" });
    expect(read("staff/en-US.json")).toEqual({ "board.col.new": "New", "board.col.done": "Done" });
    expect(read("shared/en-US.json")).toEqual({ "shell.title": "Shop", "shell.home": "Home", "unused.word": "Nobody" });
    // The English's order, whatever order a language's module wrote.
    expect(Object.keys(read("shared/cs-CZ.json"))).toEqual(["shell.title", "shell.home"]);
    expect(read("customer/fr-FR.json")).toEqual({ "cart.items": "{count} article|{count} articles|{count} articles", "cart.left": "Plus que {count}|Plus que {count}|Plus que {count}" });
    expect(read("customer/cs-CZ.json")["cart.items"]).toBe("{count} položka|{count} položky|{count} položek|{count} položek");
    expect(read("manifest/en-US.json")).toEqual({ Orders: "Orders" });
    expect(read("manifest/fr-FR.json")).toEqual({ Orders: "Commandes" });
    expect(read("status/fr-FR.json")).toEqual({ note: "Drafts.", surfaces: { screens: { what: "translations/ — the screens", reviewed: true, by: "Anne" }, emails: { what: "emails.ts", reviewed: false, by: null } } });
  });

  it("changes nothing on a second run", async () => {
    const { files } = (await plan(dir, CONFIG)) as { files: Record<string, string> };
    expect(drift(dir, files)).toEqual([]);
  });

  it("is its own source once the old modules are gone, and still changes nothing", async () => {
    for (const path of ["src/i18n/strings", "src/manifest/words.ts", "src/i18n/review-status.json"]) rmSync(join(dir, path), { recursive: true });
    const { files, fromModules } = (await plan(dir, CONFIG)) as { files: Record<string, string>; fromModules: boolean };
    expect(fromModules).toBe(false);
    expect(drift(dir, files)).toEqual([]);
  });

  it("moves a key to shared when the other side starts showing it", async () => {
    writeFileSync(join(dir, "src/kitchen/Board.tsx"), 't(`board.col.${column}`); t("shell.home"); t("cart.items");\n');
    const { files } = (await plan(dir, CONFIG)) as { files: Record<string, string> };
    expect(drift(dir, files)).toEqual(["translations/customer/cs-CZ.json", "translations/customer/en-US.json", "translations/customer/fr-FR.json", "translations/shared/cs-CZ.json", "translations/shared/en-US.json", "translations/shared/fr-FR.json"]);
    expect(Object.keys(JSON.parse(files["translations/shared/en-US.json"]!) as object)).toContain("cart.items");
  });
});

describe("the copy ledger, a file per language", () => {
  const OLD = { "en-US": { "a.one": "One", "a.two": "{count} pen|{count} pens" }, "fr-FR": { "a.one": "Un", "a.two": "{count} stylo|{count} stylos" } };
  const LEDGER = { "a.one": acrossLanguages({ "en-US": "One", "fr-FR": "Un" }), "a.two": acrossLanguages({ "en-US": "{count} pen|{count} pens", "fr-FR": "{count} stylo|{count} stylos" }) };
  const WORDS = { shared: { "en-US": { "a.one": "One" }, "fr-FR": { "a.one": "Un" } }, staff: { "en-US": { "a.two": "{count} pen|{count} pens" }, "fr-FR": { "a.two": "{count} stylo|{count} stylos|{count} stylos" } } };

  it("fingerprints a key over every language's words, as the old ledger did, so one language moving moves it", () => {
    expect(acrossLanguages({ "en-US": "Order", "de-DE": "Bestellung" })).toBe(fingerprint(["en-US\x00Order", "de-DE\x00Bestellung"].sort().join("\x01")));
    expect(acrossLanguages({ "en-US": "Order", "de-DE": "Zur kostenpflichtigen Vollversion" })).not.toBe(acrossLanguages({ "en-US": "Order", "de-DE": "Bestellung" }));
    expect(fingerprint("x")).toMatch(/^[0-9a-f]{12}$/);
  });

  it("carries a ledger that matches the old words over: each language pins its own words, part by part, English too", () => {
    const files = copyFiles(LEDGER, { old: OLD, words: WORDS, note: "Read it." }) as Record<string, string>;
    expect(Object.keys(files).sort()).toEqual(["translations/status/en-US.json", "translations/status/fr-FR.json"]);
    expect(JSON.parse(files["translations/status/fr-FR.json"]!)).toEqual({ note: "Read it.", copy: { shared: { "a.one": fingerprint("Un") }, staff: { "a.two": fingerprint("{count} stylo|{count} stylos|{count} stylos") } } });
  });

  it("refuses a word changed since it was read, a word never read, and a ledger key no area has", () => {
    const changed = { ...OLD, "fr-FR": { ...OLD["fr-FR"], "a.one": "Payant" } };
    expect(() => copyFiles(LEDGER, { old: changed, words: WORDS })).toThrow('"a.one" changed after it was read');
    expect(() => copyFiles({ "a.one": LEDGER["a.one"] }, { old: OLD, words: WORDS })).toThrow('"a.two" was never read');
    expect(() => copyFiles({ ...LEDGER, "a.gone": "000000000000" }, { old: OLD, words: WORDS })).toThrow('"a.gone" is in the copy ledger and in no area');
    expect(() => copyFiles(LEDGER, { old: null, words: WORDS })).toThrow("the old modules are not");
  });

  it("sets the pins and keeps whatever else a status file holds (what `adminium words accept` writes)", () => {
    const held = JSON.stringify({ note: "Old.", staff: { "a.two": { status: "contributed", srcHash: "abc" } }, copy: { staff: {} } });
    expect(JSON.parse(withCopy(held, { staff: { "a.two": "x" } }, "New."))).toEqual({ note: "New.", staff: { "a.two": { status: "contributed", srcHash: "abc" } }, copy: { staff: { "a.two": "x" } } });
  });
});

describe("a whole app with a copy ledger and words from a kit, converted", () => {
  const AREA = { "en-US": { "co.title": "Basket", "co.button": "Order and pay" }, "de-DE": { "co.title": "Warenkorb", "co.button": "Zahlungspflichtig bestellen" } };
  const ledger = Object.fromEntries(Object.keys(AREA["en-US"]).map((key) => [key, acrossLanguages({ "en-US": AREA["en-US"][key as "co.title"], "de-DE": AREA["de-DE"][key as "co.title"] })]));
  const dir = app("copy-shop", {
    "src/i18n/strings/co.ts": `export const co = ${JSON.stringify(AREA)};\n`,
    "src/manifest/words.ts": `export const WORDS = { "Orders": { "de-DE": "Bestellungen" } };\n`,
    "src/i18n/reviewed-copy.json": JSON.stringify(ledger),
    "src/diner/Basket.tsx": `t("co.title"); t("co.button");\n`,
  });
  const config = { ...CONFIG, screens: { layout: "areas", dir: "src/i18n/strings", areas: ["co"], fromKit: ["co.button"] }, status: { mode: "copy", from: "src/i18n/reviewed-copy.json", note: "Read." } };

  it("leaves the kit's word out of the folder and the pins, and pins the rest per language", async () => {
    const { files } = (await plan(dir, config)) as { files: Record<string, string> };
    write(dir, files);
    expect(JSON.parse(files["translations/customer/de-DE.json"]!)).toEqual({ "co.title": "Warenkorb" });
    expect(JSON.parse(files["translations/status/de-DE.json"]!)).toEqual({ note: "Read.", copy: { customer: { "co.title": fingerprint("Warenkorb") } } });
  });

  it("keeps the pins as they are once the old ledger and modules are gone", async () => {
    for (const path of ["src/i18n/strings", "src/manifest/words.ts", "src/i18n/reviewed-copy.json"]) rmSync(join(dir, path), { recursive: true });
    const { files } = (await plan(dir, config)) as { files: Record<string, string> };
    expect(drift(dir, files)).toEqual([]);
  });
});
