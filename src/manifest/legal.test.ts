/**
 * THE MANIFEST'S LEGAL DUTIES AND PRICES WITH VAT (as Maker Shop keeps them):
 * the `withdrawals` table, the one public write "Cancel a
 * contract" makes and its protections, open on every customer surface; its
 * receipt e-mail; what the order e-mails carry; the EU switch and its default
 * from the works' country (no country = the EU parts shown); prices with VAT,
 * on for a works set up from 0.2.8 in the EU and never on for one from before
 * unless its owner says; and who may do what. From Adminium 0.3.86 the texts
 * are Adminium's, per install (`legal`): the order records the version it was
 * placed under, and its e-mails print that version. Product research, not
 * legal advice.
 */
import { describe, expect, it } from "vitest";

import { EU_SWITCH_FLOOR, GUARANTEE_NOTICE, MODEL_FORM, NO_WITHDRAWAL, noticeLink, WITHDRAW_FIELDS } from "@adminiumjs/legal-kit";
import { RECEIPT_DAILY_CAP } from "@adminiumjs/legal-kit/manifest";

import { evaluateFormula, type FormulaExpr } from "@adminiumjs/manifest";
import { buildManifest, LEGAL, MIN_ADMINIUM } from "./build.ts";
import { emailTemplates, templateOf } from "./emails.ts";
import { MUST_CARRY } from "./emails-legal.ts";
import { KINDS, OUTBOX } from "./outbox.ts";
import { ORDER_SELECT, PUBLIC_ACCESS, PUBLIC_REFS, QUOTE_SELECT, SETTINGS_SELECT } from "./public.ts";
import { ROLES } from "./roles.ts";
import { EU_COUNTRIES, TABLES } from "./tables.ts";

const table = (ref: string) => TABLES.find((t) => t.ref === ref)!;
const column = (t: string, ref: string) => table(t).columns.find((c) => c.ref === ref)!;
/** A release as numbers, to compare. */
// A release candidate counts as its release here ("0.4.0-rc.8" reads 0.4.0): a floor below it is below the rc too.
const release = (v: string) => v.split("-")[0]!.split(".").map(Number).reduce((n, part) => n * 1000 + part, 0);
const formulaOf = (t: string, ref: string) => (column(t, ref).rules as { formula: FormulaExpr }).formula;
type Block = { block: string; id: string; data: Record<string, unknown>; showWhen?: { var: string } };
const blocks = (kind: Parameters<typeof templateOf>[0], tag: Parameters<typeof templateOf>[1] = "en-US") => templateOf(kind, tag).blocks as Block[];

describe("the withdrawals table", () => {
  it("keeps what was typed, as typed, and when Adminium received it; the works' link and check beside", () => {
    const t = table("withdrawals");
    expect(t.columns.map((c) => c.ref)).toEqual(["id", "number_seq", "number", "name", "order_ref", "scope", "which", "email", "language", "surface", "client_key", "received_at", "order_id", "checked", "checked_at", "checked_by", "staff_note"]);
    expect(column("withdrawals", "received_at").rules).toEqual({ stamp: { set: "now", on: "create" } });
    expect(column("withdrawals", "checked_at").rules).toEqual({ stamp: { set: "now", on: { column: "checked", values: [true] } } });
    expect(column("withdrawals", "order_id")).toMatchObject({ type: "fk", references: "orders", nullable: true });
    expect(t.keep).toEqual({ law: "contract" });
  });

  it("takes few digits in what a receipt quotes to any address: legal-kit's 8 in the order number, 6 in which items", () => {
    expect((column("withdrawals", "order_ref").rules as Record<string, unknown>)["plainText"]).toEqual({ digits: WITHDRAW_FIELDS.order_ref.digits, max: 40 });
    expect((column("withdrawals", "which").rules as Record<string, unknown>)["plainText"]).toEqual({ digits: WITHDRAW_FIELDS.which.digits, max: 200 });
    expect([WITHDRAW_FIELDS.order_ref.digits, WITHDRAW_FIELDS.which.digits]).toEqual([8, 6]);
  });

  it("the outbox links a message to it", () => {
    expect(column("messages", "withdrawal_id")).toMatchObject({ type: "fk", references: "withdrawals" });
    expect(OUTBOX.links.withdrawal).toBe("withdrawal_id");
  });
});

