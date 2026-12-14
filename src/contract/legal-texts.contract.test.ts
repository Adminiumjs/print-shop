/**
 * THE WORKS' LEGAL TEXTS KEPT BY ADMINIUM, FROM THE UPDATE OF THE LAST
 * RELEASE ON (product research, not legal advice).
 *
 * On SQLite, Postgres and MySQL, along the path a German works takes from
 * Print 0.2.8, whose legal texts lived in its own settings:
 *
 *   1. Print 0.2.8 installed as it shipped (its manifest and sample, from the
 *      commit it was released from), its four texts written in its settings,
 *      and an order placed on it through this build's door, which sends no
 *      version (the install takes none);
 *   2. the update to this build, in place: THE SETTINGS TEXTS BECOME VERSION 1
 *      in Adminium, once; the order from before keeps no version;
 *   3. THE SHOP SHOWS VERSION 1 and its order records it: Adminium's id of it,
 *      the moment the customer accepted it, not assumed; Adminium's text wins
 *      over the settings' from then on;
 *   4. A NEW VERSION PUBLISHED: the one before is still taken for two hours (a
 *      tab left open), then refused with the newest number; a number never
 *      published is refused; an order that sends none takes the newest and is
 *      marked assumed;
 *   5. THE CONFIRMATION prints the texts of the version the order was placed
 *      under, never one published since, with legal-kit's made-to-design line
 *      and the model form, and names the business the owner wrote in Studio,
 *      not the settings' name (the pay page and the mails name each install's
 *      own business).
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons
 * checkout are, in a checkout that holds the release's commit.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { NO_WITHDRAWAL } from "@adminiumjs/legal-kit";
import { PublicApiError } from "@adminiumjs/public-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { firstChoice } from "../shop/config.ts";
import { AdminiumShop, freshClientKey } from "../shop/door.ts";
import { servedLegalOf } from "../shop/legal-texts.ts";
import { isShopError, type Catalogue, type Row } from "../shop/port.ts";
import { orderBody, useShop, type BasketLine } from "../shop/store.ts";
import { addOnBundle, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine, type Server } from "../testing/contract-harness.ts";
import { sinkMail, type Mail } from "./mail.ts";
import { MANIFEST_TEXT } from "./release.ts";
import { ADMIN, emptyDatabase, WEDNESDAY } from "../testing/contract-works.ts";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
/** The commit Print 0.2.8, the last release, was released from (`v0.2.8`). */
const RELEASED = "400d6ce";
const at = (path: string): string | null => {
  try {
    return execFileSync("git", ["-C", REPO, "show", `${RELEASED}:${path}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 });
  } catch {
    return null;
  }
};
const FROM_MANIFEST = at("manifest.json");
const why = missing() ?? missingAddOn("customiser") ?? (FROM_MANIFEST === null ? `no commit ${RELEASED} in this checkout` : null);
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the legal texts contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 4980);
const SUFFIX = process.env["CONTRACT_DB_SUFFIX"] ?? "";
/** Made-up addresses on a domain not kept for examples: the outbox sends to them, so they reach the sink. */
const CUSTOMER = { name: "Heidi Vogel", email: "heidi@vogel-studio.dev", address_line1: "Hauptstr. 1", town: "Berlin", postcode: "10115", may_email: false, language: "de-DE" };
/** The works' four texts as 0.2.8 kept them in its settings. */
const KEPT = {
  legal_notice: "Marlow Press GmbH\nHauptstraße 1, 10115 Berlin",
  privacy: "We keep your details to make and deliver your order.",
  terms: "§ 1 Every job is printed to your own design. These are the works' terms of version one.",
  withdrawal_info: "There is no right of withdrawal for goods made to your design.",
};
const TERMS_2 = "§ 1 Every job is printed to your own design. These are the works' terms of version two.";
const HOURS = 60 * 60 * 1000;

type Json = Record<string, unknown>;
type Served = { publishableKey: string; tables?: Record<string, string>; publicKeys?: Record<string, string>; settings?: Record<string, unknown>; legal?: unknown };

/** This build's manifest, as the next version when it still says the released one (the release bumps it). */
function thisBuild(released: string): { text: string; version: string } {
  const doc = JSON.parse(MANIFEST_TEXT) as Json;
  if (doc["version"] !== released) return { text: MANIFEST_TEXT, version: String(doc["version"]) };
  const [major, minor, patch] = released.split(".").map(Number);
  const version = `${String(major)}.${String(minor)}.${String((patch ?? 0) + 1)}`;
  return { text: JSON.stringify({ ...doc, version }, null, 2), version };
}

describe.skipIf(why !== null)(`the works' legal texts kept by Adminium, from the update of Print 0.2.8 on${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      let served: Served;
      let released = "";
      let before: Row;
      const seeds = join(tmpdir(), `printing-legal-texts-${engine}-${String(process.pid)}`);
      const one = () => `?connectionId=${encodeURIComponent(connectionId)}`;
      const originFetch: typeof fetch = (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("origin", server.base);
        return fetch(input, { ...init, headers });
      };
      const legalVersion = (s: Served) => servedLegalOf(s.legal);
      /** A new browser: this build's door, holding no session, told what the install's config says. */
      const browser = () => {
        const taken = legalVersion(served);
        return new AdminiumShop(
          { baseUrl: server.base, publishableKey: served.publishableKey, ...(served.tables === undefined ? {} : { tables: served.tables }), ...(served.publicKeys === undefined ? {} : { publicKeys: served.publicKeys }), ...(taken === null ? {} : { legalVersion: taken }) },
          { fetch: originFetch },
        );
      };
      const table = (ref: string) => encodeURIComponent(served?.tables?.[ref] ?? `printing_${ref}`);
      const rows = async (ref: string): Promise<Row[]> => ok(await staff.get<{ data: Row[] }>(`/api/v1/data/${connectionId}/${table(ref)}?limit=200`)).data;
      const orderRow = async (id: unknown) => (await rows("orders")).find((o) => String(o["id"]) === String(id))!;
      const change = (ref: string, id: unknown, values: Row) => staff.patch(`/api/v1/data/${connectionId}/${table(ref)}/${String(id)}`, { values });
      const mailTo = (address: string, match: RegExp) =>
        until(async () => (await sinkMail(server.sink)).filter((m: Mail) => m.to.includes(address) && match.test(`${m.subject}\n${m.text}`)).at(-1), `an e-mail to ${address} matching ${String(match)}`, 90_000);
      const lineOf = (catalogue: Catalogue, code: string, qty: number): BasketLine => {
        const product = catalogue.products.find((p) => p.code === code)!;
        return { id: `l-${code}`, productId: product.id, choice: { ...firstChoice(catalogue, product), qty }, design: null, features: [], artwork: [] };
      };
      /** An order of 250 cards, collected, placed through this build's door with the version given (null: none). */
      async function order(version: number | null, email = CUSTOMER.email): Promise<Row> {
        const shop = browser();
        const catalogue = await shop.catalogue();
        // The basket reads its products from the shop's store, as the page does.
        useShop.setState({ catalogue });
        const body = orderBody({ ...CUSTOMER, email, delivery_method: "collect" }, [lineOf(catalogue, "business-cards", 250)], true);
        const quoted = await shop.quote(body);
        return (await shop.place(body, freshClientKey(), String(quoted.order["total"]), version)).order;
      }
      /** The owner writes a text in Studio › Legal texts and publishes the install's next version. */
      async function publish(texts: Partial<Record<keyof typeof KEPT, string>>): Promise<number> {
        for (const [kind, body] of Object.entries(texts)) ok(await staff.put(`/api/v1/legal/apps/printing/drafts/${kind}${one()}`, { body }));
        return ok(await staff.post<{ data: { number: number } }>(`/api/v1/legal/apps/printing/publish${one()}`, {})).data.number;
      }
      // The client's own reading of the refusal (`legalVersionMoved`, public-client 0.3.87), as the shop's page gets it.
      const refusalOf = (error: unknown) => (isShopError(error) ? { code: error.refused.code, latest: error.refused.raw instanceof PublicApiError ? (error.refused.raw.legalVersionMoved?.latest ?? null) : null } : { code: String(error), latest: null });

      beforeAll(async () => {
        mkdirSync(seeds, { recursive: true });
        const from = JSON.parse(FROM_MANIFEST!) as { version: string; sampleData: { file: string; addOns?: Record<string, { file: string }> } };
        released = from.version;
        expect(released).toBe("0.2.8");
        for (const file of [from.sampleData.file, ...Object.values(from.sampleData.addOns ?? {}).map((one) => one.file)]) writeFileSync(join(seeds, file.replace(/^seeds\//, "")), at(file)!);
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, WEDNESDAY - 60_000, { database: `printing_lt_${engine}${SUFFIX}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        const dsn = emptyDatabase(engine as Engine, `printing_lt_works_${engine}${SUFFIX}`);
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
        served = ok(await new Caller(server.base).get<Served>("/apps/printing/customer/surface-config.json"));
        // A works in Germany on 0.2.8: its four texts written where that release kept them.
        const settings = (await rows("settings"))[0]!;
        ok(await change("settings", settings["id"], { home_country: "DE", ...KEPT }));
      }, 900_000);

      afterAll(async () => {
        await server?.stop();
        rmSync(seeds, { recursive: true, force: true });
      });

      it("takes an order on 0.2.8 through this build's door, which sends no version: the install takes none", async () => {
        expect(served.legal ?? null).toBeNull();
        const shop = browser();
        const catalogue = await shop.catalogue();
        // Adminium keeps no text for an install whose app says nothing of them: the shop shows its settings' own.
        expect(catalogue.works.legal?.version ?? null).toBeNull();
        expect(catalogue.works.terms).toBe(KEPT.terms);
        // Even told a version was shown, the door sends none to an install that takes none.
        before = await order(1);
        expect(String(before["number"])).toMatch(/^MP-\d+$/);
        const row = await orderRow(before["id"]);
        expect(row).not.toHaveProperty("legal_version");
      });

      it("updates in place to this build, and the texts the settings kept become version 1, once", async () => {
        const build = thisBuild(released);
        const app = appBundle({ manifest: build.text });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 600)).toContain(staged.status);
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: app.key, version: build.version, connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const reply = await staff.post<{ from: string; to: string }>(`/api/v1/apps/printing/update${one()}`, { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleTables: true, roleGrants: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect([reply.body.from, reply.body.to]).toEqual([released, build.version]);
        served = ok(await new Caller(server.base).get<Served>("/apps/printing/customer/surface-config.json"));

        // Its config now says where an order takes the version, and which version is newest.
        expect(served.legal).toMatchObject({ version: 1, legalVersion: { orders: "legal_version" } });
        const read = ok(await new Caller(server.base, { authorization: `Bearer ${served.publishableKey}`, origin: server.base }).get<{ data: { version: number; texts: Record<string, { body: string }>; identity: Json | null } }>("/api/v1/public/legal")).data;
        expect(read.version).toBe(1);
        expect(Object.fromEntries(Object.entries(read.texts).map(([kind, text]) => [kind, text.body]))).toEqual(KEPT);
        // The business is the works' settings', read live while the owner has named none in Studio.
        expect(read.identity).toMatchObject({ name: "Marlow Press" });
        const versions = ok(await staff.get<{ data: { versions: { number: number; cause: string }[] } }>(`/api/v1/legal/apps/printing/versions${one()}`)).data.versions;
        expect(versions.map((v) => [v.number, v.cause])).toEqual([[1, "import"]]);

        // The order from before was placed under no version Adminium kept: it says so, and its figures stand.
        const row = await orderRow(before["id"]);
        expect([row["legal_version"] ?? null, row["terms_accepted_at"] ?? null, row["legal_assumed"] ?? null]).toEqual([null, null, null]);
      });

      it("shows version 1, Adminium's text winning over the settings' from now on, and its order records it", async () => {
        const settings = (await rows("settings"))[0]!;
        ok(await change("settings", settings["id"], { terms: "An edit in the settings, after the update." }));
        const catalogue = await browser().catalogue();
        expect(catalogue.works.legal?.version).toBe(1);
        expect(catalogue.works.terms).toBe(KEPT.terms);
        const placed = await order(1);
        const row = await orderRow(placed["id"]);
        expect(String(row["legal_version"])).toMatch(/^lgv_[0-9a-z]{26}$/i);
        expect(row["terms_accepted_at"]).toBeTruthy();
        expect([false, 0, "0", "false"]).toContain(row["legal_assumed"]);
      });

      it("takes the version before a publish for two hours, then refuses it with the newest; refuses a number never published", async () => {
        expect(await publish({ terms: TERMS_2 })).toBe(2);
        // A tab left open through the publish: still taken.
        const grace = await orderRow((await order(1, "grace@vogel-studio.dev"))["id"]);
        expect(String(grace["legal_version"])).toMatch(/^lgv_/);
        const unknown = await order(99, "unknown@vogel-studio.dev").then(() => null, (error: unknown) => error);
        expect(refusalOf(unknown)).toEqual({ code: "LEGAL_VERSION_MOVED", latest: 2 });
        await server.setClock(WEDNESDAY + 3 * HOURS);
        const stale = await order(1, "stale@vogel-studio.dev").then(() => null, (error: unknown) => error);
        expect(refusalOf(stale)).toEqual({ code: "LEGAL_VERSION_MOVED", latest: 2 });
        // Read again, as the page does on that refusal: the newest is shown and taken.
        const catalogue = await browser().catalogue();
        expect([catalogue.works.legal?.version, catalogue.works.terms]).toEqual([2, TERMS_2]);
        const fresh = await orderRow((await order(2, "fresh@vogel-studio.dev"))["id"]);
        expect(String(fresh["legal_version"])).not.toBe(String(grace["legal_version"]));
      });

      it("gives an order that sends none (a page from before) the newest version, marked assumed", async () => {
        const assumed = await orderRow((await order(null, "assumed@vogel-studio.dev"))["id"]);
        const two = await orderRow((await order(2, "two@vogel-studio.dev"))["id"]);
        expect(String(assumed["legal_version"])).toBe(String(two["legal_version"]));
        expect([true, 1, "1", "true"]).toContain(assumed["legal_assumed"]);
      });

      it("confirms an order with the texts of its version, never one published since, and the business the owner named in Studio", async () => {
        ok(await staff.put(`/api/v1/legal/apps/printing/identity${one()}`, { name: "Marlow Druck GmbH", address: "Hauptstraße 1\n10115 Berlin", email: "post@marlow-druck.dev" }));
        const placed = await order(2, "confirm@vogel-studio.dev");
        // Published after the order: never in its confirmation.
        expect(await publish({ terms: "§ 1 Version three, published after the order." })).toBe(3);
        const mail = await mailTo("confirm@vogel-studio.dev", new RegExp(String(placed["number"])));
        expect(mail.text).toContain(TERMS_2);
        expect(mail.text).not.toContain("Version three");
        expect(mail.text).toContain(NO_WITHDRAWAL["de-DE"].printedToDesign);
        expect(mail.text).toContain(KEPT.withdrawal_info);
        expect(mail.text).toContain("Muster-Widerrufsformular");
        expect(mail.text).toContain("An Marlow Druck GmbH, Hauptstraße 1");
        expect(mail.text).toContain("post@marlow-druck.dev");
      });
    });
  });
});
