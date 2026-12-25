// @vitest-environment jsdom
/**
 * AN ORDER WITH THE WORKS' OWN VAN, as its customer sees it: offered at the checkout for the postcodes it goes to while
 * Deliveries is there, with its one price and its likely day; the driver paid at the door, where the works lets them;
 * and one card on the order's own page. Each state is swept by axe.
 */
import axe from "axe-core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { resetAfter } from "./after.ts";
import { catalogueFrom } from "./door.ts";
import { mayPay, resetPay, usePay } from "./pay.ts";
import type { Catalogue, Row } from "./port.ts";
import { VanLine } from "./screens/VanLine.tsx";
import ShopApp from "./ShopApp.tsx";
import { chooseCountry, chooseDelivery, chosenVan, detailValues, formErrors, goView, placeOrder, resetShop, setDetails, useShop, vanArea, vanAreas } from "./store.ts";
import { fakePort, sampleCatalogue, VAN_AREAS, vanCatalogue, type FakePort } from "./testing.ts";

vi.mock("../../vendor/customiser/index.js", () => ({
  CustomiserEditor: () => null,
  WaysIn: () => null,
  designRefusal: () => null,
  heldDesign: () => null,
  hasSavedDesigns: () => false,
  openSavedLink: async () => "unknown",
  readDesigns: async () => [],
  YourDesigns: () => null,
}));
vi.mock("../../vendor/customiser/editor.css", () => ({}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let port: FakePort;
let root: Root | null = null;
let host: HTMLDivElement;

const settle = async (times = 5) => {
  for (let i = 0; i < times; i += 1) await act(async () => void (await vi.advanceTimersByTimeAsync(300)));
};
async function sweep(label: string): Promise<void> {
  vi.useRealTimers();
  const result = await axe.run(document.body, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }, rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  vi.useFakeTimers({ now: Date.parse("2026-08-06T09:00:00Z") });
  expect(result.passes.length, `${label}: axe examined nothing`).toBeGreaterThan(0);
  expect(result.violations.filter((v) => v.impact !== "minor").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`), label).toEqual([]);
}
function begin(catalogue: Catalogue): void {
  port = fakePort(catalogue);
  resetShop(port);
}

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse("2026-08-06T09:00:00Z") });
  sessionStorage.clear();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  window.scrollTo = () => {};
  localStorage.setItem("print-shop-locale", "en-US");
  host = document.createElement("div");
  document.body.append(host);
  begin(vanCatalogue());
  resetAfter(null);
  resetPay();
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host.remove();
  vi.useRealTimers();
});

const CARDS = { id: "j1", productId: 1, choice: { materialId: 10, sizeId: 12, sidesId: 14, laminationId: null, look: null, spotUvId: null, cornersId: null, edgesId: null, canvasId: null, packagingId: 1, qty: 500, width: null, height: null, proof: false, express: false }, design: { id: 7, code: "DSGN-7Q2K-X4PA", base_id: 101 }, features: [], artwork: [] };
async function open(qty = 500): Promise<void> {
  root = createRoot(host);
  await act(async () => root!.render(<I18nProvider><ShopApp /></I18nProvider>));
  await settle();
  act(() => useShop.setState({ basket: [{ ...CARDS, choice: { ...CARDS.choice, qty } } as never] }));
  await act(async () => goView("basket"));
  await settle();
}
const way = () => document.querySelector<HTMLElement>('[data-testid="van-way"]');
const text = () => document.body.textContent ?? "";
const DETAILS = { name: "Harbour Bakery", email: "orders@harbour.example", line1: "12 Quay Street", town: "Marlow", postcode: "SL7 1AA" };

describe("what the catalogue offers", () => {
  const rows = (vanAreas?: Row[]) => ({ products: [], options: [], materials: [], sizes: [], finishes: [], breaks: [], packaging: [], bands: [], rules: [], settings: [{ works_name: "Marlow Press", home_country: "GB", driver_takes: "cash_card" }], ...(vanAreas === undefined ? {} : { vanAreas }) });
  it("has no van until its areas are read, which is while Deliveries is there, and the cheapest first", () => {
    expect(catalogueFrom(rows(), () => null).van).toEqual([]);
    const read = catalogueFrom(rows([{ id: 2, name: "Far", postcodes: "HP1", price: "9.00", max_kg: null }, { id: 1, name: "Near", postcodes: "SL7", price: "10.00", max_kg: "30.00" }, { id: 3, name: "All", postcodes: "", price: "12.00", max_kg: null }]), () => null);
    expect(read.van.map((one) => [one.name, one.postcodes, one.maxKg])).toEqual([["Far", "HP1", null], ["Near", "SL7", "30.00"], ["All", null, null]]);
    expect(read.works.driverTakes).toBe("cash_card");
  });
});

describe("the area an order goes by", () => {
  it("is the one its postcode is in, by the order's weight, and never abroad", async () => {
    await open();
    expect(vanArea()?.id).toBe(71);
    act(() => setDetails({ postcode: "hp1 2ab" }));
    expect(vanArea()?.id).toBe(72);
    act(() => setDetails({ postcode: "LS1 1AA" }));
    expect(vanArea()).toBeNull();
    // 3,000 cards weigh 7.5 kg: over what the near area takes.
    act(() => useShop.setState({ basketQuote: { key: "k", state: "ok", figures: { order: { weight_kg: "7.50" }, jobs: [] } } }));
    expect(vanAreas().map((one) => one.id)).toEqual([72]);
    act(() => useShop.setState({ catalogue: { ...useShop.getState().catalogue!, countries: [{ id: 5, code: "FR", price: "20.00" }] } }));
    act(() => chooseDelivery("deliver", true));
    expect(chosenVan()).toBe("outside");
    act(() => chooseCountry("FR"));
    expect([vanAreas(), chosenVan(), useShop.getState().van]).toEqual([[], null, false]);
  });
});

describe("the form", () => {
  const details = { ...DETAILS, line2: "", phone: "", news: false };
  it("takes a phone number for the driver, and asks for none", () => {
    expect(formErrors(details, "deliver", false, "comes")).toEqual({});
    expect(formErrors({ ...details, phone: "call me" }, "deliver", false, "comes").phone).toBe("shop.checkout.err.phoneShape");
    expect(formErrors({ ...details, phone: "call me" }, "deliver").phone).toBeUndefined();
    expect(detailValues({ ...details, phone: "01628 555 0142" }, "deliver", true)["phone"]).toBe("01628 555 0142");
    expect(detailValues({ ...details, phone: "01628 555 0142" }, "deliver")).not.toHaveProperty("phone");
  });
  it("says so where the van does not come", () => {
    expect(formErrors(details, "deliver", false, "outside").postcode).toBe("shop.checkout.err.outside");
    expect(formErrors({ ...details, postcode: "" }, "deliver", false, "outside").postcode).toBe("shop.checkout.err.postcode");
  });
});

describe("the checkout", () => {
  it("is the one it always was without the van", async () => {
    begin(sampleCatalogue());
    await open();
    expect(way()).toBeNull();
    expect(text()).not.toContain("Our own van");
    expect(port.calls.every((c) => !("van_area_id" in (c.body?.values ?? {})))).toBe(true);
  });

  it("offers the van with its postcodes, its price and its likely day, and prices the order by it once chosen", async () => {
    await open();
    expect(way()!.textContent).toContain("Postcodes: SL7, SL8, HP1, RG9");
    expect(way()!.textContent).toContain("Likely Fri 14 Aug");
    expect(way()!.textContent).toMatch(/from .*5\.00/);
    expect([way()!.getAttribute("aria-checked"), document.querySelector("#mp-d-phone")]).toEqual(["false", null]);
    await sweep("the van offered");

    await act(async () => way()!.click());
    await settle();
    const radios = [...document.querySelectorAll('[role="radio"]')].map((r) => r.getAttribute("aria-checked"));
    expect(radios).toEqual(["false", "true", "false"]);
    expect(document.querySelector("#mp-d-phone")).not.toBeNull();
    expect(port.calls.filter((c) => c.call === "quote").at(-1)?.body?.values).toMatchObject({ delivery_method: "deliver", van_area_id: 71 });
    const sums = document.querySelector(".mp-summary")!.textContent!;
    expect(sums).toContain("Our own van");
    expect(sums).toContain("Likely with you Fri 14 Aug");
    // The usual carrier still shows its own price beside it.
    expect(document.querySelector('[role="radio"]')!.textContent).toContain("6.50");

    await act(async () => setDetails({ postcode: "HP1 2AB" }));
    await settle();
    expect(way()!.textContent).toMatch(/9\.00/);
    expect(way()!.textContent).not.toContain("from");
    expect(document.querySelector(".mp-summary")!.textContent).toContain("9.00");
    await sweep("the van chosen");
  });

  it("does not order for a postcode the van does not reach, and says why at the postcode", async () => {
    await open();
    await act(async () => chooseDelivery("deliver", true));
    await act(async () => setDetails({ ...DETAILS, postcode: "LS1 1AA" }));
    await settle();
    expect(way()!.textContent).toContain("Our van doesn't come to this postcode.");
    let done: string | null = null;
    await act(async () => void (done = await placeOrder()));
    expect(done).toBe("fix");
    expect(document.querySelector("#mp-d-postcode-err")?.textContent).toContain("Our van doesn't come to this postcode.");
    expect(port.calls.some((c) => c.call === "place")).toBe(false);
  });

  it("goes another way, and says so, once the order is heavier than the van takes", async () => {
    begin({ ...vanCatalogue(), van: [VAN_AREAS[0]!] });
    await open(3000);
    await act(async () => chooseDelivery("deliver", true));
    await settle();
    expect([way(), useShop.getState().van]).toEqual([null, false]);
    expect(text()).toContain("Our van doesn't bring this order. Choose another way to get it.");
  });

  it("lets the customer pay the driver only where the works does, and sends that with the order", async () => {
    begin(vanCatalogue("none"));
    await open();
    await act(async () => chooseDelivery("deliver", true));
    await settle();
    expect(text()).not.toContain("I'll pay the driver");
    await act(async () => root!.unmount());

    begin(vanCatalogue("cash"));
    await open();
    expect(text()).not.toContain("I'll pay the driver");
    await act(async () => chooseDelivery("deliver", true));
    await act(async () => setDetails({ ...DETAILS, phone: "01628 555 0142" }));
    await settle();
    const tick = [...document.querySelectorAll("label")].find((l) => l.textContent === "I'll pay the driver when they come")!;
    await act(async () => tick.querySelector("input")!.click());
    expect(document.querySelector(".mp-paying")!.textContent).toBe("Nothing is charged now. You pay the driver when they come, in cash.");
    await act(async () => void (await placeOrder()));
    await settle();
    expect(port.calls.filter((c) => c.call === "place").at(-1)?.body?.values).toMatchObject({ delivery_method: "deliver", van_area_id: 71, pay_driver: true, phone: "01628 555 0142" });
    const page = document.querySelector(".mp-confirmed")!.textContent!;
    expect(page).toContain("We bring your order ourselves, likely Friday 14 August 2026.");
    expect(page).toContain("You pay the driver when they come, in cash.");
    await sweep("booked in with the van");
  });

  it("a tick kept from before is not sent once the order goes another way", async () => {
    await open();
    act(() => useShop.setState({ payDriver: true }));
    await act(async () => setDetails(DETAILS));
    await settle();
    await act(async () => void (await placeOrder()));
    const values = port.calls.filter((c) => c.call === "place").at(-1)!.body!.values;
    expect([values["pay_driver"], values["van_area_id"], values["phone"]]).toEqual([undefined, undefined, undefined]);
  });
});

describe("the van on the customer's own order page", () => {
  function line(more: Record<string, unknown>): string {
    useShop.setState((s) => ({ config: { ...s.config, timezone: "America/Los_Angeles", currency: "GBP" } }));
    vi.setSystemTime(Date.parse("2026-08-19T18:00:00Z"));
    const order = { id: 1, status: "ready", by_van: 1, email: "ana@example.com", van_day: "2026-08-20", ...more } as Row;
    act(() => root?.unmount());
    act(() => {
      root = createRoot(host);
      root.render(<I18nProvider><VanLine order={order} /></I18nProvider>);
    });
    return host.textContent ?? "";
  }
  const WINDOW = { delivery_day: "2026-08-20", window_from: "2026-08-20T21:00:00.000Z", window_to: "2026-08-20T23:00:00.000Z" };
  const ENDED = { ...WINDOW, status: "dispatched", delivered_at: "2026-08-20T22:20:00.000Z" };

  it("says who brings it while it is made, with the likely day once there is one", () => {
    expect(line({ status: "placed", van_day: null, est_van_day: "2026-08-25" })).toContain("We bring your order ourselves, likely Tue 25 Aug.");
    // A proof waited longer than the likely day: no day is said any more.
    expect(line({ status: "placed", van_day: null, est_van_day: "2026-08-18" })).toContain("We bring your order ourselves. We e-mail you");
  });

  it("then the likely day until the works has fixed it, and the day with its window", () => {
    expect(line({})).toContain("We are setting the day");
    expect(line({})).toContain("Likely Thu 20 Aug");
    expect(line({ ...WINDOW, delivery_stage: 1 })).toContain("The day is setThu 20 Aug, 14:00–16:00");
    expect(line({ ...WINDOW, delivery_stage: 2 })).toContain("On the van");
    expect(line({ ...WINDOW, status: "dispatched", delivery_stage: 3 })).toContain("On its way to you");
    expect(line({ ...WINDOW, delivery_stage: 2 })).toContain("in the e-mail we sent you");
    expect(line({ ...WINDOW, delivery_stage: 2, email: null })).not.toContain("e-mail");
  });

  it("a stop left over from a round that is over waits for a new day, and names no day gone by", () => {
    const over = line({ ...WINDOW, delivery_stage: 1, delivery_day: "2026-08-18", van_day: "2026-08-18" });
    expect(over).toContain("We are setting the day");
    expect(over).not.toContain("18 Aug");
  });

  it("tells the ends apart: the door, a neighbour, left, only some of it, nobody there, a reason of the works' own", () => {
    expect(line({ ...ENDED, delivery_stage: 4, delivery_how: 1 })).toContain("Delivered Thu 20 Aug, 15:20Handed over at the door");
    expect(line({ ...ENDED, delivery_stage: 4, delivery_how: 2 })).toContain("A neighbour took it");
    expect(line({ ...ENDED, delivery_stage: 4, delivery_how: 3 })).toContain("Left for you at your address");
    expect(line({ ...ENDED, delivery_stage: 4, delivery_how: 6 })).toContain("Not everything was handed over");
    expect(line({ ...ENDED, delivery_stage: 5, delivery_how: 5, again_on: "2026-08-21" })).toContain("We missed you at 15:20We’ll come again on Fri 21 Aug");
    expect(line({ ...ENDED, delivery_stage: 5, delivery_how: null })).toContain("We could not deliver itWe will get back to you.");
  });

  it("a stop taken off is said; one marked dispatched by hand afterwards is with its customer", () => {
    expect(line({ delivery_stage: 0 })).toContain("We have stopped this delivery");
    expect(line({ status: "dispatched", delivery_stage: 0, dispatched_at: "2026-08-20T18:00:00Z" })).toContain("Delivered Thu 20 Aug");
    expect(line({ status: "dispatched", delivery_stage: null, dispatched_at: "2026-08-20T18:00:00Z" })).toContain("Delivered Thu 20 Aug");
  });

  it("says what to have ready for the driver, only to who pays them, only while it is owed, and not once delivered", () => {
    const pays = { pays_driver: 1, driver_takes: "cash", due: "42.00" };
    expect(line(pays)).toContain("Please have £42.00 ready for the driver, in cash.");
    expect(line({ ...pays, driver_takes: "cash_card" })).toContain("You pay the driver £42.00, in cash or by card.");
    for (const more of [{ pays_driver: null }, { due: "0.00" }, { ...ENDED, delivery_stage: 4, delivery_how: 1 }, { ...ENDED, delivery_stage: 5, delivery_how: null }]) expect(line({ ...pays, ...more })).not.toContain("driver");
    // It comes again: then there is money to have ready again.
    expect(line({ ...pays, ...ENDED, delivery_stage: 5, delivery_how: 5, again_on: "2026-08-21" })).toContain("Please have £42.00 ready");
  });
});

describe("paying online beside the driver", () => {
  const offer = { online: true, test: false } as never;
  const LINK = "/order#LINKCODE0000000A";
  async function page(more: Row): Promise<void> {
    const order = port.afterPort.rows.orders[0]!;
    Object.assign(order, { by_van: 1, pays_driver: 1, driver_takes: "cash", pay_open: 1, due: "104.69", paid_in: "0", paid: "0", delivery_method: "deliver", ...more });
    window.history.replaceState(null, "", LINK);
    root = createRoot(host);
    await act(async () => root!.render(<I18nProvider><ShopApp /></I18nProvider>));
    await settle();
    act(() => usePay.setState({ offer }));
  }
  it("is offered until the driver has taken money, and asks nobody twice while that is counted", async () => {
    const owed = { status: "ready", pay_open: 1, due: "10.00", by_van: 1 };
    expect(mayPay(owed, offer)).toBe(true);
    expect(mayPay({ ...owed, status: "dispatched", driver_brings: 1 }, offer)).toBe(false);
    await page({ status: "dispatched", delivery_stage: 4, delivery_how: 1, delivered_at: "2026-08-06T08:00:00Z", driver_brings: 1 });
    expect(document.querySelector('[data-testid="pay-counting"]')?.textContent).toContain("please don't pay again");
    expect(document.querySelector('[data-testid="pay-now"]')).toBeNull();
    await sweep("the driver's money being counted");
  });
  it("names the driver as the other way while they are still to come, and what is left once they were there", async () => {
    await page({ status: "ready" });
    expect(document.querySelector('[data-testid="pay-box"]')!.textContent).toContain("Or pay the driver when they come, in cash.");
    expect(document.querySelector('[data-testid="van-line"]')).not.toBeNull();
    await act(async () => root!.unmount());
    resetAfter(null);
    await page({ status: "dispatched", delivery_stage: 4, delivery_how: 1, delivered_at: "2026-08-06T08:00:00Z", driver_brings: 0, due: "20.00" });
    expect(document.querySelector('[data-testid="pay-box"]')!.textContent).toContain("This is what is still open.");
  });
  it("says what is left where nothing can be paid online, only once the driver's money was counted", async () => {
    const brought = { status: "dispatched", delivery_stage: 4, delivery_how: 2, delivered_at: "2026-08-06T08:00:00Z", driver_brings: 0, due: "5.00", paid_in: "31.96", paid: "31.96" };
    await page(brought);
    act(() => usePay.setState({ offer: null }));
    expect(document.querySelector('[data-testid="pay-still-open"]')!.textContent).toBe("Still to pay: £5.00. Please ask us how to pay it.");
    for (const more of [{ due: "0.00" }, { pays_driver: null }, { driver_brings: 1 }, { delivery_stage: 3 }]) {
      await act(async () => root!.unmount());
      resetAfter(null);
      await page({ ...brought, ...more });
      act(() => usePay.setState({ offer: null }));
      expect(document.querySelector('[data-testid="pay-still-open"]'), JSON.stringify(more)).toBeNull();
    }
  });
});