describe("'Cancel a contract', the public write", () => {
  const entries = PUBLIC_ACCESS.filter((e) => e.table === "withdrawals") as Record<string, unknown>[];

  it("is one POST behind the human check, capped per address and per IP, for anyone, on every customer surface", () => {
    expect(entries).toHaveLength(1);
    const [entry] = entries;
    expect(entry).toMatchObject({ methods: ["POST"], humanCheck: true, everySurface: true, clientKey: "client_key", requires: ["name", "order_ref", "scope", "email"] });
    // Legal-kit's caps: 2 a day per address, 3 an hour per visitor, 30 an hour for the works.
    expect(entry!["anonymous"]).toMatchObject({ perValue: { columns: ["email"], n: 2 }, perIpHour: 3, perKeyHour: 30 });
    expect(entry!["level"]).toBeUndefined();
    expect(entry!["claimedBy"]).toBeUndefined();
    expect(PUBLIC_REFS.withdraw).toBe("printing_withdrawals");
  });

  it("looks nothing up: no order is read, and only the reference and the time come back", () => {
    const [entry] = entries;
    expect(entry!["visibleWith"]).toBeUndefined();
    expect(entry!["writable"]).toEqual(["name", "order_ref", "scope", "which", "email", "language", "client_key"]);
    expect(entry!["select"]).toEqual(["id", "number", "scope", "received_at"]);
    expect(column("withdrawals", "order_id").rules).toBeUndefined();
  });

  it("the shop reads its legal texts, whether its EU parts show and whether its prices include VAT, on every surface; never the owner's own choices", () => {
    const settings = PUBLIC_ACCESS.find((e) => e.table === "settings") as Record<string, unknown>;
    expect(settings["everySurface"]).toBe(true);
    // Nothing else is read before a surface's door opens: no price, no place the works delivers to.
    expect(PUBLIC_ACCESS.filter((e) => (e as Record<string, unknown>)["everySurface"] === true).map((e) => e.table).sort()).toEqual(["settings", "withdrawals"]);
    expect(SETTINGS_SELECT).toEqual(expect.arrayContaining(["eu_on", "legal_notice", "withdrawal_info", "terms", "privacy", "vat_in_prices"]));
    for (const own of ["sells_eu", "tax_mode", "set_up_at", "vat_convert"]) expect(SETTINGS_SELECT).not.toContain(own);
    expect(ORDER_SELECT).toEqual(expect.arrayContaining(["vat_in_prices", "quote_tax", "quote_total"]));
    expect(QUOTE_SELECT).toContain("vat_in_prices");
  });

  it("the order the customer places sends the legal texts version it showed, and nothing else new: whether its prices include VAT is Adminium's, from the settings", () => {
    const place = PUBLIC_ACCESS.find((e) => e.table === "orders" && (e.methods as string[]).includes("POST")) as { writable: string[] };
    expect(place.writable).not.toContain("vat_in_prices");
    expect(place.writable).toContain("legal_version");
    for (const own of ["terms_accepted_at", "legal_assumed"]) expect(place.writable).not.toContain(own);
    expect(column("orders", "vat_in_prices").rules).toMatchObject({ default: { from: { table: "settings", column: "vat_in_prices" } } });
  });
});

describe("the EU switch", () => {
  const on = (row: Record<string, unknown>) => evaluateFormula(formulaOf("settings", "eu_on"), row, 0);

  it("left alone it follows the works' country: on in the EU and while no country is set, off elsewhere", () => {
    expect(EU_COUNTRIES).toHaveLength(27);
    for (const code of ["DE", "FR", "DK", "CZ", "AT", "SE"]) expect(on({ sells_eu: null, home_country: code }), code).toBe("1");
    for (const code of ["US", "GB", "CH", "NO"]) expect(on({ sells_eu: null, home_country: code }), code).toBeNull();
    // No country said: the EU parts show, and Today asks for the country.
    expect(on({ sells_eu: null, home_country: null })).toBe("1");
  });

  it("the owner's yes or no wins over the country", () => {
    expect(on({ sells_eu: false, home_country: "DE" })).toBeNull();
    expect(on({ sells_eu: false, home_country: null })).toBeNull();
    expect(on({ sells_eu: true, home_country: "GB" })).toBe("1");
  });

  it("tells Adminium's legal texts the EU parts' own switch, whose empty value it reads as off from the floor", () => {
    // `euLegalSwitch()` needs 0.3.87 (`EU_SWITCH_FLOOR`): an older Adminium read an empty `eu_on` as "not said".
    expect(LEGAL.eu).toEqual({ table: "settings", column: "eu_on" });
    expect(column("settings", "eu_on").rules).toHaveProperty("formula");
    expect(release(MIN_ADMINIUM)).toBeGreaterThanOrEqual(release(EU_SWITCH_FLOOR));
    // No column of its own for it: the one the drafts of this release added is gone (no release ever had it).
    expect(table("settings").columns.map((c) => c.ref)).not.toContain("eu_answer");
  });

  it("the legal texts are long texts of the settings; the switch has no default, so empty follows the country", () => {
    for (const ref of ["legal_notice", "terms", "privacy", "withdrawal_info"]) {
      expect(column("settings", ref), ref).toMatchObject({ type: "text", nullable: true });
      expect(column("settings", ref).maxLength, ref).toBeUndefined();
    }
    expect(column("settings", "sells_eu")).toMatchObject({ type: "bool", nullable: true });
    expect(column("settings", "sells_eu").default).toBeUndefined();
  });
});

