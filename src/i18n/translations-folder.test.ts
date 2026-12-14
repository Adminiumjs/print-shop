/**
 * THIS APP'S `translations/` FOLDER, READ AS ADMINIUM READS IT.
 *
 * The app keeps every word it shows in `translations/` (`adminium-translations/1`:
 * `index.json`, then `<part>/<tag>.json`). A server takes a package's words only
 * when its reader finds no error in the folder; this runs that reader on every
 * test run, through the kit's check, so a word that would be refused at install
 * is refused here first. A warning is not let in either: each one is a word
 * that shows wrong.
 *
 * The reader is the server's own (`apps/server/src/translations/folder.ts`),
 * which is on no registry, so `../testing/translations-folder.ts` is a copy of
 * it, byte for byte, and the check runs on every machine with it. The last
 * block holds the copy to the server's file in the engine checkout the kit's
 * `engineRoot` finds (`ADMINIUM_REPO`, or `../adminium`); in CI
 * (`ADMINIUM_REQUIRE_VALIDATOR=true`) finding none fails.
 *
 * The folder is also what `adminium-app words` writes: each screen key in the
 * part of the side that shows it (a key both sides show is `shared`, since a
 * side reads only its own part's changed words), and a second run changes
 * nothing.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { checkTranslationsFolder, diskReader, drift, engineRoot, ENGINE_FOLDER_READER, plan, type FolderReader, type WordsConfig } from "@adminiumjs/app-kit/words";
import { describe, expect, it } from "vitest";

// @ts-expect-error — a build script, plain JavaScript with no types of its own.
import config from "../../scripts/words/config.mjs";
import * as reader from "../testing/translations-folder.ts";

const ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const diskRead = () => reader.readTranslationsFolder(diskReader(ROOT));

describe("translations/", () => {
  it("is a folder the server takes: no error, no warning, no file nothing reads", async () => {
    const check = await checkTranslationsFolder(ROOT, reader as unknown as FolderReader);
    expect(check.result.folder, check.said.join("\n")).not.toBeNull();
    expect(check.said).toEqual([]);
  });

  it("has every part, in the eight languages, none of them partial, with `|` plural forms", async () => {
    const { folder } = await diskRead();
    expect(folder?.index.parts).toEqual(["staff", "customer", "shared", "manifest"]);
    expect(folder?.index.languages).toEqual(["en-US", "de-DE", "fr-FR", "da-DK", "cs-CZ", "ar-EG", "zh-CN", "zh-TW"]);
    expect(folder?.index.partial).toEqual([]);
    expect(folder?.index.plural).toBe("pipe");
  });

  it("locks the newsletter tick's words, which the consent log keeps as shipped with each yes", async () => {
    const { folder } = await diskRead();
    expect(folder?.index.locked).toEqual(["shop.checkout.news", "shop.checkout.newsLine"]);
    expect((config as { locked: string[] }).locked).toEqual(folder?.index.locked);
    // The very keys the tick's recorded wording is made of.
    const tick = readFileSync(new URL("../manifest/people.ts", import.meta.url), "utf8");
    for (const key of folder?.index.locked ?? []) expect(tick).toContain(`"${key}"`);
  });

  it("is what `adminium-app words` writes: each key where it is shown, and a second run changes nothing", async () => {
    const { files } = await plan(ROOT, config as WordsConfig);
    expect(drift(ROOT, files), "run `npm run words`").toEqual([]);
  });
});

describe("the reader is the server's own", () => {
  // Throws on an ADMINIUM_REPO that is no checkout, and in CI on none found.
  const engine = engineRoot(ROOT, process.env);

  it.skipIf(engine === null)("byte for byte (the engine checkout ADMINIUM_REPO names, or ../adminium)", () => {
    expect(readFileSync(new URL("../testing/translations-folder.ts", import.meta.url), "utf8")).toBe(readFileSync(join(engine as string, ENGINE_FOLDER_READER), "utf8"));
  });
});
