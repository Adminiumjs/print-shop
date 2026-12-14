/**
 * THE LEGAL DUTIES AND PRICES WITH VAT, ON A BUILT ADMINIUM (as Maker Shop
 * keeps them; product research, not legal advice).
 *
 * Marlow Press installed on a built Adminium as an operator installs it, the
 * sample added and the shop opened as its customer build opens it. Then,
 * through the doors the shop's pages and the works' screens use:
 *
 * - the EU switch: left alone it follows the works' country (in the EU: on;
 *   in Great Britain: off; none set: on, and Today asks), and the owner's yes
 *   or no wins; the shop reads `eu_on`, the legal texts and whether its
 *   prices include VAT, never the owner's own choices;
 * - "Cancel a contract" is written by anyone, signed in or not, behind the
 *   human check, and LOOKS NOTHING UP: an order number that is no order gets
 *   the same answer as a real one (the reference and when it was received,
 *   stamped by Adminium), and the order row is not touched; one with more
 *   than eight digits is refused on its column and nothing is kept;
 * - its receipt goes to the address typed, in the language it was sent in;
 * - the works links it to an order and checks it, and Adminium stamps when
 *   and by whom;
 * - an order's confirmation carries the works' terms as published in Studio ›
 *   Legal texts, and while
 *   EU is on legal-kit's made-to-design line, its withdrawal information and
 *   the model form;
 * - what the works' texts still need, as Adminium tells its owner: every kind
 *   while the works sells in the EU, the legal notice and privacy alone once
 *   it says it does not, or never said and is outside the EU (`eu_on` empty,
 *   which Adminium reads as off from 0.3.87), nothing once all are published;
 * - prices with VAT: a works whose settings row is made from 0.2.8 in the EU
 *   includes VAT (the total is the typed prices, the tax the VAT inside it),
 *   and the owner's "tax added on top" puts it back as it always was.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons checkout
 * are, and says why it skipped otherwise.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { NO_WITHDRAWAL } from "@adminiumjs/legal-kit";
import { firstChoice } from "../shop/config.ts";
import { AdminiumShop, freshClientKey } from "../shop/door.ts";
import { isShopError, type Catalogue, type Row } from "../shop/port.ts";
import { orderBody, useShop, type BasketLine } from "../shop/store.ts";
import { Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "../testing/contract-harness.ts";
import { sinkMail, type Mail } from "./mail.ts";
import { openWorks, WEDNESDAY, type Works } from "../testing/contract-works.ts";

const HOUR = 3_600_000;

const why = missing() ?? missingAddOn("customiser");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 4980);
/** Made-up addresses on a domain not kept for examples: the outbox sends to them, so they reach the sink. */
const CUSTOMER = { name: "Heidi Vogel", email: "heidi@vogel-studio.dev", address_line1: "Hauptstr. 1", town: "Berlin", postcode: "10115", may_email: false, language: "de-DE" };
const STRANGER = "kai.berg@vogel-studio.dev";
const TERMS = "Every job is printed to your own design. These are the works' own terms.";
const WITHDRAWAL = "There is no right of withdrawal for goods made to your design. These are the works' own words.";
const KEYS = { first: freshClientKey(), second: freshClientKey(), digits: freshClientKey(), eight: freshClientKey(), order: freshClientKey(), vat: freshClientKey() };