describe("prices with VAT", () => {
  const vat = (row: Record<string, unknown>) => evaluateFormula(formulaOf("settings", "vat_in_prices"), row, 0);
  const SET_UP = "2026-12-02T10:00:00Z";

  it("a works set up from 0.2.8 includes VAT while its EU parts show; one from before keeps adding tax on top until its owner says", () => {
    expect(vat({ tax_mode: null, set_up_at: SET_UP, eu_on: 1 })).toBe("1");
    expect(vat({ tax_mode: null, set_up_at: SET_UP, eu_on: null })).toBe("0");
    // The update gives a row from before no `set_up_at`: its maths stay as they were, EU or not.
    expect(vat({ tax_mode: null, set_up_at: null, eu_on: 1 })).toBe("0");
    expect(vat({ tax_mode: "included", set_up_at: null, eu_on: null })).toBe("1");
    expect(vat({ tax_mode: "added", set_up_at: SET_UP, eu_on: 1 })).toBe("0");
    expect(column("settings", "set_up_at").rules).toEqual({ stamp: { set: "now", on: "create" } });
    expect(column("settings", "tax_mode").default).toBeUndefined();
  });

  it("an order or a quote takes the settings' answer when it is made; one from before is 0, so its figures never move", () => {
    for (const t of ["orders", "saved_quotes"]) expect(column(t, "vat_in_prices"), t).toMatchObject({ type: "int", default: 0 });
  });

  it("tax on top: the goods and delivery, then the rate's tax added, as every order before 0.2.8", () => {
    const row = { subtotal: "120.00", tax_rate: "20", vat_in_prices: 0 };
    const tax = evaluateFormula(formulaOf("orders", "tax"), row, 2);
    expect(tax).toBe("24.00");
    expect(evaluateFormula(formulaOf("orders", "total"), { ...row, tax }, 2)).toBe("144.00");
  });

  it("VAT inside: the total is the typed prices, and the tax is the VAT inside it, rounded once", () => {
    const row = { subtotal: "120.00", tax_rate: "20", vat_in_prices: 1 };
    const tax = evaluateFormula(formulaOf("orders", "tax"), row, 2);
    expect(tax).toBe("20.00");
    expect(evaluateFormula(formulaOf("orders", "total"), { ...row, tax }, 2)).toBe("120.00");
    expect(evaluateFormula(formulaOf("orders", "tax"), { subtotal: "59.95", tax_rate: "19", vat_in_prices: 1 }, 2)).toBe("9.57");
  });

  it("prints one money table in an e-mail whatever the order holds, an empty answer read as tax on top", () => {
    const marks = (row: Record<string, unknown>) => ["money_net", "money_net_to_quote", "money_vat", "money_vat_to_quote"].filter((c) => evaluateFormula(formulaOf("orders", c), row, 0) !== null);
    expect(marks({ vat_in_prices: 0, delivery_to_quote: 0 })).toEqual(["money_net"]);
    expect(marks({ vat_in_prices: null, delivery_to_quote: null })).toEqual(["money_net"]);
    expect(marks({ vat_in_prices: 0, delivery_to_quote: 1 })).toEqual(["money_net_to_quote"]);
    expect(marks({ vat_in_prices: 1, delivery_to_quote: 0 })).toEqual(["money_vat"]);
    expect(marks({ vat_in_prices: 1, delivery_to_quote: 1 })).toEqual(["money_vat_to_quote"]);
  });

  it("says each mark and the VAT answer are not personal, so the e-mails may read them (a name holding 'vat' reads as personal)", () => {
    for (const t of ["orders", "saved_quotes"]) {
      for (const c of ["vat_in_prices", "money_net", "money_net_to_quote", "money_vat", "money_vat_to_quote"]) expect((column(t, c).rules as Record<string, unknown>)["personal"], `${t}.${c}`).toBe(false);
    }
    expect((column("settings", "vat_in_prices").rules as Record<string, unknown>)["personal"]).toBe(false);
  });

  it("the amount before tax is the subtotal less the VAT inside it", () => {
    expect(evaluateFormula(formulaOf("orders", "net_subtotal"), { subtotal: "119.00", tax: "19.00", vat_in_prices: 1 }, 2)).toBe("100.00");
    expect(evaluateFormula(formulaOf("orders", "net_subtotal"), { subtotal: "100.00", tax: "20.00", vat_in_prices: 0 }, 2)).toBe("100.00");
  });

  it("an invoice's jobs, delivery and tax come to its total to the penny, with VAT on top and inside, whatever each job's rounding", () => {
    const cents = (value: string | null) => Math.round(Number(value) * 100);
    for (const inside of [0, 1]) {
      for (const rate of ["0", "7", "19", "20", "21.5"]) {
        for (const [prices, delivery] of [[["10.01", "10.02", "10.03"], "5.90"], [["0.01", "0.01", "0.01"], "0.00"], [["70.96"], "6.50"], [["33.33", "33.33", "33.34", "99.99"], "0.00"]] as const) {
          const net = prices.map((price) => evaluateFormula(formulaOf("jobs", "net_price"), { price, order_vat: inside, order_tax_rate: rate }, 2));
          const goods = (prices.reduce((sum, price) => sum + cents(price), 0) / 100).toFixed(2);
          const order: Record<string, unknown> = { vat_in_prices: inside, tax_rate: rate, delivery, goods_total: goods, subtotal: ((cents(goods) + cents(delivery)) / 100).toFixed(2), goods_net: (net.reduce((sum, one) => sum + cents(one), 0) / 100).toFixed(2) };
          for (const ref of ["tax", "total", "net_subtotal", "delivery_net", "invoice_tax"]) order[ref] = evaluateFormula(formulaOf("orders", ref), order, 2);
          const at = JSON.stringify(order);
          expect(cents(order["goods_net"] as string) + cents(order["delivery_net"] as string) + cents(order["invoice_tax"] as string), at).toBe(cents(order["total"] as string));
          // The tax is the order's own; without a delivery to take it, the rounding of each job by itself stays in it.
          expect(Math.abs(cents(order["invoice_tax"] as string) - cents(order["tax"] as string)), at).toBeLessThanOrEqual(inside === 1 && delivery === "0.00" ? prices.length / 2 : 0);
          expect(cents(order["delivery_net"] as string) === 0, at).toBe(delivery === "0.00");
        }
      }
    }
  });

  it("the delivery quote's total follows the same rule", () => {
    const row = { goods_total: "100.00", delivery_quote: "19.00", tax_rate: "19", vat_in_prices: 1 };
    const tax = evaluateFormula(formulaOf("orders", "quote_tax"), row, 2);
    expect(tax).toBe("19.00");
    expect(evaluateFormula(formulaOf("orders", "quote_total"), { ...row, quote_tax: tax }, 2)).toBe("119.00");
  });
});

