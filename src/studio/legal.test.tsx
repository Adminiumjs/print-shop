// @vitest-environment jsdom
/**
 * THE WORKS' SIDE OF THE LEGAL DUTIES AND PRICES WITH VAT, ON TODAY (as Maker
 * Shop keeps them): the owner's warnings for an empty page and a missing
 * country (never a pause), the prices-and-VAT card with its two answers and
 * the previewed conversion (each price with the rate the works applies today,
 * finished and never converted twice when it stopped half way), and
 * "Cancellations to check". Each is the owner's, by permission: prepress,
 * the press and the counter see none of it.
 */
import { describe, expect, it } from "vitest";

import { fixture } from "./testing/fixture.ts";
import { FakeDoor } from "./testing/fakeDoor.ts";
import { button, click, freshPage, mount, sweep, text, toasts } from "./testing/render.tsx";
import { planOf, stepOf, vatAsk, vatAsks, withVat } from "./screens/Legal.tsx";
import type { WorksData } from "./door.ts";

freshPage();

/** Marlow Press in Germany: its EU parts on, its rate card typed before tax (a works from before 0.2.8). */
function inTheEu(more: Record<string, unknown> = {}): WorksData {
  const data = fixture();
  data.settings = { ...data.settings!, home_country: "DE", sells_eu: null, tax_rate: "19", eu_on: 1, vat_in_prices: 0, tax_mode: null, legal_notice: "Marlow Press GmbH", terms: "§ 1", withdrawal_info: "No right of withdrawal.", ...more };
  data.options = [...data.options, { id: 90, product_id: 1, kind: "feature", name: "Print the back", price: "5.00", active: true }];
  return data;
}

describe("the conversion's arithmetic", () => {
  it("adds the works' own rate, rounded half up to the cent, on exact decimals", () => {
    expect(withVat("18.00", "19")).toBe("21.42");
    expect(withVat("0.85", "20")).toBe("1.02");
    expect(withVat("0.04", "20")).toBe("0.05");
    expect(withVat("6.50", "19")).toBe("7.74");
    expect(withVat("0.42", "0")).toBe("0.42");
  });

  it("finishes a plan from what it kept: a price converted already is left, one changed by hand since is left, the rest convert", () => {
    const entry = { key: "materials:1:rate", from: "0.42", to: "0.50" };
    expect(stepOf(entry, "0.42")).toBe("convert");
    expect(stepOf(entry, "0.50")).toBe("done");
    expect(stepOf(entry, "0.44")).toBe("changed");
    expect(stepOf(entry, null)).toBe("changed");
  });

  it("asks while the shop sells in the EU with tax on top and the owner has not said; not once they have", () => {
    expect(vatAsk(inTheEu().settings)).toBe("before");
    // Set up from 0.2.8: asked once, EU or not, so its default never flips unseen with the country.
    expect(vatAsk(inTheEu({ set_up_at: "2026-12-02T10:00:00Z", vat_in_prices: 1 }).settings)).toBe("since");
    expect(vatAsk(inTheEu({ set_up_at: "2026-12-02T10:00:00Z", eu_on: null }).settings)).toBe("since");
    expect(vatAsk(inTheEu({ set_up_at: "2026-12-02T10:00:00Z", tax_mode: "included" }).settings)).toBeNull();
    expect(vatAsks(inTheEu({ tax_mode: "added" }).settings)).toBe(false);
    expect(vatAsks(inTheEu({ vat_in_prices: 1 }).settings)).toBe(false);
    expect(vatAsks(inTheEu({ eu_on: null }).settings)).toBe(false);
    expect(vatAsks(inTheEu({ tax_mode: "included", vat_convert: [{ key: "materials:1:rate", from: "0.42", to: "0.50" }] }).settings)).toBe(true);
  });
});

