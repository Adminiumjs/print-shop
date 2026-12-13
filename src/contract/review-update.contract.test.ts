/**
 * PLAN 91'S UPDATE CONTRACT: THE LAST RELEASE (0.2.14) UPDATED IN PLACE TO THE REVIEW REQUESTS.
 *
 * On SQLite, Postgres and MySQL, the released package (`CONTRACT_FROM_0214`: the bytes from downloads.adminium.dev,
 * checked against RELEASES.json) installed with the Customiser and its sample at 10:20 on Wednesday 5 August 2026 in
 * Marlow. Before the update, one order collected at the counter and one printed and ready, not yet handed over. Then
 * THIS build, as an operator updates it, Forms & surveys ticked as the update suggests. After it:
 *
 *   - the update is refused until the operator allows its role-table and public-widening changes;
 *   - nothing is queued for a row from before: no review e-mail at all;
 *   - the new settings read their defaults: asking nobody, showing reviews, shown since never set, no review link;
 *   - every order from before keeps what it held, and is never asked (no `review_ask_from`), even handed over after
 *     the update with asking on;
 *   - no review is made by the update: 0.2.14 kept none, and Forms holds none after;
 *   - an order placed after the update, with asking on, is asked once it is collected.
 *
 * It runs with `CONTRACT=1` where a built Adminium, a built add-ons checkout and the released package are, and says
 * why it skipped otherwise. Its ports start at `CONTRACT_PORT_BASE` (5960), three an engine.
 */
import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { firstChoice } from "../shop/config.ts";
import { AdminiumShop } from "../shop/door.ts";
import type { Catalogue, Row } from "../shop/port.ts";
import { orderBody, useShop, type BasketLine } from "../shop/store.ts";
import { addOnBundle, appBundle, boot, Caller, earlierBundle, earlierMissing, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine, type Server } from "./harness.ts";
import { MANIFEST_TEXT } from "./release.ts";

