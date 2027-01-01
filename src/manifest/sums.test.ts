/**
 * WHAT AN ORDER'S PAPERS SAY: the currency its amounts are in, the country a parcel goes to by its name, and a
 * business customer's own VAT ID.
 *
 * Until 0.2.20 an order kept no currency, so its e-mails, its page and its invoice changed theirs when the works changed
 * Adminium's; an invoice printed "FR" for France; and a business customer's VAT ID had no place.
 */
import { evaluateFormula } from "@adminiumjs/manifest";
import { describe, expect, it } from "vitest";

import { DOCUMENTS } from "./documents.ts";
import { pages } from "./pages.ts";
import { PEOPLE } from "./people.ts";
import { ORDER_SELECT, PLACED_SELECT, PUBLIC_ACCESS, QUOTE_SELECT, SETTINGS_SELECT } from "./public.ts";
import { TABLES } from "./tables.ts";

const column = (table: string, ref: string) => TABLES.find((t) => t.ref === table)!.columns.find((c) => c.ref === ref)!;
const worked = (ref: string, row: Record<string, unknown>) => evaluateFormula(column("orders", ref).rules!["formula"] as never, row, 0);

describe("what an order's amounts are in", () => {
  const currency = (row: Record<string, unknown>) => worked("currency", { pay_open: 0, due: "70.96", paid_currency: null, placed_currency: null, ...row });

  it("is what it was paid in, else what it was placed in", () => {
    expect(currency({ placed_currency: "GBP" })).toBe("GBP");
    expect(currency({ placed_currency: "GBP", paid_currency: "EUR" })).toBe("EUR");
    expect(currency({ placed_currency: "GBP", pay_open: 1, due: "0.00" })).toBe("GBP");
  });

  it("is left open while it can be paid, so the page, the e-mail and the payment page ask for the same", () => {
    expect(currency({ placed_currency: "GBP", pay_open: 1 })).toBeNull();
  });

  it("is open on an order from before that was never paid; its jobs and a saved quote keep the day's", () => {
    expect(currency({})).toBeNull();
    expect(column("jobs", "currency").rules).toMatchObject({ copy: { via: "order_id", from: "placed_currency", mode: "always" } });
    expect(column("saved_quotes", "currency").rules).toMatchObject({ default: { from: "connection.currency" } });
    expect(column("quote_lines", "currency").rules).toMatchObject({ copy: { via: "quote_id", from: "currency", mode: "always", follow: true } });
    for (const select of [ORDER_SELECT, PLACED_SELECT, QUOTE_SELECT]) expect(select).toContain("currency");
  });
});

describe("the address on an invoice", () => {
  it("names the country a parcel goes to, by its code only where the works gave it no name", () => {
    expect(worked("abroad_label", { abroad_name: "France", abroad_code: "FR" })).toBe("France");
    expect(String(worked("abroad_label", { abroad_name: null, abroad_code: "FR" })).trim()).toBe("FR");
    expect(worked("town_line", { postcode: "75011", town: "Paris", abroad_label: "France" })).toBe("75011 Paris, France");
    expect(worked("town_line", { postcode: "SL7 1BT", town: "Marlow", abroad_label: null })).toBe("SL7 1BT Marlow");
  });
});

describe("a business customer's VAT ID", () => {
  it("is asked where the works says so, printed on the invoice, and may be put right once the order has gone", () => {
    expect(SETTINGS_SELECT).toContain("ask_vat_id");
    const placing = PUBLIC_ACCESS.find((e) => e.table === "orders" && (e.methods as string[]).includes("POST")) as unknown as { writable: string[] };
    expect(placing.writable).toContain("vat_id");
    expect((DOCUMENTS[0]!.mapping as Record<string, unknown>)["customerTaxNumber"]).toEqual({ column: "vat_id" });
    expect((TABLES.find((t) => t.ref === "orders")!["states"] as { lock: { except: string[] } }).lock.except).toContain("vat_id");
    expect(JSON.stringify((pages() as { ref: string }[]).find((p) => p.ref === "printing-orders"))).toContain('"vat_id"');
  });

  it("is the customer's own: no page answers it back, and it is found with their details", () => {
    for (const select of [ORDER_SELECT, PLACED_SELECT]) expect(select).not.toContain("vat_id");
    expect(column("orders", "vat_id").rules).toMatchObject({ personal: true });
    expect(PEOPLE[0]!.copies).toContainEqual({ table: "orders", column: "vat_id", holds: "details", via: "customer_id" });
  });
});