describe("prices with VAT on Today", () => {
  it("'My prices already include VAT' says so and changes no price", async () => {
    const door = new FakeDoor({ data: inTheEu() });
    await mount(door);
    expect(text()).toContain("Your prices have tax added on top");
    await sweep("today · the VAT card");
    await click(button("My prices already include VAT"));
    expect(door.of("updateSettings")).toEqual([{ id: 1, values: { tax_mode: "included" } }]);
    expect(door.of("saveRate")).toEqual([]);
    expect(toasts()).toContain("Saved: your prices include VAT.");
  });

  it("previews every price with the rate it converts with, then keeps the plan, converts each price and only then says the prices include VAT", async () => {
    const door = new FakeDoor({ data: inTheEu() });
    door.prices = { FR: "24.00" };
    await mount(door);
    await click(button("Convert my prices"));
    const rows = [...document.querySelectorAll<HTMLElement>("[data-vat-row]")];
    expect(rows.map((r) => r.dataset["vatRow"])).toEqual(expect.arrayContaining(["settings:1:setup", "materials:1:rate", "finishes:1:price", "packaging:2:price", "delivery_bands:1:price", "options:90:price", "delivery_countries:FR:price"]));
    // Nothing that costs nothing; bundled packaging is included, not priced.
    expect(rows.map((r) => r.dataset["vatRow"])).not.toContain("packaging:1:price");
    const setup = rows.find((r) => r.dataset["vatRow"] === "settings:1:setup")!;
    expect([...setup.querySelectorAll("td")].map((td) => td.textContent)).toEqual(["£18.00", "+19%", "£21.42"]);
    await sweep("today · the conversion's preview");
    expect(door.of("saveRate")).toEqual([]);
    await click(button("Convert the prices"));
    // The plan and the answer in one write first (no customer pays tax on top of a converted price), the plan let go last.
    const settings = door.of("updateSettings");
    expect(settings).toHaveLength(2);
    expect(settings[0]!["values"]).toEqual({ tax_mode: "included", vat_convert: expect.arrayContaining([{ key: "materials:1:rate", from: "0.42", to: "0.50" }]) });
    expect(settings[1]).toEqual({ id: 1, values: { vat_convert: null } });
    expect(door.of("saveRate")).toEqual(expect.arrayContaining([{ table: "materials", id: 1, values: { rate: 0.5 } }, { table: "options", id: 90, values: { price: 5.95 } }, { table: "settings", id: 1, values: { setup: 21.42 } }]));
    expect(door.of("saveCountryPrice")).toEqual([{ country: "FR", amount: "28.56" }]);
    expect(toasts()).toContain("Prices converted: they now include VAT.");
  });

  it("finishes a conversion that stopped half way without converting a price twice, and leaves one changed by hand", async () => {
    const plan = [
      { key: "materials:1:rate", from: "0.42", to: "0.50" },
      { key: "materials:2:rate", from: "0.14", to: "0.17" },
      { key: "settings:1:setup", from: "18.00", to: "21.42" },
    ];
    const data = inTheEu({ vat_convert: plan, tax_mode: "included", vat_in_prices: 1, setup: "20.00" });
    data.materials[0] = { ...data.materials[0]!, rate: "0.50" };
    const door = new FakeDoor({ data });
    expect(planOf(data.settings)).toEqual(plan);
    await mount(door);
    expect(text()).toContain("A conversion was started and not finished.");
    await click(button("Finish converting"));
    const steps = Object.fromEntries([...document.querySelectorAll<HTMLElement>("[data-vat-row]")].map((r) => [r.dataset["vatRow"], r.dataset["step"]]));
    expect(steps).toEqual({ "materials:1:rate": "done", "materials:2:rate": "convert", "settings:1:setup": "changed" });
    await click(document.querySelector<HTMLButtonElement>(".lg-wk-dialog .wk-btn--primary"));
    expect(door.of("saveRate")).toEqual([{ table: "materials", id: 2, values: { rate: 0.17 } }]);
    expect(door.of("updateSettings")).toEqual([{ id: 1, values: { vat_convert: null } }]);
  });

  it("is the owner's: prepress, the press and the counter see no VAT card, no warning and no cancellation", async () => {
    for (const role of ["prepress", "press", "counter"]) {
      const data = inTheEu({ legal_notice: null, home_country: null });
      data.withdrawals = [{ id: 1, number: "WD-1001", name: "Heidi Vogel", email: "heidi@vogel-studio.dev", order_ref: "MP-4127", scope: "all", received_at: "2026-08-05T08:00:00Z", checked: false }];
      await mount(new FakeDoor({ roles: [role], data }));
      expect(document.querySelector('[data-legal="vat-card"]'), role).toBeNull();
      expect(document.querySelector("[data-legal-gap]"), role).toBeNull();
      expect(text(), role).not.toContain("Cancellations to check");
    }
  });
});

describe("a works set up from 0.2.8", () => {
  it("is asked once how its rate card is typed, and its answer is kept", async () => {
    const door = new FakeDoor({ data: inTheEu({ set_up_at: "2026-12-02T10:00:00Z", vat_in_prices: 1 }) });
    await mount(door);
    expect(text()).toContain("Do your prices include VAT?");
    expect(button("Convert my prices")).toBeUndefined();
    await sweep("today · asked once");
    await click(button("Tax is added on top"));
    expect(door.of("updateSettings")).toEqual([{ id: 1, values: { tax_mode: "added" } }]);
    expect(toasts()).toContain("Saved: tax is added on top of your prices.");
  });
});

