/**
 * A WORKS ON PRINT 0.2.9, THE LAST RELEASE, TAKES THIS ONE (product research, not legal advice).
 *
 * On SQLite, Postgres and MySQL:
 *
 *   1. Print 0.2.9 installed as it shipped (its manifest and sample, from the commit it was released from), the
 *      works in Germany with its EU parts on, its legal texts published in Adminium, a skin chosen;
 *   2. an order placed under version 1 of the texts, through this checkout's shop door;
 *   3. the update to this checkout's manifest, in place: refused until the operator allows the owner's new Forms
 *      tables (plan 91's reviews) and the checkout's wider public writes, then made;
 *   4. EVERY ORDER AS IT WAS: its figures and the legal texts version it was placed under; the skin and the
 *      owner's words as they were;
 *   5. Adminium's sidebar offers the Skin row by its new `requires` (Adminium 0.3.91): the server's own
 *      administrator holds every app role and right, so it is still offered;
 *   6. the shop still orders on the updated install, under the texts it shows.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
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
/** The commit Print 0.2.9, the last release, was released from (`v0.2.9`). */
const RELEASED = "2a13234";
const at = (path: string): string | null => {
  try {
    return execFileSync("git", ["-C", REPO, "show", `${RELEASED}:${path}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 });
  } catch {
    return null;
  }
};
const FROM_MANIFEST = at("manifest.json");
const THIS_VERSION = (JSON.parse(MANIFEST_TEXT) as { version: string }).version;
const built = existsSync(join(REPO, "dist-surface", "printing", "staff", "index.html"));
const why = missing() ?? missingAddOn("customiser") ?? (FROM_MANIFEST === null ? `no commit ${RELEASED} in this checkout` : null) ?? (built ? null : "no built surfaces (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the last release's update contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 4980);
const SUFFIX = process.env["CONTRACT_DB_SUFFIX"] ?? "";
const CUSTOMER = { name: "Heidi Vogel", email: "heidi@vogel-studio.dev", address_line1: "Hauptstr. 1", town: "Berlin", postcode: "10115", may_email: false, language: "de-DE" };
const money = (value: unknown) => Number(value).toFixed(2);

describe.skipIf(why !== null)(`Print 0.2.9 updated to this checkout${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      let served: { publishableKey: string; publicKeys?: Record<string, string>; tables?: Record<string, string>; settings?: Record<string, unknown> };
      const seeds = join(tmpdir(), `printing-last-seeds-${engine}-${String(process.pid)}`);
      const originFetch: typeof fetch = (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("origin", server.base);
        return fetch(input, { ...init, headers });
      };
      const browser = () => new AdminiumShop({ baseUrl: server.base, publishableKey: served.publishableKey, ...(served.tables === undefined ? {} : { tables: served.tables }), ...(served.publicKeys === undefined ? {} : { publicKeys: served.publicKeys }), ...(served.settings === undefined ? {} : { settings: served.settings }) }, { fetch: originFetch });
      const table = (ref: string) => encodeURIComponent(served?.tables?.[ref] ?? `printing_${ref}`);
      const rows = async (ref: string): Promise<Row[]> => ok(await staff.get<{ data: Row[] }>(`/api/v1/data/${connectionId}/${table(ref)}?limit=200`)).data;
      const change = (ref: string, id: unknown, values: Row) => staff.patch(`/api/v1/data/${connectionId}/${table(ref)}/${String(id)}`, { values });
      const one = () => `?connectionId=${encodeURIComponent(connectionId)}`;
      const lineOf = (catalogue: Catalogue, code: string, qty: number): BasketLine => {
        const product = catalogue.products.find((p) => p.code === code)!;
        return { id: `l-${code}`, productId: product.id, choice: { ...firstChoice(catalogue, product), qty }, design: null, features: [], artwork: [] };
      };
      const basket = (catalogue: Catalogue) => orderBody({ ...CUSTOMER, delivery_method: "deliver" }, [lineOf(catalogue, "business-cards", 500)], true);
      /** An order placed through this checkout's door, under the texts it shows. */
      const order = async (): Promise<Row> => {
        const shop = browser();
        const catalogue = await shop.catalogue();
        useShop.setState({ catalogue });
        const body = basket(catalogue);
        const quoted = (await shop.quote(body)).order;
        return (await shop.place(body, freshClientKey(), String(quoted["total"]), catalogue.works.legal?.version ?? null)).order;
      };

      let placed: Row;
      let before: Row;

      beforeAll(async () => {
        mkdirSync(seeds, { recursive: true });
        const from = JSON.parse(FROM_MANIFEST!) as { version: string; sampleData: { file: string; addOns?: Record<string, { file: string }> } };
        expect(from.version).toBe("0.2.9");
        for (const file of [from.sampleData.file, ...Object.values(from.sampleData.addOns ?? {}).map((x) => x.file)]) writeFileSync(join(seeds, file.replace(/^seeds\//, "")), at(file)!);
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, WEDNESDAY - 60_000, { database: `printing_last_${engine}${SUFFIX}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        const dsn = emptyDatabase(engine as Engine, `printing_last_works_${engine}${SUFFIX}`);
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
        // The works in Germany with its EU parts on, its texts published as version 1, its own skin and words.
        for (const [kind, text] of Object.entries({ legal_notice: "Marlow Druck GmbH, Hauptstraße 1, 10115 Berlin", privacy: "Wir verwenden Ihre Daten für Ihren Auftrag.", terms: "§ 1 Jeder Auftrag wird nach Ihrem Entwurf gedruckt.", withdrawal_info: "Für nach Ihrem Entwurf gedruckte Ware besteht kein Widerrufsrecht." })) {
          ok(await staff.put(`/api/v1/legal/apps/printing/drafts/${kind}${one()}`, { body: text }));
        }
        ok(await staff.post(`/api/v1/legal/apps/printing/publish${one()}`, {}));
        served = ok(await new Caller(server.base).get<typeof served>("/apps/printing/customer/surface-config.json"));
        const settings = (await rows("settings"))[0]!;
        ok(await change("settings", settings["id"], { home_country: "DE", tax_rate: 19, eu_on: 1, skin: "letterpress", tagline: "Gedruckt in Berlin." }));
        placed = await order();
        before = (await rows("orders")).find((o) => String(o["id"]) === String(placed["id"]))!;
      }, 600_000);

      afterAll(async () => {
        await server?.stop();
        rmSync(seeds, { recursive: true, force: true });
      });

      it("placed the order on 0.2.9 under version 1 of the texts", () => {
        expect(String(before["legal_version"])).toMatch(/^lgv_[0-9a-z]{26}$/i);
        expect(before["terms_accepted_at"]).toBeTruthy();
      });

      it("updates in place to this checkout once the owner's Forms tables are allowed, refused before", async () => {
        const app = appBundle({ manifest: MANIFEST_TEXT, built: true });
        expect(app.version).toBe(THIS_VERSION);
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 600)).toContain(staged.status);
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        // Plan 91: the owner reads and moderates Forms & surveys' reviews, and the checkout may say "don't ask me for a
        // review": refused until the operator allows the wider role tables and the wider public writes.
        const asked = await staff.post<{ error: { details: { reason: string; roleTables: { role: string; addOn: string; table: string }[] } } }>("/api/v1/apps/printing/update", { planChecksum: plan.checksum });
        expect(asked.status, JSON.stringify(asked.body).slice(0, 600)).toBe(422);
        expect(asked.body.error.details.reason).toBe("ROLE_TABLES_WIDER");
        expect(asked.body.error.details.roleTables.map((w) => [w.role, w.addOn, w.table])).toEqual([
          ["owner", "forms", "reviews"],
          ["owner", "forms", "review_totals"],
        ]);
        // As the update window sends it: the shop's own access ticked, or the checkout's changed entry waits for a yes.
        const reply = await staff.post<{ from: string; to: string }>("/api/v1/apps/printing/update", { planChecksum: plan.checksum, publicAccess: true, roleTables: true, publicWider: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect([reply.body.from, reply.body.to]).toEqual(["0.2.9", THIS_VERSION]);
        served = ok(await new Caller(server.base).get<typeof served>("/apps/printing/customer/surface-config.json"));
      });

      it("keeps every order, its legal texts version, the skin and the owner's words as they were", async () => {
        const after = (await rows("orders")).find((o) => String(o["id"]) === String(placed["id"]))!;
        for (const column of ["goods_total", "delivery", "subtotal", "tax", "total", "due"]) expect(money(after[column]), column).toBe(money(before[column]));
        expect([after["legal_version"], after["terms_accepted_at"]]).toEqual([before["legal_version"], before["terms_accepted_at"]]);
        const settings = (await rows("settings"))[0]!;
        expect([settings["skin"], settings["tagline"], String(settings["eu_on"])]).toEqual(["letterpress", "Gedruckt in Berlin.", "1"]);
      });

      it("offers the server's administrator the Skin row by its new requires", async () => {
        const boot = ok(await staff.get<{ data: { appSections?: { appKey: string; staff?: { items?: { id: string }[] } | null }[] } }>("/api/v1/bootstrap")).data;
        const items = (boot.appSections ?? []).find((section) => section.appKey === "printing")?.staff?.items?.map((item) => item.id) ?? [];
        expect(items).toContain("skin");
      });

      it("still orders on the updated install, under the texts it shows", async () => {
        const again = await order();
        const row = (await rows("orders")).find((o) => String(o["id"]) === String(again["id"]))!;
        expect((await browser().catalogue()).works.legal?.version).toBe(1);
        expect(String(row["legal_version"])).toBe(String(before["legal_version"]));
      });
    });
  });
});
