/**
 * NO STRING ENTERS OR CHANGES IN ANY LANGUAGE WITHOUT SOMEBODY READING IT.
 *
 * ══════════════════════════════════════════════════════════════════════════
 *
 * ── WHY THIS EXISTS ────────────────────────────────────────────────────────
 *
 * `testing/lexicon.ts` says plainly, at length, that its `IDEA × LANGUAGE`
 * table is a REGRESSION SET and cannot be made complete. Deciding whether an
 * arbitrary sentence in seven languages raises the subject of paying for the
 * product is reading for meaning, and no list of stems does that. Two plants
 * proved it with every gate in this repo green:
 *
 *     "Wechseln Sie jetzt zur kostenpflichtigen Vollversion."   (de-DE)
 *     "انتقل إلى النسخة المدفوعة للحصول على مزايا إضافية."        (ar-EG)
 *
 * v1 ships completely free of charge and must never raise the subject in any
 * language, so this is the rule with the most direct release consequence and
 * the one a word list can least be trusted with.
 *
 * WHAT CAN BE MADE COMPLETE IS A GATE OVER CHANGE, and this is it:
 *
 *     every word is fingerprinted in every language, and any addition, edit
 *     or removal fails until the fingerprint is updated
 *
 * It decides nothing about the words. Its whole job is to make the judgement
 * happen — so that a sentence cannot reach eight locales because it used a
 * vocabulary nobody had thought to ban.
 *
 * ── HOW TO CLEAR A FAILURE, WHICH IS THE POINT OF THE FAILURE ──────────────
 *
 *   1. Read the diff to `translations/` for the keys this suite names — every
 *      language, not only the English. (A word Adminium sent back, accepted
 *      with `adminium words accept`, is read the same way.)
 *   2. For each new or changed sentence ask: does it tell the reader that
 *      something costs money, or that more of the product can be had by
 *      paying — in any words at all? If yes, it does not ship. Ask the other
 *      two questions the sweep cannot ask either: does it name a real company
 *      as anything but "not affiliated", and does it state a fact about
 *      one particular shop that an add-on's copy has no business knowing?
 *   3. Only then run this file with `UPDATE_COPY_LEDGER=1`, which rewrites the
 *      `copy` of each `translations/status/<tag>.json` in place, and commit it
 *      beside the words.
 *
 * Updating without step 2 is the one way to make this worthless, and that is
 * the cost of any ratchet: it is only as good as the reading it forces.
 *
 * ── WHY ONE FINGERPRINT PER KEY, IN EACH LANGUAGE ──────────────────────────
 *
 * PER KEY, because the failure has to name what to read. A single hash over a
 * bundle goes red on every copy edit and tells a reviewer nothing about which
 * sentence moved, which trains everybody to update it without looking — the
 * failure mode that makes a ratchet worse than nothing.
 *
 * IN EVERY LANGUAGE, because the defect this is for is a TRANSLATOR's
 * sentence. The add-ons repo's own ledger fingerprints en-US alone,
 * deliberately, since the question it serves is about the sentence rather
 * than its spellings. This one serves a question that is entirely about the
 * spellings: both plants were invisible in English because in English nothing
 * had changed. Each language keeps its own pins, in its own status file, so a
 * failure names the language as well as the key. (Before the words moved to
 * `translations/`, one fingerprint covered a key's eight languages at once, in
 * `src/i18n/reviewed-copy.json`; `scripts/words/status.mjs` carried it over only
 * after checking every key still matched the words it was read for.)
 *
 * ── AND IT COVERS THIS APP'S OWN COPY, NOT THE ADD-ONS' OR THE KIT'S ───────
 *
 * The words are read from the screens' parts of `translations/` (`shared`,
 * `customer`, `staff`) — the words this app authors — rather than from the
 * merged `MESSAGES`, which an add-on registers into at load. Fingerprinting the
 * merged bundle would mean vendoring an add-on turned this ledger red, which is
 * the host-holds-an-add-on's-fact defect this wave has now found five times. An
 * add-on's copy is reviewed in the add-on's own repo, where its own ledger
 * sits; the legal kit's lines (the contract and withdrawal buttons, the
 * checkout's fixed lines) in the kit's.
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

// @ts-expect-error — build scripts, plain JavaScript with no types of their own.
import config from "../../scripts/words/config.mjs";
// @ts-expect-error — as above.
import { readFolder } from "../../scripts/words/folder.mjs";
// @ts-expect-error — as above.
import { fingerprint, pinned, STATUS_DIR, withCopy } from "../../scripts/words/status.mjs";
import { LOCALE_TAGS } from "./locales.ts";

const ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url)));

type Pins = Record<string, Record<string, string>>;

/** Each language's pins for the words as they are now: `{ tag: { part: { key: fingerprint } } }`. */
function currentCopy(): Record<string, Pins> {
  const folder = readFolder(ROOT) as { words: Record<string, Record<string, Record<string, string>>> } | null;
  if (folder === null) throw new Error("There is no translations/index.json.");
  return pinned(folder.words) as Record<string, Pins>;
}

