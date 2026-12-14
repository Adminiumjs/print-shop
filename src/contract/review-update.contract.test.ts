/**
 * THE UPDATE CONTRACT: THE LAST RELEASE (0.2.15), ALREADY TAKING REVIEWS, UPDATED IN PLACE TO SAY HOW THEY GO OUT.
 *
 * On SQLite, Postgres and MySQL, the released package (`CONTRACT_FROM_0215`: the bytes from downloads.adminium.dev,
 * checked against RELEASES.json) installed with the Customiser and Forms & surveys, its sample added at 10:20 on
 * Wednesday 5 August 2026 in Marlow, asking for reviews, and one review taken through the e-mail's link, waiting.
 * Then THIS build, as an operator updates it. After it:
 *
 *   - the review from before is as it was, and so is every order;
 *   - the works checks each new review first (`reviews_publish` reads "check"), and the one-time note is not yet
 *     answered; the shop's settings read says so, so the review page promises a check;
 *   - a review sent now waits, and Adminium's reply to the customer's send says so;
 *   - once the owner chooses "publish at once, hold flagged ones", a plain review is published as it is sent and the
 *     reply says so, while one with a phone number in it waits, and the works' own door reads why;
 *   - the works' owner may not delete a review; the server's administrator may, with a reason, and it is gone.
 *
 * It runs with `CONTRACT=1` where a built Adminium, a built add-ons checkout and the released package are, and says
 * why it skipped otherwise. Its ports start at `CONTRACT_PORT_BASE` (5960), three an engine.
 */
import { randomBytes } from "node:crypto";
import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { firstChoice } from "../shop/config.ts";
import { AdminiumShop } from "../shop/door.ts";
import type { Catalogue, Row } from "../shop/port.ts";
import { orderBody, useShop, type BasketLine } from "../shop/store.ts";
import { AdminiumWorks } from "../studio/adminiumWorks.ts";
import { createSessionTransport, loadStaffConfig } from "@adminiumjs/app-kit/staff";
import { onStaffDocument } from "../studio/transport/staffConnection.ts";
import type { Row as WorksRow } from "../studio/wire.ts";
import { addOnBundle, appBundle, boot, Caller, earlierBundle, earlierMissing, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine, type Server } from "../testing/contract-harness.ts";
import { sinkMail } from "./mail.ts";
import { MANIFEST_TEXT } from "./release.ts";

