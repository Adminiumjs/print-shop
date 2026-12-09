/**
 * THE WORKS' LANDING PAGES INSIDE THE SHOP, ON A BUILT ADMINIUM.
 *
 * Print Shop installed with its sample and its built customer side; then the
 * Landing pages add-on installed on the same database and attached to it, the
 * privacy notice set (the pages door's rule), and two pages: "Our story" live,
 * "Visiting the press" a draft. On each engine, on a server with sites
 * (`ADMINIUM_EXPERIMENTAL_SITES`, handed to the server by `sites.mjs`: the e2e
 * script hands it no switch), where the shop asks for the site page format:
 *  - before the add-on, the config names no pages and `/pages/our-story` is
 *    the shop's own 404: the add-on is optional;
 *  - with it, the config asked with `?pages=2` names the install's `_pages/`
 *    folder and a list in that format (`?v=2`), which names only the live
 *    page; asked as an older build asks, it names no pages at all;
 *  - a page read with `?v=2` is a one-page site document; read as an older
 *    build reads it, it is the one same 404; the draft's document is the
 *    same 404 as an address nobody made;
 *  - the page's address carries its title in the document's own `<head>`
 *    (the skin contract's `pages.format: 2` asks for it);
 *  - in a real browser, `/pages/our-story` draws the site-format page inside
 *    the shop's header and footer with the legal band after them, its title
 *    in the tab, the nav naming it as the page showing and the footer listing
 *    it; the nav's button opens it; the draft's address is the shop's own 404.
 * And on a server without sites, with a Landing pages that writes version 1
 * pages (skipped where the checkout's writes the site format, which needs
 * sites), the same shop shows the same page from version 1, as before.
 *
 * It runs with `CONTRACT=1` where a built Adminium (one that serves the site
 * format, 0.3.96) and a built add-ons checkout (the Customiser and Landing
 * pages) are, after `npm run build:surface`.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { readShopPage } from "@adminiumjs/skin-kit";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { servedPage } from "../shop/door.ts";
import { ADD_ONS_REPO, addOnBundle, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine } from "./harness.ts";
import { engineAtLeast } from "./release.ts";
import { openWorks, type Row, type Works } from "./works.ts";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
const built = existsSync(join(REPO, "dist-surface", "printing", "customer", "index.html"));
const why = missing() ?? missingAddOn("customiser") ?? missingAddOn("pages") ?? (built ? null : "no built customer surface (npm run build:surface)") ?? (engineAtLeast("0.3.96") ? null : "an Adminium before the site page format (0.3.96)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the pages contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 4980);
const MOUNT = "/apps/printing/customer/";
/** Whether the checkout's Landing pages writes its pages in the site format (`addOn.landing.format: 2`), which needs sites. */
const pagesWritesSites = (() => {
  try {
    return (JSON.parse(readFileSync(join(ADD_ONS_REPO, "packages", "pages", "manifest.json"), "utf8")) as { addOn?: { landing?: { format?: unknown } } }).addOn?.landing?.format === 2;
  } catch {
    return false;
  }
})();

/** A Landing page's published document. */
const doc = (title: string, text: string) => ({
  v: 1,
  title,
  description: `${title}: how Marlow Press began.`,
  blocks: [
    { id: "h", kind: "hero", heading: title, text },
    { id: "t", kind: "text", text: "Marlow Press began as a single sheet press.\n\nThe roll printer came later, for the summer banners." },
  ],
});

