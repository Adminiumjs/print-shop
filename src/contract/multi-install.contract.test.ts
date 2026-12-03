/**
 * TWO INSTALLS OF THE SHOP ON ONE SERVER, ONE UPDATED, ONE NOT.
 *
 * A server serves one customer build per app key, the newest installed
 * version's, to every install of that app: on a partner server, updating
 * works A hands works B the new build while B's database, rules and manifest
 * are still the last release's. So this build must take its cue from each
 * install's own config, never from its own version. On SQLite, Postgres and
 * MySQL:
 *
 *   1. the last release (Print 0.2.8, its manifest and sample from its tag)
 *      installed on two databases, Old and New;
 *   2. this build uploaded (as the next version when it still says the
 *      released one) and New alone updated to it, in place;
 *   3. BOTH ARE SERVED THIS BUILD: each mount answers with this build's skin
 *      contract, and its own config;
 *   4. EACH CONFIG OFFERS WHAT ITS INSTALL TAKES: New takes a works' own skin
 *      and is served it; Old's manifest speaks no skin contract, so the same
 *      package is refused at attach and Old's config never carries one; New's
 *      works' logo, tagline and accent are read from its settings, Old's
 *      settings have none of those columns and the shop keeps its own;
 *   5. AN ORDER IS TAKEN ON BOTH through this build's door, quoted and placed,
 *      with nothing sent the old install would refuse;
 *   5b. THE LEGAL TEXTS VERSION goes only where the install takes it: New's
 *      config names the column and New's order records the version its shop
 *      showed; Old's config says nothing of it, so the door sends none to Old
 *      even when told a version was shown, and Old's order is taken as before;
 *   6. in a real browser both shops draw with no error: Old in Press, New in
 *      its skin with its works' own line under the name.
 *
 * It runs with `CONTRACT=1` where a built Adminium is, after
 * `npm run build:surface`, in a checkout that holds the release's commit.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { firstChoice } from "../shop/config.ts";
import { AdminiumShop, freshClientKey } from "../shop/door.ts";
import type { Catalogue } from "../shop/port.ts";
import { orderBody, useShop, type BasketLine } from "../shop/store.ts";
import { addOnBundle, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, skinBundle, until, type Bundle, type Engine, type Server } from "./harness.ts";
import { MANIFEST_TEXT } from "./release.ts";
import { ADMIN, emptyDatabase, WEDNESDAY } from "./works.ts";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
/** The commit Print 0.2.8, the last release, was released from (`v0.2.8`): what a partner's other works still runs. */
const RELEASED = "400d6ce";
const at = (path: string): string | null => {
  try {
    return execFileSync("git", ["-C", REPO, "show", `${RELEASED}:${path}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 });
  } catch {
    return null;
  }
};
const FROM_MANIFEST = at("manifest.json");
const built = existsSync(join(REPO, "dist-surface", "printing", "customer", "skin-contract.json"));
const why = missing() ?? missingAddOn("customiser") ?? (FROM_MANIFEST === null ? `no commit ${RELEASED} in this checkout` : built ? null : "no built customer surface (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the two-install contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 4980);
const SUFFIX = process.env["CONTRACT_DB_SUFFIX"] ?? "";
const CUSTOMER = { name: "Harbour Bakery", email: "orders@harbourbakery.example", address_line1: "12 Quay Street", town: "Marlow", postcode: "SL7 1BT", may_email: false, language: "en-US" };

type Json = Record<string, unknown>;
type Served = { publishableKey: string; tables?: Record<string, string>; publicKeys?: Record<string, string>; settings?: Record<string, unknown>; skin?: { key: string }; legal?: { version: number | null; legalVersion?: Record<string, string> } };

/** This build's manifest, as the next version when it still says the released one (the release bumps it). */
function thisBuild(released: string): { text: string; version: string } {
  const doc = JSON.parse(MANIFEST_TEXT) as Json;
  if (doc["version"] !== released) return { text: MANIFEST_TEXT, version: String(doc["version"]) };
  const [major, minor, patch] = released.split(".").map(Number);
  const version = `${String(major)}.${String(minor)}.${String((patch ?? 0) + 1)}`;
  return { text: JSON.stringify({ ...doc, version }, null, 2), version };
}

describe.skipIf(why !== null)(`two installs on one server, one on this build and one on the last release${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let customiser: Bundle & { key: string; version: string };
      let released = "";
      let next = "";
      const db: Record<string, string> = {};
      const slugs: Record<string, string> = {};
      const seeds = join(tmpdir(), `printing-two-installs-${engine}-${String(process.pid)}`);
      const mount = (name: string) => (slugs[name] === "" ? "/apps/printing/customer/" : `/apps/printing/${slugs[name]!}/customer/`);
      const config = async (name: string) => ok(await new Caller(server.base).get<Served>(`${mount(name)}surface-config.json`));
      /** What a door wrote, by its address: the bodies of its creates. */
      const written: { path: string; body: Json }[] = [];
      const door = (served: Served) =>
        new AdminiumShop(
          {
            baseUrl: server.base,
            publishableKey: served.publishableKey,
            ...(served.tables === undefined ? {} : { tables: served.tables }),
            ...(served.publicKeys === undefined ? {} : { publicKeys: served.publicKeys }),
            ...(served.settings === undefined ? {} : { settings: served.settings }),
            ...(served.legal?.legalVersion === undefined ? {} : { legalVersion: served.legal.legalVersion }),
          },
          {
            fetch: (input, init) => {
              const headers = new Headers(init?.headers);
              headers.set("origin", server.base);
              if (init?.method === "POST" && typeof init.body === "string") written.push({ path: new URL(String(input)).pathname, body: JSON.parse(init.body) as Json });
              return fetch(input, { ...init, headers });
            },
          },
        );
      const settingsRow = async (name: string) => {
        const table = encodeURIComponent((await config(name)).tables?.["settings"] ?? "printing_settings");
        return ok(await staff.get<{ data: Json[] }>(`/api/v1/data/${db[name]!}/${table}?limit=1`)).data[0]!;
      };

      /** The release on a database of its own, named `name`, its sample in. */
      async function works(name: string): Promise<void> {
        const dsn = emptyDatabase(engine as Engine, `printing_two_${name}_${engine}${SUFFIX}`);
        db[name] = ok(await staff.post<{ id: string }>("/api/v1/connections", { name, engine, dsn }), 201).id;
        const body = { key: "printing", version: released, connectionId: db[name] };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { ...body, addOns: [customiser.key] })).plan;
        if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 2000)}`);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, addOns: [{ key: customiser.key, version: customiser.version }], shippingUnticked: [] }));
        ok(await staff.patch(`/api/v1/connections/${db[name]!}`, { timezone: "Europe/London", currency: "GBP" }));
        const one = `?connectionId=${encodeURIComponent(db[name]!)}`;
        await server.setClock(WEDNESDAY, true);
        ok(await staff.post(`/api/v1/apps/printing/sample-data${one}`));
        await until(async () => (ok(await staff.get<{ loaded: boolean }>(`/api/v1/apps/printing/sample-data${one}`)).loaded ? true : undefined), `${name}'s sample to be added`);
        await server.setClock(WEDNESDAY);
        slugs[name] = ok(await staff.get<{ apps: { key: string; slug?: string; connectionName?: string | null }[] }>("/api/v1/apps")).apps.find((a) => a.key === "printing" && a.connectionName === name)?.slug ?? "";
      }

      beforeAll(async () => {
        const from = JSON.parse(FROM_MANIFEST!) as { version: string; sampleData: { file: string; addOns?: Record<string, { file: string }> } };
        released = from.version;
        mkdirSync(seeds, { recursive: true });
        for (const file of [from.sampleData.file, ...Object.values(from.sampleData.addOns ?? {}).map((one) => one.file)]) writeFileSync(join(seeds, file.replace(/^seeds\//, "")), at(file)!);
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, WEDNESDAY - 60_000, { database: `printing_two_${engine}${SUFFIX}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        customiser = addOnBundle("customiser");
        const stagedAddOn = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(customiser.integrity)}`, customiser.buffer);
        if (![200, 201].includes(stagedAddOn.status)) throw new Error(`add-on upload: ${JSON.stringify(stagedAddOn.body).slice(0, 600)}`);
        const old = appBundle({ manifest: FROM_MANIFEST!, seeds });
        const stagedOld = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(old.integrity)}`, old.buffer);
        if (![200, 201].includes(stagedOld.status)) throw new Error(`upload ${released}: ${JSON.stringify(stagedOld.body).slice(0, 1500)}`);
        await works("old");
        await works("new");
        ok(await staff.put("/api/v1/public-api", { enabled: true }));

        // This build, and New alone updated to it.
        const build = thisBuild(released);
        next = build.version;
        const app = appBundle({ built: true, manifest: build.text });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload ${next}: ${JSON.stringify(staged.body).slice(0, 1500)}`);
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: "printing", version: next, connectionId: db["new"] })).plan;
        if (!plan.installable) throw new Error(`the update is not installable: ${JSON.stringify(plan.problems).slice(0, 2000)}`);
        const updated = await staff.post<{ from: string; to: string }>(`/api/v1/apps/printing/update?connectionId=${encodeURIComponent(db["new"]!)}`, { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleTables: true, roleGrants: true });
        if (updated.status !== 200) throw new Error(`update: ${JSON.stringify(updated.body).slice(0, 1500)}`);
        expect([updated.body.from, updated.body.to]).toEqual([released, next]);
      }, 900_000);

      afterAll(async () => {
        await server?.stop();
        rmSync(seeds, { recursive: true, force: true });
      });

      it("keeps Old on the release and New on this build, and serves both this build", async () => {
        const apps = ok(await staff.get<{ apps: { key: string; version: string; connectionName?: string | null }[] }>("/api/v1/apps")).apps.filter((a) => a.key === "printing");
        expect(Object.fromEntries(apps.map((a) => [a.connectionName, a.version]))).toEqual({ old: released, new: next });
        for (const name of ["old", "new"]) {
          const contract = await fetch(`${server.base}${mount(name)}skin-contract.json`);
          expect(contract.status, name).toBe(200);
          expect(((await contract.json()) as Json)["app"], name).toBe("printing");
        }
      });

      it("offers a works' own skin to New alone: Old's manifest takes none, so it is refused there and never served", async () => {
        ok(await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(skinBundle("skins/fernlight").integrity)}`, skinBundle("skins/fernlight").buffer));
        const onOld = await staff.post("/api/v1/add-ons", { key: "local-fernlight-skin", version: "1.0.0", attachTo: ["printing"], connectionId: db["old"] });
        expect(onOld.status).toBe(422);
        expect(JSON.stringify(onOld.body)).toContain("SKIN_CONTRACT");
        ok(await staff.post("/api/v1/add-ons", { key: "local-fernlight-skin", version: "1.0.0", attachTo: ["printing"], connectionId: db["new"] }));
        expect((await config("new")).skin?.key).toBe("local-fernlight-skin");
        expect((await config("old")).skin).toBeUndefined();
      });

      it("reads the works' own look where the install keeps one, and the shop's own where it keeps none", async () => {
        const row = await settingsRow("new");
        const table = encodeURIComponent((await config("new")).tables?.["settings"] ?? "printing_settings");
        ok(await staff.patch(`/api/v1/data/${db["new"]!}/${table}/${String(row["id"])}`, { values: { tagline: "Letterpress since 1994", accent: "#0f5132" } }));
        const fresh = await door(await config("new")).catalogue();
        expect([fresh.works.tagline, fresh.works.accent]).toEqual(["Letterpress since 1994", "#0f5132"]);
        const oldRow = await settingsRow("old");
        for (const column of ["logo", "tagline", "accent", "accent_dark"]) expect(oldRow, column).not.toHaveProperty(column);
        const before = await door(await config("old")).catalogue();
        expect([before.works.logo, before.works.tagline, before.works.accent, before.works.accentDark]).toEqual([null, null, null, null]);
      });

      it("takes an order on both through this build's door, sending nothing the old install would refuse", async () => {
        for (const name of ["old", "new"]) {
          const shop = door(await config(name));
          const catalogue: Catalogue = await shop.catalogue();
          // The basket reads its products from the shop's store, as the page does.
          useShop.setState({ catalogue });
          const product = catalogue.products.find((p) => p.code === "business-cards")!;
          const line: BasketLine = { id: `l-${name}`, productId: product.id, choice: { ...firstChoice(catalogue, product), qty: 500 }, design: null, features: [], artwork: [] };
          const body = orderBody({ ...CUSTOMER, delivery_method: "collect" }, [line], true);
          const quoted = (await shop.quote(body)).order;
          const placed = (await shop.place(body, freshClientKey(), String(quoted["total"]))).order;
          expect(String(placed["number"]), name).toMatch(/^MP-\d+$/);
          expect(String(placed["total"]), name).toBe(String(quoted["total"]));
        }
      });

      it("sends the legal texts version only where the install takes it: New records the one its shop showed, Old is sent none and orders as before", async () => {
        // New's owner publishes its texts in Studio › Legal texts; Old's app keeps none with Adminium.
        const one = `?connectionId=${encodeURIComponent(db["new"]!)}`;
        for (const [kind, body] of Object.entries({ legal_notice: "Marlow Press Ltd, Marlow", privacy: "We keep your details to make your order.", terms: "Every job is printed to your own design." })) ok(await staff.put(`/api/v1/legal/apps/printing/drafts/${kind}${one}`, { body }));
        expect(ok(await staff.post<{ data: { number: number } }>(`/api/v1/legal/apps/printing/publish${one}`, {})).data.number).toBe(1);
        expect((await config("new")).legal).toMatchObject({ version: 1, legalVersion: { orders: "legal_version" } });
        expect((await config("old")).legal).toBeUndefined();

        for (const name of ["new", "old"]) {
          const shop = door(await config(name));
          const catalogue: Catalogue = await shop.catalogue();
          expect(catalogue.works.legal?.version ?? null, name).toBe(name === "new" ? 1 : null);
          useShop.setState({ catalogue });
          const product = catalogue.products.find((p) => p.code === "business-cards")!;
          const line: BasketLine = { id: `l-legal-${name}`, productId: product.id, choice: { ...firstChoice(catalogue, product), qty: 250 }, design: null, features: [], artwork: [] };
          const body = orderBody({ ...CUSTOMER, delivery_method: "collect" }, [line], true);
          const quoted = (await shop.quote(body)).order;
          written.length = 0;
          // Old is told a version was shown too: the door must still send it none.
          const placed = (await shop.place(body, freshClientKey(), String(quoted["total"]), 1)).order;
          const sent = written.find((w) => !w.path.endsWith("/dry-run"))!.body["values"] as Json;
          const table = encodeURIComponent((await config(name)).tables?.["orders"] ?? "printing_orders");
          const row = ok(await staff.get<{ data: Json }>(`/api/v1/data/${db[name]!}/${table}/${String(placed["id"])}`)).data;
          if (name === "new") {
            expect(sent["legal_version"]).toBe("1");
            expect(String(row["legal_version"])).toMatch(/^lgv_/);
            expect(row["terms_accepted_at"]).toBeTruthy();
          } else {
            expect(sent).not.toHaveProperty("legal_version");
            expect(row).not.toHaveProperty("legal_version");
            expect(String(placed["number"])).toMatch(/^MP-\d+$/);
          }
        }
      });

      it("draws both shops in a real browser with no error: Old in Press, New in its skin with its works' own line", async () => {
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
          const errors: string[] = [];
          page.on("pageerror", (e) => errors.push(String(e)));
          await page.goto(`${server.base}${mount("old")}`);
          await page.waitForSelector(".mp-header .mp-brand-name", { timeout: 20_000 });
          await page.waitForSelector(".mp-grid .mp-tile", { timeout: 20_000 });
          expect(await page.locator("[data-kit-slot]").count()).toBe(0);
          expect(await page.getAttribute("html", "data-kit-skin")).toBeNull();
          await page.goto(`${server.base}${mount("new")}`);
          await page.waitForSelector('[data-kit-slot="header"]', { timeout: 20_000 });
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-fernlight-skin");
          await page.waitForFunction(() => document.querySelector('[data-kit-slot="header"]')?.textContent?.includes("Letterpress since 1994") === true, null, { timeout: 20_000 });
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      }, 180_000);
    });
  });
});