describe("the warnings", () => {
  it("says each empty page the shop needs and where to write it; orders go on", async () => {
    const door = new FakeDoor({ data: inTheEu({ legal_notice: null, terms: "", withdrawal_info: null, tax_mode: "added" }) });
    await mount(door);
    expect([...document.querySelectorAll<HTMLElement>("[data-legal-gap]")].map((w) => w.dataset["legalGap"])).toEqual(["legalNotice", "terms", "withdrawal"]);
    expect(text()).toContain("In Adminium: Studio › Legal texts.");
  });

  it("says what Adminium tells this install's texts still need, in place of its own settings, the business and a failed copy too", async () => {
    // The settings' texts are all written, but Adminium keeps the texts now: its needs are what is said.
    const data = inTheEu({ legal_notice: "Marlow Press Ltd", terms: "§ 1", withdrawal_info: "None.", tax_mode: "added" });
    data.legalNeeds = ["privacy", "terms", "identity", "import"];
    await mount(new FakeDoor({ data }));
    expect([...document.querySelectorAll<HTMLElement>("[data-legal-gap]")].map((w) => w.dataset["legalGap"])).toEqual(["privacy", "terms", "identity", "import"]);
    expect(text()).toContain("Your privacy notice is empty. Every shop needs one. Orders still go through.");
    await sweep("today · Adminium's needs");
  });

  it("says nothing while Adminium tells it needs nothing, whatever its own settings hold", async () => {
    const data = inTheEu({ legal_notice: null, terms: null, withdrawal_info: null, tax_mode: "added" });
    data.legalNeeds = [];
    await mount(new FakeDoor({ data }));
    expect([...document.querySelectorAll<HTMLElement>("[data-legal-gap]")].map((w) => w.dataset["legalGap"])).toEqual([]);
  });

  it("asks for the country while none is set, and sets the works' own", async () => {
    const door = new FakeDoor({ data: inTheEu({ home_country: null, sells_eu: null, tax_mode: "added" }) });
    await mount(door);
    expect(document.querySelector('[data-legal-gap="country"]')).not.toBeNull();
    const select = document.querySelector<HTMLSelectElement>("#lg-wk-country")!;
    await (async () => {
      const { act } = await import("react");
      await act(async () => {
        select.value = "DE";
        select.dispatchEvent(new Event("change", { bubbles: true }));
      });
    })();
    await click(button("Set the country"));
    expect(door.of("updateSettings")).toEqual([{ id: 1, values: { home_country: "DE" } }]);
    await sweep("today · the country asked");
  });
});

describe("an install from before 0.2.8, served this bundle", () => {
  it("says nothing of legal texts, the country or VAT: its settings have none of those columns yet", async () => {
    const data = fixture();
    data.settings = { ...data.settings!, home_country: "DE" };
    await mount(new FakeDoor({ data }));
    expect(document.querySelector("[data-legal-gap]")).toBeNull();
    expect(document.querySelector('[data-legal="vat-card"]')).toBeNull();
  });
});

describe("cancellations to check", () => {
  it("lists each as typed, links it to an order by a hint, and marks it checked; nothing typed is written", async () => {
    const data = inTheEu({ tax_mode: "added" });
    data.withdrawals = [{ id: 1, number: "WD-1001", name: "Harbour Bakery", email: "orders@harbourbakery.example", order_ref: data.orders[0]!["number"], scope: "some", which: "the flyers", received_at: "2026-08-05T08:00:00Z", checked: false }];
    data.receipts = [{ id: 5, withdrawal_id: 1, kind: "withdrawal-receipt", status: "failed" }];
    const door = new FakeDoor({ data });
    await mount(door);
    expect(text()).toContain("Cancellations to check");
    expect(text()).toContain("Receipt not delivered");
    expect(text()).toContain("Some items: the flyers");
    await click(button(/^Link to an order/));
    await sweep("today · which order is it");
    await click(document.querySelector<HTMLButtonElement>(".lg-wk-pick button"));
    expect(door.of("saveWithdrawal")).toEqual([{ id: 1, values: { order_id: data.orders[0]!.id } }]);
    await click(button(/^Checked/));
    expect(door.of("saveWithdrawal").at(-1)).toEqual({ id: 1, values: { checked: true } });
    expect(text()).not.toContain("Cancellations to check");
  });
});
