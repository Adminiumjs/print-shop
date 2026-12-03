/**
 * The shop's door, on the wire: the refs it calls by, the one write that
 * places an order exactly as it goes over HTTP (the order, its jobs, their
 * features and artwork, the retry key, the total shown), its dry run, an
 * artwork file sent for the order's jobs, and a refusal read back with the
 * field it names.
 */
import { describe, expect, it } from "vitest";

import { PUBLIC_REFS } from "../manifest/public.ts";
import { AdminiumShop } from "./door.ts";
import { ARTWORK_COLUMN, shopRefs } from "./refs.ts";
import { isShopError, type OrderBody } from "./port.ts";

interface Sent {
  method: string;
  path: string;
  query: Record<string, string>;
  body: unknown;
}

function wire(answers: Record<string, { status?: number; body: unknown }>): { fetch: typeof fetch; sent: Sent[] } {
  const sent: Sent[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    const raw = init?.body;
    const body = raw === undefined || raw === null ? null : typeof raw === "string" ? JSON.parse(raw) : "(file)";
    sent.push({ method, path: url.pathname, query: Object.fromEntries(url.searchParams), body });
    const answer = answers[`${method} ${url.pathname}`] ?? { status: 404, body: { error: { code: "PUBLIC_REF_NOT_FOUND", message: "no" } } };
    return new Response(JSON.stringify(answer.body), { status: answer.status ?? 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return { fetch: fetchImpl, sent };
}

const BODY: OrderBody = {
  values: { name: "Harbour Bakery", email: "hello@harbourbakery.example", address_line1: "12 Quay Street", town: "Marlow", postcode: "SL7 1BT", may_email: true, delivery_method: "deliver", language: "en-GB" },
  children: {
    jobs: [
      {
        values: { product_id: 1, qty: 500, material_option_id: 10, sides_option_id: 14, size_option_id: 12, lamination_option_id: 16, look: "matt", packaging_id: 3, proof_by_post: false, express: false, design_code: "DSGN-7Q2K-X4PA" },
        children: {
          job_features: [{ values: { option_id: 20 } }],
          artwork: [{ values: { name: "harbour-back.pdf", file: "U".repeat(32), side: "both", checks: { language: "en-US", rows: [{ check: "bleed", level: "warn", text: "No bleed." }] }, accepted: true } }],
        },
      },
    ],
  },
};

const SERVED = { baseUrl: "https://works.example", publishableKey: "adm_pub_shop", publicKeys: { order: "adm_pub_order" } };

describe("the shop's refs", () => {
  it("are the manifest's, named as Adminium names them", () => {
    const refs = shopRefs();
    for (const [name, ref] of Object.entries(refs)) expect(Object.values(PUBLIC_REFS), name).toContain(ref);
    expect(refs.placeOrder).toBe(PUBLIC_REFS.placeOrder);
    expect(shopRefs({ orders: "shop_orders" }).placeOrder).toBe("shop_orders_verified_2");
  });
});

describe("placing an order through the door", () => {
  it("sends the order, its jobs, their features and artwork, the retry key and the total shown in one write", async () => {
    const { fetch, sent } = wire({
      "POST /api/v1/public/records/printing_orders_verified_2": {
        status: 201,
        body: { data: { number: "MP-4127", total: "87.55", ready_by: "2026-08-10" }, children: { jobs: [{ data: { product_name: "Business cards", price: "66.46" } }] }, link: { key: "order", token: "LINKCODE0000000A", session: "S1", expiresAt: 4102444800000 } },
      },
    });
    const door = new AdminiumShop(SERVED, { fetch, humanCheck: false });
    const placed = await door.place(BODY, "basket-key-0123456789abcdef", "87.55");
    expect(sent).toEqual([
      {
        method: "POST",
        path: "/api/v1/public/records/printing_orders_verified_2",
        query: {},
        body: { values: { ...BODY.values, client_key: "basket-key-0123456789abcdef" }, children: BODY.children, expect: { total: "87.55" } },
      },
    ]);
    expect(placed.order["number"]).toBe("MP-4127");
    expect(placed.jobs[0]?.["price"]).toBe("66.46");
    expect(placed.link).toEqual({ token: "LINKCODE0000000A" });
    // The order's own key now holds the session the save opened: its page needs no claim.
    expect(door.orderClient?.session()?.token).toBe("S1");
  });

  describe("the legal texts version the page showed", () => {
    const CONFIG = (legal: unknown) => ({ data: { version: 1, side: "customer", timezone: "Europe/London", currency: "GBP", claim: null, refs: {}, ...(legal === undefined ? {} : { legal }) } });
    const PLACED = { status: 201, body: { data: { number: "MP-4128", total: "87.55" }, children: { jobs: [] }, link: { key: "order", token: "LINKCODE0000000B", session: "S2", expiresAt: 4102444800000 } } };

    it("is sent where this install's config says the order takes it, in the column it names", async () => {
      const { fetch, sent } = wire({ "GET /api/v1/public/config": { body: CONFIG({ scope: "ins_1", version: 3, legalVersion: { printing_orders_verified_2: "legal_version" } }) }, "POST /api/v1/public/records/printing_orders_verified_2": PLACED });
      await new AdminiumShop(SERVED, { fetch, humanCheck: false }).place(BODY, "basket-key-0123456789abcdef", "87.55", 3);
      const write = sent.find((one) => one.method === "POST")!.body as { values: Record<string, unknown> };
      expect(write.values["legal_version"]).toBe("3");
    });

    it("is never sent to an install that takes none (one not updated yet, served this build), nor while none was shown", async () => {
      for (const legal of [undefined, { scope: "ins_1", version: 3 }, { scope: "ins_1", version: 3, legalVersion: { printing_saved_quotes: "legal_version" } }]) {
        const { fetch, sent } = wire({ "GET /api/v1/public/config": { body: CONFIG(legal) }, "POST /api/v1/public/records/printing_orders_verified_2": PLACED });
        await new AdminiumShop(SERVED, { fetch, humanCheck: false }).place(BODY, "basket-key-0123456789abcdef", "87.55", 3);
        const write = sent.find((one) => one.method === "POST")!.body as { values: Record<string, unknown> };
        expect(write.values, JSON.stringify(legal)).not.toHaveProperty("legal_version");
      }
      const { fetch, sent } = wire({ "POST /api/v1/public/records/printing_orders_verified_2": PLACED });
      await new AdminiumShop(SERVED, { fetch, humanCheck: false }).place(BODY, "basket-key-0123456789abcdef", "87.55", null);
      expect(sent.map((one) => `${one.method} ${one.path}`)).toEqual(["POST /api/v1/public/records/printing_orders_verified_2"]);
    });

    it("reads Adminium's refusal of a version it no longer takes as LEGAL_VERSION_MOVED, with the newest number", async () => {
      const { fetch } = wire({
        "GET /api/v1/public/config": { body: CONFIG({ scope: "ins_1", version: 3, legalVersion: { printing_orders_verified_2: "legal_version" } }) },
        "POST /api/v1/public/records/printing_orders_verified_2": { status: 409, body: { error: { code: "LEGAL_VERSION_MOVED", message: "The legal texts changed while the page was open.", params: { latest: 3 } } } },
      });
      const refused = await new AdminiumShop(SERVED, { fetch, humanCheck: false }).place(BODY, "basket-key-0123456789abcdef", "87.55", 2).then(() => null, (error: unknown) => error);
      expect(isShopError(refused) ? [refused.refused.code, refused.refused.status] : refused).toEqual(["LEGAL_VERSION_MOVED", 409]);
    });

    it("reads the install's texts from Adminium with the shop's own key, and none from an Adminium that keeps none", async () => {
      const { fetch, sent } = wire({ "GET /api/v1/public/legal": { body: { data: { version: 2, publishedAt: "2026-12-02T09:30:00.000Z", texts: { terms: { body: "§ 1", source: "own" }, privacy: { body: "  ", source: "own" } }, identity: { name: "Marlow Press Ltd", address: "3 Market Square" } } } } });
      const answer = await new AdminiumShop(SERVED, { fetch, humanCheck: false }).legalTexts();
      expect(answer).toEqual({ version: 2, texts: { terms: "§ 1" }, identity: { name: "Marlow Press Ltd", address: "3 Market Square", email: null, phone: null } });
      expect(sent).toEqual([{ method: "GET", path: "/api/v1/public/legal", query: {}, body: null }]);
      const older = wire({});
      expect(await new AdminiumShop(SERVED, { fetch: older.fetch, humanCheck: false }).legalTexts()).toBeNull();
    });
  });

  it("dry-runs the same body without the retry key or the total", async () => {
    const { fetch, sent } = wire({
      "POST /api/v1/public/records/printing_orders_verified_2/dry-run": { body: { data: { total: "87.55" }, children: { jobs: [{ data: { price: "66.46" } }] } } },
    });
    const door = new AdminiumShop(SERVED, { fetch, humanCheck: false });
    const quoted = await door.quote(BODY);
    expect(sent[0]).toEqual({ method: "POST", path: "/api/v1/public/records/printing_orders_verified_2/dry-run", query: {}, body: { values: BODY.values, children: BODY.children } });
    expect(quoted).toEqual({ order: { total: "87.55" }, jobs: [{ price: "66.46" }] });
  });

  it("sends an artwork file for the order's jobs, into the job's artwork column", async () => {
    const { fetch, sent } = wire({
      "POST /api/v1/public/uploads": { status: 201, body: { data: { id: "U".repeat(32), name: "harbour-front.pdf", size: 4, kind: "pdf" } } },
    });
    const door = new AdminiumShop(SERVED, { fetch, humanCheck: false });
    const taken = await door.upload(new Blob(["%PDF"], { type: "application/pdf" }), "harbour-front.pdf");
    expect(sent).toEqual([{ method: "POST", path: "/api/v1/public/uploads", query: { ref: "printing_orders_verified_2", column: ARTWORK_COLUMN, name: "harbour-front.pdf" }, body: "(file)" }]);
    expect(ARTWORK_COLUMN).toBe("jobs.artwork.file");
    expect(taken).toEqual({ id: "U".repeat(32), name: "harbour-front.pdf", size: 4, kind: "pdf" });
  });

  it("reads an upload's refusal with its reason", async () => {
    const { fetch } = wire({ "POST /api/v1/public/uploads": { status: 415, body: { error: { code: "PUBLIC_UPLOAD_REFUSED", message: "not taken", params: { reason: "kind" } } } } });
    const door = new AdminiumShop(SERVED, { fetch, humanCheck: false });
    const error = await door.upload(new Blob(["x"]), "menu.docx").catch((e: unknown) => e);
    expect(isShopError(error) && [error.refused.code, error.refused.reason]).toEqual(["PUBLIC_UPLOAD_REFUSED", "kind"]);
  });

  it("reads a refusal with the job and column it names", async () => {
    const { fetch } = wire({
      "POST /api/v1/public/records/printing_orders_verified_2": {
        status: 400,
        body: { error: { code: "PUBLIC_WRITE_REFUSED", message: "refused", params: { child: "jobs", index: 0, column: "design_code", reason: "too-long", part: "name" } } },
      },
    });
    const door = new AdminiumShop(SERVED, { fetch, humanCheck: false });
    const error = await door.place(BODY, "basket-key-0123456789abcdef", "87.55").catch((e: unknown) => e);
    expect(isShopError(error)).toBe(true);
    if (!isShopError(error)) return;
    expect(error.refused).toMatchObject({ code: "PUBLIC_WRITE_REFUSED", child: "jobs", index: 0, column: "design_code", reason: "too-long" });
  });

  it("reads a changed price with the figures the save came to", async () => {
    const { fetch } = wire({
      "POST /api/v1/public/records/printing_orders_verified_2": {
        status: 409,
        body: { error: { code: "PUBLIC_PRICE_CHANGED", message: "moved", params: { total: "87.96", lines: { jobs: [{ data: { price: "66.80" } }] } } } },
      },
    });
    const door = new AdminiumShop(SERVED, { fetch, humanCheck: false });
    const error = await door.place(BODY, "basket-key-0123456789abcdef", "87.55").catch((e: unknown) => e);
    expect(isShopError(error) && error.refused.changed).toEqual({ order: { total: "87.96" }, jobs: [{ price: "66.80" }] });
  });
});

describe("paying online through the door", () => {
  it("asks whether the works takes payments online, and reads no answer as no", async () => {
    const { fetch, sent } = wire({ "GET /api/v1/public/payments/available": { body: { data: { online: true, test: true } } } });
    const door = new AdminiumShop(SERVED, { fetch, humanCheck: false });
    expect(await door.after().payOffer!()).toEqual({ online: true, test: true });
    expect(sent.map((s) => `${s.method} ${s.path}`)).toEqual(["GET /api/v1/public/payments/available"]);
    const quiet = new AdminiumShop(SERVED, { fetch: wire({}).fetch, humanCheck: false });
    expect(await quiet.after().payOffer!()).toEqual({ online: false, test: false });
  });

  it("starts the pay link of the order its own link opened, by the order's ref and key, never an amount", async () => {
    const { fetch, sent } = wire({ "POST /api/v1/public/payments/start": { body: { data: { payUrl: "https://works.example/pay/tok" } } } });
    const door = new AdminiumShop(SERVED, { fetch, humanCheck: false });
    door.orderClient!.adoptSession({ token: "S1", expiresAt: 4102444800000, level: "verified" });
    expect(await door.after().startPay!("link", 13)).toEqual({ payUrl: "https://works.example/pay/tok" });
    expect(sent).toEqual([{ method: "POST", path: "/api/v1/public/payments/start", query: {}, body: { ref: PUBLIC_REFS.orderByLink, id: "13" } }]);
    // The session the tab keeps across the pay page, and takes up again on the way back.
    expect(door.after().heldSession!("link")).toEqual({ token: "S1", expiresAt: 4102444800000 });
    const back = new AdminiumShop(SERVED, { fetch, humanCheck: false });
    back.after().resumeSession!("link", { token: "S1", expiresAt: 4102444800000 });
    expect(back.orderClient?.session()?.token).toBe("S1");
  });

  it("carries a rehearsing manager's write token, and nobody else's client carries one", async () => {
    const headers: (string | null)[] = [];
    const fetchImpl = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      headers.push(new Headers(init?.headers).get("x-adminium-csrf"));
      return new Response(JSON.stringify({ data: { payUrl: "https://works.example/pay/tok" } }), { status: 200, headers: { "content-type": "application/json" } });
    }) as typeof fetch;
    await new AdminiumShop({ ...SERVED, rehearsalToken: "csrf-rehearse" }, { fetch: fetchImpl, humanCheck: false }).after().startPay!("mine", 13);
    await new AdminiumShop(SERVED, { fetch: fetchImpl, humanCheck: false }).after().startPay!("mine", 13);
    expect(headers).toEqual(["csrf-rehearse", null]);
  });
});

describe("how a payment stands, through the door", () => {
  it("asks Adminium by the order's entry and key, and hands back its one word", async () => {
    const { fetch, sent } = wire({ "GET /api/v1/public/payments/state": { body: { data: { state: "confirming" } } } });
    const door = new AdminiumShop(SERVED, { fetch, humanCheck: false });
    door.orderClient!.adoptSession({ token: "S1", expiresAt: 4102444800000, level: "verified" });
    expect(await door.after().payState!("link", 13)).toBe("confirming");
    expect(sent).toEqual([{ method: "GET", path: "/api/v1/public/payments/state", query: { ref: PUBLIC_REFS.orderByLink, id: "13" }, body: null }]);
  });
});
