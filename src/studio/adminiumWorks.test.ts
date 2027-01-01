/**
 * THE WORKS' DOOR ON THE WIRE: what each write sends Adminium, byte for byte
 * as the data API and the files route read it — the state the screen saw
 * beside each move, a proof's PDF stored for the proofs' `file` column with
 * the session's token, the spoilage row, a rate saved to its own row, an
 * add-on switched for this app — and how each read comes back (the tables'
 * real names, SQLite's moments and yes/no, the delivery company found by the
 * contract it provides, a closed table read as empty).
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminiumWorks } from "./adminiumWorks.ts";
import { parseStaffConfig, SessionPortError, type SessionTransport } from "@adminiumjs/app-kit/staff";
import type { StaffConfig } from "./transport/staffConnection.ts";
import type { Row } from "./wire.ts";

const CONFIG: StaffConfig = {
  ...parseStaffConfig({})!,
  connectionId: "conn-1",
  installId: null,
  appName: "Marlow Press",
  tables: { jobs: "printing_jobs", orders: "printing_orders", proofs: "printing_proofs", spoils: "printing_spoils", settings: "printing_settings" },
  settings: { working_days: "mon,tue,wed,thu,fri", cutoff: "14:00" },
  timezone: "Europe/London",
  timezoneSource: "operator",
  serverTimezone: "Europe/London",
  currency: "GBP",
  now: "2026-08-05T09:20:00.000Z",
  user: { id: "usr_1", name: "Rosa Marlow", email: "rosa@marlowpress.example" },
  csrfToken: "tok",
  publicKeys: {},
  access: null,
  addOns: { customiser: { version: "1.0.19", settings: {}, tables: {} }, "shipping-dhl": { version: "1.0.19", settings: { demo_transport: true }, tables: { shipments: "shipments" } } },
  sharedTables: {},
  kit: null,
  payments: null,
};

interface Sent {
  method: string;
  path: string;
  body?: unknown;
}

/** A transport that answers reads from a table of paths and records every write. */
function transport(reads: Record<string, unknown> = {}): { t: SessionTransport; sent: Sent[] } {
  const sent: Sent[] = [];
  const t = {
    port: { config: async () => ({}) },
    connection: async () => "conn-1",
    get: async <T,>(path: string): Promise<T> => {
      sent.push({ method: "GET", path });
      const key = Object.keys(reads).find((k) => path.startsWith(k));
      if (key === undefined) return { data: [] } as T;
      const answer = reads[key];
      if (answer instanceof Error) throw answer;
      return answer as T;
    },
    mutate: async <T,>(path: string, method: string, body?: unknown): Promise<T> => {
      sent.push({ method, path, body });
      if (path.endsWith("/copy")) return { ref: "/api/v1/files/file_01J8Z6Q3M4N5P6R7S8T9V0W1YY/content" } as T;
      return { data: Object.assign({}, (body as { values?: Row })?.values ?? {}, { id: 77 }) } as T;
    },
  } as unknown as SessionTransport;
  return { t, sent };
}

const JOB: Row = { id: 1, order_id: 4126, stage: "printing" };

