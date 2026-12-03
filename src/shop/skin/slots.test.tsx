// @vitest-environment jsdom
/**
 * THE SHOP'S SLOTS AND HOSTS, AS A SKIN WILL MEET THEM.
 *
 * The shop's chrome is cut into slots drawn from typed props, with the shop's
 * own controls (hosts) placed in them. What this holds:
 *
 *   - the header, the footer and the home page's three sections draw in
 *     their `[data-slot]` wrappers, with Press's own markup, and each wrapper
 *     draws no box;
 *   - the legal band, the doors, the VAT line, the main content, the contract
 *     button, the made-to-design line, the guarantee box, the model form and
 *     the live region are the shop's own, outside every slot (CD32–34);
 *   - a rules screen draws no slot of its own (CD42): only the header and the
 *     footer, and a legal page's words are the shop's own;
 *   - each host the header places is the shop's control, and works;
 *   - the slots are given plain values: a kind's route id and figures, never
 *     a row.
 */
import { contractButtonProblems, rulesScreenProblems } from "@adminiumjs/skin-kit/testing";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../../i18n/index.tsx";
import ShopApp from "../ShopApp.tsx";
import { addLinesToBasket, goView, resetShop, useShop } from "../store.ts";
import type { Catalogue, Works } from "../port.ts";
import { fakePort, sampleCatalogue, type FakePort } from "../testing.ts";
import { kindItem } from "./points.tsx";
import { FREE_VIEWS, RULES_SLOTS, SLOT_HOSTS, SLOT_IDS } from "./props.ts";
import { WORDS } from "./slot.tsx";

vi.mock("../../../vendor/customiser/index.js", () => ({
  CustomiserEditor: () => null,
  WaysIn: () => null,
  designRefusal: () => null,
  heldDesign: () => null,
  hasSavedDesigns: (held: readonly unknown[]) => held.length > 0,
  openSavedLink: async () => "unknown",
  readDesigns: async () => [],
  YourDesigns: () => null,
}));
vi.mock("../../../vendor/customiser/editor.css", () => ({}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let port: FakePort;
let root: Root | null = null;
let host: HTMLDivElement;

async function settle(times = 4): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
  }
}

async function mount(): Promise<void> {
  localStorage.setItem("print-shop-locale", "en-US");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <ShopApp />
      </I18nProvider>,
    );
  });
  await settle();
}

async function go(view: Parameters<typeof goView>[0]): Promise<void> {
  await act(async () => goView(view));
  await settle(2);
}

/** The sample works selling to consumers in the EU, with its texts written. */
function eu(): Catalogue {
  const c = sampleCatalogue();
  const more: Partial<Works> = { homeCountry: "DE", euOn: true, terms: "§ 1 Scope.\n\n§ 2 Prices.", withdrawalInfo: "There is no right of withdrawal for goods made to your design." };
  return { ...c, works: { ...c.works, ...more } };
}

/** The slot an element is drawn in, or null outside every slot. */
const slotOf = (el: Element | null) => el?.closest("[data-slot]")?.getAttribute("data-slot") ?? null;
/** That the page draws this, and outside every slot. */
function outside(selector: string): void {
  const el = document.querySelector(selector);
  expect(el, `${selector} is not drawn`).not.toBeNull();
  expect(slotOf(el), selector).toBeNull();
}
const slots = () => [...document.querySelectorAll("[data-slot]")].map((el) => el.getAttribute("data-slot"));

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.history.replaceState(null, "", "/");
  port = fakePort();
  resetShop(port);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host.remove();
  vi.useRealTimers();
  localStorage.clear();
});