describe("the e-mails", () => {
  it("the receipt goes at once to the address typed, the same e-mail whatever was typed, at most 50 a day for the works", () => {
    const producer = OUTBOX.producers.find((p) => p.kind === "withdrawal-receipt")!;
    expect(producer).toEqual({ kind: "withdrawal-receipt", link: "withdrawal_id", onCreate: { table: "withdrawals" }, recipient: { column: "email", name: "name", language: "language" }, dailyCap: RECEIPT_DAILY_CAP });
    // Past the cap a receipt is kept, held, until staff let it go: the outbox offers the status.
    expect(JSON.stringify(column("messages", "status"))).toContain('"held"');
    const json = JSON.stringify(blocks("withdrawal-receipt"));
    for (const v of ["withdrawal.number", "recipient.name", "withdrawal.order_ref", "withdrawal.scope.label", "withdrawal.received_at", "withdrawal.which"]) expect(json).toContain(`{{${v}}}`);
    expect(json).not.toMatch(/\{\{order\./);
    // No link at all: a closed customer surface never stops it.
    expect(json).not.toMatch(/_url\}\}/);
    expect(json).toContain("{{appName}}");
    expect(templateOf("withdrawal-receipt", "de-DE").subject).toBe("Ihr Widerruf {{withdrawal.number}} ist bei uns eingegangen");
  });

  it.each(["order-received", "order-received-online", "delivery-quote-accepted"] as const)("%s carries the terms of the order's version, and while EU is on the made-to-design line, that version's withdrawal information and the model form", (kind) => {
    const b = blocks(kind);
    expect(b.map((x) => x.id).slice(-9)).toEqual(["no-withdrawal-printedToDesign", "terms-title", "terms", "withdraw-title", "withdraw", "form-title", "form", "guarantee-notice", "legal-older"]);
    const only = (id: string) => b.find((x) => x.id === id)!.data["onlyWith"];
    expect(only("terms")).toBe("order.legal.terms");
    expect(b.find((x) => x.id === "terms")!.data["paras"]).toEqual(["{{order.legal.terms}}"]);
    for (const id of ["keep-it", "no-withdrawal-printedToDesign", "withdraw-title", "withdraw", "form-title", "form", "guarantee-notice"]) expect(only(id), id).toBe("practice.eu_on");
    expect(b.find((x) => x.id === "guarantee-notice")!.data["paras"]).toEqual([`${GUARANTEE_NOTICE["en-US"].name}: ${noticeLink("en")}`]);
    expect(b.find((x) => x.id === "no-withdrawal-printedToDesign")!.data["paras"]).toEqual([NO_WITHDRAWAL["en-US"].printedToDesign]);
    expect(b.find((x) => x.id === "withdraw")!.data["paras"]).toEqual(["{{order.legal.withdrawal_info|This text has not been written yet.}}"]);
    // Never today's texts for an order with no version: its withdrawal information is left out, one line says where the terms are.
    for (const id of ["withdraw-title", "withdraw"]) expect(b.find((x) => x.id === id)!.showWhen, id).toEqual({ var: "order.legal.version" });
    const older = b.find((x) => x.id === "legal-older")!;
    expect([older.data["onlyWithout"], older.showWhen]).toEqual(["order.legal.version", { var: "legal.version" }]);
    const form = b.find((x) => x.id === "form")!.data["paras"] as string[];
    expect(form[1]).toBe("To {{appName}}, {{legal.business.address|}}, {{legal.business.email|}}:");
    expect(form).toContain(MODEL_FORM["en-US"].lines[0]);
  });

  it("keeps the legal blocks in an owner's edited copy of each confirmation (mustCarry), and only there", () => {
    const templates = emailTemplates(KINDS) as { key: string; mustCarry?: string[]; locales: Record<string, { blocks: Block[] }> }[];
    const carrying = templates.filter((t) => t.mustCarry !== undefined).map((t) => t.key).sort();
    expect(carrying).toEqual(["printing-delivery-quote-accepted", "printing-order-received", "printing-order-received-online"]);
    for (const t of templates.filter((one) => one.mustCarry !== undefined)) {
      for (const [tag, locale] of Object.entries(t.locales)) {
        const ids = locale.blocks.map((b) => b.id);
        for (const id of MUST_CARRY) expect(ids, `${t.key} ${tag} ${id}`).toContain(id);
      }
    }
  });

  it("names the works' business as Adminium keeps it for this install at the foot of every e-mail", () => {
    for (const kind of KINDS) expect(templateOf(kind, "en-US").footer, kind).toContain("{{appName}} · {{legal.business.address|}}");
  });

  it("says there is no right of withdrawal, never that a job can't be returned", () => {
    for (const tag of ["en-US", "de-DE"] as const) {
      const line = JSON.stringify(blocks("order-received", tag).find((x) => x.id === "no-withdrawal-printedToDesign"));
      expect(line).toContain(NO_WITHDRAWAL[tag].printedToDesign);
      expect(line).not.toMatch(/return|zurückgegeben/i);
    }
    expect(NO_WITHDRAWAL["de-DE"].printedToDesign).toContain("Es besteht kein Widerrufsrecht");
    expect(NO_WITHDRAWAL["en-US"].printedToDesign).toContain("there is no right of withdrawal");
  });

  it("no other e-mail carries the legal parts", () => {
    for (const kind of ["proof-ready", "order-ready", "order-dispatched", "quote-saved", "delivery-quote", "withdrawal-receipt"] as const) {
      expect(blocks(kind).map((x) => x.id), kind).not.toContain("form");
    }
  });

  it("the manifest carries the receipt template in all eight languages", () => {
    const templates = buildManifest()["emailTemplates"] as { key: string; locales: Record<string, unknown> }[];
    const receipt = templates.find((t) => t.key === "printing-withdrawal-receipt")!;
    expect(Object.keys(receipt.locales).sort()).toEqual(["ar-EG", "cs-CZ", "da-DK", "de-DE", "en-US", "fr-FR", "zh-CN", "zh-TW"]);
  });
});

