/**
 * THE FOLDER SAYS EVERY WORD THE OLD MODULES SAID.
 *
 * `translations/` was written from the area modules (`strings/*.ts`) and the
 * manifest's word modules (`../manifest/words*.ts`) by
 * `scripts/words/convert.mjs`. Before those modules go, this holds the two
 * together word for word: every key in every language, the same text, nothing
 * lost and nothing added; a `|` word the same form for every plural category of
 * its language (the folder writes the language's own categories, which may be
 * more than the app's old table had: the extra ones carry the form the old
 * runtime showed for them). The words an area took from the legal kit are
 * not in the folder: they stay the kit's.
 */
import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

// @ts-expect-error — a build script, plain JavaScript with no types of its own.
import { compare } from "../../scripts/words/compare.mjs";
// @ts-expect-error — as above.
import config from "../../scripts/words/config.mjs";
import { MESSAGES } from "./messages/index.ts";

const ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url)));

describe("translations/ against the old modules", () => {
  it("has every word, in every language, as they had it", async () => {
    expect(await compare(ROOT, config)).toEqual([]);
  });

  it("read the same areas the registry flattens", async () => {
    // @ts-expect-error — as above.
    const { read } = await import("../../scripts/words/area-modules.mjs");
    const { words } = (await read(ROOT, config.screens)) as { words: Record<string, Record<string, string>> };
    for (const tag of Object.keys(MESSAGES)) expect(Object.keys(words[tag] ?? {}).sort(), tag).toEqual(Object.keys(MESSAGES[tag as keyof typeof MESSAGES]).sort());
  });
});
