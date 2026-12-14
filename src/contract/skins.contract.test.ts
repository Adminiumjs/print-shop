/**
 * A WORKS' OWN SKIN, ON A BUILT ADMINIUM.
 *
 * One engine, the shop installed on two databases (two works, Fern and Moss),
 * two different `local-…-skin` packages uploaded as an owner uploads them, on
 * SQLite, Postgres and MySQL:
 *
 *  - each install's config hands out its own skin, and each file route serves
 *    only its own files at its own pin; Studio says which shop wears which;
 *  - the hostile packages never reach a shopper: a catalogue key under
 *    another publisher, a script, an SVG, a path out of the package and a
 *    file over its cap are refused or never served; a remote picture, a link
 *    to `javascript:` or `//`, an input field and a slot for a rules screen's
 *    text are never served, and Studio says where and why;
 *  - a contract break falls back: a skin written for another major, or for a
 *    newer minor than the shop speaks, is refused at attach, by the contract
 *    the shop speaks; a second skin on a shop that wears one attaches (from
 *    Adminium 0.3.83, one per customer surface) and the first stays worn;
 *  - every CSS attack the kit lists (`HOSTILE_CSS`), filtered as a shopper's
 *    browser filters it against this shop's contract, keeps nothing of its
 *    escape;
 *  - in a real browser the skinned shop draws the skin's slots with the
 *    shop's own controls whole and measured as real boxes, the legal band
 *    after the footer and outside it, the rules screens (the basket, a
 *    product, a legal page) with only the skin's header and footer and the
 *    shop's own faces and colours on the order button; `?skin=off` draws
 *    Press; a skin that hides the basket, or puts the shop's controls on a
 *    ground they can't be read on, gets Press's header instead.
 *
 * It runs with `CONTRACT=1` where a built Adminium is, and after
 * `npm run build:surface` (the customer build carries the contract and the kit).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import type { SkinContract } from "@adminiumjs/skin-kit";
import { checkSkinCss, HOSTILE_CSS } from "@adminiumjs/skin-kit/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { firstChoice } from "../shop/config.ts";
import { SKIN_CONTRACT } from "../manifest/build.ts";
import { AdminiumShop } from "../shop/door.ts";
import { addOnBundle, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, skinBundle, until, type Bundle, type Engine, type Server } from "../testing/contract-harness.ts";
import { ADMIN, emptyDatabase, WEDNESDAY } from "../testing/contract-works.ts";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
const built = existsSync(join(REPO, "dist-surface", "printing", "customer", "skin-contract.json"));
const why = missing() ?? missingAddOn("customiser") ?? (built ? null : "no built customer surface with its skin contract (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the skins contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 4980);
const SUFFIX = process.env["CONTRACT_DB_SUFFIX"] ?? "";
const CONTRACT = JSON.parse(readFileSync(join(REPO, "public", "skin-contract.json"), "utf8")) as SkinContract;

type Json = Record<string, unknown>;
type Apps = { apps: { key: string; slug?: string; connectionName?: string | null }[] };
type SkinState = { shops: { wears: boolean; slug: string; problems: { path: string; message: string }[] }[] };
const edit = (files: Record<string, Buffer>, path: string, change: (doc: Json) => void) => {
  const doc = JSON.parse((files[path] as Buffer).toString("utf8")) as Json;
  change(doc);
  files[path] = Buffer.from(JSON.stringify(doc));
};
/** Fernlight under another key and name: the second works' own skin. */
const renamed = (key: string, name: string) => (files: Record<string, Buffer>) => {
  edit(files, "manifest.json", (m) => {
    m["key"] = key;
    m["name"] = name;
  });
  edit(files, "skin.json", (s) => {
    s["name"] = name;
  });
};
const assets = (m: Json) => ((m["addOn"] as Json)["skin"] as { assets: string[] }).assets;
const headerBlocks = (s: Json) => ((s["slots"] as Json)["header"] as { c: unknown[] }).c;
/** Fernlight renamed, with its skin.json changed: one hostile package each. */
const hostile = (key: string, change: (skin: Json) => void) => (files: Record<string, Buffer>) => {
  renamed(key, key)(files);
  edit(files, "skin.json", change);
};
/** Press's accent, light (`--accent-light`): the order button's ground whatever a skin's accent is. */
const PRESS_ACCENT = "rgb(186, 33, 101)";