describe("who may do what", () => {
  it("the owner reads, links and checks a cancellation; nobody makes or removes one; prepress, the press and the counter never see one", () => {
    const owner = ROLES.find((r) => r.key === "owner")!;
    expect(owner.permissions.filter((p) => p.startsWith("table:@withdrawals:")).sort()).toEqual(["table:@withdrawals:read", "table:@withdrawals:read_pii", "table:@withdrawals:update"]);
    expect((owner.limits as Record<string, unknown>)["withdrawals"]).toEqual({ writable: ["order_id", "checked", "staff_note"] });
    for (const key of ["prepress", "press", "counter"]) expect(ROLES.find((r) => r.key === key)!.permissions.filter((p) => p.includes("withdrawals")), key).toEqual([]);
  });

  it("the owner writes this works' own legal texts in Studio, no floor role does, and nobody but the customer gives the order's acceptance", () => {
    expect(ROLES.find((r) => r.key === "owner")!.permissions).toContain("legal:@:edit");
    for (const key of ["prepress", "press", "counter"]) expect(ROLES.find((r) => r.key === key)!.permissions.filter((p) => p.startsWith("legal:")), key).toEqual([]);
    const limits = ROLES.find((r) => r.key === "owner")!.limits as unknown as Record<string, { writable: string[]; creatable: string[] }>;
    for (const own of ["legal_version", "terms_accepted_at", "legal_assumed"]) {
      expect(limits["orders"]!.writable, own).not.toContain(own);
      expect(limits["orders"]!.creatable, own).not.toContain(own);
    }
  });
});