describe.skipIf(why !== null)(`the legal duties and prices with VAT, on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let works: Works;
      let served: { publishableKey: string; publicKeys?: Record<string, string>; tables?: Record<string, string>; settings?: Record<string, unknown> };
      let settingsId = "";
      const table = (ref: string) => encodeURIComponent(served.tables?.[ref] ?? `printing_${ref}`);
      const originFetch: typeof fetch = (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("origin", works.server.base);
        return fetch(input, { ...init, headers });
      };
      /** A new browser: the shop's own door, holding no session. */
      const browser = () =>
        new AdminiumShop({ baseUrl: works.server.base, publishableKey: served.publishableKey, ...(served.tables === undefined ? {} : { tables: served.tables }), ...(served.publicKeys === undefined ? {} : { publicKeys: served.publicKeys }), ...(served.settings === undefined ? {} : { settings: served.settings }) }, { fetch: originFetch });
      const change = (ref: string, id: unknown, values: Row) => works.staff.patch(`/api/v1/data/${works.connectionId}/${table(ref)}/${String(id)}`, { values });
      const settings = async () => (await works.rows("settings"))[0]!;
      const mailTo = (address: string, match: RegExp) =>
        until(async () => (await sinkMail(works.server.sink)).filter((m: Mail) => m.to.includes(address) && match.test(`${m.subject}\n${m.text}`)).at(-1), `an e-mail to ${address} matching ${String(match)}`, 90_000);
      const withdraw = (values: Row, key: string) => browser().after().withdraw({ ...values, client_key: key });
      const lineOf = (catalogue: Catalogue, code: string, qty: number): BasketLine => {
        const product = catalogue.products.find((p) => p.code === code)!;
        return { id: `l-${code}`, productId: product.id, choice: { ...firstChoice(catalogue, product), qty }, design: null, features: [], artwork: [] };
      };

      beforeAll(async () => {
        works = await openWorks(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, `printing_legal_${engine}`);
        served = ok(await new Caller(works.server.base).get<typeof served>("/apps/printing/customer/surface-config.json"));
        settingsId = String((await settings())["id"]);
      }, 600_000);

      afterAll(async () => {
        await works?.server.stop();
      });

      describe("the EU switch", () => {
        it("follows the works' country when left alone, none set included; the owner's yes or no wins; the shop reads `eu_on`, never the switch", async () => {
          expect((await settings())["eu_on"] ?? null).toBeNull();
          ok(await change("settings", settingsId, { home_country: null }));
          expect(Number((await settings())["eu_on"])).toBe(1);
          ok(await change("settings", settingsId, { home_country: "DE" }));
          expect(Number((await settings())["eu_on"])).toBe(1);
          ok(await change("settings", settingsId, { sells_eu: false }));
          expect((await settings())["eu_on"] ?? null).toBeNull();
          ok(await change("settings", settingsId, { sells_eu: null, terms: TERMS, withdrawal_info: WITHDRAWAL, legal_notice: "Marlow Press GmbH, Berlin" }));
          expect(Number((await settings())["eu_on"])).toBe(1);

          const catalogue = await browser().catalogue();
          expect(catalogue.works).toMatchObject({ euOn: true, terms: TERMS, withdrawalInfo: WITHDRAWAL, legalNotice: "Marlow Press GmbH, Berlin" });
          const raw = ok(await works.page.get<{ data: Row[] }>(`/api/v1/public/records/${served.tables?.["settings"] ?? "printing_settings"}`));
          for (const own of ["sells_eu", "tax_mode", "set_up_at", "vat_convert"]) expect(raw.data[0], own).not.toHaveProperty(own);
        });
      });

      describe("'Cancel a contract'", () => {
        let made: Row;

        it("is written by anyone and looks nothing up: a real order number and no order at all get the same answer", async () => {
          const real = (await works.rows("orders"))[0]!;
          const before = JSON.stringify(real);
          made = await withdraw({ name: CUSTOMER.name, order_ref: String(real["number"]), scope: "some", which: "the 500 business cards", email: CUSTOMER.email, language: "de-DE" }, KEYS.first);
          const nobody = await withdraw({ name: "Kai Berg", order_ref: "XX-0000", scope: "all", email: STRANGER, language: "en-US" }, KEYS.second);
          expect(Object.keys(made).sort()).toEqual(Object.keys(nobody).sort());
          expect(Object.keys(made).filter((k) => !["id", "number", "scope", "received_at"].includes(k))).toEqual([]);
          expect(String(made["number"])).toMatch(/^WD-\d+$/);
          expect(JSON.stringify((await works.rows("orders")).find((o) => o["id"] === real["id"]))).toBe(before);
          const stored = (await works.rows("withdrawals")).find((w) => String(w["id"]) === String(made["id"]))!;
          expect(stored).toMatchObject({ name: CUSTOMER.name, order_ref: String(real["number"]), scope: "some", which: "the 500 business cards", email: CUSTOMER.email });
          expect(stored["order_id"] ?? null).toBeNull();
        });

        it("is one row for a send retried with the same key", async () => {
          const again = await withdraw({ name: CUSTOMER.name, order_ref: "MP-0000", scope: "all", email: CUSTOMER.email, language: "de-DE" }, KEYS.first);
          expect(String(again["id"])).toBe(String(made["id"]));
          expect((await works.rows("withdrawals")).length).toBe(2);
        });

        it("refuses an order number with more than eight digits on its column, and stores nothing; eight are taken", async () => {
          // Two hours on: this visitor's three declarations an hour (legal-kit's cap) are behind it, so the column says no.
          await works.server.setClock(WEDNESDAY + 2 * HOUR);
          const refused = await withdraw({ name: "Ida Lund", order_ref: "123456789", scope: "all", email: "ida.lund@vogel-studio.dev", language: "en-US" }, KEYS.digits).then(
            () => null,
            (error: unknown) => error,
          );
          expect(isShopError(refused) ? refused.refused.column : refused).toBe("order_ref");
          expect((await works.rows("withdrawals")).length).toBe(2);
          await works.server.setClock(WEDNESDAY + 4 * HOUR);
          await withdraw({ name: "Ida Lund", order_ref: "12345678", scope: "all", email: "ida.lund@vogel-studio.dev", language: "en-US" }, KEYS.eight);
          expect((await works.rows("withdrawals")).length).toBe(3);
        });

        it("sends its receipt to the address typed, in the language it was sent in", async () => {
          const receipt = await mailTo(CUSTOMER.email, new RegExp(`Ihr Widerruf ${String(made["number"])}`));
          expect(receipt.text).toContain("the 500 business cards");
          await mailTo(STRANGER, /We received your cancellation WD-/);
        });

        it("is linked and checked by the works, and Adminium stamps when and by whom", async () => {
          const order = (await works.rows("orders"))[0]!;
          ok(await change("withdrawals", made["id"], { order_id: order["id"], checked: true }));
          const checked = (await works.rows("withdrawals")).find((w) => String(w["id"]) === String(made["id"]))!;
          expect(String(checked["order_id"])).toBe(String(order["id"]));
          expect(checked["checked_at"]).toBeTruthy();
          expect(checked["checked_by"]).toBeTruthy();
        });
      });

      describe("what the works' texts still need, as Adminium tells its owner", () => {
        const needs = async () =>
          ok(await works.staff.get<{ data: { installs: { key: string; missing: string[]; eu: boolean | null; identityMissing: boolean }[] } }>("/api/v1/legal/needs")).data.installs.find((one) => one.key === "printing") ?? null;

        it("is every text while the works sells in the EU, the legal notice and privacy alone once it says it does not or is outside it", async () => {
          ok(await change("settings", settingsId, { sells_eu: null, home_country: "DE" }));
          expect(await needs()).toMatchObject({ eu: true, missing: ["legal_notice", "privacy", "terms", "withdrawal_info"], identityMissing: false });
          ok(await change("settings", settingsId, { sells_eu: false }));
          expect(await needs()).toMatchObject({ eu: false, missing: ["legal_notice", "privacy"] });
          // Never said, and outside the EU: the switch is empty, which is "off", never "not said".
          ok(await change("settings", settingsId, { sells_eu: null, home_country: "GB" }));
          expect(await needs()).toMatchObject({ eu: false, missing: ["legal_notice", "privacy"] });
          ok(await change("settings", settingsId, { sells_eu: null, home_country: "DE" }));
        });
      });

      describe("the order's confirmation", () => {
        it("carries the published terms, legal-kit's made-to-design line, its withdrawal information and the model form while EU is on", async () => {
          // The owner publishes the works' texts in Studio › Legal texts: they are what the shop shows and the order names.
          for (const [kind, body] of Object.entries({ legal_notice: "Marlow Press GmbH, Berlin", privacy: "We keep your details to make your order.", terms: TERMS, withdrawal_info: WITHDRAWAL })) {
            ok(await works.staff.put("/api/v1/legal/apps/printing/drafts/" + kind, { body }));
          }
          expect(ok(await works.staff.post<{ data: { number: number } }>("/api/v1/legal/apps/printing/publish", {})).data.number).toBe(1);
          const shop = browser();
          const catalogue = await shop.catalogue();
          expect(catalogue.works.legal?.version).toBe(1);
          // The basket reads its products from the shop's store, as the page does.
          useShop.setState({ catalogue });
          const body = orderBody({ ...CUSTOMER, delivery_method: "collect" }, [lineOf(catalogue, "business-cards", 250)], true);
          const quoted = await shop.quote(body);
          await shop.place(body, KEYS.order, String(quoted.order["total"]), catalogue.works.legal?.version ?? null);
          const confirmation = await mailTo(CUSTOMER.email, /Muster-Widerrufsformular/);
          expect(confirmation.text).toContain(TERMS);
          expect(confirmation.text).toContain(WITHDRAWAL);
          expect(confirmation.text).toContain(NO_WITHDRAWAL["de-DE"].printedToDesign);
          expect(confirmation.text).toContain("Hiermit widerrufe(n) ich/wir");
        });
      });

      describe("prices with VAT", () => {
        it("a settings row made from 0.2.8 in the EU includes VAT: the total is the typed prices and the tax the VAT inside it", async () => {
          const before = await settings();
          // The sample's row went in before this release's rules: a works set up now makes its own.
          ok(await works.staff.send("DELETE", `/api/v1/data/${works.connectionId}/${table("settings")}/${settingsId}?confirm=true`));
          const keep = ["works_name", "address", "phone", "email", "hours", "ref_prefix", "first_order_number", "quote_prefix", "first_quote_number", "setup", "print_single", "print_double", "standard_days", "express_days", "express_percent", "proof_post_price", "proof_post_days", "change_days", "sheet_width_mm", "sheet_height_mm", "large_format_minimum", "tube_max_mm", "sheet_packing_kg", "roll_packing_kg", "frame_grams", "artwork_max_mb", "min_dpi", "taking_orders", "sample_packs", "terms", "withdrawal_info", "legal_notice"];
          const fresh = ok(await works.staff.post<{ data: Row }>(`/api/v1/data/${works.connectionId}/${table("settings")}`, { values: { ...Object.fromEntries(keep.map((k) => [k, before[k]])), home_country: "DE", tax_rate: "19" } }), 201).data;
          settingsId = String(fresh["id"]);
          const now = await settings();
          expect(now["set_up_at"]).toBeTruthy();
          expect([Number(now["eu_on"]), Number(now["vat_in_prices"]), now["tax_mode"] ?? null]).toEqual([1, 1, null]);

          const shop = browser();
          const catalogue = await shop.catalogue();
          // The basket reads its products from the shop's store, as the page does.
          useShop.setState({ catalogue });
          expect(catalogue.works.vatIncluded).toBe(true);
          const quoted = await shop.quote(orderBody({ ...CUSTOMER, delivery_method: "collect" }, [lineOf(catalogue, "business-cards", 250)], true));
          const o = quoted.order;
          expect(Number(o["vat_in_prices"])).toBe(1);
          expect(Number(o["total"]).toFixed(2)).toBe(Number(o["subtotal"]).toFixed(2));
          const cents = (v: unknown) => Math.round(Number(v) * 100);
          expect(cents(o["tax"])).toBe(Math.round((cents(o["subtotal"]) * 19) / 119));
        });

        it("confirms an order whose prices include VAT with the total and the VAT inside it, never tax on top", async () => {
          const shop = browser();
          const catalogue = await shop.catalogue();
          useShop.setState({ catalogue });
          const buyer = { ...CUSTOMER, email: "vat.inside@vogel-studio.dev" };
          const body = orderBody({ ...buyer, delivery_method: "collect" }, [lineOf(catalogue, "business-cards", 250)], true);
          const quoted = await shop.quote(body);
          const placed = (await shop.place(body, KEYS.vat, String(quoted.order["total"]))).order;
          const stored = (await works.rows("orders")).find((row) => String(row["id"]) === String(placed["id"]))!;
          expect(String(stored["money_vat"])).toBe("1");
          // The e-mail's money table is the VAT-inside one: its mark reaches the mail, the tax-on-top one does not print.
          const mail = await mailTo(buyer.email, /Bestellung .* ist bei uns eingegangen/);
          expect(mail.text).toContain("Enthaltene MwSt.");
          expect(mail.text).not.toMatch(/Preis \(netto\)/);
        });

        it("the owner's 'tax added on top' puts the maths back as they always were", async () => {
          ok(await change("settings", settingsId, { tax_mode: "added" }));
          expect(Number((await settings())["vat_in_prices"])).toBe(0);
          const shop = browser();
          const catalogue = await shop.catalogue();
          // The basket reads its products from the shop's store, as the page does.
          useShop.setState({ catalogue });
          expect(catalogue.works.vatIncluded).toBe(false);
          const o = (await shop.quote(orderBody({ ...CUSTOMER, delivery_method: "collect" }, [lineOf(catalogue, "business-cards", 250)], true))).order;
          const cents = (v: unknown) => Math.round(Number(v) * 100);
          expect(cents(o["tax"])).toBe(Math.round((cents(o["subtotal"]) * 19) / 100));
          expect(cents(o["total"])).toBe(cents(o["subtotal"]) + cents(o["tax"]));
        });
      });
    });
  });
});
