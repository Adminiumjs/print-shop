/**
 * PLAN 91: MARLOW PRESS ASKS WHAT A CUSTOMER THOUGHT OF THE DEAREST JOB OF THEIR ORDER, ONCE IT WAS HANDED OVER.
 *
 * On each engine, the app installed with the Customiser and Forms & surveys (as an operator ticks them), its sample
 * added at 10:20 on Wednesday 5 August 2026 in Marlow. Orders placed through the shop's own door (`AdminiumShop`),
 * their proofs approved, printed, and handed over at the counter or sent. Then:
 *
 *   - the sample adds no review, so none can reach a live total (LEG-14);
 *   - a new install asks nobody (the settings row is the owner's own: no seed may fill it), and shows reviews;
 *   - while it asks nobody, a collected order queues no review e-mail, nor once asking is turned on after;
 *   - asking, a collected order of two jobs queues the request at 10:00 the day after it was collected, and the
 *     reminder four days after that, both about its dearest job (by its price ex tax);
 *   - a dispatched order queues them at 10:00 a week after it was sent, and four days after that;
 *   - an order whose box said "Don't ask me to review this order" queues none;
 *   - an order made on the dashboard queues none unless the owner ticked "Told about the review e-mail" (LEG-6);
 *   - at the request's hour the e-mail goes out to the customer with its five stars, its review link and Adminium's
 *     stop link (made only on a public https address, which the works is given while the request goes out: with
 *     none, Adminium sends no review mail at all);
 *   - through the shop's door the link names the product and the business's name as Adminium cuts it, takes one
 *     review into Forms & surveys, waiting, stamps the job, and refuses a second;
 *   - the works' own door (`AdminiumWorks`, as Works › Reviews reads it) reads the new yes/no columns as yes/no and
 *     the new moments as moments on every engine (SQLite and MySQL answer 0/1 and text), and publishes through Forms;
 *   - once published by the works, the shop's own reader shows it with its product's totals;
 *   - and once the job is reviewed, the reminder is never sent.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons checkout are, and says why it skipped
 * otherwise. Its ports start at `CONTRACT_PORT_BASE` (5900), three an engine.
 */
import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { firstChoice } from "../shop/config.ts";
import { AdminiumShop } from "../shop/door.ts";
import { isShopError, type Catalogue, type Row } from "../shop/port.ts";
import { orderBody, useShop, type BasketLine } from "../shop/store.ts";
import { AdminiumWorks } from "../studio/adminiumWorks.ts";
import { reviewsShown } from "../studio/screens/Reviews.tsx";
import { createSessionTransport, loadStaffConfig } from "@adminiumjs/app-kit/staff";
import { onStaffDocument } from "../studio/transport/staffConnection.ts";
import { addOnBundle, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine, type Server } from "../testing/contract-harness.ts";
import { sinkMail, subjectOf } from "./mail.ts";
import { MANIFEST_TEXT } from "./release.ts";

const ADD_ONS = ["customiser", "forms"] as const;
const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review mail contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5900);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
/** 10:20 on Wednesday 5 August 2026 in Marlow (British Summer Time). */
const WEDNESDAY = Date.parse("2026-08-05T09:20:00Z");
const DAY = 86_400_000;
/** 10:00 in Marlow in August (UTC+1) on the day `days` after a moment's day there. */
const tenAfter = (at: string, days: number) => Date.parse(`${new Date(Date.parse(at) + 3_600_000).toISOString().slice(0, 10)}T09:00:00Z`) + days * DAY;
const num = (value: unknown) => Number(value ?? 0);
/** The works' own address. */
const WORKS = "orders@marlow-press.dev";
/** A live works' public https address: the only kind Adminium makes a review mail's stop link on. */
const PUBLIC_ORIGIN = "https://marlowpress.example";
/** A one-page PDF: the proof as the works' prepress exports it. */
const PDF = Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 258 173] >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n", "latin1");

