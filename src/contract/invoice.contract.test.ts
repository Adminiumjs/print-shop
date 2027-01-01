/**
 * THE INVOICE CONTRACT: "MAKE INVOICE" ON AN ORDER, AS INVOICES & RECEIPTS DRAWS IT.
 *
 * On SQLite, Postgres and MySQL, the released package of 0.2.18 (`CONTRACT_FROM_0218`: the bytes from
 * downloads.adminium.dev) with the Customiser, Invoices & Receipts and its sample, and orders placed on it, one of them
 * in a works whose prices include VAT; then THIS build, as an operator updates it:
 *
 *   - 0.2.18 refuses every order's invoice, for want of the customer's name; one made there all the same, by an owner
 *     who mapped the name by hand, is the same file after the update, byte for byte;
 *   - from this build on every order has one, those placed before too: who it is for and where, a line a job at the
 *     job's own price, the delivery, the tax and the total, and they come to each other to the penny, with VAT on top
 *     and with VAT inside the prices, whatever the number of jobs;
 *   - a cancelled job is no line; a cancelled order, and one whose delivery is still to be priced, has no invoice;
 *   - what was paid stands under the total, and money given back later changes neither.
 *
 * What the paper says is read from the figures Adminium keeps with each document. It runs with `CONTRACT=1` where a
 * built Adminium, the add-ons and that package are, and says why it skipped otherwise. Its ports start at
 * `CONTRACT_PORT_BASE` (5690), three an engine.
 */
import { createHash } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Row } from "../shop/port.ts";
import { appBundle, earlierBundle, earlierMissing, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine, type Reply } from "../testing/contract-harness.ts";
import { jobsOf, num, placeOrder, standUp, type Stand } from "../testing/van-stand.ts";
import { MANIFEST_TEXT } from "./release.ts";

