/**
 * @vitest-environment jsdom
 *
 * MATERIALS AND THE PRICE LIST, DRAWN AND USED: the shelf as Inventory keeps
 * it (and what the screen says without it), a stock delivery received on
 * Inventory's own page, the rate card in its sections and the breaks drawn,
 * and the owner's edits — each figure checked, then saved to its own row —
 * against a stand-in door that records them. Every state swept by axe.
 */
import { describe, expect, it } from "vitest";

import { FakeDoor } from "./testing/fakeDoor.ts";
import { fixture, stocked } from "./testing/fixture.ts";
import { button, click, freshPage, mount, press, sweep, text, toasts, type, unmount } from "./testing/render.tsx";
import { typedRate } from "./screens/Prices.tsx";

freshPage();

const rows = () => [...document.querySelectorAll(".wk-table tbody tr")].map((tr) => [...tr.querySelectorAll("td")].map((td) => (td.textContent ?? "").trim()));

describe("materials", () => {
  it("shows the shelf as Inventory keeps it, a low stock marked, and receives a delivery on Inventory's page", async () => {
    await mount(new FakeDoor({ data: stocked(), facts: { addOns: ["customiser", "inventory"] } }), "materials");
    expect(rows()).toEqual([
      ["350gsm silk boardSRA3", "2,600", "340", "2,260 sheets", ""],
      ["170gsm silkSRA3", "5,200", "1,180", "4,020 sheets", ""],
      ["510gsm PVC banner1,370mm roll", "38", "22", "16 m", "order more"],
      ["Self-adhesive vinyl1,370mm rollThis stock isn't linked to an item in Inventory yet.", "—", "—", "—", ""],
    ]);
    const delivery = [...document.querySelectorAll("a")].find((a) => a.textContent === "Record a stock delivery");
    expect(delivery?.getAttribute("href")).toBe("/add-ons/inventory/inventory-receive");
    await sweep("materials with Inventory");
  });

  it("says where the count comes from while Inventory is off, and offers the owner its page", async () => {
    await mount(new FakeDoor(), "materials");
    expect(text()).toContain("The shelf count comes from Inventory, which isn't connected");
    expect(rows()[0]).toEqual(["350gsm silk boardSRA3", "—", "—", "—", ""]);
    await sweep("materials without Inventory");
    await click(button("See Inventory"));
    unmount();
    await mount(new FakeDoor({ roles: ["press"] }), "materials");
    expect(button("See Inventory")).toBeUndefined();
  });
});