describe("the legal texts, kept by Adminium per install", () => {
  it("names the four texts, the EU-only ones, the business's columns and the settings texts copied in once", () => {
    expect(buildManifest()["legal"]).toEqual({
      kinds: ["legal_notice", "privacy", "terms", "withdrawal_info"],
      whenEu: ["terms", "withdrawal_info"],
      eu: { table: "settings", column: "eu_on" },
      identity: { table: "settings", name: "works_name", address: ["address"], email: "email", phone: "phone" },
      import: { settings: { table: "settings", columns: { legal_notice: "legal_notice", privacy: "privacy", terms: "terms", withdrawal_info: "withdrawal_info" } } },
    });
    for (const ref of ["works_name", "address", "email", "phone", "legal_notice", "privacy", "terms", "withdrawal_info"]) expect(column("settings", ref).type, ref).toBe("text");
  });

  it("an order keeps the version it was placed under, when the customer accepted it and whether it was assumed", () => {
    expect(column("orders", "legal_version")).toEqual(expect.objectContaining({ type: "text", maxLength: 30, nullable: true, rules: { legalVersion: { acceptedAt: "terms_accepted_at", assumed: "legal_assumed" } } }));
    expect(column("orders", "terms_accepted_at")).toMatchObject({ type: "timestamptz", nullable: true });
    expect(column("orders", "legal_assumed")).toMatchObject({ type: "bool", nullable: true });
    expect(column("orders", "legal_assumed").default).toBeUndefined();
    // A saved quote is no contract: it keeps no version.
    expect(table("saved_quotes").columns.map((c) => c.ref)).not.toContain("legal_version");
  });

  it("the settings page no longer asks for the texts: they are written in Studio", () => {
    const page = (buildManifest()["pages"] as { ref: string; config: unknown }[]).find((p) => p.ref === "printing-settings")!;
    const text = JSON.stringify(page.config);
    for (const ref of ["legal_notice", "terms", "privacy", "withdrawal_info"]) expect(text, ref).not.toContain(`"${ref}"`);
    expect(text).toContain('"sells_eu"');
  });
});
