/**
 * THE UPDATE CONTRACT: 0.2.19 WITH ORDERS IN IT, UPDATED IN PLACE TO AN ORDER'S OWN CURRENCY, A COUNTRY'S NAME AND A
 * CUSTOMER'S VAT ID.
 *
 * On SQLite, Postgres and MySQL, the released package of 0.2.19 (`CONTRACT_FROM_0219`: the bytes from
 * downloads.adminium.dev) with the Customiser, Invoices & Receipts and its sample; an order still to pay, one paid in
 * cash, one to Germany. Then THIS build, as an operator updates it:
 *
 *   - every order keeps what it said, and its invoice still has the country's code;
 *   - once the country has its name, the next order's invoice says it in place of the code;
 *   - a business customer's VAT ID stands on its invoice, moves no sum, and stays with the order when the customer's
 *     details are removed, as the rest of the sale does;
 *   - an order still to pay is in the works' currency of today, as the payment page is; one paid keeps the currency it
 *     was paid in, and so do its jobs and a later invoice;
 *   - a delivery quote accepted is confirmed by e-mail while the works takes no payments online, without a pay button.
 *
 * Its ports start at `CONTRACT_PORT_BASE` (5720), three an engine.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Row } from "../shop/port.ts";
import { appBundle, earlierBundle, earlierMissing, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "../testing/contract-harness.ts";
import { jobsOf, mailsOf, num, placeOrder, standUp, type Stand } from "../testing/van-stand.ts";
import { MANIFEST_TEXT } from "./release.ts";

const base = missing() ?? ["customiser", "invoices"].map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (base !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`this update contract must run here, and cannot: ${base}`);
const why = base ?? earlierMissing("CONTRACT_FROM_0219");
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5720);
/** This checkout under a version later than 0.2.19, whatever it says today. */
const THIS = JSON.stringify({ ...(JSON.parse(MANIFEST_TEXT) as Record<string, unknown>), version: "0.2.99" });