describe("the works' payments, through Adminium's own payment routes", () => {
  const paying: StaffConfig = { ...CONFIG, payments: { on: true, online: true, test: false, refund: true }, kit: { contract: 1, entry: "/assets/kit-abc.js", styles: [] } };
  const withTable = (t: SessionTransport) => Object.assign(t, { tableId: async (name: string) => `main.${name}` });
  // The add-ons list the counter's carrier is found in: none here.
  const reads = { "/api/v1/add-ons": { addOns: [] } };

  it("has none on an Adminium that does not say the works takes payments, and reads no payments table there", async () => {
    const { t, sent } = transport(reads);
    const door = new AdminiumWorks(t, CONFIG);
    expect(door.payments()).toBeNull();
    expect(door.facts().payments).toBeNull();
    await door.load();
    expect(sent.some((s) => s.path.includes("printing_payments"))).toBe(false);
  });

  it("reads an order's payment panel by its table and key", async () => {
    const { t, sent } = transport();
    (t as { mutate: unknown }).mutate = async (path: string, method: string, body?: unknown) => {
      sent.push({ method, path, body });
      return { data: { payable: { kind: "profile", connectionId: "conn-1", tableName: "main.printing_orders", rowKey: "4126" }, due: "0", mayChange: true, mayRefund: true, waiting: [], payments: [{ attemptId: "pat_1", refundable: "120.00", refunds: [{ id: "r1", amount: "12.00", state: "succeeded", createdAt: 5, by: "Rosa Marlow", reason: "requested_by_customer", note: "Flyers trimmed short" }, { id: "r2", amount: "1.00", state: "succeeded", createdAt: 6 }] }] } };
    };
    const panel = await new AdminiumWorks(withTable(t), paying).payments()!.state({ id: 4126 });
    expect(sent).toEqual([{ method: "POST", path: "/api/v1/payments/panel", body: { connectionId: "conn-1", table: "main.printing_orders", recordId: "4126" } }]);
    expect(panel).toEqual({
      payable: { kind: "profile", connectionId: "conn-1", tableName: "main.printing_orders", rowKey: "4126" },
      due: "0",
      mayChange: true,
      mayRefund: true,
      waiting: false,
      payments: [
        {
          attemptId: "pat_1",
          refundable: "120.00",
          refunds: [
            { id: "r1", amount: "12.00", state: "succeeded", createdAt: 5, by: "Rosa Marlow", reason: "requested_by_customer", note: "Flyers trimmed short" },
            // A reader Adminium tells nothing of who and why reads none.
            { id: "r2", amount: "1.00", state: "succeeded", createdAt: 6, by: null, reason: null, note: null },
          ],
        },
      ],
    });
  });

  it("copies the order's current pay link, and makes one only when there is none", async () => {
    const answers: unknown[] = [{ data: null }, { data: { link: { url: "https://pay.example/p/new", expiresAt: 9 }, replaced: false } }, { data: { url: "https://pay.example/p/held", expiresAt: 8 } }];
    const { t, sent } = transport();
    (t as { mutate: unknown }).mutate = async (path: string, method: string, body?: unknown) => {
      sent.push({ method, path, body });
      return answers.shift();
    };
    const pay = new AdminiumWorks(withTable(t), paying).payments()!;
    expect(await pay.link({ id: 4126 })).toEqual({ url: "https://pay.example/p/new", expiresAt: 9 });
    expect(await pay.link({ id: 4126 })).toEqual({ url: "https://pay.example/p/held", expiresAt: 8 });
    const payable = { kind: "profile", connectionId: "conn-1", tableName: "main.printing_orders", rowKey: "4126" };
    expect(sent).toEqual([
      { method: "POST", path: "/api/v1/payments/links/current", body: payable },
      { method: "POST", path: "/api/v1/payments/links", body: payable },
      { method: "POST", path: "/api/v1/payments/links/current", body: payable },
    ]);
  });

  it("records a payment taken by hand through Adminium, as the person signed in", async () => {
    const { t, sent } = transport();
    (t as { mutate: unknown }).mutate = async (path: string, method: string, body?: unknown) => {
      sent.push({ method, path, body });
      return { data: { key: "k".repeat(24), already: false, due: "0" } };
    };
    const said = await new AdminiumWorks(withTable(t), paying).payments()!.record({ id: 4126 }, { amount: "85.15", way: "card", approvalCode: "084213", last4: "4417", paidOn: "2026-08-05", key: "k".repeat(24) });
    expect(said).toEqual({ due: "0", already: false });
    expect(sent).toEqual([
      {
        method: "POST",
        path: "/api/v1/payments/record-payment",
        body: { connectionId: "conn-1", table: "main.printing_orders", recordId: "4126", amount: "85.15", way: "card", paidOn: "2026-08-05", note: null, approvalCode: "084213", last4: "4417", key: "k".repeat(24) },
      },
    ]);
  });

  it("reads the payments with the orders, and hands the kit's refund part the session's token", async () => {
    const { t, sent } = transport(reads);
    const door = new AdminiumWorks(t, paying);
    await door.load();
    expect(sent.some((s) => s.method === "GET" && s.path.startsWith("/api/v1/data/conn-1/printing_payments?"))).toBe(true);
    expect(door.facts().payments).toEqual({ on: true, online: true, test: false, refund: true });
    expect(door.payments()!.kit()).toMatchObject({ contract: 1, entry: "/assets/kit-abc.js", csrfToken: "tok" });
  });
});

