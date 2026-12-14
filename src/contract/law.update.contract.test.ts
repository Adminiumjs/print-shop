/**
 * A WORKS ON PRINT 0.2.7 TAKES THIS RELEASE, ITS PRICES AS THEY WERE (product
 * research, not legal advice).
 *
 * On SQLite, Postgres and MySQL, along the path a German works takes:
 *
 *   1. Print 0.2.7 installed as it shipped (its manifest and sample, from
 *      the commit it was released from), the works in Germany;
 *   2. ONE BUNDLE FOR EVERY INSTALL: this checkout's shop door (the
 *      customer build every install of the app is served once one is
 *      updated) opens the 0.2.7 install and places an order on it: it shows
 *      no EU part, sends nothing the old install would refuse, and the order
 *      is taken;
 *   3. the update to this checkout's manifest, in place;
 *   4. EVERY ORDER AS IT WAS: its goods, tax and total; whether its prices
 *      include VAT is 0, so no later write moves them;
 *   5. THE SAME BASKET, THE SAME PRICE: the rate card's figures are still
 *      before tax and tax is still added on top (the works has not said
 *      otherwise: no `set_up_at`, no `tax_mode`), while its EU parts now show;
 *   6. "Cancel a contract" works on the updated install;
 *   7. the owner says "My prices already include VAT": the same basket's
 *      total is now its typed prices, the VAT inside it.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons
 * checkout are, and says why it skipped otherwise.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { firstChoice } from "../shop/config.ts";
import { AdminiumShop, freshClientKey } from "../shop/door.ts";
import type { Catalogue, Row } from "../shop/port.ts";
import { orderBody, useShop, type BasketLine } from "../shop/store.ts";
import { addOnBundle, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine, type Server } from "../testing/contract-harness.ts";
import { MANIFEST_TEXT } from "./release.ts";
import { ADMIN, emptyDatabase, WEDNESDAY } from "../testing/contract-works.ts";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
/** The commit Print 0.2.7 was released from. */
const RELEASED = "afd7f68";
const at = (path: string): string | null => {
  try {
    return execFileSync("git", ["-C", REPO, "show", `${RELEASED}:${path}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 });
  } catch {
    return null;
  }
};
const FROM_MANIFEST = at("manifest.json");
const why = missing() ?? missingAddOn("customiser") ?? (FROM_MANIFEST === null ? `no commit ${RELEASED} in this checkout` : null);
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the update contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 4980);
const CUSTOMER = { name: "Heidi Vogel", email: "heidi@vogel-studio.dev", address_line1: "Hauptstr. 1", town: "Berlin", postcode: "10115", may_email: false, language: "de-DE" };
const money = (value: unknown) => Number(value).toFixed(2);
const cents = (value: unknown) => Math.round(Number(value) * 100);

describe.skipIf(why !== null)(`Print 0.2.7 updated to this checkout, its prices as they were${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      let served: { publishableKey: string; publicKeys?: Record<string, string>; tables?: Record<string, string>; settings?: Record<string, unknown> };
      const seeds = join(tmpdir(), `printing-law-seeds-${engine}-${String(process.pid)}`);
      const originFetch: typeof fetch = (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("origin", server.base);
        return fetch(input, { ...init, headers });
      };
      const browser = () => new AdminiumShop({ baseUrl: server.base, publishableKey: served.publishableKey, ...(served.tables === undefined ? {} : { tables: served.tables }), ...(served.publicKeys === undefined ? {} : { publicKeys: served.publicKeys }), ...(served.settings === undefined ? {} : { settings: served.settings }) }, { fetch: originFetch });
      const table = (ref: string) => encodeURIComponent(served?.tables?.[ref] ?? `printing_${ref}`);
      const rows = async (ref: string): Promise<Row[]> => ok(await staff.get<{ data: Row[] }>(`/api/v1/data/${connectionId}/${table(ref)}?limit=200`)).data;
      const change = (ref: string, id: unknown, values: Row) => staff.patch(`/api/v1/data/${connectionId}/${table(ref)}/${String(id)}`, { values });
      const lineOf = (catalogue: Catalogue, code: string, qty: number): BasketLine => {
        const product = catalogue.products.find((p) => p.code === code)!;
        return { id: `l-${code}`, productId: product.id, choice: { ...firstChoice(catalogue, product), qty }, design: null, features: [], artwork: [] };
      };
      /** The basket every step prices: 500 cards and 250 letterheads, delivered in Germany's home band. */
      const basket = (catalogue: Catalogue) => orderBody({ ...CUSTOMER, delivery_method: "deliver" }, [lineOf(catalogue, "business-cards", 500), lineOf(catalogue, "letterheads", 250)], true);

      let placed: Row;
      let before: Row;
      let quotedBefore: Row;

      beforeAll(async () => {
        mkdirSync(seeds, { recursive: true });
        const from = JSON.parse(FROM_MANIFEST!) as { version: string; sampleData: { file: string; addOns?: Record<string, { file: string }> } };
        expect(from.version).toBe("0.2.7");
        for (const file of [from.sampleData.file, ...Object.values(from.sampleData.addOns ?? {}).map((one) => one.file)]) writeFileSync(join(seeds, file.replace(/^seeds\//, "")), at(file)!);
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, WEDNESDAY - 60_000, { database: `printing_law_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        const dsn = emptyDatabase(engine as Engine, `printing_law_works_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`);
        connectionId = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "marlow-press", engine, dsn }), 201).id;
        const customiser = addOnBundle("customiser");
        const stagedAddOn = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(customiser.integrity)}`, customiser.buffer);
        if (![200, 201].includes(stagedAddOn.status)) throw new Error(`add-on upload: ${JSON.stringify(stagedAddOn.body).slice(0, 600)}`);
        const app = appBundle({ manifest: FROM_MANIFEST!, seeds });
        const uploaded = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(uploaded.status)) throw new Error(`upload: ${JSON.stringify(uploaded.body).slice(0, 600)}`);
        const body = { key: app.key, version: app.version, connectionId };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { ...body, addOns: [customiser.key] })).plan;
        if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 3000)}`);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, addOns: [{ key: customiser.key, version: customiser.version }], shippingUnticked: [] }));
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: "Europe/Berlin", currency: "EUR" }));
        await server.setClock(WEDNESDAY, true);
        ok(await staff.post("/api/v1/apps/printing/sample-data"));
        await until(async () => (ok(await staff.get<{ loaded: boolean }>("/api/v1/apps/printing/sample-data")).loaded ? true : undefined), "the sample to be added");
        await server.setClock(WEDNESDAY);
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        served = ok(await new Caller(server.base).get<typeof served>("/apps/printing/customer/surface-config.json"));
        const settings = (await rows("settings"))[0]!;
        // A works in Germany, on 0.2.7: its rate card typed before tax, tax added on top.
        ok(await change("settings", settings["id"], { home_country: "DE", tax_rate: 19 }));
      }, 600_000);

      afterAll(async () => {
        await server?.stop();
        rmSync(seeds, { recursive: true, force: true });
      });

      it("this checkout's shop opens the 0.2.7 install, shows no EU part, sends nothing new, and its order is taken", async () => {
        const shop = browser();
        const catalogue = await shop.catalogue();
        // The basket reads its products from the shop's store, as the page does.
        useShop.setState({ catalogue });
        expect(catalogue.works).toMatchObject({ euOn: false, vatIncluded: false, terms: null, withdrawalInfo: null, legalNotice: null });
        const body = basket(catalogue);
        quotedBefore = (await shop.quote(body)).order;
        placed = (await shop.place(body, freshClientKey(), String(quotedBefore["total"]))).order;
        before = (await rows("orders")).find((o) => String(o["id"]) === String(placed["id"]))!;
        expect(cents(before["total"])).toBe(cents(before["subtotal"]) + cents(before["tax"]));
        expect(cents(before["tax"])).toBe(Math.round((cents(before["subtotal"]) * 19) / 100));
      });

      it("updates in place to this checkout, with every order as it was", async () => {
        const app = appBundle({ manifest: MANIFEST_TEXT });
        expect(app.version).toBe((JSON.parse(MANIFEST_TEXT) as { version: string }).version);
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 600)).toContain(staged.status);
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const reply = await staff.post<{ from: string; to: string }>("/api/v1/apps/printing/update", { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleTables: true, roleGrants: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect([reply.body.from, reply.body.to]).toEqual(["0.2.7", app.version]);
        served = ok(await new Caller(server.base).get<typeof served>("/apps/printing/customer/surface-config.json"));

        const after = (await rows("orders")).find((o) => String(o["id"]) === String(placed["id"]))!;
        for (const column of ["goods_total", "delivery", "subtotal", "tax", "total", "due"]) expect(money(after[column]), column).toBe(money(before[column]));
        // Written, not left empty: the literal default the update writes into every row that was there.
        expect(String(after["vat_in_prices"])).toBe("0");
        expect(after["money_net"] === null || after["money_net"] === undefined ? null : String(after["money_net"])).toBe("1");
        const settings = (await rows("settings"))[0]!;
        expect([settings["set_up_at"] ?? null, settings["tax_mode"] ?? null, String(settings["vat_in_prices"]), String(settings["eu_on"])]).toEqual([null, null, "0", "1"]);
      });

      it("prices the same basket at the same price: tax still on top, while the EU parts now show", async () => {
        const shop = browser();
        const catalogue = await shop.catalogue();
        // The basket reads its products from the shop's store, as the page does.
        useShop.setState({ catalogue });
        expect(catalogue.works).toMatchObject({ euOn: true, vatIncluded: false });
        const now = (await shop.quote(basket(catalogue))).order;
        for (const column of ["goods_total", "delivery", "subtotal", "tax", "total"]) expect(money(now[column]), column).toBe(money(quotedBefore[column]));
        expect(String(now["vat_in_prices"])).toBe("0");
      });

      it("takes 'Cancel a contract' on the updated install", async () => {
        const made = await browser().after().withdraw({ name: CUSTOMER.name, order_ref: String(placed["number"]), scope: "all", email: CUSTOMER.email, language: "de-DE", client_key: freshClientKey() });
        expect(String(made["number"])).toMatch(/^WD-\d+$/);
      });

      it("once the owner says the prices include VAT, the same basket's total is its typed prices, the VAT inside it", async () => {
        const settings = (await rows("settings"))[0]!;
        ok(await change("settings", settings["id"], { tax_mode: "included" }));
        const shop = browser();
        const catalogue = await shop.catalogue();
        // The basket reads its products from the shop's store, as the page does.
        useShop.setState({ catalogue });
        expect(catalogue.works.vatIncluded).toBe(true);
        const now = (await shop.quote(basket(catalogue))).order;
        expect(money(now["subtotal"])).toBe(money(quotedBefore["subtotal"]));
        expect(money(now["total"])).toBe(money(now["subtotal"]));
        expect(cents(now["tax"])).toBe(Math.round((cents(now["subtotal"]) * 19) / 119));
        // The order placed before keeps its own maths.
        const old = (await rows("orders")).find((o) => String(o["id"]) === String(placed["id"]))!;
        expect(money(old["total"])).toBe(money(before["total"]));
      });
    });
  });
});