describe("the slots", () => {
  it("draws the catalogue at the shop's address while the home page is off: the hero, a card a product, the reasons", async () => {
    await mount();
    expect(slotOf(document.querySelector(".mp-header"))).toBe("header");
    expect(slotOf(document.querySelector(".mp-footer"))).toBe("footer");
    expect(slotOf(document.querySelector(".mp-intro h1"))).toBe("home.hero");
    expect(slotOf(document.querySelector(".mp-strip"))).toBe("home.benefits");
    const products = useShop.getState().catalogue!.products.length;
    const tiles = [...document.querySelectorAll(".mp-grid .mp-tile")];
    expect(tiles.length).toBe(products);
    expect(tiles.every((c) => slotOf(c) === "product.card")).toBe(true);
    // The list is the shop's own, each card a slot inside its item.
    outside("ul.mp-grid");
    expect(tiles.every((c) => c.closest("[data-slot]")!.parentElement!.matches("li.mp-tile-wrap"))).toBe(true);
    // Each slot's wrapper draws no box.
    for (const el of document.querySelectorAll("[data-slot]")) expect(el.className).toBe("mp-slot");
    expect(slots()).toEqual(["header", "home.hero", ...Array<string>(products).fill("product.card"), "home.benefits", "footer"]);
    expect(document.querySelector('.mp-nav-item[aria-current="page"]')?.textContent).toBe("Products");
  });

  it("opens on the home page while it is on: the hero, the kinds, the reasons; the catalogue's cards at /products", async () => {
    const c = sampleCatalogue();
    port = fakePort({ ...c, works: { ...c.works, homePage: true } });
    resetShop(port);
    await mount();
    expect(useShop.getState().view).toBe("home");
    expect(slots()).toEqual(["header", "home.hero", "home.kinds", "home.benefits", "footer"]);
    const kinds = [...document.querySelectorAll<HTMLButtonElement>('[data-slot="home.kinds"] .mp-kind')];
    expect(kinds.length).toBe(c.products.length);
    // Nothing in the nav is current: the home page is none of its pages.
    expect(document.querySelector('.mp-nav-item[aria-current="page"]')).toBeNull();
    // The way to the catalogue is the shop's own.
    const all = document.querySelector<HTMLButtonElement>(".mp-see-all button")!;
    expect(slotOf(all)).toBeNull();
    await act(async () => all.click());
    await settle(2);
    expect(useShop.getState().view).toBe("products");
    expect(window.location.pathname).toBe("/products");
    expect(document.querySelector("h1#mp-products-title")?.textContent).toBe("Everything we print");
    expect(slots()).toEqual(["header", ...Array<string>(c.products.length).fill("product.card"), "footer"]);
    expect(document.querySelector('.mp-nav-item[aria-current="page"]')?.textContent).toBe("Products");
    // A kind opens its product.
    await go("home");
    await act(async () => document.querySelector<HTMLButtonElement>('[data-slot="home.kinds"] .mp-kind')!.click());
    await settle(2);
    expect(useShop.getState().view).toBe("product");
  });

  it("keeps the legal band, the doors, the VAT line, the main content and the live region outside every slot", async () => {
    port = fakePort(eu());
    resetShop(port);
    await mount();
    for (const selector of [".lg-band", ".lg-band-cancel", ".mp-doors", '[data-legal="vat-list"]', "main.mp-main", '.mp-toasts[role="status"]']) outside(selector);
    // The band comes after the footer's slot.
    const footer = document.querySelector('[data-slot="footer"]')!;
    const band = document.querySelector(".lg-band")!;
    expect(footer.compareDocumentPosition(band) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("places the shop's own hosts in the header, and they work", async () => {
    await mount();
    const header = document.querySelector('[data-slot="header"]')!;
    const nav = header.querySelector<HTMLElement>("nav.mp-nav-links")!;
    expect(nav.getAttribute("aria-label")).toBe("The shop");
    expect([...nav.querySelectorAll(".mp-nav-item")].map((b) => b.textContent)).toEqual(["Products", "Reorder", "Follow an order", "Find us"]);
    const theme = header.querySelector<HTMLButtonElement>(".mp-icon-button")!;
    const before = document.documentElement.getAttribute("data-theme");
    await act(async () => theme.click());
    expect(document.documentElement.getAttribute("data-theme")).not.toBe(before);
    await act(async () => header.querySelector<HTMLButtonElement>(".mp-basket-button")!.click());
    await settle();
    expect(useShop.getState().view).toBe("basket");
  });

  it("follows the footer's links with the shop's router", async () => {
    await mount();
    const links = [...document.querySelectorAll<HTMLButtonElement>('[data-slot="footer"] .mp-footer-link')];
    expect(links.map((l) => l.textContent)).toEqual(["Order a sample pack", "Templates & sizes", "Delivery & collection", "Follow an order", "Your proofs", "Saved quotes", "Order it again"]);
    await act(async () => links[4]!.click());
    await settle();
    expect(useShop.getState().view).toBe("proofs");
  });

  it("draws only the header and the footer on a rules screen, and the contract button outside them", async () => {
    port = fakePort(eu());
    resetShop(port);
    await mount();
    for (const view of ["basket", "order", "terms", "withdrawalInfo", "withdraw"] as const) {
      await go(view);
      expect(useShop.getState().view).toBe(view);
      expect(slots(), view).toEqual([...RULES_SLOTS]);
      expect(contractButtonProblems(document), view).toEqual([]);
    }
  });

  it("keeps the order button, the made-to-design line and the guarantee box outside every slot", async () => {
    port = fakePort(eu());
    resetShop(port);
    await mount();
    // A job in the basket with its artwork in, as the legal suite puts one there.
    const catalogue = useShop.getState().catalogue!;
    const choice = { qty: 250, materialId: 10, sizeId: 12, width: null, height: null, sidesId: 14, laminationId: null, look: "matt", spotUvId: null, cornersId: null, edgesId: null, canvasId: null, packagingId: 1, proof: false, express: false } as const;
    const artwork = [{ id: "a1", name: "cards.pdf", size: 1000, status: "in", refusal: null, rows: [], accepted: false, uploaded: { ref: "f1", name: "cards.pdf" } }];
    await act(async () => addLinesToBasket([{ productId: catalogue.products[0]!.id, choice: { ...choice }, design: null, features: [], artwork: artwork as never }]));
    await go("basket");
    for (const selector of ["[data-kit-contract]", '[data-legal="made-to-design"]', '[data-legal="guarantee"]']) outside(selector);
    expect(contractButtonProblems(document)).toEqual([]);
  });

  it("draws a legal page's words, its Print button and the model form after them as the shop's own, outside every slot", async () => {
    port = fakePort(eu());
    resetShop(port);
    await mount();
    await go("withdrawalInfo");
    for (const selector of [".lg-page h1", ".lg-page .lg-print", ".lg-page .lg-text", "[data-model-form]"]) outside(selector);
    expect(document.querySelector(".lg-page h1")!.textContent).toBe("Withdrawal");
    const text = document.querySelector(".lg-page .lg-text")!;
    expect(text.compareDocumentPosition(document.querySelector("[data-model-form]")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Privacy offers no Print button.
    await go("privacy");
    expect(document.querySelector(".lg-page .lg-print")).toBeNull();
  });

  it("gives a kind plain values: a route id, a formatted price, its ready-by, never the row", async () => {
    await mount();
    const s = useShop.getState();
    const product = s.catalogue!.products[0]!;
    const t = ((k: string, p?: Record<string, unknown>) => `${k}${p === undefined ? "" : JSON.stringify(p)}`) as never;
    const item = kindItem(product, s.catalogue!, { currency: "GBP", locale: "en-GB", t, figures: { price: "24.00", ready_by: "2026-08-10" } });
    expect(item.to).toBe(`product:${product.code}`);
    expect(item.fromPrice).toBe("£24.00");
    expect(item.readyBy).toBe("Mon 10 Aug");
    expect(Object.keys(item).sort()).toEqual(["family", "fromNote", "fromPrice", "icon", "line", "name", "picture", "readyBy", "size", "sizes", "to"]);
    const unpriced = kindItem(product, s.catalogue!, { currency: "GBP", locale: "en-GB", t, figures: null });
    expect([unpriced.fromPrice, unpriced.fromNote, unpriced.readyBy]).toEqual([null, null, null]);
  });
});

describe("the slot list", () => {
  it("gives every slot its words, and hosts to the header only", () => {
    expect(Object.keys(WORDS).sort()).toEqual([...SLOT_IDS].sort());
    expect(SLOT_HOSTS).toEqual({ header: ["nav", "basket", "theme"] });
  });

  it("dresses only the home page, the shop's information pages and the works' own pages; everything else is a rules screen", () => {
    expect([...FREE_VIEWS]).toEqual(["home", "products", "templates", "delivery", "findUs", "page", "missing"]);
  });

  it("finds no slot inside a rules screen's main content", async () => {
    await mount();
    await go("basket");
    // The kit's own check reads `data-kit-rules-main`, which the skin start-up marks; with none, nothing can be inside it.
    expect(rulesScreenProblems(document)).toEqual([]);
  });
});
