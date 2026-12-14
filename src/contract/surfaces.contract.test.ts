/**
 * SEVERAL CUSTOMER SURFACES, ON A BUILT ADMINIUM (plan 84 F4; Adminium 0.3.91).
 *
 * Print Shop installed with its sample and its built customer side, as an
 * operator installs it, with the manifest that ships, whose settings and
 * "Cancel a contract" are `everySurface`. The owner adds two surfaces beside
 * the works' own, each on a domain of its own: "Trade", open to the customers
 * the works invited, and "Shut", switched off. Driven through the shop's own
 * door (`AdminiumShop`) and its config read, as a browser on each domain asks:
 *
 * - the config names each surface (`surfaceOf`), and serves the switched-off
 *   one, so the shop can say closed beside its legal pages;
 * - a stranger on Trade is refused the catalogue with
 *   `401 SURFACE_SIGN_IN_REQUIRED`, heard as the sign-in gate, and still reads
 *   the works' settings and Adminium's legal texts; the works' own address is
 *   open to all, as it always was;
 * - signed in with an address not on Trade's list: `403 SURFACE_NOT_MEMBER`;
 * - an invited address's link opened on the works' own address is refused
 *   `409 SURFACE_ELSEWHERE` with Trade's address, spending nothing, and the
 *   shop reads that address from the refusal (`<home>/c#<token>`); the same
 *   link then opens once on Trade's domain, and the catalogue reads there;
 * - on Shut the catalogue is refused `403 SURFACE_CLOSED`, heard as closed;
 *   the settings and the legal texts still read, "Cancel a contract" is
 *   taken, any other write is refused;
 * - Adminium's sidebar offers the Skin row to the owner, who may change the skin, and to no copy of the
 *   counter's role (the row's `requires`, a column write, Adminium 0.3.91);
 * - in a real browser on each domain: Shut draws "This shop is closed" in
 *   place of the products, with the legal band and no basket, and its terms as
 *   on any surface; Trade asks a stranger to sign in, and its sign-in link's
 *   page (`/c`) opens;
 * - last, the works' key taken back: its config answers `503 SURFACE_CLOSED`
 *   on every surface, and the shop draws "This shop is closed" alone.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons
 * checkout are, after `npm run build:surface`. Product research, not legal
 * advice.
 */
import { existsSync } from "node:fs";
import { request } from "node:http";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { AdminiumShop, freshClientKey, type ShopServed } from "../shop/door.ts";
import { elsewhereOf } from "../shop/gate.ts";
import { isShopError, type SurfaceGate } from "../shop/port.ts";
import { surfaceOf } from "../shop/served.ts";
import { Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "../testing/contract-harness.ts";
import { sinkMail, type Mail } from "./mail.ts";
import { MANIFEST_TEXT } from "./release.ts";
import { openWorks, type Works } from "../testing/contract-works.ts";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
const built = existsSync(join(REPO, "dist-surface", "printing", "customer", "index.html"));
const why = missing() ?? missingAddOn("customiser") ?? (built ? null : "no built customer surface (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the surfaces contract must run here, and cannot: ${why}`);
vi.setConfig({ testTimeout: 240_000 });
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 4980);

/** The surfaces' own domains: made up, never resolved (the request names each as its `Host`). */
const TRADE = "trade.marlow-press-guests.dev";
const SHUT = "closed.marlow-press-guests.dev";
const CONFIG = "/apps/printing/customer/surface-config.json";
const TERMS = "Every job is printed to your own design, as Marlow Press wrote it.";

/**
 * A browser on one of the works' domains: Node's fetch always says the address it dials as the `Host`, so this one
 * dials the server and says the domain, as a request that came through the domain's DNS does.
 */
function on(base: string, host: string): typeof fetch {
  const origin = `https://${host}`;
  return ((input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((resolve, reject) => {
      const url = new URL(String(input), base);
      const headers = Object.fromEntries(new Headers(init?.headers).entries());
      const req = request({ hostname: url.hostname, port: url.port, path: `${url.pathname}${url.search}`, method: init?.method ?? "GET", headers: { ...headers, host, origin } }, (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          const status = res.statusCode ?? 500;
          const body = status === 204 || status === 304 ? null : Buffer.concat(chunks);
          const out = new Headers();
          for (const [name, value] of Object.entries(res.headers)) if (typeof value === "string") out.set(name, value);
          resolve(new Response(body, { status, headers: out }));
        });
      });
      req.on("error", reject);
      if (init?.body !== undefined && init.body !== null) req.write(typeof init.body === "string" ? init.body : Buffer.from(init.body as ArrayBuffer));
      req.end();
    })) as typeof fetch;
}