describe("the writes, as Adminium reads them", () => {
  it("moves a job and an order with the state the screen saw", async () => {
    const { t, sent } = transport();
    const door = new AdminiumWorks(t, CONFIG);
    await door.moveJob(JOB, "finishing");
    await door.moveOrder({ id: 4119, status: "ready" }, "dispatched", { tracking: "00 34", dhl_service: "N" });
    expect(sent).toEqual([
      { method: "PATCH", path: "/api/v1/data/conn-1/printing_jobs/1", body: { values: { stage: "finishing" }, from: "printing" } },
      { method: "PATCH", path: "/api/v1/data/conn-1/printing_orders/4119", body: { values: { status: "dispatched", tracking: "00 34", dhl_service: "N" }, from: "ready" } },
    ]);
  });

  it("stores a proof's PDF for the proofs' file column, then sends the proof naming it", async () => {
    const { t, sent } = transport();
    const calls: { url: string; init: RequestInit }[] = [];
    const fetchImpl = (async (url: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(url), init: init ?? {} });
      return new Response(JSON.stringify({ ref: "/api/v1/files/file_01J8Z6Q3M4N5P6R7S8T9V0W1ZZ/content" }), { status: 201 });
    }) as typeof fetch;
    const door = new AdminiumWorks(t, CONFIG, { fetchImpl });
    const blob = new Blob(["%PDF-1.4"], { type: "application/pdf" });
    await door.sendProof({ job: { id: 2 }, kind: "post", file: { blob, filename: "proof-mp-4122.pdf" }, designVersionId: null, note: "Check the fold." });
    expect(calls[0]!.url).toBe("/api/v1/files?filename=proof-mp-4122.pdf&connectionId=conn-1&table=printing_proofs&column=file");
    expect(calls[0]!.init.method).toBe("POST");
    expect((calls[0]!.init.headers as Record<string, string>)["x-adminium-csrf"]).toBe("tok");
    expect(calls[0]!.init.body).toBe(blob);
    expect(sent).toEqual([
      { method: "POST", path: "/api/v1/data/conn-1/printing_proofs", body: { values: { job_id: 2, kind: "post", file: "/api/v1/files/file_01J8Z6Q3M4N5P6R7S8T9V0W1ZZ/content", note: "Check the fold." } } },
    ]);
  });

  it("says which install it is when it sends a proof's bytes round the transport", async () => {
    const { t } = transport();
    const calls: { url: string; init: RequestInit }[] = [];
    const fetchImpl = (async (url: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(url), init: init ?? {} });
      return new Response(JSON.stringify({ ref: "/api/v1/files/file_01J8Z6Q3M4N5P6R7S8T9V0W1ZZ/content" }), { status: 201 });
    }) as typeof fetch;
    const door = new AdminiumWorks(t, { ...CONFIG, installId: "inst-2" }, { fetchImpl });
    await door.sendProof({ job: { id: 2 }, kind: "post", file: { blob: new Blob(["%PDF-1.4"], { type: "application/pdf" }), filename: "p.pdf" }, designVersionId: null, note: "" });
    const headers = calls[0]!.init.headers as Record<string, string>;
    expect(headers["x-adminium-install"]).toBe("inst-2");
    expect(headers["x-adminium-csrf"]).toBe("tok");
  });

  it("copies the Customiser's proof of a design, and names the version it shows", async () => {
    const { t, sent } = transport();
    const door = new AdminiumWorks(t, CONFIG);
    await door.sendProof({ job: { id: 8 }, kind: "email", file: { copyOf: "file_01J8Z6Q3M4N5P6R7S8T9V0W1XA" }, designVersionId: 700, note: null });
    expect(sent.map((s) => [s.method, s.path, s.body])).toEqual([
      ["POST", "/api/v1/files/file_01J8Z6Q3M4N5P6R7S8T9V0W1XA/copy", { connectionId: "conn-1", table: "printing_proofs", column: "file" }],
      ["POST", "/api/v1/data/conn-1/printing_proofs", { values: { job_id: 8, kind: "email", file: "/api/v1/files/file_01J8Z6Q3M4N5P6R7S8T9V0W1YY/content", design_version_id: 700 } }],
    ]);
  });

  it("records spoilage as a row, sends a delivery quote and saves a rate", async () => {
    const { t, sent } = transport();
    const door = new AdminiumWorks(t, CONFIG);
    await door.spoil({ job: JOB, sheets: 12, note: null });
    await door.updateOrder({ id: 4127 }, { delivery_quote: 32.8, delivery_quote_state: "sent" });
    await door.saveRate("settings", { id: 1 }, { setup: 19 });
    expect(sent).toEqual([
      { method: "POST", path: "/api/v1/data/conn-1/printing_spoils", body: { values: { job_id: 1, qty: 12 } } },
      { method: "PATCH", path: "/api/v1/data/conn-1/printing_orders/4127", body: { values: { delivery_quote: 32.8, delivery_quote_state: "sent" } } },
      { method: "PATCH", path: "/api/v1/data/conn-1/printing_settings/1", body: { values: { setup: 19 } } },
    ]);
  });

  it("puts the countries on sale in step with a list, names one that has no name yet, and writes only what differs", async () => {
    const rows = { data: [{ id: 1, code: "DE", active: 1 }, { id: 2, code: "FR", active: false }, { id: 3, code: "ES", name: "Spanien", active: true }, { id: 4, code: "IT", active: 0 }] };
    const { t, sent } = transport({ "/api/v1/data/conn-1/printing_delivery_countries": rows });
    const tables = { ...CONFIG.tables, delivery_countries: "printing_delivery_countries" };
    await new AdminiumWorks(t, { ...CONFIG, tables }).followCountries(["FR", "ES"]);
    expect(sent.filter((one) => one.method !== "GET")).toEqual([
      { method: "PATCH", path: "/api/v1/data/conn-1/printing_delivery_countries/1", body: { values: { active: false } } },
      { method: "PATCH", path: "/api/v1/data/conn-1/printing_delivery_countries/2", body: { values: { active: true, name: "France" } } },
    ]);
  });

  it("switches an add-on on or off for this app alone", async () => {
    const { t, sent } = transport();
    await new AdminiumWorks(t, CONFIG).setAddOn("inventory", false);
    expect(sent).toEqual([{ method: "PATCH", path: "/api/v1/add-ons/inventory", body: { attachedTo: "printing", enabled: false } }]);
  });

  it("lists an add-on installed on two databases once, with this install's switch", async () => {
    const copy = (connectionId: string, hostInstall: string, enabled: boolean) => ({ key: "inventory", name: "Inventory", version: "1.0.19", connectionId, attachments: [{ attachedTo: "printing", enabled, hostInstall }], bundles: [] });
    const reply = { addOns: [copy("conn-1", "inst-1", true), copy("conn-2", "inst-2", false)] };
    const first = await new AdminiumWorks(transport({ "/api/v1/add-ons": reply }).t, { ...CONFIG, installId: "inst-1" }).addOns();
    expect(first.map((a) => [a.key, a.attached, a.enabled])).toEqual([["inventory", true, true]]);
    const second = await new AdminiumWorks(transport({ "/api/v1/add-ons": reply }).t, { ...CONFIG, connectionId: "conn-2", installId: "inst-2" }).addOns();
    expect(second.map((a) => [a.key, a.attached, a.enabled])).toEqual([["inventory", true, false]]);
    // A third database's install of the app, where it is not attached: listed once, not attached.
    const third = await new AdminiumWorks(transport({ "/api/v1/add-ons": reply }).t, { ...CONFIG, connectionId: "conn-3", installId: "inst-3" }).addOns();
    expect(third.map((a) => [a.key, a.attached, a.enabled])).toEqual([["inventory", false, false]]);
  });
});

