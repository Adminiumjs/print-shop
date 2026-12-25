/**
 * What the two contracts of the works' own van stand on: a works installed with its add-ons and its sample, the
 * people of it signed in as themselves, and the few moves of an order, a round and a driver they share.
 *
 * Tests only; nothing that ships imports it.
 */
import { randomBytes } from "node:crypto";
import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createSessionTransport, loadStaffConfig } from "@adminiumjs/app-kit/staff";

import { firstChoice } from "../shop/config.ts";
import { AdminiumShop } from "../shop/door.ts";
import type { Catalogue, Row } from "../shop/port.ts";
import { readShop } from "../shop/served.ts";
import { orderBody, useShop, type BasketLine } from "../shop/store.ts";
import { HEARD } from "../manifest/van.ts";
import { AdminiumWorks } from "../studio/adminiumWorks.ts";
import { onStaffDocument } from "../studio/transport/staffConnection.ts";
import { addOnBundle, appBundle, boot, Caller, ok, until, type Bundle, type Engine, type Server } from "./contract-harness.ts";

const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
/** 10:20 on Wednesday 5 August 2026 in Marlow (British Summer Time), before the two o'clock cut-off. */
export const WEDNESDAY = Date.parse("2026-08-05T09:20:00Z");
const PDF = Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 258 173] >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n", "latin1");

export const num = (value: unknown): number => Number(value ?? 0);
export const yes = (value: unknown): boolean => value === true || value === 1 || value === "1";
export const day = (value: unknown): string | null => (value === null || value === undefined ? null : String(value).slice(0, 10));

export interface Stand {
  server: Server;
  admin: Caller;
  connectionId: string;
  /** The server's clock now. */
  now(): number;
  /** An hour later on it: the shop takes ten orders an hour from one address. */
  nextHour(): Promise<void>;
  data(ref: string): string;
  rows(ref: string): Promise<Row[]>;
  row(ref: string, id: unknown): Promise<Row>;
  create(who: Caller, ref: string, values: Row): Promise<Row>;
  change(who: Caller, ref: string, id: unknown, values: Row, from?: string): ReturnType<Caller["patch"]>;
  set(who: Caller, ref: string, id: unknown, values: Row, from?: string): Promise<Row>;
  /** Somebody of the works (its screens only) or of an add-on, signed in as themselves. */
  hire(role: RegExp, who: string, screens: boolean): Promise<{ caller: Caller; id: string }>;
  /** The works' own door, as the staff build opens it for a person. */
  works(caller: Caller): Promise<AdminiumWorks>;
  /** The shop as a customer's browser opens it now. */
  shop(): Promise<{ door: AdminiumShop; catalogue: Catalogue }>;
}

/** The app's tables carry its prefix; an add-on's name themselves. */
const tableName = (ref: string) => (/^(deliveries|forms)_/.test(ref) ? ref : `printing_${ref}`);

export async function standUp(engine: Engine, port: number, name: string, app: Bundle & { key: string; version: string }, addOnKeys: readonly string[]): Promise<Stand> {
  const server = await boot(engine, port, WEDNESDAY - 60_000, { database: `printing_${name}_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}` });
  try {
    return await worksOn(server, engine, port, name, app, addOnKeys);
  } catch (error) {
    // Nobody holds it yet: a server left running would answer the next run on its port.
    await server.stop();
    throw error;
  }
}