describe.skipIf(why !== null)(`several customer surfaces, on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let works: Works;
      let shopKey = "";
      const MEMBER = `ana.trade.${engine}@marlow-press-guests.dev`;
      const OUTSIDER = `olu.walkin.${engine}@marlow-press-guests.dev`;

      /** The shop as a browser on `host` opens it: its config read there, its door speaking there. */
      async function shopOn(host: string): Promise<{ door: AdminiumShop; doc: Record<string, unknown>; heard: SurfaceGate[] }> {
        const fetchImpl = on(works.server.base, host);
        const doc = (await (await fetchImpl(`${works.server.base}${CONFIG}`)).json()) as Record<string, unknown>;
        const surface = surfaceOf(doc["surface"]);
        const served: ShopServed = {
          baseUrl: works.server.base,
          publishableKey: String(doc["publishableKey"]),
          ...(doc["publicKeys"] === undefined ? {} : { publicKeys: doc["publicKeys"] as Record<string, string> }),
          ...(doc["tables"] === undefined ? {} : { tables: doc["tables"] as Record<string, string> }),
          ...(surface === null ? {} : { surface }),
        };
        const door = new AdminiumShop(served, { fetch: fetchImpl });
        const heard: SurfaceGate[] = [];
        door.onSurfaceRefused((gate) => heard.push(gate));
        return { door, doc, heard };
      }

      const mailTo = (address: string, match: RegExp, after = 0) =>
        until(async () => (await sinkMail(works.server.sink)).slice(after).filter((m: Mail) => m.to.includes(address) && match.test(`${m.text}\n${m.html}`)).at(-1), `an e-mail to ${address} matching ${String(match)}`, 90_000);

      /** Sign in on the door with the code its e-mail carries, as the gate's sign-in does. */
      async function signIn(door: AdminiumShop, email: string): Promise<void> {
        const before = (await sinkMail(works.server.sink)).length;
        await door.after().requestCode(email, "en-US");
        const mail = await mailTo(email, /\b\d{6}\b/, before);
        const code = /\b(\d{6})\b/.exec(mail.text)![1]!;
        expect(await door.after().verifyCode(email, code)).toEqual({ ok: true });
      }

      beforeAll(async () => {
        works = await openWorks(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, `printing_surfaces_${engine}`, { built: true });
        const { staff, connectionId } = works;
        const one = `?connectionId=${encodeURIComponent(connectionId)}`;
        for (const [kind, body] of Object.entries({ legal_notice: "Marlow Press Ltd, 3 Market Square, Marlow", privacy: "We keep your details to make your order.", terms: TERMS })) ok(await staff.put(`/api/v1/legal/apps/printing/drafts/${kind}${one}`, { body }));
        ok(await staff.post(`/api/v1/legal/apps/printing/publish${one}`, {}));
        shopKey = ok(await new Caller(works.server.base).get<{ publishableKey: string }>(CONFIG)).publishableKey;
        // A customer the works has on file, never invited to Trade.
        ok(await staff.post(`/api/v1/data/${connectionId}/printing_customers`, { values: { name: "Olu Walkin", email: OUTSIDER } }), 201);
        // The owner's surfaces beside the works' own, each on a domain of its own; one address invited to Trade.
        ok(await staff.put("/api/v1/surfaces/printing/customer-surfaces", { surfaces: [{ id: "main" }, { id: "trade", name: "Trade", audience: "group" }, { id: "shut", name: "Shut", open: false }] }));
        ok(await staff.put("/api/v1/surfaces/domains", { domains: { [TRADE]: { appKey: "printing", side: "customer", surface: "trade" }, [SHUT]: { appKey: "printing", side: "customer", surface: "shut" } } }));
        ok(await staff.post("/api/v1/surfaces/printing/customer-surfaces/trade/members", { email: MEMBER }));
      }, 900_000);

      afterAll(async () => {
        await works?.server.stop();
      });

      it("installs the manifest that keeps the settings and Cancel a contract on every surface", () => {
        const manifest = JSON.parse(MANIFEST_TEXT) as { publicAccess: { table: string; methods: string[]; everySurface?: true }[] };
        expect(manifest.publicAccess.filter((e) => e.everySurface === true).map((e) => `${e.methods.join()} ${e.table}`).sort()).toEqual(["GET settings", "POST withdrawals"]);
      });

      // Adminium 0.3.91 reads a staff row's `requires` naming a write of one column: the Skin screen changes the
      // shop's skin, so only who may write the settings' `skin` is offered its row in Adminium's sidebar. The works'
      // own roles open the app's screens alone, so the other reader is a dashboard role made as a copy of the counter's.
      it("offers the Skin row in Adminium's sidebar to who may change the skin, every other works row to both", async () => {
        const roles = ok(await works.staff.get<{ roles?: { id: string; slug: string }[] }>("/api/v1/roles")).roles ?? [];
        const roleId = (slug: string) => roles.find((r) => r.slug === slug)!.id;
        const desk = ok(await works.staff.post<{ id: string }>("/api/v1/roles", { name: `Front counter ${engine}`, cloneFromRoleId: roleId("printing-counter") }), 201);
        const rowsOf = async (id: string, who: string): Promise<string[]> => {
          const email = `${who}.${engine}@sidebar.marlow-press-guests.dev`;
          const password = `contract-${who}-sidebar-Aa1!`;
          const invited = ok(await works.staff.post<{ invite: { token: string } }>("/api/v1/users", { email, name: who, roleIds: [id] }), 201);
          ok(await new Caller(works.server.base).post("/api/v1/auth/password/reset", { token: invited.invite.token, newPassword: password }));
          const caller = new Caller(works.server.base);
          ok(await caller.post("/api/v1/auth/login", { email, password }));
          const boot = ok(await caller.get<{ data: { appSections?: { appKey: string; staff?: { items?: { id: string }[] } | null }[] } }>("/api/v1/bootstrap")).data;
          return (boot.appSections ?? []).find((section) => section.appKey === "printing")?.staff?.items?.map((item) => item.id) ?? [];
        };
        const owner = await rowsOf(roleId("printing-owner"), "owner");
        const counter = await rowsOf(desk.id, "counter");
        expect(owner).toContain("skin");
        expect(counter).not.toContain("skin");
        expect(counter.length).toBeGreaterThan(0);
        expect(owner.filter((id) => id !== "skin")).toEqual(counter);
      }, 300_000);

      it("names each surface in its config, and serves the switched-off one", async () => {
        expect(surfaceOf((await shopOn(TRADE)).doc["surface"])).toEqual({ id: "trade", name: "Trade", audience: "group", open: true, primary: TRADE });
        // Adminium serves a switched-off surface only to an app that keeps something open on every surface.
        expect(surfaceOf((await shopOn(SHUT)).doc["surface"])).toMatchObject({ id: "shut", open: false });
        const own = ok(await new Caller(works.server.base).get<Record<string, unknown>>(CONFIG));
        expect(surfaceOf(own["surface"])).toMatchObject({ id: "main", audience: "open", open: true });
      });

      it("refuses a stranger on Trade with SURFACE_SIGN_IN_REQUIRED, heard as the sign-in gate, and still reads what stays open", async () => {
        const { door, heard } = await shopOn(TRADE);
        const refused = await door.catalogue().catch((e: unknown) => e);
        expect(isShopError(refused) ? [refused.refused.status, refused.refused.code] : String(refused)).toEqual([401, "SURFACE_SIGN_IN_REQUIRED"]);
        expect(heard).toContain("sign-in");
        const open = await door.works();
        expect(open).toMatchObject({ name: "Marlow Press", terms: TERMS });
        // The works' own address is open to all, as it always was.
        const own = await shopOn("127.0.0.1");
        expect((await own.door.catalogue()).products.length).toBeGreaterThan(0);
        expect(own.heard).toEqual([]);
      });

      it("refuses an address not on Trade's list with SURFACE_NOT_MEMBER", async () => {
        const outsider = await shopOn(TRADE);
        await signIn(outsider.door, OUTSIDER);
        const refused = await outsider.door.catalogue().catch((e: unknown) => e);
        expect(isShopError(refused) ? [refused.refused.status, refused.refused.code] : String(refused)).toEqual([403, "SURFACE_NOT_MEMBER"]);
        expect(outsider.heard).toContain("not-member");
      });

      it("refuses an invited address's link on the works' own address, spending nothing, and opens it on Trade's", async () => {
        const invite = await mailTo(MEMBER, /\/c#[A-Za-z0-9_-]{43}/);
        const token = /\/c#([A-Za-z0-9_-]{43})/.exec(`${invite.text}\n${invite.html}`)![1]!;
        expect(`${invite.text}\n${invite.html}`).toContain(`https://${TRADE}/c#`);

        // Opened on the works' own address: 409 SURFACE_ELSEWHERE, Trade's address said, nobody signed in.
        const own = await shopOn("127.0.0.1");
        const refused = await own.door.after().openSignInLink(token).catch((e: unknown) => e);
        expect(isShopError(refused) ? [refused.refused.status, refused.refused.code] : String(refused)).toEqual([409, "SURFACE_ELSEWHERE"]);
        expect(elsewhereOf(refused)).toBe(`https://${TRADE}`);
        expect(own.door.after().signedIn()).toBe(false);

        // The same link, where the shop sends it (`<home>/c#<token>`): it opens once, signed in on Trade.
        const member = await shopOn(TRADE);
        expect(await member.door.after().openSignInLink(token)).toBe(true);
        expect(member.door.after().signedIn()).toBe(true);
        expect((await member.door.catalogue()).products.length).toBeGreaterThan(0);
        expect(member.heard).toEqual([]);
        // Once: a second opening spends nothing more.
        expect(await (await shopOn(TRADE)).door.after().openSignInLink(token)).toBe(false);
      });

      it("keeps the settings, the legal texts and Cancel a contract on the switched-off surface, and nothing else", async () => {
        const { door, heard } = await shopOn(SHUT);
        const refused = await door.catalogue().catch((e: unknown) => e);
        expect(isShopError(refused) ? [refused.refused.status, refused.refused.code] : String(refused)).toEqual([403, "SURFACE_CLOSED"]);
        expect(heard).toContain("closed");
        expect(await door.works()).toMatchObject({ name: "Marlow Press", terms: TERMS });
        const sent = await door.after().withdraw({ name: "Jana Novak", order_ref: "MP-4127", scope: "all", email: OUTSIDER, language: "en-US", client_key: freshClientKey() });
        expect(sent["number"]).toEqual(expect.any(String));
        expect(sent["received_at"]).toBeTruthy();
        // Any other write the shop makes stays shut there.
        const samples = await door
          .after()
          .askSamples({ values: { name: "Jana Novak", email: OUTSIDER, address_line1: "8 Station Road", town: "Bourne End", postcode: "SL8 5QH", language: "en-US", client_key: freshClientKey() }, children: { sample_stocks: [] } })
          .catch((e: unknown) => e);
        expect(isShopError(samples) ? [samples.refused.status, samples.refused.code] : String(samples)).toEqual([403, "SURFACE_CLOSED"]);
      });

      it("draws the gate in a real browser on each domain, the legal pages and the sign-in link's page open behind it", async () => {
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
          // The shop as a browser on `host` asks for it: every request goes to this server naming the domain as its
          // `Host` (a browser always names the port it dials, so the request goes through Node, as `on` sends it).
          let host = SHUT;
          await page.route("**/*", async (route) => {
            const asked = route.request();
            const res = await on(works.server.base, host)(asked.url(), { method: asked.method(), headers: await asked.allHeaders(), ...(asked.postData() === null ? {} : { body: asked.postData()! }) });
            await route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers.entries()), body: Buffer.from(await res.arrayBuffer()) });
          });
          const errors: string[] = [];
          page.on("pageerror", (e) => errors.push(String(e)));
          const drawn = (selector: string) =>
            page.waitForSelector(selector, { timeout: 30_000 }).catch(async (error: unknown) => {
              throw new Error(`${String(error)}\nthe page at ${page.url()} drew: ${(await page.locator("body").innerText()).slice(0, 1500)}\nerrors: ${errors.join("; ")}`);
            });
          await page.goto(`${works.server.base}/products`);
          await drawn('main.mp-main h1:has-text("This shop is closed")');
          expect(await page.locator("[data-kit-band]").isVisible()).toBe(true);
          expect(await page.locator(".mp-basket-button, .mp-nav-links").count()).toBe(0);
          await page.goto(`${works.server.base}/terms`);
          await drawn(`main.mp-main:has-text("${TERMS}")`);
          await page.goto(`${works.server.base}/withdraw`);
          await drawn("main.mp-main form");
          expect(await page.locator("[data-surface-gate]").count()).toBe(0);
          host = TRADE;
          await page.goto(`${works.server.base}/basket`);
          await drawn('main.mp-main h1:has-text("Sign in to open this shop")');
          expect(await page.locator("#mp-gate-email").isVisible()).toBe(true);
          // Adminium's sign-in mail lands on `/c#<token>`: the sign-in link's page, open behind the gate.
          await page.goto(`${works.server.base}/c#UNKNOWNLINK00000000000000000000000000000000`);
          await drawn("main.mp-main #ma-signin-title");
          expect(await page.locator("[data-surface-gate]").count()).toBe(0);
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      });

      // Last: it closes every surface of the install.
      it("answers the config 503 SURFACE_CLOSED once the works' key is taken back, on every surface, and the shop says closed alone", async () => {
        const keys = ok(await works.staff.get<{ keys: { id: string; prefix: string; revokedAt: string | null }[] }>("/api/v1/public-keys")).keys;
        const key = keys.find((k) => k.revokedAt === null && k.prefix !== "" && shopKey.startsWith(k.prefix));
        expect(key, JSON.stringify(keys.map((k) => k.prefix))).toBeDefined();
        ok(await works.staff.send("DELETE", `/api/v1/public-keys/${key!.id}`));
        for (const host of ["127.0.0.1", TRADE]) {
          const res = await on(works.server.base, host)(`${works.server.base}${CONFIG}`);
          const body = (await res.json()) as { error?: { code?: string } };
          expect([host, res.status, body.error?.code]).toEqual([host, 503, "SURFACE_CLOSED"]);
        }
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
          await page.goto(`${works.server.base}/apps/printing/customer/products`);
          await page.waitForSelector('[data-surface-gate="closed"] h1:has-text("This shop is closed")', { timeout: 30_000 });
          expect(await page.locator("header, footer, [data-kit-band]").count()).toBe(0);
        } finally {
          await browser.close();
        }
      });
    });
  });
});