describe("the reads", () => {
  it("finds the delivery company by the contract it provides, and reads what it booked", async () => {
    const { t, sent } = transport({
      "/api/v1/add-ons": { addOns: [{ key: "customiser", name: "Customiser", provides: [] }, { key: "shipping-dhl", name: "DHL Shipping", provides: [{ contract: "shipping-carrier", version: 1 }] }] },
      "/api/v1/data/conn-1/printing_jobs": { data: [{ id: 1, stage: "printing", express: 0, artwork_checked: 1, ready_by: "2026-08-10" }] },
      "/api/v1/data/conn-1/shipments": { data: [{ id: 5, order_reference: "MP-4119", created_at: "2026-08-05 10:24:00" }] },
    });
    const door = new AdminiumWorks(t, CONFIG);
    const data = await door.load();
    expect(door.facts().carrier).toEqual({ key: "shipping-dhl", name: "DHL Shipping" });
    expect(door.facts().addOnSettings["shipping-dhl"]).toEqual({ demo_transport: true });
    expect(data.jobs).toEqual([{ id: 1, stage: "printing", express: false, artwork_checked: true, ready_by: "2026-08-10" }]);
    // SQLite's wall time, read in the server's zone (British Summer Time): 09:24 UTC.
    expect(data.shipments).toEqual([{ id: 5, order_reference: "MP-4119", created_at: "2026-08-05T09:24:00.000Z" }]);
    expect(sent.some((s) => s.path.startsWith("/api/v1/data/conn-1/shipments?"))).toBe(true);
  });

  it("says what Adminium tells this install's legal texts still need, and nothing of it for an install whose app reads none", async () => {
    const { t, sent } = transport({ "/api/v1/add-ons": { addOns: [] }, "/api/v1/legal/apps/printing": { data: { reads: true, needs: { missing: ["privacy", "withdrawal_info"], identityMissing: true, importFailed: false } } } });
    const data = await new AdminiumWorks(t, CONFIG).load();
    expect(data.legalNeeds).toEqual(["privacy", "withdrawal", "identity"]);
    expect(sent.some((s) => s.path.startsWith("/api/v1/legal/apps/printing?connectionId="))).toBe(true);
    // An install from before, served this build, and a person Adminium tells nothing: the works reads its own settings.
    for (const answer of [{ data: { reads: false, needs: null } }, new SessionPortError("No.", 404, "NOT_FOUND")]) {
      const other = transport({ "/api/v1/add-ons": { addOns: [] }, "/api/v1/legal/apps/printing": answer });
      expect(await new AdminiumWorks(other.t, CONFIG).load()).not.toHaveProperty("legalNeeds");
    }
  });

  it("reads the bank holidays of England and Wales alone of the sets Holiday calendars keeps", async () => {
    const { t, sent } = transport({ "/api/v1/add-ons": { addOns: [] }, "/api/v1/data/conn-1/holiday_calendars_holidays": { data: [{ id: 141, country: "GB", region: "england-and-wales", day: "2026-12-25", name: "Christmas Day" }] } });
    const config = { ...CONFIG, addOns: { ...CONFIG.addOns, "holiday-calendars": { version: "1.0.19", settings: {}, tables: { holidays: "holiday_calendars_holidays" } } } };
    const data = await new AdminiumWorks(t, config).load();
    expect(data.holidays.map((h) => h["name"])).toEqual(["Christmas Day"]);
    const read = sent.find((s) => s.path.startsWith("/api/v1/data/conn-1/holiday_calendars_holidays?"))!;
    const where = JSON.parse(new URL(read.path, "http://x").searchParams.get("where")!) as unknown;
    expect(where).toEqual({ and: [{ column: "country", op: "eq", value: "GB" }, { column: "region", op: "eq", value: "england-and-wales" }] });
    expect(new URL(read.path, "http://x").searchParams.get("order")).toBe("day.asc");
  });

  it("reads a table its roles do not open as empty, and Adminium's log as nothing for who may not read it", async () => {
    const closed = new SessionPortError("No.", 403, "FORBIDDEN");
    const { t } = transport({ "/api/v1/add-ons": closed, "/api/v1/audit": closed, "/api/v1/data/conn-1/printing_spoils": closed });
    const door = new AdminiumWorks(t, { ...CONFIG, access: { tables: { jobs: ["read"] }, roles: [{ slug: "printing-press", name: "Press" }] } });
    const data = await door.load();
    expect(data.spoils).toEqual([]);
    expect(door.facts().carrier).toBeNull();
    expect(await door.activity()).toEqual([]);
    expect(door.who().roles).toEqual(["press"]);
    expect(door.who().can("jobs", "read")).toBe(true);
    expect(door.who().can("jobs", "update")).toBe(false);
  });

  describe("asks Adminium only for what the person's role reads", () => {
    const config = (role: string): StaffConfig => ({
      ...CONFIG,
      access: { tables: { jobs: ["read"] }, roles: [{ slug: `printing-${role}`, name: role }] },
      addOns: { ...CONFIG.addOns, "holiday-calendars": { version: "1.0.19", settings: {}, tables: { holidays: "holiday_calendars_holidays" } } },
    });
    const reads = {
      "/api/v1/data/conn-1/printing_jobs": { data: [{ id: 8, stage: "prepress", design_id: 70 }] },
      "/api/v1/data/conn-1/customiser_designs": { data: [{ id: 70, code: "HB-CARD" }] },
      "/api/v1/data/conn-1/customiser_design_versions": { data: [{ id: 700, design_id: 70, version: 1 }] },
    };
    const asked = (sent: Sent[]) => sent.filter((s) => s.method === "GET").map((s) => s.path.split("?")[0]!);

    it.each(["prepress", "press"])("%s: never Adminium's list of add-ons, nor the public holidays", async (role) => {
      const { t, sent } = transport(reads);
      const door = new AdminiumWorks(t, config(role));
      await door.load();
      expect(asked(sent)).not.toContain("/api/v1/add-ons");
      expect(asked(sent)).not.toContain("/api/v1/data/conn-1/holiday_calendars_holidays");
      expect(asked(sent)).toContain("/api/v1/data/conn-1/customiser_designs");
      expect(door.facts().carrier).toBeNull();
    });

    // Adminium tells a screens-only role which add-ons its app has (0.3.52): the counter books DHL's collection.
    it("the counter: the list of add-ons, to find the delivery company it books, and what it booked; never the public holidays", async () => {
      const dhl = { key: "shipping-dhl", name: "DHL Shipping", provides: [{ contract: "shipping-carrier", version: 1 }] };
      const { t, sent } = transport({ ...reads, "/api/v1/add-ons": { addOns: [dhl] }, "/api/v1/data/conn-1/shipments": { data: [{ id: 5, order_reference: "MP-4119" }] } });
      const door = new AdminiumWorks(t, config("counter"));
      const data = await door.load();
      expect(asked(sent)).toContain("/api/v1/add-ons");
      expect(door.facts().carrier).toEqual({ key: "shipping-dhl", name: "DHL Shipping" });
      expect(data.shipments.map((s) => s["order_reference"])).toEqual(["MP-4119"]);
      expect(asked(sent)).not.toContain("/api/v1/data/conn-1/holiday_calendars_holidays");
    });

    it("the counter on an Adminium that does not tell it (before 0.3.52): no delivery company, and the screens still load", async () => {
      const { t } = transport({ ...reads, "/api/v1/add-ons": new SessionPortError("No.", 403, "FORBIDDEN") });
      const door = new AdminiumWorks(t, config("counter"));
      await door.load();
      expect(door.facts().carrier).toBeNull();
    });

    it("the counter: whether a job names a design, never its versions or their files", async () => {
      const { t, sent } = transport({ ...reads, "/api/v1/add-ons": { addOns: [] } });
      const data = await new AdminiumWorks(t, config("counter")).load();
      expect(asked(sent)).not.toContain("/api/v1/data/conn-1/customiser_design_versions");
      expect(asked(sent)).not.toContain("/api/v1/data/conn-1/customiser_version_files");
      expect(data.designs).toHaveLength(1);
      expect(data.versions).toEqual([]);
    });

    it("prepress and the press: the design's versions and their files, for the panel", async () => {
      for (const role of ["prepress", "press"]) {
        const { t, sent } = transport(reads);
        await new AdminiumWorks(t, config(role)).load();
        expect(asked(sent), role).toContain("/api/v1/data/conn-1/customiser_design_versions");
        expect(asked(sent), role).toContain("/api/v1/data/conn-1/customiser_version_files");
      }
    });

    it("the owner: the list of add-ons and the public holidays too", async () => {
      const { t, sent } = transport({ ...reads, "/api/v1/add-ons": { addOns: [] } });
      await new AdminiumWorks(t, config("owner")).load();
      expect(asked(sent)).toContain("/api/v1/add-ons");
      expect(asked(sent)).toContain("/api/v1/data/conn-1/holiday_calendars_holidays");
      expect(asked(sent)).toContain("/api/v1/data/conn-1/customiser_design_versions");
    });
  });
});