async function worksOn(server: Server, engine: Engine, port: number, name: string, app: Bundle & { key: string; version: string }, addOnKeys: readonly string[]): Promise<Stand> {
  const admin = new Caller(server.base, { origin: server.base });
  await admin.signIn(ADMIN.email, ADMIN.password);
  let connectionId: string;
  if (engine === "sqlite") {
    const file = join(tmpdir(), `printing-${name}-${String(port)}.db`);
    rmSync(file, { force: true });
    writeFileSync(file, "");
    connectionId = ok(await admin.post<{ id: string }>("/api/v1/connections", { name: "marlow-press", engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
  } else connectionId = ok(await admin.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;

  const addOns = addOnKeys.map((key) => addOnBundle(key));
  for (const one of [...addOns.map((a) => ["add-ons", a] as const), ["apps", app] as const]) {
    const staged = await admin.post(`/api/v1/${one[0]}/upload?expectedSha512=${encodeURIComponent(one[1].integrity)}`, one[1].buffer);
    if (![200, 201].includes(staged.status)) throw new Error(`${one[1].key} upload: ${JSON.stringify(staged.body).slice(0, 800)}`);
  }
  const body = { key: app.key, version: app.version, connectionId };
  const plan = ok(await admin.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { ...body, addOns: addOns.map((a) => a.key) })).plan;
  if (!plan.installable) throw new Error(`not installable: ${JSON.stringify({ ...plan, create: undefined, references: undefined }).slice(0, 3000)}`);
  const installed = ok(await admin.post<{ rules: { skipped: unknown[] } }>("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: addOns.map((a) => ({ key: a.key, version: a.version })) }));
  if (installed.rules.skipped.length > 0) throw new Error(`the install skipped rules: ${JSON.stringify(installed.rules.skipped).slice(0, 3000)}`);
  ok(await admin.patch(`/api/v1/connections/${connectionId}`, { timezone: "Europe/London", currency: "GBP" }));
  await server.setClock(WEDNESDAY, true);
  const { jobId } = ok(await admin.post<{ jobId: string }>("/api/v1/apps/printing/sample-data"));
  await until(async () => {
    const job = ok(await admin.get<{ data: { status: string; attempts: number; lastError: string | null } }>(`/api/v1/jobs/${encodeURIComponent(jobId)}`)).data;
    if (job.status === "failed" || job.status === "cancelled") throw new Error(`the sample's job ${job.status}: ${String(job.lastError)}`);
    return job.status === "succeeded" ? true : undefined;
  }, "the sample to be added", 240_000);
  await server.setClock(WEDNESDAY);
  ok(await admin.put("/api/v1/public-api", { enabled: true }));
  ok(await admin.put("/api/v1/settings/email", { publicOrigin: server.base }));

  let moment = WEDNESDAY;
  let started = Date.now();
  const stand: Stand = {
    server,
    admin,
    connectionId,
    now: () => moment + (Date.now() - started),
    async nextHour() {
      moment = stand.now() + 61 * 60_000;
      started = Date.now();
      await server.setClock(moment);
    },
    data: (ref) => `/api/v1/data/${connectionId}/${encodeURIComponent(tableName(ref))}`,
    async rows(ref) {
      const out: Row[] = [];
      for (let offset = 0; ; offset += 200) {
        const page = ok(await admin.get<{ data: Row[] }>(`${stand.data(ref)}?limit=200&offset=${String(offset)}`)).data;
        out.push(...page);
        if (page.length < 200) return out;
      }
    },
    row: async (ref, id) => ok(await admin.get<{ data: Row }>(`${stand.data(ref)}/${encodeURIComponent(String(id))}`)).data,
    async create(who, ref, values) {
      const reply = await who.post<{ data: Row }>(stand.data(ref), { values });
      if (reply.status > 201) throw new Error(`create ${ref}: ${String(reply.status)} ${JSON.stringify(reply.body).slice(0, 800)}`);
      return reply.body.data;
    },
    change: (who, ref, id, values, from) => who.patch(`${stand.data(ref)}/${encodeURIComponent(String(id))}`, { values, ...(from === undefined ? {} : { from }) }),
    async set(who, ref, id, values, from) {
      const reply = await stand.change(who, ref, id, values, from);
      if (reply.status !== 200) throw new Error(`patch ${ref} ${String(id)} ${JSON.stringify(values)}: ${String(reply.status)} ${JSON.stringify(reply.body).slice(0, 800)}`);
      return (reply.body as { data: Row }).data;
    },
    async hire(role, who, screens) {
      const { roles } = ok(await admin.get<{ roles: { id: string; name: string }[] }>("/api/v1/roles"));
      const found = roles.find((r) => role.test(r.name));
      if (found === undefined) throw new Error(`no role ${String(role)} among ${roles.map((r) => r.name).join(", ")}`);
      const email = `${who.toLowerCase()}.${name.replace(/_/g, "-")}.${engine}@marlow-press-staff.dev`;
      const invited = ok(await admin.post<{ user: { id: string }; invite: { token: string } }>("/api/v1/users", { email, name: who, roleIds: [found.id] }), 201);
      const password = `${randomBytes(18).toString("base64url")}Aa1!`;
      ok(await new Caller(server.base, { origin: server.base }).post("/api/v1/auth/password/reset", { token: invited.invite.token, newPassword: password }));
      const caller = new Caller(server.base, { origin: server.base });
      if (screens) await caller.signInToScreens(email, password);
      else await caller.signIn(email, password);
      return { caller, id: invited.user.id };
    },
    async works(caller) {
      const cfg = (await loadStaffConfig({ hosted: true, base: "/apps/printing/staff/", pathname: null, fetch: caller.fetchAs(), onDocument: onStaffDocument }))!;
      const transport = createSessionTransport({
        tableOfRef: cfg.tables,
        connectionId: cfg.connectionId ?? undefined,
        staff: { csrfToken: cfg.csrfToken, timezone: cfg.timezone, timezoneSource: cfg.timezoneSource, serverTimezone: cfg.serverTimezone, currency: cfg.currency },
        fetchImpl: caller.fetchAs(),
      });
      // The screens read before they write: the session's write token comes with that.
      await transport.port.config();
      const said = Date.parse(String(cfg.now));
      return new AdminiumWorks(transport, cfg, { fetchImpl: caller.fetchAs(), skew: Number.isNaN(said) ? 0 : said - Date.now() });
    },
    async shop() {
      const originFetch: typeof fetch = (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("origin", server.base);
        return fetch(input, { ...init, headers });
      };
      const read = await readShop({ base: `${server.base}/apps/printing/customer/`, fetchImpl: originFetch, baked: {}, origin: server.base });
      if (read === null || read === "closed") throw new Error("the shop is not connected");
      const door = new AdminiumShop({ ...read, baseUrl: server.base }, { fetch: originFetch });
      const catalogue = await door.catalogue();
      useShop.setState({ catalogue });
      return { door, catalogue };
    },
  };
  return stand;
}

/** This checkout's app under another version, as an operator uploads it. */
export const thisApp = (manifest: string) => appBundle({ manifest });

/** Jobs of the catalogue's first sheet products, as its first choices make them. */
export function plainJobs(catalogue: Catalogue, count: number, qty?: number): BasketLine[] {
  return catalogue.products
    .filter((p) => p.kind === "sheet")
    .slice(0, count)
    .map((p, i) => ({ id: `j${String(i)}`, productId: p.id, choice: { ...firstChoice(catalogue, p), ...(qty === undefined ? {} : { qty }) }, design: null, features: [], artwork: [] }));
}

let placedCount = 0;
/** An order through the shop's own door, delivered to the works' own town, and the door still holding its link. */
export async function placeOrder(stand: Stand, who: string, more: Row = {}, jobs = 1, qty?: number): Promise<{ order: Row; door: AdminiumShop; token: string | null }> {
  const { door, catalogue } = await stand.shop();
  placedCount += 1;
  const customer = { name: `${who} Shah`, email: `${who.toLowerCase()}.${String(placedCount)}@marlow-press-customers.dev`, address_line1: "12 Quay Street", town: "Marlow", postcode: "SL7 1BT", delivery_method: "deliver", may_email: false, language: "en-US" };
  const body = orderBody({ ...customer, ...more }, plainJobs(catalogue, jobs, qty), true);
  const refused = (error: unknown) => {
    throw new Error(`refused: ${JSON.stringify((error as { refused?: unknown }).refused ?? String(error)).slice(0, 800)}`);
  };
  const quoted = await door.quote(body).catch(refused);
  const made = await door.place(body, `printing-van-${String(stand.connectionId).slice(-6)}-${String(placedCount)}-0123456789abcdef`, String(quoted.order["total"])).catch(refused);
  return { order: await stand.row("orders", made.order["id"]), door, token: made.link?.token ?? null };
}

export const jobsOf = async (stand: Stand, order: Row): Promise<Row[]> => (await stand.rows("jobs")).filter((l) => String(l["order_id"]) === String(order["id"])).sort((a, b) => num(a["id"]) - num(b["id"]));

/** A job's proof sent and approved, as the operator may do both. */
export async function approve(stand: Stand, job: Row): Promise<void> {
  const query = new URLSearchParams({ filename: "proof.pdf", connectionId: stand.connectionId, table: tableName("proofs"), column: "file" });
  const stored = ok(await stand.admin.send<{ ref: string }>("POST", `/api/v1/files?${query.toString()}`, PDF, { "content-type": "application/pdf" }), 201);
  const proof = await stand.create(stand.admin, "proofs", { job_id: job["id"], kind: "email", file: stored.ref });
  await stand.set(stand.admin, "proofs", proof["id"], { state: "approved" }, "sent");
}

/** A job approved, printed and ready, as the floor moves it. */
export async function finish(stand: Stand, who: Caller, job: Row): Promise<void> {
  await approve(stand, job);
  await stand.set(stand.admin, "jobs", job["id"], { stage: "printing" });
  await stand.set(who, "jobs", job["id"], { stage: "finishing" });
  await stand.set(who, "jobs", job["id"], { stage: "ready" });
}

/** Every job of it finished, and the order ready with the last. */
export async function makeReady(stand: Stand, who: Caller, order: Row): Promise<Row> {
  for (const job of await jobsOf(stand, order)) if (job["stage"] !== "cancelled") await finish(stand, who, job);
  return stand.set(who, "orders", order["id"], { status: "ready" });
}

// ── the office of Deliveries, and its driver ────────────────────────────────

export const iso = (at: number): string => new Date(at).toISOString();
const HOUR = 3_600_000;
/** Answers come by way of Adminium's queue, behind the mails of a whole morning. */
const HEARING = 90_000;

/** The rounds of one van and its driver. */
export function office(stand: Stand, planner: Caller, driver: Caller, driverId: string) {
  let count = 0;
  return {
    /** Puts stops on a round, and lets it out; the driver takes it. */
    async letOut(stops: readonly Row[]): Promise<Row> {
      count += 1;
      const vehicle = await stand.create(planner, "deliveries_vehicles", { name: `Van ${String(count)}`, plate: `MP ${String(100 + count)}` });
      const run = await stand.create(planner, "deliveries_runs", { day: iso(stand.now()).slice(0, 10), vehicle_id: vehicle["id"], driver_id: driverId, starts_at: iso(stand.now()), ends_at: iso(stand.now() + HOUR) });
      for (const [at, stop] of stops.entries()) await stand.set(planner, "deliveries_stops", stop["id"], { run_id: run["id"], position: at + 1, state: "planned" });
      await stand.set(planner, "deliveries_runs", run["id"], { state: "ready" });
      return stand.set(driver, "deliveries_runs", run["id"], { state: "out", left_said_at: iso(stand.now()) });
    },
    async home(run: Row): Promise<void> {
      await stand.set(driver, "deliveries_runs", run["id"], { state: "done", back_said_at: iso(stand.now()) });
      await stand.set(planner, "deliveries_runs", run["id"], { state: "closed", driver_id: null });
    },
    handOver: (stop: Row, values: Row) => stand.create(driver, "deliveries_handovers", { stop_id: stop["id"], said_at: iso(stand.now()), by_customer: values["kind"] === "door", ...values }),
    async failed(stop: Row, code: string): Promise<Row> {
      const reason = (await stand.rows("deliveries_fail_reasons")).find((r) => r["code"] === code || r["name"] === code)!;
      return stand.create(driver, "deliveries_tries", { stop_id: stop["id"], reason_id: reason["id"], said_at: iso(stand.now()) });
    },
  };
}

export const stopsOf = async (stand: Stand, order: Row): Promise<Row[]> =>
  (await stand.rows("deliveries_stops")).filter((s) => String(s["source_row"]) === String(order["id"]) && String(s["source_table"]).endsWith("orders")).sort((a, b) => num(a["id"]) - num(b["id"]));

/** Waits until the order says so, and says what it said last when it never does. */
export async function heard(stand: Stand, order: Row, what: string, is: (row: Row) => boolean, within = HEARING): Promise<Row> {
  const deadline = Date.now() + within;
  for (;;) {
    const row = await stand.row("orders", order["id"]);
    if (is(row)) return row;
    if (Date.now() > deadline) throw new Error(`never: ${what}; the order says ${JSON.stringify(Object.fromEntries(["status", "van_tells", "van_left_at", "due", "driver_due", "driver_mark", "driver_amount", "driver_brings", ...HEARD].map((ref) => [ref, row[ref]])))}`);
    await new Promise((done) => setTimeout(done, 500));
  }
}
export const staged =
  (n: number) =>
  (row: Row): boolean =>
    row["delivery_stage"] !== null && num(row["delivery_stage"]) === n;

/** The e-mails of one kind an order has in the outbox. */
export const mailsOf = async (stand: Stand, order: Row, kind: string): Promise<Row[]> => (await stand.rows("messages")).filter((m) => String(m["order_id"]) === String(order["id"]) && m["kind"] === kind);
