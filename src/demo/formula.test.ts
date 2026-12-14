/**
 * The demo's copy of Adminium's arithmetic is Adminium's own, byte for byte:
 * every declaration in `formula.ts` (its header aside) is text the floor's
 * `packages/manifest/src/formula.ts` holds. The published validator ships
 * only its build, so that source is read from the Adminium checkout CI points
 * `ADMINIUM_REPO` at (the floor's tag), and the check is skipped without one.
 * Without it, the copy still works out what the published validator works out,
 * on the rules the demo prices with.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { evaluateFormula as published, formulaHolds as publishedHolds } from "@adminiumjs/manifest";
import { describe, expect, it } from "vitest";

import { evaluateFormula, holds, type FormulaCondition, type FormulaExpr } from "./formula.ts";

const COPY = readFileSync(new URL("./formula.ts", import.meta.url), "utf8");
const repo = process.env["ADMINIUM_REPO"];
const SOURCE_FILE = repo === undefined || repo === "" ? null : join(repo, "packages", "manifest", "src", "formula.ts");
const SOURCE = SOURCE_FILE !== null && existsSync(SOURCE_FILE) ? readFileSync(SOURCE_FILE, "utf8") : null;

describe("the demo's formula copy", () => {
  const body = COPY.slice(COPY.indexOf("*/\n") + 3);
  const pieces = body.split(/\n(?=export |function |const |interface |\/\*\*)/).map((p) => p.trim()).filter((p) => p !== "");

  it.skipIf(SOURCE === null)("copies declarations, and only declarations Adminium's source holds", () => {
    expect(pieces.length).toBeGreaterThan(20);
    expect(pieces.filter((p) => !SOURCE!.includes(p)).map((p) => p.split("\n")[0])).toEqual([]);
  });

  it("works a sheet count out as Adminium does: 250 cards at 24 a sheet are 11 sheets", () => {
    expect(evaluateFormula({ ceil: [{ div: ["qty", "up"] }, 0] }, { qty: 250, up: 24 }, 0)).toBe("11");
  });

  it("works out what the published validator works out", () => {
    const row = { qty: 250, up: 24, price: "12.40", rate: "0.35", empty: null, stage: "ready" };
    const sums: [FormulaExpr, number][] = [
      [{ ceil: [{ div: ["qty", "up"] }, 0] }, 0],
      [{ mul: ["price", { add: [1, "rate"] }] }, 2],
      [{ round: [{ div: ["price", 3] }, 2] }, 2],
      [{ sub: ["qty", { mul: ["up", 10] }] }, 0],
      [{ div: ["qty", 0] }, 2],
      [{ if: [{ eq: ["stage", "ready"] }, "price", 0] }, 2],
      [{ add: ["empty", 1] }, 0],
    ];
    for (const [expr, scale] of sums) expect(evaluateFormula(expr, row, scale), JSON.stringify(expr)).toBe(published(expr as never, row, scale));
    const conditions: FormulaCondition[] = [{ eq: ["stage", "ready"] }, { and: [{ isNull: "empty" }, { or: [{ eq: ["qty", 250] }, { eq: ["up", 1] }] }] }];
    for (const c of conditions) expect(holds(c, row, 2), JSON.stringify(c)).toBe(publishedHolds(c as never, row, 2));
  });
});