describe.skipIf(why !== null)(`the review e-mail${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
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
      const patch = async (ref: string, id: unknown, values: Row, from?: string): Promise<Row> => {
        const reply = await staff.patch<{ data: Row }>(`${data(ref)}/${encodeURIComponent(String(id))}`, { values, ...(from === undefined ? {} : { from }) });
        if (reply.status !== 200) throw new Error(`patch ${ref} ${String(id)} ${JSON.stringify(values)}: ${String(reply.status)} ${JSON.stringify(reply.body).slice(0, 800)}`);
        return reply.body.data;
      };
      const create = async (ref: string, values: Row): Promise<Row> => {
        const reply = await staff.post<{ data: Row }>(data(ref), { values });
        if (reply.status !== 201 && reply.status !== 200) throw new Error(`create ${ref}: ${String(reply.status)} ${JSON.stringify(reply.body).slice(0, 800)}`);
        return reply.body.data;
      };
      const settings = async (): Promise<Row> => (await rows("settings"))[0]!;
      const reviewMails = async (order: Row): Promise<Row[]> => (await rows("messages")).filter((m) => String(m["order_id"]) === String(order["id"]) && String(m["kind"]).startsWith("review-"));
      // Many of the works' customers are businesses: the name they give is the business's.
      const customer = (who: string) => ({ name: `${who} Bakery`, email: `${who.toLowerCase()}.review.${engine}@harbour-bakers.dev`, address_line1: "1 Quay Street", town: "Marlow", postcode: "SL7 3CC", may_email: false, language: "en-US" });

      const productOf = (code: string) => catalogue.products.find((p) => p.code === code)!;
      const lineOf = (code: string, qty: number, i = 0): BasketLine => {
        const p = productOf(code);
        return { id: `j${String(i)}`, productId: p.id, choice: { ...firstChoice(catalogue, p), qty }, design: null, features: [], artwork: [] };
      };
      let keys = 0;
      /** An order through the shop's own door: its row as the works reads it. */
      const placed = async (who: string, lines: BasketLine[], method: "collect" | "deliver", more: Row = {}): Promise<Row> => {
        const values = { ...customer(who), delivery_method: method, ...more };
        const quoted = await door.quote(orderBody(values, lines, true));
        keys += 1;
        const made = await door.place(orderBody(values, lines, true), `printing-review-${engine}-${String(keys).padStart(10, "0")}`, String(quoted.order["total"]));
        return row("orders", made.order["id"]);
      };
      const jobsOf = async (order: Row) => (await rows("jobs")).filter((j) => String(j["order_id"]) === String(order["id"]));
      const sendProof = async (job: Row): Promise<Row> => {
        const stored = ok(await staff.send<{ ref: string }>("POST", `/api/v1/files?${new URLSearchParams({ filename: "proof.pdf", connectionId, table: tables["proofs"] ?? "printing_proofs", column: "file" }).toString()}`, PDF, { "content-type": "application/pdf" }), 201);
        return create("proofs", { job_id: job["id"], kind: "email", file: stored.ref });
      };
      /** Each job's proof approved, printed and ready; then the order handed over at the counter, or sent. */
      const handOver = async (order: Row, to: "collected" | "dispatched"): Promise<Row> => {
        for (const job of await jobsOf(order)) {
          const proof = await sendProof(job);
          await patch("proofs", proof["id"], { state: "approved" }, "sent");
          await patch("jobs", job["id"], { stage: "printing" }, "prepress");
          await patch("jobs", job["id"], { stage: "ready" }, "printing");
        }
        await patch("orders", order["id"], { status: "ready" }, "placed");
        await patch("orders", order["id"], { status: to }, "ready");
        return row("orders", order["id"]);
      };
      /** Long enough for a producer to have queued one, if it would. */
      const aMoment = () => new Promise((resolve) => setTimeout(resolve, 5_000));

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, WEDNESDAY - 60_000, { database: `printing_review_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        if (engine === "sqlite") {
          const file = join(tmpdir(), `printing-review-contract-${String(PORT_BASE)}.db`);
          rmSync(file, { force: true });
          writeFileSync(file, "");
          connectionId = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "marlow-press", engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        } else {
          // The e2e Northwind: the install's prefixed tables sit beside its bare `orders`, `products` and `customers`.
          connectionId = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        }
        const addOns = ADD_ONS.map((key) => addOnBundle(key));
        for (const addOn of addOns) {
          const staged = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(addOn.integrity)}`, addOn.buffer);
          if (![200, 201].includes(staged.status)) throw new Error(`${addOn.key} upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
        }
        const app = appBundle({ manifest: MANIFEST_TEXT });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
        const body = { key: app.key, version: app.version, connectionId };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { ...body, addOns: addOns.map((a) => a.key) })).plan;
        if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 3000)}`);
        const installed = ok(await staff.post<{ rules: { skipped: unknown[] } }>("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: addOns.map((a) => ({ key: a.key, version: a.version })) }));
        if (installed.rules.skipped.length > 0) throw new Error(`the install skipped rules: ${JSON.stringify(installed.rules.skipped).slice(0, 3000)}`);
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: "Europe/London", currency: "GBP" }));
        await server.setClock(WEDNESDAY, true);
        ok(await staff.post("/api/v1/apps/printing/sample-data"));
        await until(async () => (ok(await staff.get<{ loaded: boolean }>("/api/v1/apps/printing/sample-data")).loaded ? true : undefined), "the sample to be added");
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        const served = ok(await new Caller(server.base).get<{ publishableKey: string; publicKeys?: Record<string, string>; tables?: Record<string, string>; settings?: Record<string, unknown> }>("/apps/printing/customer/surface-config.json"));
        tables = served.tables ?? {};
        // On Postgres and MySQL the sample says it is loaded before the rows it adds through the Customiser's section are in.
        await until(async () => ((await rows("jobs")).length >= 15 ? true : undefined), "the sample's jobs to be added");
        await server.setClock(WEDNESDAY);
        await patch("settings", (await settings())["id"], { email: WORKS });
        const originFetch: typeof fetch = (input, init) => {
          const headers = new Headers(init?.headers);
          headers.set("origin", server.base);
          return fetch(input, { ...init, headers });
        };
        door = new AdminiumShop({ baseUrl: server.base, publishableKey: served.publishableKey, ...(served.tables === undefined ? {} : { tables: served.tables }), ...(served.publicKeys === undefined ? {} : { publicKeys: served.publicKeys }), ...(served.settings === undefined ? {} : { settings: served.settings }) }, { fetch: originFetch });
        catalogue = await door.catalogue();
        useShop.setState({ catalogue });
      }, 600_000);

      afterAll(async () => {
        await server?.stop();
      });

      it("adds no review with the sample, so no sample review ever counts in a live total (LEG-14)", async () => {
        expect(await rows("forms_reviews")).toEqual([]);
        expect(await rows("forms_review_totals")).toEqual([]);
        // No sample order is asked: none came through the shop, and none was told.
        expect((await rows("orders")).filter((o) => num(o["review_ask"]) === 1)).toEqual([]);
      });

      it("starts asking nobody and showing reviews; a collected order queues nothing, nor once asking is turned on", async () => {
        const s = await settings();
        expect([s["reviews_on"], s["reviews_public"], s["reviews_public_since"] ?? null, s["review_link"] ?? null]).toEqual([false, true, null, null]);
        const order = await handOver(await placed("Ada", [lineOf("business-cards", 250)], "collect"), "collected");
        expect([order["status"], order["channel"], num(order["review_ask"])]).toEqual(["collected", "online", 1]);
        await aMoment();
        expect(await reviewMails(order)).toEqual([]);
        await patch("settings", s["id"], { reviews_on: true });
        await aMoment();
        expect(await reviewMails(order)).toEqual([]);
      }, 300_000);

      let asked: Row;
      let who: ReturnType<typeof customer>;
      it("asking, queues the request and the reminder about the dearest job, at 10:00 the day after the collection and four days after", async () => {
        who = customer("Harbour");
        // The cheaper job first: the dearest is found by its price, not its place.
        asked = await handOver(await placed("Harbour", [lineOf("business-cards", 100, 0), lineOf("flyers", 2500, 1)], "collect"), "collected");
        const jobs = await jobsOf(asked);
        const dearest = [...jobs].sort((a, b) => num(b["price"]) - num(a["price"]))[0]!;
        expect(num(dearest["price"])).toBeGreaterThan(num(jobs.find((j) => j["id"] !== dearest["id"])!["price"]));
        expect([asked["channel"], String(asked["line_id"]), num(asked["review_ask"]), asked["review_ask_from"] !== null]).toEqual(["online", String(dearest["id"]), 1, true]);
        const queued = await until(async () => {
          const found = await reviewMails(asked);
          return found.length === 2 ? found : undefined;
        }, "the review request and its reminder queued", 60_000);
        const collected = String(asked["collected_at"]);
        expect(queued.map((m) => [m["kind"], Date.parse(String(m["due"])), String(m["line_id"]), m["status"]]).sort()).toEqual(
          [
            ["review-reminder", tenAfter(collected, 5), String(dearest["id"]), "queued"],
            ["review-request", tenAfter(collected, 1), String(dearest["id"]), "queued"],
          ].sort(),
        );
      }, 300_000);

      it("queues them a week after a dispatch, and four days after that", async () => {
        const sent = await handOver(await placed("Kestrel", [lineOf("letterheads", 250)], "deliver", { address_line1: "Mill Yard", town: "Henley", postcode: "RG9 1AA" }), "dispatched");
        expect([sent["status"], num(sent["review_ask"])]).toEqual(["dispatched", 1]);
        const queued = await until(async () => {
          const found = await reviewMails(sent);
          return found.length === 2 ? found : undefined;
        }, "the dispatched order's review e-mails", 60_000);
        const at = String(sent["dispatched_at"]);
        expect(queued.map((m) => [m["kind"], Date.parse(String(m["due"]))]).sort()).toEqual(
          [
            ["review-reminder", tenAfter(at, 11)],
            ["review-request", tenAfter(at, 7)],
          ].sort(),
        );
      }, 300_000);

      it("queues none for an order whose box said no", async () => {
        const order = await handOver(await placed("Cy", [lineOf("business-cards", 250)], "collect", { no_review_request: true }), "collected");
        expect([order["no_review_request"], num(order["review_ask"])]).toEqual([true, 0]);
        await aMoment();
        expect(await reviewMails(order)).toEqual([]);
      }, 300_000);

      it("queues none for an order made on the dashboard unless the owner said it at the sale (LEG-6), then asks", async () => {
        // Ada, a known customer (her first order came through the shop): never Harbour, whose request the next test reads.
        const ada = customer("Ada");
        const known = (await rows("customers")).find((c) => String(c["email"]) === ada.email)!;
        const job = orderBody({ ...ada, delivery_method: "collect" }, [lineOf("business-cards", 250)]).children.jobs[0]!.values as unknown as Row;
        const desk = async (told: boolean): Promise<Row> => {
          const order = await create("orders", { name: ada.name, email: ada.email, delivery_method: "collect", customer_id: known["id"], told_reviews: told, language: "en-US" });
          await create("jobs", { ...job, order_id: order["id"] });
          return handOver(await row("orders", order["id"]), "collected");
        };
        const untold = await desk(false);
        expect([untold["channel"], num(untold["review_ask"])]).toEqual(["desk", 0]);
        const told = await desk(true);
        expect([told["channel"], told["told_reviews"], num(told["review_ask"])]).toEqual(["desk", true, 1]);
        await until(async () => ((await reviewMails(told)).length === 2 ? true : undefined), "the told order's two review e-mails", 60_000);
        expect(await reviewMails(untold)).toEqual([]);
      }, 300_000);

      it("sends the request at its hour; through the shop's door its link names the product and takes one review, waiting", async () => {
        // Adminium sends a review mail only with a stop link, and makes one only on a public https address, as a live
        // works' is. Set before the clock moves: the sender may run at once, and a mail it skips stays skipped. The
        // stand's own address comes back once the request is out.
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: PUBLIC_ORIGIN }));
        let sent: Awaited<ReturnType<typeof sinkMail>>[number];
        let subject: RegExp;
        let dearest: Record<string, unknown>;
        try {
          await server.setClock(tenAfter(String(asked["collected_at"]), 1) + 60_000);
          // A day on: the staff session has run out, as a person's would; signed in again.
          await staff.signIn(ADMIN.email, ADMIN.password);
          dearest = await row("jobs", asked["line_id"]);
          subject = subjectOf(MANIFEST_TEXT, "review-request", { "line.product_name": String(dearest["product_name"]) });
          sent = await until(async () => (await sinkMail(server.sink)).find((m) => m.to.includes(who.email) && subject.test(m.subject)), "the review request in the sink", 180_000);
        } finally {
          ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        }
        expect(sent.text).toContain(String(dearest["product_name"]));
        expect(sent.text).toContain(String(asked["number"]));
        // The five stars each open the page with theirs chosen.
        for (const n of [1, 2, 3, 4, 5]) expect(sent.html).toMatch(new RegExp(`/review#[A-Za-z0-9_.-]{20,}(&amp;|&)star=${String(n)}`));
        // "Good and bad alike": the works asks and the shop shows its reviews.
        expect(sent.text).toContain("We show good and bad reviews alike.");
        // The stop link, and never the line to write instead: a mail that could carry none is not sent at all.
        expect(sent.text).toContain("Stop review requests");
        expect(sent.text).not.toContain("Don't want these?");
        const token = /\/review#([A-Za-z0-9_.-]{20,})/.exec(sent.html)?.[1];
        expect(token, sent.html.slice(0, 2000)).toBeDefined();
        const reviews = door.reviews();
        const open = await reviews.readLink(token!);
        expect([open.open, open.reviewedAt, open.about]).toEqual([true, null, dearest["product_name"]]);
        // A business's name, cut as Adminium cuts every name (`shownName.full`): the works reads it before publishing.
        expect(open.shownName).toBe("Harbour B.");
        await reviews.sendLink(token!, { stars: 5, title: "Sharp and on time", body: "The flyers came out sharper than the proof." });
        let refused: unknown = null;
        try {
          await reviews.sendLink(token!, { stars: 1, title: null, body: null });
        } catch (error) {
          refused = error;
        }
        expect(isShopError(refused), String(refused)).toBe(true);
        const review = await until(async () => (await rows("forms_reviews")).find((r) => String(r["subject_key"]) === String(asked["line_id"])), "the review in Forms", 30_000);
        expect([review["state"], num(review["stars"]), review["title"], review["about_name"], review["shown_name"]]).toEqual(["waiting", 5, "Sharp and on time", dearest["product_name"], "Harbour B."]);
        expect((await row("jobs", asked["line_id"]))["reviewed_at"]).not.toBeNull();
        expect((await reviews.readLink(token!)).reviewedAt).not.toBeNull();
      }, 300_000);

      it("reads the new yes/no columns and moments as such through the works' own door, and publishes there", async () => {
        const cfg = (await loadStaffConfig({ hosted: true, base: "/apps/printing/staff/", pathname: null, fetch: staff.fetchAs(), onDocument: onStaffDocument }))!;
        const transport = createSessionTransport({
          tableOfRef: cfg.tables,
          connectionId: cfg.connectionId ?? undefined,
          staff: { csrfToken: cfg.csrfToken, timezone: cfg.timezone, timezoneSource: cfg.timezoneSource, serverTimezone: cfg.serverTimezone, currency: cfg.currency },
          fetchImpl: staff.fetchAs(),
        });
        const works = new AdminiumWorks(transport, cfg, { fetchImpl: staff.fetchAs() });
        const data = await works.load();
        expect([data.settings?.["reviews_on"], data.settings?.["reviews_public"]]).toEqual([true, true]);
        expect(reviewsShown(works, data)).toBe(true);
        const order = data.orders.find((o) => String(o["id"]) === String(asked["id"]))!;
        expect([order["told_reviews"], order["no_review_request"]]).toEqual([false, false]);
        expect(typeof order["review_ask_from"]).toBe("string");
        expect(Number.isNaN(Date.parse(String(order["review_ask_from"])))).toBe(false);
        const job = data.jobs.find((j) => String(j["id"]) === String(asked["line_id"]))!;
        expect(Number.isNaN(Date.parse(String(job["reviewed_at"])))).toBe(false);
        const review = data.reviews!.find((r) => String(r["subject_key"]) === String(asked["line_id"]))!;
        expect([review["state"], review["shown_name"], Number.isNaN(Date.parse(String(review["submitted_at"])))]).toEqual(["waiting", "Harbour B.", false]);
        const told = (await rows("orders")).find((o) => o["channel"] === "desk" && num(o["review_ask"]) === 1)!;
        expect(data.orders.find((o) => String(o["id"]) === String(told["id"]))!["told_reviews"]).toBe(true);
        const published = await works.saveReview(review, { state: "published" });
        expect(published["state"]).toBe("published");
      }, 120_000);

      it("shows the review on the shop once the works publishes it, through the shop's own reader", async () => {
        const review = (await rows("forms_reviews")).find((r) => String(r["subject_key"]) === String(asked["line_id"]))!;
        expect(review["state"]).toBe("published");
        const dearest = await row("jobs", asked["line_id"]);
        const source = door.reviews().source();
        const about = String(dearest["product_id"]);
        const totals = await until(async () => (await source.totals(about)) ?? undefined, "the product's totals", 30_000);
        expect([totals.count, totals.sum]).toEqual([1, 5]);
        const page = await source.page({ about, stars: null, limit: 10, offset: 0 });
        expect(page.list.map((r) => [r.stars, r.title, r.name])).toEqual([[5, "Sharp and on time", "Harbour B."]]);
        expect((await source.page({ about: null, stars: 5, limit: 10, offset: 0 })).list).toHaveLength(1);
      }, 120_000);

      it("never sends the reminder once the job is reviewed", async () => {
        // On the public https address, as the request was: a reminder left unsent there is the review's doing, not a
        // mail Adminium could not give a stop link.
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: PUBLIC_ORIGIN }));
        let reminder: Record<string, unknown>;
        try {
          await server.setClock(tenAfter(String(asked["collected_at"]), 5) + 60_000);
          await staff.signIn(ADMIN.email, ADMIN.password);
          reminder = await until(async () => {
            const found = (await reviewMails(asked)).find((m) => m["kind"] === "review-reminder");
            return found !== undefined && found["status"] !== "queued" ? found : undefined;
          }, "the reminder to leave the queue", 180_000);
        } finally {
          ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        }
        expect(reminder["status"], JSON.stringify(reminder)).not.toBe("sent");
        const subject = subjectOf(MANIFEST_TEXT, "review-reminder", { "line.product_name": String((await row("jobs", asked["line_id"]))["product_name"]) });
        expect((await sinkMail(server.sink)).filter((m) => m.to.includes(who.email) && subject.test(m.subject))).toEqual([]);
      }, 300_000);
    });
  });
});