describe("the skin package the shop wears, and who may open Studio's Skins", () => {
  afterEach(() => vi.unstubAllGlobals());
  /** A door on the staff side of `/apps/printing/`, its fetch answering each address from the table. */
  const doorAt = (answers: Record<string, Response | Error>) => {
    vi.stubGlobal("window", { location: { origin: "https://works.example", pathname: "/apps/printing/staff/skin" } });
    const asked: string[] = [];
    const fetchImpl = (async (url: RequestInfo | URL) => {
      asked.push(String(url));
      const answer = answers[String(url)];
      if (answer === undefined) return new Response("{}", { status: 404 });
      if (answer instanceof Error) throw answer;
      return answer;
    }) as typeof fetch;
    return { door: new AdminiumWorks(transport().t, CONFIG, { fetchImpl }), asked };
  };
  const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
  const CONFIG_AT = "https://works.example/apps/printing/customer/surface-config.json";

  it("reads the package's name from the shop's own config, and whether the server's admin chose it for every shop", async () => {
    expect(await doorAt({ [CONFIG_AT]: json({ skin: { key: "fernlight", name: "Fernlight" } }) }).door.skinPackage()).toEqual({ name: "Fernlight", server: false });
    expect(await doorAt({ [CONFIG_AT]: json({ skin: { key: "fernlight", name: "Fernlight", set: "server" } }) }).door.skinPackage()).toEqual({ name: "Fernlight", server: true });
    expect(await doorAt({ [CONFIG_AT]: json({ skin: { key: "fernlight", set: "install" } }) }).door.skinPackage()).toEqual({ name: "fernlight", server: false });
    expect(await doorAt({ [CONFIG_AT]: json({ skin: null }) }).door.skinPackage()).toBeNull();
    expect(await doorAt({}).door.skinPackage()).toBeNull();
  });

  it("offers Studio's Skins only to someone whose bootstrap names manifests.manage", async () => {
    const may = (answer: Response | Error) => doorAt({ "/api/v1/bootstrap": answer }).door.mayOpenStudioSkins();
    expect(await may(json({ data: { csrfToken: "tok", systemActions: ["manifests.manage", "users.manage"] } }))).toBe(true);
    expect(await may(json({ data: { csrfToken: "tok", systemActions: ["users.manage"] } }))).toBe(false);
    expect(await may(json({ data: { csrfToken: "tok" } }))).toBe(false);
    // A screens-only session can't read the bootstrap: no link.
    expect(await may(new Response("{}", { status: 403 }))).toBe(false);
    expect(await may(new TypeError("offline"))).toBe(false);
  });
});