describe.skipIf(why !== null)(`a works' own skin on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let customiser: Bundle & { key: string; version: string };
      let app: Bundle & { key: string; version: string };
      const db: Record<string, string> = {};
      const slugs: Record<string, string> = {};

      const upload = async (bundle: { buffer: Buffer; integrity: string }) => staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(bundle.integrity)}`, bundle.buffer);
      const installSkin = (key: string, connectionId: string) => staff.post("/api/v1/add-ons", { key, version: "1.0.0", attachTo: ["printing"], connectionId });
      const state = async (key: string) => ok(await staff.get<SkinState>(`/api/v1/add-ons/${key}/skin`)).shops;

      /** The shop on a database of its own, named `name`, its sample in; its address's slug. */
      async function works(name: string): Promise<string> {
        const dsn = emptyDatabase(engine as Engine, `printing_skins_${name}_${engine}${SUFFIX}`);
        db[name] = ok(await staff.post<{ id: string }>("/api/v1/connections", { name, engine, dsn }), 201).id;
        const body = { key: app.key, version: app.version, connectionId: db[name] };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { ...body, addOns: [customiser.key] })).plan;
        if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 2000)}`);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, addOns: [{ key: customiser.key, version: customiser.version }], shippingUnticked: [] }));
        ok(await staff.patch(`/api/v1/connections/${db[name]!}`, { timezone: "Europe/London", currency: "GBP" }));
        const one = `?connectionId=${encodeURIComponent(db[name]!)}`;
        await server.setClock(WEDNESDAY, true);
        ok(await staff.post(`/api/v1/apps/printing/sample-data${one}`));
        await until(async () => (ok(await staff.get<{ loaded: boolean }>(`/api/v1/apps/printing/sample-data${one}`)).loaded ? true : undefined), `${name}'s sample to be added`);
        await server.setClock(WEDNESDAY);
        slugs[name] = ok(await staff.get<Apps>("/api/v1/apps")).apps.find((a) => a.key === "printing" && a.connectionName === name)?.slug ?? "";
        return slugs[name]!;
      }
      const at = (name: string) => (slugs[name] === "" ? "/apps/printing/customer/" : `/apps/printing/${slugs[name]!}/customer/`);
      const config = async (name: string) => ok(await new Caller(server.base).get<{ publishableKey: string; tables?: Record<string, string>; publicKeys?: Record<string, string>; settings?: Record<string, unknown>; skin?: { key: string; base: string } }>(`${at(name)}surface-config.json`));

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, WEDNESDAY - 60_000, { database: `printing_skins_${engine}${SUFFIX}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        customiser = addOnBundle("customiser");
        const stagedAddOn = await upload(customiser);
        if (![200, 201].includes(stagedAddOn.status)) throw new Error(`add-on upload: ${JSON.stringify(stagedAddOn.body).slice(0, 600)}`);
        app = appBundle({ built: true });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 1500)}`);
        await works("fern");
        await works("moss");
        // Each works' legal texts written and published in Studio › Legal texts: the band links a page once it is.
        for (const name of ["fern", "moss"]) {
          const one = `?connectionId=${encodeURIComponent(db[name]!)}`;
          for (const [kind, body] of Object.entries({ legal_notice: `${name} Press Ltd`, privacy: "We keep your details to make your order.", terms: "Every job is printed to your own design." })) ok(await staff.put(`/api/v1/legal/apps/printing/drafts/${kind}${one}`, { body }));
          ok(await staff.post(`/api/v1/legal/apps/printing/publish${one}`, {}));
        }
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await upload(skinBundle("skins/fernlight")));
        ok(
          await upload(
            skinBundle("skins/fernlight", (f) => {
              renamed("local-moss-skin", "Moss")(f);
              edit(f, "skin.json", (s) => {
                ((s["tokens"] as Json)["light"] as Json)["--accent"] = "#3b3f8f";
              });
            }),
          ),
        );
        ok(await installSkin("local-fernlight-skin", db["fern"]!));
        ok(await installSkin("local-moss-skin", db["moss"]!));
      }, 900_000);

      afterAll(async () => {
        await server?.stop();
      });

      it("hands each install its own skin, and serves each only its own files", async () => {
        const fern = (await config("fern")).skin;
        const moss = (await config("moss")).skin;
        expect(fern?.key).toBe("local-fernlight-skin");
        expect(moss?.key).toBe("local-moss-skin");
        const read = async (url: string) => fetch(`${server.base}${url}`);
        expect(((await (await read(`${fern!.base}skin.json`)).json()) as Json)["name"]).toBe("Fernlight");
        expect(((await (await read(`${moss!.base}skin.json`)).json()) as Json)["name"]).toBe("Moss");
        const font = await read(`${fern!.base}fonts/archivo.woff2`);
        expect([font.status, font.headers.get("content-type"), font.headers.get("x-content-type-options")]).toEqual([200, "font/woff2", "nosniff"]);
        // One works' pin on the other's path, and a file the package doesn't serve: nothing.
        expect((await read(`${at("moss")}_skin/${fern!.base.split("/_skin/")[1]!}skin.json`)).status).toBe(404);
        expect((await read(`${at("fern")}_skin/${moss!.base.split("/_skin/")[1]!}skin.json`)).status).toBe(404);
        expect((await read(`${fern!.base}manifest.json`)).status).toBe(404);
        // The contract the shop speaks is the one beside its index, and the skin fits it.
        expect(((await (await read(`${at("fern")}skin-contract.json`)).json()) as Json)["contract"]).toBe(CONTRACT.contract);
      });

      it("says in Studio which shop wears which skin", async () => {
        expect(await state("local-fernlight-skin")).toEqual([expect.objectContaining({ wears: true, slug: slugs["fern"], problems: [] })]);
        expect(await state("local-moss-skin")).toEqual([expect.objectContaining({ wears: true, slug: slugs["moss"], problems: [] })]);
      });

      it("refuses the hostile packages, or never serves them, and says where and why", async () => {
        // A catalogue key under Adminium's name, from a file: refused, nothing kept.
        const squat = await upload(
          skinBundle("skins/fernlight", (f) =>
            edit(f, "manifest.json", (m) => {
              m["key"] = "inventory";
              m["publisher"] = { id: "adminium", name: "Adminium" };
            }),
          ),
        );
        expect([squat.status, squat.details["reason"]]).toEqual([422, "UPLOAD_NOT_LOCAL"]);
        // A script, an SVG, and a path out of the package: the manifest is refused.
        for (const [key, file, body] of [
          ["local-script-skin", "js/run.js", "alert(1)"],
          ["local-svg-skin", "img/logo.svg", "<svg onload=alert(1)/>"],
          ["local-climb-skin", "../manifest.json", "{}"],
        ] as const) {
          const refused = await upload(
            skinBundle("skins/fernlight", (f) => {
              renamed(key, key)(f);
              if (!file.startsWith("..")) f[file] = Buffer.from(body);
              edit(f, "manifest.json", (m) => assets(m).push(file));
            }),
          );
          expect(refused.status, key).toBe(422);
        }

        // A contract break: a skin for another major, or for a newer minor than the shop speaks, is refused at attach.
        for (const [key, contract] of [
          ["local-future-skin", "2.0"],
          // One minor past the contract this build speaks.
          ["local-newer-skin", `${SKIN_CONTRACT.split(".")[0]!}.${String(Number(SKIN_CONTRACT.split(".")[1]) + 1)}`],
        ] as const) {
          ok(
            await upload(
              skinBundle("skins/fernlight", (f) => {
                renamed(key, key)(f);
                edit(f, "manifest.json", (m) => {
                  ((m["addOn"] as Json)["skin"] as Json)["of"] = { app: "printing", contract };
                });
                edit(f, "skin.json", (s) => {
                  s["of"] = { app: "printing", contract };
                });
              }),
            ),
          );
          const attached = await installSkin(key, db["moss"]!);
          expect(attached.status, key).toBe(422);
          expect(JSON.stringify(attached.body), key).toContain("SKIN_CONTRACT");
        }
        expect((await config("moss")).skin?.key).toBe("local-moss-skin");

        // A second skin on a shop that wears one (from Adminium 0.3.83, one per customer surface): attached, and the
        // shop keeps wearing the first one attached.
        ok(await upload(skinBundle("skins/fernlight", renamed("local-second-skin", "Second"))));
        expect((await installSkin("local-second-skin", db["fern"]!)).status).toBe(200);
        expect((await config("fern")).skin?.key).toBe("local-fernlight-skin");

        // Packages that install and are never served: a works of their own, each one said in Studio.
        await works("inputs");
        const never: [string, (files: Record<string, Buffer>) => void, string][] = [
          ["local-remote-skin", hostile("local-remote-skin", (s) => headerBlocks(s).push({ t: "image", src: "https://evil.example/x.png", alt: "x" })), 'naming a picture, or "asset:<file>"'],
          ["local-script-block-skin", hostile("local-script-block-skin", (s) => headerBlocks(s).push({ t: "script", text: "alert(1)" })), 'block type "script" isn\'t allowed'],
          ["local-js-link-skin", hostile("local-js-link-skin", (s) => headerBlocks(s).push({ t: "link", to: "javascript:alert(1)", text: "Pay" })), 'to "javascript:alert(1)" is not a route this app has'],
          ["local-slashes-skin", hostile("local-slashes-skin", (s) => headerBlocks(s).push({ t: "link", to: "//evil.example/", text: "Pay" })), 'to "//evil.example/" is not a route this app has'],
          ["local-input-skin", hostile("local-input-skin", (s) => headerBlocks(s).push({ t: "input", name: "card" })), 'block type "input" isn\'t allowed'],
          ["local-legal-text-skin", hostile("local-legal-text-skin", (s) => ((s["slots"] as Json)["page.text"] = { t: "text", text: "Terms" })), '"page.text" is not a slot of printing'],
          [
            "local-oversize-skin",
            (f) => {
              renamed("local-oversize-skin", "Oversize")(f);
              f["css/header.css"] = Buffer.concat([f["css/header.css"] as Buffer, Buffer.from(`/*${"x".repeat(70 * 1024)}*/\n`)]);
            },
            "the cap is 65536",
          ],
        ];
        for (const [key, change, says] of never) {
          ok(await upload(skinBundle("skins/fernlight", change)));
          expect((await installSkin(key, db["inputs"]!)).status, key).toBe(200);
          expect((await config("inputs")).skin, key).toBeUndefined();
          const shops = await state(key);
          expect(shops[0]?.wears, key).toBe(false);
          expect(shops[0]?.problems.map((p) => p.message).join(" | "), key).toContain(says);
        }
      }, 600_000);

      it("keeps nothing of a CSS attack's escape, filtered as a shopper's browser filters it against this shop's contract", async () => {
        for (const attack of HOSTILE_CSS) {
          const { sheetText } = await checkSkinCss(CONTRACT, { styles: { header: "css/header.css" } }, () => attack.css);
          // The skin's own layer, after the kit's guard (which pins the shop's controls with rules of its own).
          const skinPart = sheetText.slice(sheetText.indexOf("@layer skin"));
          for (const text of attack.mustNotKeep) expect(skinPart.includes(text), `${attack.name}: kept ${text}`).toBe(false);
        }
      }, 180_000);

      it("draws the skin in a real browser, keeps the shop's controls whole, and steps aside where it must", async () => {
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        // A job in the basket, as the shop keeps it for the tab: the basket's order button is drawn.
        const served = await config("fern");
        // Fern's home page on (Settings › Home page): the skin's hero, kinds and reasons at the shop's address.
        const settings = encodeURIComponent(served.tables?.["settings"] ?? "printing_settings");
        const row = ok(await staff.get<{ data: Json[] }>(`/api/v1/data/${db["fern"]!}/${settings}?limit=1`)).data[0]!;
        ok(await staff.patch(`/api/v1/data/${db["fern"]!}/${settings}/${String(row["id"])}`, { values: { home_page: true } }));
        const catalogue = await new AdminiumShop({ baseUrl: server.base, publishableKey: served.publishableKey, ...(served.tables === undefined ? {} : { tables: served.tables }), ...(served.publicKeys === undefined ? {} : { publicKeys: served.publicKeys }) }, { fetch: (input, init) => fetch(input, { ...init, headers: { ...Object.fromEntries(new Headers(init?.headers)), origin: server.base } }) }).catalogue();
        const product = catalogue.products.find((p) => p.code === "business-cards")!;
        const basket = { lines: [{ id: "l-1", productId: product.id, choice: firstChoice(catalogue, product), design: null, features: [], artwork: [] }], clientKey: null, delivery: null };
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
          const errors: string[] = [];
          const said: string[] = [];
          page.on("pageerror", (e) => errors.push(String(e)));
          page.on("console", (m) => said.push(`${m.type()}: ${m.text()}`));
          await page.goto(`${server.base}${at("fern")}`);
          await page.waitForSelector('[data-kit-slot="home.kinds"]', { timeout: 20_000 }).catch(async (e: unknown) => {
            // What the page said and drew, so a failure here names its cause.
            throw new Error(`${String(e)}\nconsole: ${said.join(" | ").slice(0, 2000)}\nerrors: ${errors.join(" | ")}\nbody: ${(await page.locator("body").innerHTML()).slice(0, 1500)}`);
          });
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-fernlight-skin");
          // The shop's own controls, each in a box of its own a shopper can see and reach (the nav's own landmark draws no box: its host's does).
          for (const host of ["nav", "basket", "theme"]) {
            const box = page.locator(`[data-kit-slot="header"] .kit-host[data-kit-host="${host}"]`);
            expect(await box.isVisible(), host).toBe(true);
            const size = (await box.boundingBox())!;
            expect(Math.min(size.width, size.height), host).toBeGreaterThanOrEqual(24);
            expect(await box.evaluate((el) => getComputedStyle(el).display), host).toBe("block");
          }
          expect(await page.locator('[data-kit-slot="header"] .kit-host[data-kit-host="nav"] nav.mp-nav-links button').count()).toBeGreaterThanOrEqual(4);
          // The skin's colours and faces reached the page; the guard's containment holds.
          expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim())).toBe("#1f4b36");
          expect(await page.evaluate(() => getComputedStyle(document.querySelector('[data-kit-slot="header"]')!).contain)).toContain("paint");
          // The home page's three sections are the skin's, the kinds the catalogue's own.
          expect(await page.locator('[data-kit-slot="home.hero"] h1').count()).toBe(1);
          expect(await page.locator('[data-kit-slot="home.kinds"] a').count()).toBe(catalogue.products.length);
          expect(await page.locator('[data-kit-slot="home.benefits"] h3').count()).toBe(4);
          // The legal band is the shop's own, shown, after the footer's slot and outside it.
          expect(await page.locator("[data-kit-band]").isVisible()).toBe(true);
          expect(await page.evaluate(() => document.querySelector("[data-kit-band]")!.closest("[data-kit-slot], [data-slot]") === null)).toBe(true);
          expect(await page.evaluate(() => Boolean(document.querySelector('[data-kit-slot="footer"]')!.compareDocumentPosition(document.querySelector("[data-kit-band]")!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
          // A skin's link is the shop's own address, followed by the shop's router.
          await page.locator('[data-kit-slot="home.kinds"] a').first().click();
          await page.waitForSelector(".mp-quote--panel", { timeout: 20_000 });
          // A product is a rules screen: the skin's header and footer only, the main content in the shop's own faces.
          expect(await page.evaluate(() => [...document.querySelectorAll("[data-kit-slot]")].map((el) => el.getAttribute("data-kit-slot")))).toEqual(["header", "footer"]);
          expect(await page.locator("main.mp-main > [data-kit-rules-main]").count()).toBe(1);

          // The basket is a rules screen, and its order button is the shop's: its face and colours, whatever the skin's.
          await page.evaluate((kept) => sessionStorage.setItem("printing.shop.basket", kept), JSON.stringify(basket));
          await page.goto(`${server.base}${at("fern")}basket`);
          await page.waitForSelector(".mp-summary [data-kit-contract]", { timeout: 20_000 });
          expect(await page.evaluate(() => [...document.querySelectorAll("[data-kit-slot]")].map((el) => el.getAttribute("data-kit-slot")))).toEqual(["header", "footer"]);
          const button = page.locator(".mp-summary [data-kit-contract]");
          expect(await button.evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Manrope");
          expect(await button.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(PRESS_ACCENT);
          // The rules screen's words in the shop's own face, whatever the skin's (the skin's is on the page: its header).
          expect(await page.locator("main [data-kit-rules-main] h1").first().evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Manrope");
          expect(await page.locator("main [data-kit-rules-main] .mp-lines").first().evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Manrope");
          expect(await page.locator('[data-kit-slot="header"] .sk-header-name').evaluate((el) => getComputedStyle(el).fontFamily)).toContain("DM Serif Display");
          // A job without artwork: the button says why it can't be pressed, as its own description, and stays in the tab
          // order (the kit's, from 0.3.87: never natively disabled).
          expect(await button.getAttribute("aria-describedby")).toBe("mp-order-blocked");
          expect([await button.getAttribute("aria-disabled"), await button.evaluate((el) => (el as HTMLButtonElement).disabled)]).toEqual(["true", false]);
          await button.focus();
          expect(await button.evaluate((el) => el === document.activeElement)).toBe(true);

          // A legal page is a rules screen too: its words are the shop's, the band after them.
          await page.goto(`${server.base}${at("fern")}terms`);
          await page.waitForSelector(".lg-page", { timeout: 20_000 });
          expect(await page.locator("main [data-kit-slot], main [data-slot]").count()).toBe(0);
          expect(await page.locator("[data-kit-band]").isVisible()).toBe(true);
          // Its words in the shop's own face: the kit sets it on a rules screen's content (0.3.87), the shop no rule of its own.
          expect(await page.locator("main [data-kit-rules-main] .lg-page").first().evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Manrope");

          // The shop without its skin: Press.
          await page.goto(`${server.base}${at("fern")}?skin=off`);
          await page.waitForSelector(".mp-header", { timeout: 20_000 });
          expect(await page.locator("[data-kit-slot]").count()).toBe(0);
          expect(await page.getAttribute("html", "data-kit-skin")).toBeNull();

          // The second works' shop wears its own.
          await page.goto(`${server.base}${at("moss")}`);
          await page.waitForSelector('[data-kit-slot="header"]', { timeout: 20_000 });
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-moss-skin");
          expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim())).toBe("#3b3f8f");

          // A skin that hides the shop's basket, and one that puts its controls on a ground they can't be read on: Press's
          // header, never a shop without a basket; the rest of each skin stays.
          for (const [name, css] of [
            ["hide", ".tools{display:none}"],
            ["blind", ".bar{background-color:var(--fg);color:var(--bg)}"],
          ] as const) {
            await works(name);
            ok(
              await upload(
                skinBundle("skins/fernlight", (f) => {
                  renamed(`local-${name}-skin`, name)(f);
                  f["css/header.css"] = Buffer.from(`${(f["css/header.css"] as Buffer).toString("utf8")}\n${css}\n`);
                }),
              ),
            );
            ok(await installSkin(`local-${name}-skin`, db[name]!));
            await page.goto(`${server.base}${at(name)}`);
            await page.waitForSelector('[data-kit-slot="footer"]', { timeout: 20_000 });
            expect(await page.getAttribute("html", "data-kit-skin"), name).toBe(`local-${name}-skin`);
            await page.waitForSelector(".mp-header .mp-basket-button", { timeout: 20_000 });
            expect(await page.locator('[data-kit-slot="header"]').count(), name).toBe(0);
            expect(await page.locator(".mp-header .mp-basket-button").isVisible(), name).toBe(true);
          }
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      }, 900_000);
    });
  });
});
