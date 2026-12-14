/**
 * The deferred-translation ledger, checked.
 *
 * `en("…")` (the kit's marker, `@adminiumjs/app-kit/words/en`) makes a key
 * optional in the other seven languages, so the debt is absent rather than
 * English-identical; `src/i18n/untranslated.json` names every such key, and
 * this fails a change that defers a word without recording it. The scanner is
 * the kit's (`adminium-app untranslated`), and tested there.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { serialize, UNTRANSLATED_OUT, UNTRANSLATED_ROOT, untranslatedLedger } from "@adminiumjs/app-kit/words";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

describe("the deferred-translation ledger", () => {
  it("is what `adminium-app untranslated` writes", () => {
    const written = serialize(untranslatedLedger(join(ROOT, UNTRANSLATED_ROOT), UNTRANSLATED_OUT));
    expect(readFileSync(join(ROOT, UNTRANSLATED_OUT), "utf8"), "run `npm exec --no -- adminium-app untranslated`").toBe(written);
  });
});