describe.skipIf(why !== null)(`0.2.19 updated to an order's own currency and a customer's VAT ID${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let country: Row;
      let open: Row;
      let paid: Row;
      let abroad: Row;
      const before = new Map<string, Row>();

      const get = (order: Row) => stand.row("orders", order["id"]);
      const money = async (currency: string) => void ok(await stand.admin.patch(`/api/v1/connections/${stand.connectionId}`, { currency }));
      const toGermany = () => ({ town: "Berlin", postcode: "10115", delivery_country_id: country["id"], phone: "+493012345678" });
      const pay = async (order: Row, key: string) => {
        const { model } = ok(await stand.admin.get<{ model: { tables: { id: string; name: string }[] } }>(`/api/v1/connections/${stand.connectionId}/schema`));
        const table = model.tables.find((one) => one.name === "printing_orders")!.id;
        ok(await stand.admin.post("/api/v1/payments/record-payment", { connectionId: stand.connectionId, table, recordId: String(order["id"]), paidOn: "2026-08-05", note: null, approvalCode: null, last4: null, amount: num(order["total"]).toFixed(2), way: "cash", key }));
      };
      const fieldsOf = async (order: Row): Promise<{ fields: Record<string, unknown>; currency: unknown }> => {
        const made = await stand.admin.post<{ id: string }>("/api/v1/apps/printing/documents/render", { kind: "invoice", ref: "orders", pk: { id: order["id"] }, locale: "en-US" });
        expect([200, 201], JSON.stringify(made.body).slice(0, 800)).toContain(made.status);
        const { documents } = ok(await stand.admin.get<{ documents: { id: string; subject: { fields: Record<string, unknown>; currency?: unknown } }[] }>("/api/v1/documents?limit=100"));
        const { subject } = documents.find((one) => one.id === made.body.id)!;
        return { fields: subject.fields, currency: subject.currency };
      };

      beforeAll(async () => {
        const earlier = earlierBundle(process.env["CONTRACT_FROM_0219"]!);
        expect(earlier.version).toBe("0.2.19");
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "sums", earlier, ["customiser", "invoices"]);
        country = await stand.create(stand.admin, "delivery_countries", { code: "DE", price: "14.50", active: true });
        ok(await stand.admin.post("/api/v1/payments/apps/switch", { connectionId: stand.connectionId, appKey: "printing", enabled: true }));
        open = (await placeOrder(stand, "Ada")).order;
        paid = (await placeOrder(stand, "Bea")).order;
        abroad = (await placeOrder(stand, "Cy", toGermany())).order;
        await pay(paid, "counter-sums-before-0123456789");
        ok(await stand.admin.post("/api/v1/payments/apps/switch", { connectionId: stand.connectionId, appKey: "printing", enabled: false }));
        for (const order of [open, paid, abroad]) before.set(String(order["id"]), await get(order));

        const app = appBundle({ manifest: THIS });
        const staged = await stand.admin.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 800)).toContain(staged.status);
        const plan = ok(await stand.admin.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: stand.connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const reply = await stand.admin.post<{ to: string; app: { rules?: { skipped: unknown[] } } }>(`/api/v1/apps/printing/update?connectionId=${encodeURIComponent(stand.connectionId)}`, { planChecksum: plan.checksum, publicAccess: true, publicWider: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect([reply.body.to, JSON.stringify(reply.body.app.rules?.skipped ?? [])]).toEqual([app.version, "[]"]);
        await stand.nextHour();
      }, 900_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("keeps every order as it was", async () => {
        for (const [id, was] of before) {
          const now = await stand.row("orders", id);
          expect(Object.fromEntries(Object.keys(was).map((key) => [key, now[key]]))).toEqual(was);
          expect([now["vat_id"] ?? null, now["abroad_name"] ?? null]).toEqual([null, null]);
        }
      });

      it("prints the country an order goes to by its name once it has one", async () => {
        expect((await fieldsOf(abroad)).fields["customerLines"]).toEqual(["12 Quay Street", "10115 Berlin, DE"]);
        await stand.set(stand.admin, "delivery_countries", country["id"], { name: "Germany" });
        const next = (await placeOrder(stand, "Dora", toGermany())).order;
        expect((await fieldsOf(next)).fields["customerLines"]).toEqual(["12 Quay Street", "10115 Berlin, Germany"]);
      });

      it("puts a business customer's VAT ID on the invoice, moves no sum for it, and keeps it with the sale when their details go", async () => {
        const plain = (await placeOrder(stand, "Eli", toGermany())).order;
        const business = (await placeOrder(stand, "Fay", { ...toGermany(), vat_id: "de 136 695 976" })).order;
        expect(business["vat_id"]).toBe("DE136695976");
        for (const sum of ["goods_total", "delivery", "tax", "total"]) expect(business[sum], sum).toEqual(plain[sum]);
        expect((await fieldsOf(business)).fields["customerTaxNumber"]).toBe("DE136695976");
        expect((await fieldsOf(plain)).fields["customerTaxNumber"] ?? "").toBe("");
        ok(await stand.admin.post("/api/v1/privacy/erase", { address: business["email"], confirm: business["email"] }));
        const kept = await get(business);
        expect([kept["name"], kept["vat_id"], kept["phone"] ?? null]).toEqual([business["name"], "DE136695976", null]);
      }, 120_000);

      it("keeps the currency an order was paid in, its jobs too, and asks today's for one still to pay", async () => {
        const sold = (await placeOrder(stand, "Gus")).order;
        ok(await stand.admin.post("/api/v1/payments/apps/switch", { connectionId: stand.connectionId, appKey: "printing", enabled: true }));
        await pay(sold, "counter-sums-after-0123456789");
        ok(await stand.admin.post("/api/v1/payments/apps/switch", { connectionId: stand.connectionId, appKey: "printing", enabled: false }));
        const waiting = (await placeOrder(stand, "Hal")).order;
        for (const job of await jobsOf(stand, waiting)) expect(job["currency"]).toBe("GBP");
        await money("EUR");
        try {
          expect((await get(sold))["currency"]).toBe("GBP");
          expect((await jobsOf(stand, sold)).map((job) => job["currency"])).toEqual(["GBP"]);
          // Not payable yet (no proof approved): in what it was placed in. Payable, it names none, as the payment page asks today's.
          expect((await get(waiting))["currency"]).toBe("GBP");
          const now = (await placeOrder(stand, "Ida")).order;
          expect(now["currency"]).toBe("EUR");
        } finally {
          await money("GBP");
        }
      }, 120_000);

      it("confirms an accepted delivery quote by e-mail while nothing is paid online, without a pay button", async () => {
        await stand.nextHour();
        const { order, door } = await placeOrder(stand, "Jan", {}, 1, 20_000);
        await stand.set(stand.admin, "orders", order["id"], { delivery_quote: "32.80", delivery_quote_state: "sent" });
        await door.after().answerDelivery("link", order["id"] as number, { delivery_quote_state: "accepted" });
        const mail = await until(async () => (await mailsOf(stand, order, "delivery-quote-accepted")).find((m) => m["status"] === "sent"), "the accepted quote's e-mail", 60_000);
        expect(mail["to_address"]).toBe(order["email"]);
        // The row says sent before the mailbox has taken it in.
        const sent = await until(async () => {
          const box = (await (await fetch(`${stand.server.sink}/messages`)).json()) as { subject: string; text?: string; html?: string }[];
          const mine = box.filter((m) => JSON.stringify(m).includes(String(order["number"])) && JSON.stringify(m).includes("32.80"));
          return mine.length > 0 ? mine : undefined;
        }, "the accepted quote's e-mail in the mailbox", 60_000);
        const words = JSON.stringify(sent);
        expect(words).toContain("£32.80");
        expect(words).not.toMatch(/Pay £/);
      }, 180_000);
    });
  });
});