const statusFile = (tag: string): string => join(ROOT, STATUS_DIR as string, `${tag}.json`);

/** The pins a language's status file holds. */
function reviewedCopy(tag: string): Pins {
  const file = statusFile(tag);
  if (!existsSync(file)) return {};
  return ((JSON.parse(readFileSync(file, "utf8")) as { copy?: Pins }).copy ?? {});
}

const flat = (pins: Pins): Map<string, string> => new Map(Object.entries(pins).flatMap(([part, keys]) => Object.entries(keys).map(([key, hash]) => [`${part}/${key}`, hash] as const)));

describe("no copy changes in any language without a reviewer looking at it", () => {
  const current = currentCopy();

  it("reads every word, in every language", () => {
    // Guard on the guard. A folder that read nothing, or a shape that stopped
    // being `{ part: { tag: { key: text } } }`, would produce an empty ledger
    // that agrees with an empty file forever.
    expect(LOCALE_TAGS.length).toBe(8);
    expect(Object.keys(current).sort()).toEqual([...LOCALE_TAGS].sort());
    for (const tag of LOCALE_TAGS) expect(flat(current[tag] ?? {}).size, `no words were read in ${tag}`).toBeGreaterThan(300);
  });

  it("matches the reviewed ledger, word for word and language for language", () => {
    if (process.env["UPDATE_COPY_LEDGER"] === "1") {
      for (const tag of LOCALE_TAGS) {
        const file = statusFile(tag);
        writeFileSync(file, withCopy(existsSync(file) ? readFileSync(file, "utf8") : null, current[tag] ?? {}, config.status.note) as string, "utf8");
      }
      return;
    }

    const report: string[] = [];
    for (const tag of LOCALE_TAGS) {
      const now = flat(current[tag] ?? {});
      const reviewed = flat(reviewedCopy(tag));
      for (const [at, hash] of now) {
        if (!reviewed.has(at)) report.push(`  NEW      ${tag} ${at}`);
        else if (reviewed.get(at) !== hash) report.push(`  CHANGED  ${tag} ${at}`);
      }
      for (const at of reviewed.keys()) if (!now.has(at)) report.push(`  GONE     ${tag} ${at}`);
    }
    expect(
      report,
      "\nCopy moved. Read these words in EVERY language, then ask of each new or\n" +
        "changed sentence: does it tell the reader that something costs money, or\n" +
        "that more of the product can be had by paying? v1 is free of charge and\n" +
        "may not raise the subject in any language — and the word lists in\n" +
        "testing/lexicon.ts are a regression set, not coverage.\n\n" +
        report.join("\n") +
        "\n\nWhen you have read them: UPDATE_COPY_LEDGER=1 npx vitest run " +
        "src/i18n/reviewedCopy.test.ts\n",
    ).toEqual([]);
  });

  it("keeps a ledger that is worth comparing against", () => {
    for (const tag of LOCALE_TAGS) {
      const reviewed = flat(reviewedCopy(tag));
      expect(reviewed.size, `${tag}'s ledger is empty or nearly so`).toBeGreaterThan(300);
      // Every entry is a real fingerprint, so a file of nulls cannot pass.
      expect([...reviewed].filter(([, hash]) => !/^[0-9a-f]{12}$/.test(hash)).map(([at]) => at), tag).toEqual([]);
    }
  });

  it("moves when a single word in a single language moves", () => {
    // The case that says the pins are over every language and not over the
    // English. Both round-6 plants changed exactly one language's word.
    const base = pinned({ shared: { "en-US": { k: "Order" }, "de-DE": { k: "Bestellung" } } }) as Record<string, Pins>;
    const plant = pinned({ shared: { "en-US": { k: "Order" }, "de-DE": { k: "Zur kostenpflichtigen Vollversion" } } }) as Record<string, Pins>;
    expect(plant["en-US"]).toEqual(base["en-US"]);
    expect(plant["de-DE"]?.["shared"]?.["k"]).not.toBe(base["de-DE"]?.["shared"]?.["k"]);
    expect(plant["de-DE"]?.["shared"]?.["k"]).toBe(fingerprint("Zur kostenpflichtigen Vollversion"));
  });
});