const base = missing() ?? (["customiser", "forms"] as const).map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (base !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review update contract must run here, and cannot: ${base}`);
const why = base ?? earlierMissing("CONTRACT_FROM_0214");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review update contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5960);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
const WEDNESDAY = Date.parse("2026-08-05T09:20:00Z");
const num = (value: unknown) => Number(value ?? 0);
const PDF = Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 258 173] >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n", "latin1");
/**
 * THIS build, as the release will be: the checkout still says the last release's version, and Adminium updates only to
 * a newer one, so it is staged one patch on (the release itself sets the version: never bumped here).
 */
const NEXT = (() => {
  const manifest = JSON.parse(MANIFEST_TEXT) as { version: string };
  const [major, minor, patch] = manifest.version.split(".").map(Number) as [number, number, number];
  const version = `${String(major)}.${String(minor)}.${String(patch + 1)}`;
  return { version, text: JSON.stringify({ ...manifest, version }) };
})();
const NEW_ON_ORDERS = ["channel", "review_ask_from", "told_reviews", "no_review_request", "customer_proved", "line_id", "review_ask"];

describe.skipIf(why !== null)(`0.2.14 updated to the review requests${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      let from = "";
      let tables: Record<string, string> = {};
      const table = (ref: string) => encodeURIComponent(tables[ref] ?? (ref.startsWith("forms_") ? ref : `printing_${ref}`));
      const data = (ref: string) => `/api/v1/data/${connectionId}/${table(ref)}`;
      const rows = async (ref: string): Promise<Row[]> => {
        const out: Row[] = [];
        for (let offset = 0; ; offset += 200) {
          const page = ok(await staff.get<{ data: Row[] }>(`${data(ref)}?limit=200&offset=${String(offset)}`)).data;
          out.push(...page);
          if (page.length < 200) return out;
        }
      };
      const row = async (ref: string, id: unknown): Promise<Row> => ok(await staff.get<{ data: Row }>(`${data(ref)}/${encodeURIComponent(String(id))}`)).data;
      const patch = async (ref: string, id: unknown, values: Row, before?: string): Promise<Row> => {
        const reply = await staff.patch<{ data: Row }>(`${data(ref)}/${encodeURIComponent(String(id))}`, { values, ...(before === undefined ? {} : { from: before }) });
        if (reply.status !== 200) throw new Error(`patch ${ref} ${String(id)} ${JSON.stringify(values)}: ${String(reply.status)} ${JSON.stringify(reply.body).slice(0, 800)}`);
        return reply.body.data;
      };
      const settings = async (): Promise<Row> => (await rows("settings"))[0]!;
      const reviewMails = async (): Promise<Row[]> => (await rows("messages")).filter((m) => String(m["kind"]).startsWith("review-"));
      const jobsOf = async (order: Row) => (await rows("jobs")).filter((j) => String(j["order_id"]) === String(order["id"]));
      /** Each job's proof approved, printed and ready, and the order ready at the counter. */
      const toReady = async (order: Row): Promise<void> => {
        for (const job of await jobsOf(order)) {
          const stored = ok(await staff.send<{ ref: string }>("POST", `/api/v1/files?${new URLSearchParams({ filename: "proof.pdf", connectionId, table: tables["proofs"] ?? "printing_proofs", column: "file" }).toString()}`, PDF, { "content-type": "application/pdf" }), 201);
          const proof = ok(await staff.post<{ data: Row }>(data("proofs"), { values: { job_id: job["id"], kind: "email", file: stored.ref } }), 201).data;
          await patch("proofs", proof["id"], { state: "approved" }, "sent");
          await patch("jobs", job["id"], { stage: "printing" }, "prepress");
          await patch("jobs", job["id"], { stage: "ready" }, "printing");
        }
        await patch("orders", order["id"], { status: "ready" }, "placed");
      };
      const collect = async (order: Row): Promise<Row> => {
        if (order["status"] !== "ready") await toReady(order);
        await patch("orders", order["id"], { status: "collected" }, "ready");
        return row("orders", order["id"]);
      };

      /** The shop, as its customer build opens it, on whichever release is installed. */
      const shop = async (): Promise<{ door: AdminiumShop; catalogue: Catalogue }> => {
        const served = ok(await new Caller(server.base).get<{ publishableKey: string; publicKeys?: Record<string, string>; tables?: Record<string, string>; settings?: Record<string, unknown> }>("/apps/printing/customer/surface-config.json"));
        tables = served.tables ?? {};
        const originFetch: typeof fetch = (input, init) => {
          const headers = new Headers(init?.headers);
          headers.set("origin", server.base);
          return fetch(input, { ...init, headers });
        };
        const door = new AdminiumShop({ baseUrl: server.base, publishableKey: served.publishableKey, ...(served.tables === undefined ? {} : { tables: served.tables }), ...(served.publicKeys === undefined ? {} : { publicKeys: served.publicKeys }), ...(served.settings === undefined ? {} : { settings: served.settings }) }, { fetch: originFetch });
        const catalogue = await door.catalogue();
        useShop.setState({ catalogue });
        return { door, catalogue };
      };
      let keys = 0;
      const placed = async (who: string): Promise<Row> => {
        const { door, catalogue } = await shop();
        const product = catalogue.products.find((p) => p.code === "business-cards")!;
        const line: BasketLine = { id: "j1", productId: product.id, choice: { ...firstChoice(catalogue, product), qty: 250 }, design: null, features: [], artwork: [] };
        const body = orderBody({ name: `${who} Joinery`, email: `${who.toLowerCase()}.update.${engine}@kestrel-joinery.dev`, address_line1: "Mill Yard", town: "Marlow", postcode: "SL7 1BT", may_email: false, language: "en-US", delivery_method: "collect" }, [line], true);
        const quoted = await door.quote(body);
        keys += 1;
        const made = await door.place(body, `printing-review-update-${engine}-${String(keys).padStart(10, "0")}`, String(quoted.order["total"]));
        return row("orders", made.order["id"]);
      };

      let collectedBefore: Row;
      let readyBefore: Row;
      let ordersBefore: Row[];

      beforeAll(async () => {
        const earlier = earlierBundle(process.env["CONTRACT_FROM_0214"]!);
        from = earlier.version;
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, WEDNESDAY - 60_000, { database: `printing_review_update_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        if (engine === "sqlite") {
          const file = join(tmpdir(), `printing-review-update-${String(PORT_BASE)}.db`);
          rmSync(file, { force: true });
          writeFileSync(file, "");
          connectionId = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "marlow-press", engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        } else {
          connectionId = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        }
        // Both add-ons staged; 0.2.14 installs with the Customiser it requires, and Forms waits for the update.
        const customiser = addOnBundle("customiser");
        const forms = addOnBundle("forms");
        for (const addOn of [customiser, forms]) {
          const staged = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(addOn.integrity)}`, addOn.buffer);
          if (![200, 201].includes(staged.status)) throw new Error(`${addOn.key} upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
        }
        const stagedEarlier = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(earlier.integrity)}`, earlier.buffer);
        if (![200, 201].includes(stagedEarlier.status)) throw new Error(`upload ${from}: ${JSON.stringify(stagedEarlier.body).slice(0, 1500)}`);
        const body = { key: earlier.key, version: earlier.version, connectionId };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { ...body, addOns: [customiser.key] })).plan;
        if (!plan.installable) throw new Error(`${from} not installable: ${JSON.stringify(plan).slice(0, 3000)}`);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: [{ key: customiser.key, version: customiser.version }] }));
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: "Europe/London", currency: "GBP" }));
        await server.setClock(WEDNESDAY, true);
        ok(await staff.post("/api/v1/apps/printing/sample-data"));
        await until(async () => (ok(await staff.get<{ loaded: boolean }>("/api/v1/apps/printing/sample-data")).loaded ? true : undefined), "the sample to be added");
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        await shop();
        await until(async () => ((await rows("jobs")).length >= 15 ? true : undefined), "the sample's jobs to be added");
        await server.setClock(WEDNESDAY);

        // On 0.2.14: an order placed through its shop and collected; another printed and ready, not yet collected.
        collectedBefore = await collect(await placed("Ada"));
        readyBefore = await placed("Bo");
        await toReady(readyBefore);
        readyBefore = await row("orders", readyBefore["id"]);
        ordersBefore = await rows("orders");

        // THIS build, as an operator updates it: the plan, then the update, Forms ticked, allowing what its check asks.
        const app = appBundle({ manifest: NEXT.text });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 800)).toContain(staged.status);
        const next = ok(await staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>(`/api/v1/apps/plan?connectionId=${encodeURIComponent(connectionId)}`, { key: app.key, version: app.version, connectionId, addOns: [customiser.key, forms.key] })).plan;
        expect([next.installable, next.problems]).toEqual([true, []]);
        // The update widens what the public key may write (the checkout's no-box) and grants the owner Forms' tables: refused
        // until the operator allows both, and nothing changes on a refusal.
        const update = `/api/v1/apps/printing/update?connectionId=${encodeURIComponent(connectionId)}`;
        const refused = await staff.post(update, { planChecksum: next.checksum, addOns: [{ key: forms.key, version: forms.version }], publicAccess: true, roleGrants: true });
        expect(refused.status, JSON.stringify(refused.body).slice(0, 1500)).not.toBe(200);
        expect(JSON.stringify(refused.body)).toMatch(/role|public/i);
        const reply = await staff.post<{ from: string; to: string; app?: { rules?: { skipped: unknown[] } } }>(update, {
          planChecksum: next.checksum,
          addOns: [{ key: forms.key, version: forms.version }],
          publicAccess: true,
          publicWider: true,
          roleGrants: true,
          roleTables: true,
        });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect(JSON.stringify(reply.body.app?.rules?.skipped ?? [])).toBe("[]");
        expect([reply.body.from, reply.body.to]).toEqual([from, NEXT.version]);
      }, 900_000);

      afterAll(async () => {
        await server?.stop();
      });

      it("queues nothing for a row from before, and reads the new settings' defaults", async () => {
        expect(from).toBe("0.2.14");
        expect(await reviewMails()).toEqual([]);
        const s = await settings();
        expect([s["reviews_on"], s["reviews_public"], s["reviews_public_since"] ?? null, s["review_link"] ?? null]).toEqual([false, true, null, null]);
      });

      it("keeps every order from before as it was, and never marks one as one to ask", async () => {
        const now = await rows("orders");
        for (const before of ordersBefore) {
          const after = now.find((o) => String(o["id"]) === String(before["id"]))!;
          for (const [column, value] of Object.entries(before)) expect(after[column], `order ${String(before["id"])} ${column}`).toEqual(value);
          expect([after["channel"] ?? null, after["review_ask_from"] ?? null, num(after["review_ask"])], `order ${String(before["id"])}`).toEqual([null, null, 0]);
        }
        expect(NEW_ON_ORDERS.every((column) => column in now[0]!)).toBe(true);
        // The jobs keep no review stamp.
        expect((await rows("jobs")).filter((j) => j["reviewed_at"] !== null && j["reviewed_at"] !== undefined)).toEqual([]);
      });

      it("makes no review: Forms holds none after the update", async () => {
        expect(await rows("forms_reviews")).toEqual([]);
        expect(await rows("forms_review_totals")).toEqual([]);
      });

      it("never asks an order from before, even collected after the update with asking on; asks one placed after", async () => {
        await patch("settings", (await settings())["id"], { reviews_on: true });
        const collectedAfter = await collect(readyBefore);
        expect([collectedAfter["status"], num(collectedAfter["review_ask"])]).toEqual(["collected", 0]);
        const placedAfter = await collect(await placed("Cy"));
        expect([placedAfter["channel"], num(placedAfter["review_ask"])]).toEqual(["online", 1]);
        const queued = await until(async () => {
          const found = (await reviewMails()).filter((m) => String(m["order_id"]) === String(placedAfter["id"]));
          return found.length === 2 ? found : undefined;
        }, "the new order's review request and reminder", 60_000);
        expect(queued.map((m) => m["kind"]).sort()).toEqual(["review-reminder", "review-request"]);
        expect((await reviewMails()).filter((m) => String(m["order_id"]) !== String(placedAfter["id"]))).toEqual([]);
        expect(String((await row("orders", collectedBefore["id"]))["status"])).toBe("collected");
      }, 300_000);
    });
  });
});