const base = missing() ?? (["customiser", "forms"] as const).map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (base !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review update contract must run here, and cannot: ${base}`);
const why = base ?? earlierMissing("CONTRACT_FROM_0215");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review update contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5960);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
const WEDNESDAY = Date.parse("2026-08-05T09:20:00Z");
const DAY = 86_400_000;
/** 10:00 in Marlow in August (UTC+1) on the day `days` after a moment's day there. */
const tenAfter = (at: string, days: number) => Date.parse(`${new Date(Date.parse(at) + 3_600_000).toISOString().slice(0, 10)}T09:00:00Z`) + days * DAY;
const WORKS = "orders@marlow-press.dev";
/** A live works' public https address: Adminium sends a review mail only with a stop link, and makes one only on such an address. */
const PUBLIC_ORIGIN = "https://marlowpress.example";
const newPassword = (): string => `${randomBytes(18).toString("base64url")}Aa1!`;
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

describe.skipIf(why !== null)(`0.2.15 updated to say how reviews go out${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      let from = "";
      let tables: Record<string, string> = {};
      let door: AdminiumShop;
      let catalogue: Catalogue;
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
      const customer = (who: string) => ({ name: `${who} Bakery`, email: `${who.toLowerCase()}.publish.${engine}@harbour-bakers.dev`, address_line1: "1 Quay Street", town: "Marlow", postcode: "SL7 3CC", may_email: false, language: "en-US" });

      /** The shop, as its customer build opens it, on whichever release is installed. */
      const openShop = async (): Promise<void> => {
        const served = ok(await new Caller(server.base).get<{ publishableKey: string; publicKeys?: Record<string, string>; tables?: Record<string, string>; settings?: Record<string, unknown> }>("/apps/printing/customer/surface-config.json"));
        tables = served.tables ?? {};
        const originFetch: typeof fetch = (input, init) => {
          const headers = new Headers(init?.headers);
          headers.set("origin", server.base);
          return fetch(input, { ...init, headers });
        };
        door = new AdminiumShop({ baseUrl: server.base, publishableKey: served.publishableKey, ...(served.tables === undefined ? {} : { tables: served.tables }), ...(served.publicKeys === undefined ? {} : { publicKeys: served.publicKeys }), ...(served.settings === undefined ? {} : { settings: served.settings }) }, { fetch: originFetch });
        catalogue = await door.catalogue();
        useShop.setState({ catalogue });
      };
      let keys = 0;
      /** An order through the shop's door, each job proofed and printed, collected at the counter. */
      const collected = async (who: string): Promise<Row> => {
        const product = catalogue.products.find((p) => p.code === "business-cards")!;
        const line: BasketLine = { id: "j1", productId: product.id, choice: { ...firstChoice(catalogue, product), qty: 250 }, design: null, features: [], artwork: [] };
        const values = { ...customer(who), delivery_method: "collect" };
        const quoted = await door.quote(orderBody(values, [line], true));
        keys += 1;
        const made = await door.place(orderBody(values, [line], true), `printing-review-publish-${engine}-${String(keys).padStart(10, "0")}`, String(quoted.order["total"]));
        const order = await row("orders", made.order["id"]);
        for (const job of (await rows("jobs")).filter((j) => String(j["order_id"]) === String(order["id"]))) {
          const stored = ok(await staff.send<{ ref: string }>("POST", `/api/v1/files?${new URLSearchParams({ filename: "proof.pdf", connectionId, table: tables["proofs"] ?? "printing_proofs", column: "file" }).toString()}`, PDF, { "content-type": "application/pdf" }), 201);
          const proof = ok(await staff.post<{ data: Row }>(data("proofs"), { values: { job_id: job["id"], kind: "email", file: stored.ref } }), 201).data;
          await patch("proofs", proof["id"], { state: "approved" }, "sent");
          await patch("jobs", job["id"], { stage: "printing" }, "prepress");
          await patch("jobs", job["id"], { stage: "ready" }, "printing");
        }
        await patch("orders", order["id"], { status: "ready" }, "placed");
        await patch("orders", order["id"], { status: "collected" }, "ready");
        return row("orders", order["id"]);
      };
      /** The review link in the request e-mail the customer was sent, at its hour (the clock moved there first). */
      const tokenFor = async (who: string): Promise<string> => {
        const mail = await until(async () => (await sinkMail(server.sink)).find((m) => m.to.includes(customer(who).email) && /\/review#[A-Za-z0-9_.-]{20,}/.test(m.html)), `${who}'s review request in the sink`, 180_000);
        return /\/review#([A-Za-z0-9_.-]{20,})/.exec(mail.html)![1]!;
      };
      /** The works' own door, as Works › Reviews reads it, for whoever the caller is signed in as. */
      const worksAs = async (caller: Caller): Promise<AdminiumWorks> => {
        const cfg = (await loadStaffConfig({ hosted: true, base: "/apps/printing/staff/", pathname: null, fetch: caller.fetchAs(), onDocument: onStaffDocument }))!;
        const transport = createSessionTransport({
          tableOfRef: cfg.tables,
          connectionId: cfg.connectionId ?? undefined,
          staff: { csrfToken: cfg.csrfToken, timezone: cfg.timezone, timezoneSource: cfg.timezoneSource, serverTimezone: cfg.serverTimezone, currency: cfg.currency },
          fetchImpl: caller.fetchAs(),
        });
        return new AdminiumWorks(transport, cfg, { fetchImpl: caller.fetchAs() });
      };
      /** The clock moved to when the requests go out, on a public https address, each named customer's link read; then the stand's own address again. */
      const requestsAt = async (at: number, who: readonly string[]): Promise<void> => {
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: PUBLIC_ORIGIN }));
        try {
          await server.setClock(at);
          await staff.signIn(ADMIN.email, ADMIN.password);
          for (const one of who) tokens[one] = await tokenFor(one);
        } finally {
          ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        }
      };
      const tokens: Record<string, string> = {};
      const reviewOf = async (order: Row): Promise<Row> => until(async () => (await rows("forms_reviews")).find((r) => String(r["subject_key"]) === String(order["line_id"])), "the review in Forms", 30_000);

      let reviewsBefore: Row[];
      let ordersBefore: Row[];
      const after: Record<string, Row> = {};

      beforeAll(async () => {
        const earlier = earlierBundle(process.env["CONTRACT_FROM_0215"]!);
        from = earlier.version;
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, WEDNESDAY - 60_000, { database: `printing_review_publish_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        if (engine === "sqlite") {
          const file = join(tmpdir(), `printing-review-publish-${String(PORT_BASE)}.db`);
          rmSync(file, { force: true });
          writeFileSync(file, "");
          connectionId = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "marlow-press", engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        } else {
          connectionId = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        }
        const addOns = [addOnBundle("customiser"), addOnBundle("forms")];
        for (const addOn of addOns) {
          const staged = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(addOn.integrity)}`, addOn.buffer);
          if (![200, 201].includes(staged.status)) throw new Error(`${addOn.key} upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
        }
        // 0.2.15 as it shipped, with both add-ons ticked as its install offers them.
        const stagedEarlier = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(earlier.integrity)}`, earlier.buffer);
        if (![200, 201].includes(stagedEarlier.status)) throw new Error(`upload ${from}: ${JSON.stringify(stagedEarlier.body).slice(0, 1500)}`);
        const body = { key: earlier.key, version: earlier.version, connectionId };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { ...body, addOns: addOns.map((a) => a.key) })).plan;
        if (!plan.installable) throw new Error(`${from} not installable: ${JSON.stringify(plan).slice(0, 3000)}`);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: addOns.map((a) => ({ key: a.key, version: a.version })) }));
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: "Europe/London", currency: "GBP" }));
        await server.setClock(WEDNESDAY, true);
        ok(await staff.post("/api/v1/apps/printing/sample-data"));
        await until(async () => (ok(await staff.get<{ loaded: boolean }>("/api/v1/apps/printing/sample-data")).loaded ? true : undefined), "the sample to be added");
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        await openShop();
        await until(async () => ((await rows("jobs")).length >= 15 ? true : undefined), "the sample's jobs to be added");
        await server.setClock(WEDNESDAY);
        await patch("settings", (await settings())["id"], { email: WORKS, reviews_on: true });

        // On 0.2.15: Ada's order collected, her request sent the day after, her review taken through its link.
        const ada = await collected("Ada");
        await requestsAt(tenAfter(String(ada["collected_at"]), 1) + 60_000, ["Ada"]);
        await door.reviews().sendLink(tokens["Ada"]!, { stars: 4, title: "Good cards", body: "Crisp print, a day late." });
        await reviewOf(ada);
        reviewsBefore = await rows("forms_reviews");
        ordersBefore = await rows("orders");

        // THIS build, as an operator updates it: the plan, then the update, allowing what its check asks.
        const app = appBundle({ manifest: NEXT.text });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 800)).toContain(staged.status);
        const next = ok(await staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>(`/api/v1/apps/plan?connectionId=${encodeURIComponent(connectionId)}`, { key: app.key, version: app.version, connectionId, addOns: addOns.map((a) => a.key) })).plan;
        expect([next.installable, next.problems]).toEqual([true, []]);
        // The shop's settings read widens by how reviews go out (the review page's promise): refused until allowed.
        const update = `/api/v1/apps/printing/update?connectionId=${encodeURIComponent(connectionId)}`;
        const refused = await staff.post(update, { planChecksum: next.checksum });
        expect(refused.status, JSON.stringify(refused.body).slice(0, 1500)).not.toBe(200);
        expect(JSON.stringify(refused.body)).toMatch(/public/i);
        const reply = await staff.post<{ from: string; to: string; app?: { rules?: { skipped: unknown[] } } }>(update, { planChecksum: next.checksum, publicAccess: true, publicWider: true, roleGrants: true, roleTables: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect(JSON.stringify(reply.body.app?.rules?.skipped ?? [])).toBe("[]");
        expect([reply.body.from, reply.body.to]).toEqual([from, NEXT.version]);
        await openShop();

        // After it, three orders collected on the same day; their requests go out the day after.
        for (const who of ["Bo", "Cy", "Di"]) after[who] = await collected(who);
        await requestsAt(tenAfter(String(after["Bo"]!["collected_at"]), 1) + 60_000, ["Bo", "Cy", "Di"]);
      }, 1_200_000);

      afterAll(async () => {
        await server?.stop();
      });

      it("keeps the review from before and every order as they were", async () => {
        expect(from).toBe("0.2.15");
        const now = await rows("forms_reviews");
        for (const before of reviewsBefore) expect(now.find((r) => String(r["id"]) === String(before["id"]))).toEqual(before);
        expect(reviewsBefore.map((r) => r["state"])).toEqual(["waiting"]);
        const orders = await rows("orders");
        for (const before of ordersBefore) {
          const kept = orders.find((o) => String(o["id"]) === String(before["id"]))!;
          for (const [column, value] of Object.entries(before)) expect(kept[column], `order ${String(before["id"])} ${column}`).toEqual(value);
        }
      });

      it("checks each new review first, the one-time note not yet answered, and the shop's settings read says so", async () => {
        const s = await settings();
        expect([s["reviews_publish"], s["reviews_publish_noted"]]).toEqual(["check", false]);
        expect((await door.works()).reviewsPublish).toBe("check");
      });

      it("keeps a review sent now waiting, and the reply to the send says so", async () => {
        const taken = await door.reviews().sendLink(tokens["Bo"]!, { stars: 5, title: "Lovely", body: "Thick card, sharp print." });
        expect(taken.state).toBe("waiting");
        expect((await reviewOf(after["Bo"]!))["state"]).toBe("waiting");
      }, 300_000);

      it("publishes at once once the owner says so, holding one the check flags, and the works reads why", async () => {
        await patch("settings", (await settings())["id"], { reviews_publish: "hold", reviews_publish_noted: true });
        const plain = await door.reviews().sendLink(tokens["Cy"]!, { stars: 5, title: "On time", body: "Ready when they said." });
        expect(plain.state).toBe("published");
        expect((await reviewOf(after["Cy"]!))["state"]).toBe("published");
        const phone = await door.reviews().sendLink(tokens["Di"]!, { stars: 5, title: "Great", body: "Ring me on 07700 900123 about more." });
        expect(phone.state).toBe("waiting");
        const held = await reviewOf(after["Di"]!);
        expect(held["state"]).toBe("waiting");
        const works = await worksAs(staff);
        const read = await works.reviews();
        const hold = read.reviewHolds?.get(String(held["id"]));
        expect([hold?.held, hold?.mode, hold?.reasons]).toEqual([true, "hold", ["phone"]]);
        expect(read.mayDeleteReviews).toBe(true);
      }, 600_000);

      it("refuses the works' owner a delete, and deletes for the administrator with a reason", async () => {
        const roles = ok(await staff.get<{ roles: { id: string; name: string; slug?: string }[] }>("/api/v1/roles")).roles;
        const role = roles.find((r) => r.slug === "printing-owner") ?? roles.find((r) => r.name.toLowerCase() === "owner")!;
        const email = `owner.publish.${engine}@marlowpress.example`;
        const invited = ok(await staff.post<{ invite: { token: string } }>("/api/v1/users", { email, name: "Owner", roleIds: [role.id] }), 201);
        const password = newPassword();
        ok(await new Caller(server.base).post("/api/v1/auth/password/reset", { token: invited.invite.token, newPassword: password }));
        const ownerCaller = new Caller(server.base);
        ok(await ownerCaller.post("/api/v1/auth/login", { email, password }));
        const owner = await worksAs(ownerCaller);
        const held = (await reviewOf(after["Di"]!)) as WorksRow;
        expect((await owner.reviews()).mayDeleteReviews).toBe(false);
        let refused: unknown = null;
        try {
          await owner.deleteReview(held, "looks-fake");
        } catch (error) {
          refused = error;
        }
        expect((refused as { status?: number } | null)?.status).toBe(403);
        await (await worksAs(staff)).deleteReview(held, "looks-fake");
        expect((await rows("forms_reviews")).find((r) => String(r["id"]) === String(held["id"]))).toBeUndefined();
      }, 300_000);
    });
  });
});
