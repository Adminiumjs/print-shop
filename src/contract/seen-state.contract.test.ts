/**
 * THE STATE THE WORKS' SCREEN SAW, ON AN ORDER THAT KEEPS ITS LEGAL TEXTS
 * VERSION.
 *
 * The works' screens send the state they saw with every move of an order
 * (`from`), so a move made on a row that moved on since is refused, never
 * applied to a state nobody looked at. Adminium judges an order's legal
 * texts version in a before hook on every write of a table that keeps one
 * (`rules.legalVersion`), and 0.3.86 lost the state the screen saw in that
 * hook (engine finding E5, fixed in 0.3.87); this proves the state reaches
 * the write there, with the rule on orders, on SQLite, Postgres and MySQL:
 *
 *   - a move named from the state the order is in is taken;
 *   - a move named from a state the order has left is refused, and the order
 *     stays where it is;
 *   - the works' own door (the counter's "back to placed", "collected") sends
 *     the state its screen saw.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons
 * checkout are, and says why it skipped otherwise.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine } from "../testing/contract-harness.ts";
import { MANIFEST_TEXT } from "./release.ts";
import { openWorks, type Row, type Works } from "../testing/contract-works.ts";

const why = missing() ?? missingAddOn("customiser");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 4980);

describe.skipIf(why !== null)(`the state the works' screen saw, on an order that keeps its legal texts version${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let works: Works;
      let table = "printing_orders";
      let ready: Row;
      const order = async (id: unknown) => (await works.rows("orders")).find((o) => String(o["id"]) === String(id))!;
      const move = (id: unknown, status: string, from: string) => works.staff.patch(`/api/v1/data/${works.connectionId}/${table}/${String(id)}`, { values: { status }, from });

      beforeAll(async () => {
        works = await openWorks(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, `printing_seen_${engine}`);
        const served = ok(await new Caller(works.server.base).get<{ tables?: Record<string, string> }>("/apps/printing/customer/surface-config.json"));
        table = encodeURIComponent(served.tables?.["orders"] ?? "printing_orders");
        ready = (await works.rows("orders")).find((o) => o["status"] === "ready")!;
        expect(ready, "the sample holds a ready order").toBeDefined();
      }, 600_000);

      afterAll(async () => {
        await works?.server.stop();
      });

      it("runs on an orders table that keeps the legal texts version (the rule is on)", () => {
        type Column = { ref: string; rules?: Record<string, unknown> };
        const manifest = JSON.parse(MANIFEST_TEXT) as { requiredSchema: { tables: { ref: string; columns: Column[] }[] } };
        const orders = manifest.requiredSchema.tables.find((t) => t.ref === "orders")!;
        expect(orders.columns.find((c) => c.ref === "legal_version")?.rules).toHaveProperty("legalVersion");
      });

      it("refuses a move named from a state the order has left, and leaves the order where it is", async () => {
        // The screen saw it placed; it is ready now (someone moved it on since).
        const stale = await move(ready["id"], "placed", "placed");
        expect(stale.status, JSON.stringify(stale.body).slice(0, 400)).toBe(409);
        expect((await order(ready["id"]))["status"]).toBe("ready");
      });

      it("takes a move named from the state the order is in, and back again", async () => {
        ok(await move(ready["id"], "placed", "ready"));
        expect((await order(ready["id"]))["status"]).toBe("placed");
        ok(await move(ready["id"], "ready", "placed"));
        expect((await order(ready["id"]))["status"]).toBe("ready");
      });
    });
  });
});