const base = missing() ?? ["customiser", "invoices"].map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (base !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the invoice contract must run here, and cannot: ${base}`);
const why = base ?? earlierMissing("CONTRACT_FROM_0218");
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5690);
/** This checkout under a version later than 0.2.18, whatever it says today. */
const THIS = JSON.stringify({ ...(JSON.parse(MANIFEST_TEXT) as Record<string, unknown>), version: "0.2.99" });

interface Line {
  desc: string;
  qty?: number;
  rate: number;
  amount: number;
}
interface Paper {
  id: string;
  fields: Record<string, unknown>;
  items: Line[];
  payments: { paidOn: string; method: string; amount: number }[];
}
type Answer = Reply<{ id: string; error?: { code: string; message: string } }>;

describe.skipIf(why !== null)(`an order's invoice${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      /** Placed on 0.2.18: with tax on top, and with the VAT inside the prices. */
      let onTop: Row;
      let inside: Row;
      let byHand: { id: string; sha: string };

      const get = (order: Row) => stand.row("orders", order["id"]);
      const draw = (order: Row, locale = "en-US"): Promise<Answer> => stand.admin.post("/api/v1/apps/printing/documents/render", { kind: "invoice", ref: "orders", pk: { id: order["id"] }, locale });
      const shaOf = async (id: string): Promise<string> => {
        const reply = await stand.admin.fetchAs()(`${stand.server.base}/api/v1/documents/${id}/content`);
        expect(reply.status).toBe(200);
        return createHash("sha256").update(Buffer.from(await reply.arrayBuffer())).digest("hex");
      };
      const paperOf = async (order: Row): Promise<Paper> => {
        const made = await draw(order);
        expect([200, 201], JSON.stringify(made.body).slice(0, 800)).toContain(made.status);
        const { documents } = ok(await stand.admin.get<{ documents: { id: string; status: string; subject: { fields: Record<string, unknown>; collections: { items: Line[]; payments?: Paper["payments"] } } }[] }>("/api/v1/documents?limit=100"));
        const document = documents.find((one) => one.id === made.body.id)!;
        expect(document.status).toBe("rendered");
        return { id: document.id, fields: document.subject.fields, items: document.subject.collections.items, payments: document.subject.collections.payments ?? [] };
      };
      const pence = (value: unknown): number => Math.round(num(value) * 100);
      /** Every sum on the paper, line by line, and the order's own total and name. */
      const addsUp = (paper: Paper, order: Row): void => {
        const { fields, items } = paper;
        const at = String(order["number"]);
        for (const line of items) expect((line.qty ?? 1) * line.rate, `${at}, ${line.desc}`).toBe(line.amount);
        expect(items.reduce((sum, line) => sum + line.amount, 0), `${at}, its lines`).toBe(fields["subtotal"]);
        expect(num(fields["subtotal"]) + num(fields["delivery"]) + num(fields["tax"]), `${at}, its total`).toBe(fields["total"]);
        expect(fields["total"], at).toBe(pence(order["total"]));
        expect(fields["balance"], at).toBe(pence(order["due"]));
        expect(fields["customerName"], at).toBe(order["name"]);
        // The tax is the rate's own, to the penny the rounding of each job by itself may leave.
        expect(Math.abs(num(fields["tax"]) - pence(order["tax"])), `${at}, its tax`).toBeLessThanOrEqual(num(fields["delivery"]) > 0 ? 0 : items.length);
      };
      const settings = (values: Row) => stand.rows("settings").then(([row]) => stand.set(stand.admin, "settings", row!["id"], values));
      const collect = { delivery_method: "collect", address_line1: undefined, town: undefined, postcode: undefined };

      beforeAll(async () => {
        const earlier = earlierBundle(process.env["CONTRACT_FROM_0218"]!);
        expect(earlier.version).toBe("0.2.18");
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "invoice", earlier, ["customiser", "invoices"]);
        onTop = (await placeOrder(stand, "Ada", { address_line2: "Unit 4" }, 2)).order;
        await settings({ tax_mode: "included" });
        inside = (await placeOrder(stand, "Bea", {}, 3)).order;
        expect([num(onTop["vat_in_prices"]), num(inside["vat_in_prices"])]).toEqual([0, 1]);

        // The fault: no order of 0.2.18 can have an invoice, until somebody maps the customer's name by hand.
        const refused = await draw(onTop);
        expect([refused.status, refused.body.error?.message]).toEqual([422, expect.stringContaining("customerName")]);
        const { profiles } = ok(await stand.admin.get<{ profiles: { id: string; kind: string; mapping: Record<string, unknown> }[] }>(`/api/v1/documents/profiles?connectionId=${encodeURIComponent(stand.connectionId)}`));
        const profile = profiles.find((one) => one.kind === "invoice" && one.mapping["items"] !== undefined)!;
        ok(await stand.admin.put(`/api/v1/documents/profiles/${profile.id}`, { mapping: { ...profile.mapping, customerName: { column: "name" } } }));
        const made = await draw(onTop);
        expect([200, 201], JSON.stringify(made.body).slice(0, 800)).toContain(made.status);
        byHand = { id: made.body.id, sha: await shaOf(made.body.id) };

        const app = appBundle({ manifest: THIS });
        const staged = await stand.admin.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 800)).toContain(staged.status);
        const plan = ok(await stand.admin.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>(`/api/v1/apps/plan?connectionId=${encodeURIComponent(stand.connectionId)}`, { key: app.key, version: app.version, connectionId: stand.connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        // The shop's own access ticked, and what its public pages newly show and take (the currency, a VAT ID) allowed.
        const reply = await stand.admin.post<{ to: string; app: { rules?: { skipped: unknown[] } } }>(`/api/v1/apps/printing/update?connectionId=${encodeURIComponent(stand.connectionId)}`, { planChecksum: plan.checksum, publicAccess: true, publicWider: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect([reply.body.to, JSON.stringify(reply.body.app.rules?.skipped ?? [])]).toEqual([app.version, "[]"]);
        await stand.nextHour();
      }, 900_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("leaves an invoice made before as it was, and keeps every order's own figures", async () => {
        expect(await shaOf(byHand.id)).toBe(byHand.sha);
        for (const was of [onTop, inside]) {
          const now = await get(was);
          expect(Object.fromEntries(Object.keys(was).map((key) => [key, now[key]]))).toEqual(was);
        }
      });

      it("makes the invoice of every order there was, the sample's too, and its lines, its delivery and its tax come to its total", async () => {
        const orders = await stand.rows("orders");
        expect(orders.length).toBeGreaterThan(10);
        for (const order of orders.filter((one) => one["status"] !== "cancelled" && num(one["quote_open"]) === 0)) addsUp(await paperOf(order), order);
        expect(await shaOf(byHand.id)).toBe(byHand.sha);
      }, 300_000);

      it("says who it is for, where, and each job as what it is: one run at one price", async () => {
        const order = await get(onTop);
        const paper = await paperOf(order);
        expect(paper.fields).toMatchObject({ customerName: "Ada Shah", customerLines: ["12 Quay Street, Unit 4", "SL7 1BT Marlow"], customerEmail: order["email"], reference: order["number"], delivery: pence(order["delivery"]), taxRate: 2000, paid: 0 });
        const jobs = await jobsOf(stand, order);
        expect(paper.items.map((line) => [line.desc, line.amount])).toEqual(jobs.map((job) => [`${String(num(job["qty"]))} × ${String(job["product_name"])}`, pence(job["price"])]));
      });

      it("takes the VAT out of each price where the prices include it, on an order from before and on a new one without delivery", async () => {
        const collected = (await placeOrder(stand, "Cy", collect, 3)).order;
        for (const order of [await get(inside), collected]) {
          const paper = await paperOf(order);
          addsUp(paper, order);
          const jobs = await jobsOf(stand, order);
          expect(paper.items.map((line) => line.amount)).toEqual(jobs.map((job) => pence(job["price"]) - Math.round((pence(job["price"]) * 20) / 120)));
          expect(num(paper.fields["subtotal"])).toBeLessThan(pence(order["goods_total"]));
        }
        expect((await paperOf(collected)).fields["customerLines"] ?? []).toEqual([]);
      });

      it("has no line for a cancelled job, and no invoice for a cancelled order or one whose delivery is still to be priced", async () => {
        const order = (await placeOrder(stand, "Dora", {}, 2)).order;
        const [first, second] = await jobsOf(stand, order);
        await stand.set(stand.admin, "jobs", first!["id"], { stage: "cancelled" });
        const fewer = await get(order);
        const paper = await paperOf(fewer);
        expect(paper.items.map((line) => line.desc)).toEqual([`${String(num(second!["qty"]))} × ${String(second!["product_name"])}`]);
        addsUp(paper, fewer);
        await stand.set(stand.admin, "orders", order["id"], { status: "cancelled" });
        const none = await draw(order);
        expect([none.status, none.body.error?.code]).toEqual([409, "DOCUMENT_NOT_FOR_ROW"]);

        const heavy = (await placeOrder(stand, "Eli", {}, 1, 20_000)).order;
        expect(num(heavy["quote_open"])).toBe(1);
        expect((await draw(heavy)).status).toBe(409);
      });

      it("says what was paid, and money given back changes neither that nor the total", async () => {
        const order = (await placeOrder(stand, "Fay")).order;
        const { model } = ok(await stand.admin.get<{ model: { tables: { id: string; name: string }[] } }>(`/api/v1/connections/${stand.connectionId}/schema`));
        const table = model.tables.find((one) => one.name === "printing_orders")!.id;
        ok(await stand.admin.post("/api/v1/payments/apps/switch", { connectionId: stand.connectionId, appKey: "printing", enabled: true }));
        ok(await stand.admin.post("/api/v1/payments/record-payment", { connectionId: stand.connectionId, table, recordId: String(order["id"]), paidOn: "2026-08-05", note: null, approvalCode: null, last4: null, amount: num(order["total"]).toFixed(2), way: "cash", key: "counter-invoice-0123456789" }));
        const paid = await get(order);
        const paper = await paperOf(paid);
        addsUp(paper, paid);
        expect([paper.fields["paid"], paper.fields["balance"]]).toEqual([pence(order["total"]), 0]);
        // The payment stands in the list the paper prints above what is still due.
        expect(paper.payments.map((one) => [one.method, one.amount])).toEqual([["cash", pence(order["total"])]]);
        const payment = (await stand.rows("payments")).find((one) => String(one["order_id"]) === String(order["id"]))!;
        await stand.set(stand.admin, "payments", payment["id"], { refunded: "5.00" });
        const after = await get(order);
        expect([num(after["refunded"]), num(after["due"])]).toEqual([5, 0]);
        const again = await paperOf(after);
        expect(again.payments).toHaveLength(1);
        expect([again.fields["paid"], again.fields["balance"], again.fields["total"]]).toEqual([pence(order["total"]), 0, pence(order["total"])]);
      });
    });
  });
});