describe("the price list", () => {
  it("reads the rate card from its rows, section by section, and draws the breaks", async () => {
    await mount(new FakeDoor(), "prices");
    const sections = [...document.querySelectorAll(".wk-price-card")].map((c) => c.querySelector(".wk-price-title")?.textContent);
    expect(sections).toEqual(["Setup", "Sheet printing", "Material (per SRA3 sheet)", "Finishing", "Large format (per m²)", "Turnaround & proofs", "Packaging", "Delivery", "Quantity breaks", "Closures"]);
    const lines = [...document.querySelectorAll(".wk-price-row")].map((r) => `${r.querySelector("dt")?.textContent} ${r.querySelector("dd")?.textContent}`);
    expect(lines).toEqual([
      "Every job £18.00 / job",
      "Single-sided £0.85 / sheet",
      "Double-sided £1.20 / sheet",
      "350gsm silk board £0.42",
      "170gsm silk £0.14",
      "Lamination, one side £0.55 / sheet",
      "Lamination, both sides £0.95 / sheet",
      "Soft-touch lamination £1.20 / sheet",
      "Spot UV £2.40 / sheet",
      "Round corners £6.00 / 250",
      "510gsm PVC banner £28.00 / m²",
      "Self-adhesive vinyl £34.00 / m²",
      "Hemmed & eyeletted £6.00 / lin m",
      "Pole pockets £9.00 each",
      "Stretched on a 38mm frame £22.00 / m²",
      "Minimum charge £35.00 / job",
      "Express +35%",
      "Printed proof by post £12.00",
      "Bundled in 50s included",
      "Shrink-wrapped £0.04 / unit",
      "Boxed £4.50 / 500",
      "Up to 2kg £6.50",
      "Up to 10kg £9.80",
      "Up to 30kg £16.40",
      "Rolled tube, up to 1.5m £14.00",
      "Over 30kg collection, or we quote",
      "Collection no charge",
      "Summer bank holiday Mon, Aug 31",
    ]);
    expect([...document.querySelectorAll(".wk-chart-m")].map((n) => n.textContent)).toEqual(["1.00", "0.92", "0.84", "0.74", "0.66", "0.58"]);
    expect(text()).toContain("Orders already placed keep their price; saved quotes and baskets are priced again.");
    await sweep("the price list");
  });

  it("says where to begin while nothing is on it, and no longer once a material is", async () => {
    await mount(new FakeDoor({ data: { ...fixture(), settings: null, materials: [], finishes: [], packaging: [], bands: [] } }), "prices");
    expect(text()).toContain("Nothing is on the rate card yet. In Adminium, open Print Shop");
    await sweep("an empty price list");
    unmount();
    await mount(new FakeDoor(), "prices");
    expect(text()).not.toContain("Nothing is on the rate card yet");
  });

  it("lets the owner edit a section: a figure that is not a number is refused, the rest saved row by row", async () => {
    const door = new FakeDoor();
    await mount(door, "prices");
    await click(button("Edit Sheet printing"));
    expect(button("Edit Setup")).toBeUndefined();
    const fields = [...document.querySelectorAll<HTMLInputElement>(".wk-price-edit input")];
    expect(fields.map((f) => f.value)).toEqual(["0.85", "1.2"]);
    await sweep("a section being edited");
    await type(fields[0], "eighty");
    await click(button("Save"));
    expect(document.querySelector('[role="alert"]')?.textContent).toBe("Type a number, like 0.85.");
    expect(door.of("saveRate")).toEqual([]);
    await type(fields[0], "0,90");
    await click(button("Save"));
    expect(door.of("saveRate")).toEqual([{ table: "settings", id: 1, values: { print_single: 0.9 } }]);
    expect(toasts()).toEqual(["Sheet printing saved — every new quote uses it straight away."]);
    expect(text()).toContain("Single-sided£0.90 / sheet");
  });

  it("saves a stock's rate to its own row, and Escape leaves an edit unsaved", async () => {
    const door = new FakeDoor();
    await mount(door, "prices");
    await click(button("Edit Material (per SRA3 sheet)"));
    await type(document.querySelectorAll<HTMLInputElement>(".wk-price-edit input")[1], "0.15");
    await click(button("Save"));
    expect(door.of("saveRate")).toEqual([{ table: "materials", id: 2, values: { rate: 0.15 } }]);
    await click(button("Edit Turnaround & proofs"));
    await type(document.querySelector<HTMLInputElement>(".wk-price-edit input"), "40");
    await press(document.querySelector(".wk-price-edit input"), "Escape");
    expect(document.querySelector(".wk-price-edit")).toBeNull();
    expect(door.of("saveRate")).toHaveLength(1);
  });

  it("is read only for everyone but the owner", async () => {
    await mount(new FakeDoor({ roles: ["press"] }), "prices");
    expect(button(/^Edit/)).toBeUndefined();
    expect(text()).toContain("Only the owner can change the rate card.");
  });

  it("adds a bank holiday of England and Wales from Holiday calendars as a closure, for the owner alone", async () => {
    const data = fixture();
    const ew = { country: "GB", region: "england-and-wales" };
    data.holidays = [
      { id: 71, ...ew, day: "2026-08-31", name: "Summer bank holiday" },
      { id: 72, ...ew, day: "2026-12-25", name: "Christmas Day" },
      { id: 70, ...ew, day: "2026-05-25", name: "Spring bank holiday" },
      // Another set's days: not the works' own.
      { id: 30, country: "DE", region: null, day: "2026-10-03", name: "Tag der Deutschen Einheit" },
      { id: 90, country: "US", region: null, day: "2026-11-26", name: "Thanksgiving Day" },
    ];
    const door = new FakeDoor({ data, facts: { addOns: ["customiser", "holiday-calendars"] } });
    await mount(door, "prices");
    // The summer one is a closure already (on its day), the spring one is past, the others are another country's: only Christmas is offered.
    expect([...document.querySelectorAll(".wk-price-holiday")].map((li) => li.querySelector("span")?.textContent)).toEqual([expect.stringContaining("Christmas Day")]);
    await sweep("the price list with public holidays to add");
    await click(button(/^Add Christmas Day on .+ as a closure$/));
    expect(door.of("addClosure")).toEqual([{ holidayId: 72 }]);
    expect(toasts()).toEqual(["Christmas Day added as a closure."]);
    expect(door.data.closures.at(-1)).toMatchObject({ holiday_id: 72, from_date: "2026-12-25", to_date: "2026-12-25", reason: "Christmas Day", active: true });
    expect(text()).toContain("No public holidays to come that aren't closures already.");
    // The days Holiday calendars keeps the works closed: the owner keeps them on the add-on's own settings, in the dashboard.
    const keep = [...document.querySelectorAll("a")].find((a) => a.textContent === "Keep the closed days in Holiday calendars");
    expect([keep?.getAttribute("href"), keep?.getAttribute("target")]).toEqual(["/add-on-settings/holiday-calendars", "_top"]);
    unmount();
    await mount(new FakeDoor({ roles: ["press"], data: fixture(), facts: { addOns: ["customiser", "holiday-calendars"] } }), "prices");
    expect(document.querySelector(".wk-price-holidays")).toBeNull();
    expect(text()).not.toContain("Keep the closed days in Holiday calendars");
    expect(text()).not.toContain("Public holidays");
  });

  it("offers no public holidays while Holiday calendars is off", async () => {
    await mount(new FakeDoor(), "prices");
    expect(text()).toContain("Closures");
    expect(text()).not.toContain("Public holidays");
  });

  it("reads a typed figure as the rate card keeps it", () => {
    expect([typedRate("0.85"), typedRate("0,85"), typedRate(" 12 "), typedRate("1.2345"), typedRate("-1"), typedRate("")]).toEqual([0.85, 0.85, 12, null, null, null]);
  });
});