/** One server, with sites or without: the same shop and pages on each. */
function onAServer(sites: boolean, slot: number) {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available || (!sites && pagesWritesSites))(`on ${engine}${!sites && pagesWritesSites ? " — skipped: the checkout's Landing pages writes the site format, which needs sites" : ""}`, () => {
      let works: Works;
      let before: { pages?: unknown } = {};

      beforeAll(async () => {
        works = await openWorks(engine as Engine, PORT_BASE + (slot * ENGINES.length + index) * PORTS_PER_ENGINE, `printing_pages_${sites ? "sites" : "v1"}_${engine}`, { built: true, env: { ADMINIUM_EXPERIMENTAL_SITES: sites ? "true" : "false" } });
        const { staff, connectionId } = works;
        const one = `?connectionId=${encodeURIComponent(connectionId)}`;
        // The works' legal texts published in Studio › Legal texts: the band links them, and its privacy notice is the pages' own rule.
        for (const [kind, body] of Object.entries({ legal_notice: "Marlow Press Ltd, 3 Market Square, Marlow", privacy: "We keep your details to make your order.", terms: "Every job is printed to your own design." })) ok(await staff.put(`/api/v1/legal/apps/printing/drafts/${kind}${one}`, { body }));
        ok(await staff.post(`/api/v1/legal/apps/printing/publish${one}`, {}));
        before = ok(await new Caller(works.server.base).get<{ pages?: unknown }>(`${MOUNT}surface-config.json?pages=2`));
        // The Landing pages add-on, on the works' database and attached to Print Shop; the server's privacy notice too.
        const pages = addOnBundle("pages");
        const staged = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(pages.integrity)}`, pages.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`pages upload: ${JSON.stringify(staged.body).slice(0, 800)}`);
        ok(await staff.post("/api/v1/add-ons", { key: pages.key, version: pages.version, attachTo: ["printing"], connectionId }));
        ok(await staff.put("/api/v1/privacy/notice", { businessName: "Marlow Press", noticeUrl: "https://marlowpress.example/privacy" }));
        // Its pages table, as the database has it (never one of Print Shop's own `printing_` tables).
        const schema = JSON.stringify(ok(await staff.get<unknown>(`/api/v1/connections/${connectionId}/schema`)));
        const table = [...new Set([...schema.matchAll(/"([a-z0-9_]*pages)"/g)].map((m) => m[1]!))].find((name) => !name.startsWith("printing_") && !name.startsWith("adminium")) ?? "";
        if (table === "") throw new Error(`no pages table in ${schema.slice(0, 1500)}`);
        // A page starts as a draft; "Our story" is then published and switched live, as its editor does.
        const add = async (values: Row) => ok(await staff.post<{ data: Row }>(`/api/v1/data/${connectionId}/${table}`, { values }), 201).data;
        const story = doc("Our story", "A print works on the market square since 1987.");
        const made = await add({ name: "Our story", slug: "our-story", language: "en-US", draft: JSON.stringify(story) });
        ok(await staff.patch(`/api/v1/data/${connectionId}/${table}/${String(made["id"])}`, { values: { state: "live", published: JSON.stringify(story), published_at: "2026-08-04 09:00:00" }, from: "draft" }));
        await add({ name: "Visiting the press", slug: "visiting", language: "en-US", draft: JSON.stringify(doc("Visiting the press", "Still being written.")) });
      }, 900_000);

      afterAll(async () => {
        await works?.server.stop();
      });

      it("names no pages before the add-on is attached: the shop needs none", () => {
        expect(before.pages).toBeUndefined();
      });

      it("names its pages folder in the config once attached, and lists the live page only", async () => {
        const visitor = new Caller(works.server.base);
        const config = ok(await visitor.get<{ pages?: { base: string; list: string } }>(`${MOUNT}surface-config.json?pages=2`));
        expect(config.pages).toEqual({ base: `${MOUNT}_pages/`, list: `${MOUNT}_pages/index.json${sites ? "?v=2" : ""}` });
        // A build that does not ask for the site format is named no pages on a server with sites.
        const older = ok(await visitor.get<{ pages?: unknown }>(`${MOUNT}surface-config.json`));
        if (sites) expect(older.pages).toBeUndefined();
        else expect(older.pages).toEqual(config.pages);
        const list = ok(await visitor.get<{ pages: { address: string; title: string }[] }>(config.pages!.list));
        expect(list.pages.map((p) => [p.address, p.title])).toEqual([["our-story", "Our story"]]);
        // The live page's document, as the shop reads it (`?v=2`): the site format with sites, version 1 without.
        const live = await fetch(`${works.server.base}${MOUNT}_pages/our-story?v=2`);
        const body = (await live.json()) as unknown;
        expect(live.status, JSON.stringify(body).slice(0, 1500)).toBe(200);
        const read = servedPage(body);
        expect(read, JSON.stringify(body).slice(0, 1500)).not.toBeNull();
        expect(read!.v, JSON.stringify(body).slice(0, 1500)).toBe(sites ? 2 : 1);
        expect(readShopPage(read, { kind: "served" }), JSON.stringify(body).slice(0, 1500)).toMatchObject({ ok: true, format: sites ? 2 : 1 });
        // Read as an older build reads it: the one same 404 on a server with sites.
        const asBefore = await fetch(`${works.server.base}${MOUNT}_pages/our-story`);
        expect(asBefore.status).toBe(sites ? 404 : 200);
        const draft = await fetch(`${works.server.base}${MOUNT}_pages/visiting?v=2`);
        const nobody = await fetch(`${works.server.base}${MOUNT}_pages/nobody-made-this?v=2`);
        expect([draft.status, nobody.status]).toEqual([404, 404]);
        // The same answer either way, but for the request's own id.
        const bare = async (res: Response) => ({ ...((await res.json()) as { error: Row }).error, requestId: null });
        expect(await bare(draft)).toEqual(await bare(nobody));
      });

      it("draws the page's own head on its address, for a crawler that runs no script", async () => {
        const html = await (await fetch(`${works.server.base}${MOUNT}pages/our-story`)).text();
        expect(html).toMatch(/<title>Our story(?: — [^<]*)?<\/title>/);
      });

      it("draws the live page at /pages/our-story inside the shop, and the draft as the shop's own 404", async () => {
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
          const errors: string[] = [];
          page.on("pageerror", (e) => errors.push(String(e)));
          /** Wait for a part of the page; on a timeout, say what the page drew and what it said. */
          const drawn = (selector: string) =>
            page.waitForSelector(selector, { timeout: 30_000 }).catch(async (error: unknown) => {
              throw new Error(`${String(error)}\nthe page at ${page.url()} drew: ${(await page.locator("body").innerText()).slice(0, 1500)}\nerrors: ${errors.join("; ")}`);
            });
          await page.goto(`${works.server.base}${MOUNT}pages/our-story`);
          await drawn("main.mp-main .kit-page h1");
          expect(await page.locator("main.mp-main .kit-page").getAttribute("data-format")).toBe(sites ? "2" : "1");
          expect(await page.locator("main.mp-main .kit-page h1").textContent()).toBe("Our story");
          expect(await page.locator("main.mp-main .kit-page").textContent()).toContain("The roll printer came later");
          expect(await page.locator("[data-slot='header']").count()).toBe(1);
          expect(await page.locator("[data-slot='footer']").count()).toBe(1);
          expect(await page.locator("[data-kit-band]").isVisible()).toBe(true);
          expect(await page.title()).toBe("Our story");
          // The nav names it, and says it is the page showing; the footer lists it first; nothing of it is markup or a script.
          expect(await page.locator(".mp-nav-links button", { hasText: "Our story" }).getAttribute("aria-current")).toBe("page");
          expect(await page.locator("#mp-footer-before ~ button").first().textContent()).toBe("Our story");
          expect(await page.locator("main .kit-page script, main .kit-page [onclick]").count()).toBe(0);
          // From the shop's own nav, the same page.
          await page.goto(`${works.server.base}${MOUNT}products`);
          await drawn(".mp-nav-links");
          await page.locator(".mp-nav-links button", { hasText: "Our story" }).click();
          await drawn("main.mp-main .kit-page h1");
          expect(new URL(page.url()).pathname).toBe(`${MOUNT}pages/our-story`);
          // The draft: the shop's own "This one never went to press.", at its address.
          await page.goto(`${works.server.base}${MOUNT}pages/visiting`);
          await drawn("main.mp-main #mp-404-title");
          expect(new URL(page.url()).pathname).toBe(`${MOUNT}pages/visiting`);
          expect(await page.locator(".kit-page").count()).toBe(0);
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      }, 180_000);
    });
  });
}

describe.skipIf(why !== null)(`the works' Landing pages inside the shop on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  describe("with sites, in the site page format", () => onAServer(true, 0));
  describe("without sites, in version 1 as before", () => onAServer(false, 1));
});
