// @vitest-environment jsdom
/**
 * THE SHOP'S LEGAL PARTS AND PRICES WITH VAT, DRAWN (as Maker Shop draws them):
 * the legal band on every screen, its text pages, "Cancel a contract" in two
 * steps with no lookup, the lines at the start of the basket and directly
 * above its order button, the order button's own words in every language
 * (never the amount, after a price moved too), the made-to-design line, and
 * the VAT inside a total. Each state is swept by axe in English and Arabic.
 *
 * And one bundle for every install: an install from before serves none of the new settings, and the
 * same bundle then shows none of the EU parts and sends nothing new.
 *
 * Product research, not legal advice.
 */
import { contractButtonProblems } from "@adminiumjs/skin-kit/testing";
import axe from "axe-core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { contractSteps, GUARANTEE_NOTICE, NO_WITHDRAWAL, noticeLink } from "@adminiumjs/legal-kit";
import { LOCALES } from "../i18n/locales.ts";
import ShopApp from "./ShopApp.tsx";
import { catalogueFrom } from "./door.ts";
import { ShopError } from "./port.ts";
import { resetAfter } from "./after.ts";
import { resetPay } from "./pay.ts";
import { addLinesToBasket, chooseDelivery, detailValues, goView, openProduct, resetShop, setDetails, useShop } from "./store.ts";
import { fakePort, sampleCatalogue, type FakePort } from "./testing.ts";
import type { Catalogue, Works } from "./port.ts";

vi.mock("../../vendor/customiser/index.js", () => ({
  CustomiserEditor: () => null,
  WaysIn: () => null,
  designRefusal: () => null,
  heldDesign: () => null,
  hasSavedDesigns: () => false,
  readDesigns: async () => [],
  openSavedLink: async () => "unknown",
  YourDesigns: () => null,
}));
vi.mock("../../vendor/customiser/editor.css", () => ({}));

const LOCALE_TAGS = Object.keys(LOCALES) as (keyof typeof LOCALES)[];
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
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

async function mount(locale: "en-US" | "de-DE" | "ar-EG" = "en-US"): Promise<void> {
  localStorage.setItem("print-shop-locale", locale);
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

const typeIn = async (selector: string, value: string): Promise<void> => {
  const el = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!;
  await act(async () => {
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await settle(1);
};
const text = () => document.body.textContent ?? "";
const press = async (target: string | HTMLElement): Promise<void> => {
  const el = typeof target === "string" ? document.querySelector<HTMLElement>(target)! : target;
  await act(async () => el.click());
  await settle();
};
const go = async (view: Parameters<typeof goView>[0]) => {
  await act(async () => goView(view));
  await settle();
};
const bandLinks = () => [...document.querySelectorAll<HTMLButtonElement>(".lg-band button")].map((b) => b.textContent?.trim());

async function sweep(label: string): Promise<void> {
  vi.useRealTimers();
  const result = await axe.run(document.body, { runOnly: { type: "tag", values: TAGS }, rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  vi.useFakeTimers();
  const bad = result.violations.filter((v) => v.impact === "critical" || v.impact === "serious" || v.impact === "moderate");
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`), label).toEqual([]);
}

/** The sample works with its EU parts on (or off), its texts, and its prices with VAT (or not). */
function works(more: Partial<Works>): Catalogue {
  const c = sampleCatalogue();
  return { ...c, works: { ...c.works, ...more } };
}
const EU: Partial<Works> = { homeCountry: "DE", euOn: true, legalNotice: "Marlow Press GmbH\n\nHauptstraße 1, Berlin", terms: "§ 1 Scope.\n\n§ 2 Prices.", privacy: null, withdrawalInfo: "There is no right of withdrawal for goods made to your design." };
/** Outside the EU, every page the band links written. */
const WRITTEN: Partial<Works> = { euOn: false, legalNotice: "Marlow Press Ltd\n\n3 Market Square, Marlow", terms: "§ 1 Scope.", privacy: "We keep your details to make your order." };

/** A job in the basket with its artwork in, as the basket keeps it. */
async function basketWithAJob(): Promise<void> {
  const catalogue = useShop.getState().catalogue!;
  const choice = { qty: 250, materialId: 10, sizeId: 12, width: null, height: null, sidesId: 14, laminationId: null, look: "matt", spotUvId: null, cornersId: null, edgesId: null, canvasId: null, packagingId: 1, proof: false, express: false } as const;
  const artwork = [{ id: "a1", name: "cards.pdf", size: 1000, status: "in", refusal: null, rows: [], accepted: false, upload: { id: "UPLOAD1", name: "cards.pdf", size: 1000, kind: "pdf" } }];
  await act(async () => addLinesToBasket([{ productId: catalogue.products[0]!.id, choice: { ...choice }, design: null, features: [], artwork: artwork as never }]));
  await go("basket");
}

/** Harbour Bakery's details typed, collected from the works: the basket priced again as the page does. */
async function fillAndCollect(): Promise<void> {
  await act(async () => {
    setDetails({ name: "Harbour Bakery", email: "orders@harbourbakery.example", line1: "12 Quay Street", line2: "", town: "Marlow", postcode: "SL7 1BT", phone: "", news: false });
    chooseDelivery("collect");
  });
  await settle();
}

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  window.scrollTo = () => {};
  resetPay();
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  resetAfter(null);
  vi.useRealTimers();
});

describe("the legal band", () => {
  it("outside the EU: the legal notice, the terms and privacy, no withdrawal page and no 'Cancel a contract'", async () => {
    port = fakePort(works(WRITTEN));
    resetShop(port);
    await mount();
    expect(bandLinks()).toEqual(["Legal notice", "Terms of sale", "Privacy"]);
    expect(document.querySelector("[data-band-cancel]")).toBeNull();
  });

  it("in the EU: the withdrawal information and 'Cancel a contract' beside them, in German the law's words; a page not written is not linked", async () => {
    port = fakePort(works(EU));
    resetShop(port);
    await mount("de-DE");
    // Privacy is not written yet: not linked (the works is told on Today). "Cancel a contract" is there whatever is written.
    expect(bandLinks()).toEqual(["Impressum", "AGB", "Widerrufsbelehrung", GUARANTEE_NOTICE["de-DE"].open, "Vertrag widerrufen"]);
  });

  it("is not drawn at all while nothing is written and the EU parts are off: never an empty landmark", async () => {
    port = fakePort(works({ euOn: false, legalNotice: null, terms: null, privacy: null, withdrawalInfo: null }));
    resetShop(port);
    await mount();
    expect(document.querySelector("[data-kit-band]")).toBeNull();
  });

  it("draws Adminium's texts in place of the settings' once a version is published, and names its business on the model form", async () => {
    port = fakePort(works({ ...EU, legal: { version: 3, identity: { name: "Marlow Druck GmbH", address: "Hauptstraße 1\n10115 Berlin", email: "post@marlow.example", phone: null } } }));
    resetShop(port);
    await mount();
    await go("withdrawalInfo");
    const form = document.querySelector("[data-model-form]")!;
    expect(form.textContent).toContain("To Marlow Druck GmbH, Hauptstraße 1, 10115 Berlin, post@marlow.example:");
  });

  it("draws the works' texts a paragraph each, says when one is not written, and puts the model form after the withdrawal information", async () => {
    port = fakePort(works(EU));
    resetShop(port);
    await mount();
    await go("legalNotice");
    expect([...document.querySelectorAll(".lg-text p")].map((p) => p.textContent)).toEqual(["Marlow Press GmbH", "Hauptstraße 1, Berlin"]);
    await go("privacy");
    expect(text()).toContain("The shop hasn’t written this page yet.");
    await go("withdrawalInfo");
    const form = document.querySelector("[data-model-form]")!;
    expect(form.textContent).toContain("Model withdrawal form");
    expect(form.textContent).toContain("To Marlow Press, 3 Market Square, Marlow SL7 1AA, hello@marlowpress.example:");
    await sweep("en · the withdrawal page");
  });
});

describe("a surface closed to this visitor", () => {
  it("still opens the legal pages and 'Cancel a contract' from the settings alone, when the catalogue cannot be read", async () => {
    port = fakePort(works(EU));
    port.catalogue = () => Promise.reject(new Error("closed to this visitor"));
    port.works = async () => works(EU).works;
    resetShop(port);
    window.history.replaceState(null, "", "/legal-notice");
    await mount();
    expect([...document.querySelectorAll(".lg-text p")].map((p) => p.textContent)).toEqual(["Marlow Press GmbH", "Hauptstraße 1, Berlin"]);
    expect(document.querySelector("[data-band-cancel]")).not.toBeNull();
    await go("withdraw");
    expect(text()).toContain("Step 1 of 2");
  });
});

describe("'Cancel a contract'", () => {
  beforeEach(() => {
    port = fakePort(works(EU));
    resetShop(port);
  });

  it("asks, repeats, sends what was typed as typed with no lookup, and answers the reference and the time", async () => {
    await mount();
    await go("withdraw");
    expect(text()).toContain("Step 1 of 2");
    await sweep("en · cancel, step 1");
    await press(".lg-wd form button[type=submit]");
    expect(document.querySelectorAll('[aria-invalid="true"]')).toHaveLength(3);
    await typeIn("#wd-name", "Heidi Vogel");
    await typeIn("#wd-order", "MP-4127");
    await act(async () => document.querySelector<HTMLInputElement>('input[value="some"]')!.click());
    await typeIn("#wd-which", "the 500\nbusiness cards");
    await typeIn("#wd-email", "heidi@vogel-studio.dev");
    await press(".lg-wd form button[type=submit]");
    expect(text()).toContain("Step 2 of 2");
    await sweep("en · cancel, step 2");
    await press(".lg-wd .lg-go");
    const sent = port.afterPort.calls.filter((c) => c.call === "withdraw");
    expect(sent).toHaveLength(1);
    const values = sent[0]!.args[0] as Record<string, unknown>;
    expect(Object.keys(values).sort()).toEqual(["client_key", "email", "language", "name", "order_ref", "scope", "which"]);
    expect(values).toMatchObject({ name: "Heidi Vogel", order_ref: "MP-4127", scope: "some", which: "the 500 business cards", email: "heidi@vogel-studio.dev", language: "en-US" });
    expect(text()).toContain("WD-1007");
    await sweep("en · cancel, received");
  });

  it("says a field Adminium refused on that field, back on step 1, and too many tries as one line", async () => {
    await mount("ar-EG");
    await go("withdraw");
    await typeIn("#wd-name", "Heidi Vogel");
    await typeIn("#wd-order", "4127");
    await typeIn("#wd-email", "heidi@vogel-studio.dev");
    await press(".lg-wd form button[type=submit]");
    port.afterPort.refuseNext({ code: "PUBLIC_WRITE_REFUSED", column: "order_ref" });
    await press(".lg-wd .lg-go");
    expect(document.querySelector("#wd-order")!.getAttribute("aria-invalid")).toBe("true");
    await sweep("ar · cancel, refused on its field");
    await press(".lg-wd form button[type=submit]");
    port.afterPort.refuseNext({ code: "PUBLIC_LIMIT_REACHED", status: 429 });
    await press(".lg-wd .lg-go");
    expect(document.querySelector(".lg-wd [role=alert]")).not.toBeNull();
    await sweep("ar · cancel, too many tries");
  });

  it("checks what is typed before it is sent: no web address, few digits", async () => {
    await mount();
    await go("withdraw");
    await typeIn("#wd-name", "Heidi Vogel");
    await typeIn("#wd-order", "0049 30 1234567");
    await typeIn("#wd-email", "heidi@vogel-studio.dev");
    await press(".lg-wd form button[type=submit]");
    expect(document.querySelector("#wd-order")!.getAttribute("aria-invalid")).toBe("true");
    expect(port.afterPort.calls.filter((c) => c.call === "withdraw")).toHaveLength(0);
  });
});

describe("the EU's own notice on the legal guarantee", () => {
  const openers = () => [...document.querySelectorAll<HTMLButtonElement>("[data-legal='guarantee-open']")];

  it.each([
    ["en-US", "en", false],
    ["de-DE", "de", false],
    ["ar-EG", "en", true],
  ] as const)("opens whole in %s from a product's page and from the band, with its link, and Escape closes it", async (locale, file, translated) => {
    port = fakePort(works(EU));
    resetShop(port);
    await mount(locale);
    await act(async () => openProduct(useShop.getState().catalogue!.products[0]!.code));
    await settle();
    expect(openers().map((b) => b.textContent)).toEqual([GUARANTEE_NOTICE[locale].open, GUARANTEE_NOTICE[locale].open]);
    for (const opener of openers()) {
      opener.focus();
      await press(opener);
      const notice = document.querySelector("[data-legal='guarantee-notice']")!;
      expect(notice.closest("[data-slot]")).toBeNull();
      expect(notice.querySelector("img")!.getAttribute("src")).toContain(`/${file}`);
      expect(notice.querySelector("img")!.alt.length).toBeGreaterThan(100);
      expect(notice.querySelector("a")!.getAttribute("href")).toBe(noticeLink(file));
      expect(notice.querySelector(".lg-notice-note") !== null).toBe(translated);
      await act(async () => document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
      expect(document.querySelector("[data-legal='guarantee-notice']")).toBeNull();
      expect(document.activeElement).toBe(opener);
    }
  });

  it("stands with its picture above the order button, and nowhere while the EU parts are off", async () => {
    port = fakePort(works(EU));
    resetShop(port);
    await mount();
    await basketWithAJob();
    expect(document.querySelector("[data-legal='guarantee'] [data-legal='guarantee-open'] img")!.getAttribute("src")).toContain("/en");
    await act(async () => useShop.setState((s) => ({ catalogue: { ...s.catalogue!, works: { ...s.catalogue!.works, euOn: false } } })));
    expect(openers()).toEqual([]);
  });
});

describe("a business customer's VAT ID", () => {
  it("is asked only where the works switched that on, and goes with the order as typed", async () => {
    port = fakePort(works({ euOn: false }));
    resetShop(port);
    await mount();
    await basketWithAJob();
    await fillAndCollect();
    expect(document.querySelector("#mp-d-vatId")).toBeNull();
    await act(async () => useShop.setState((s) => ({ catalogue: { ...s.catalogue!, works: { ...s.catalogue!.works, asksVatId: true } } })));
    await typeIn("#mp-d-vatId", " DE123456789 ");
    expect(document.querySelector("#mp-d-vatId-hint")!.textContent).toBe("For a business: we print it on your invoice. The price stays the same.");
    const { details, delivery } = useShop.getState();
    expect(detailValues(details, delivery)["vat_id"]).toBe("DE123456789");
    expect(detailValues({ ...details, vatId: "" }, delivery)).not.toHaveProperty("vat_id");
  });
});

describe("the order button and the lines above it", () => {
  it("outside the EU: 'Order and pay', never the amount; the total above it; the terms and privacy; no guarantee, no locked line", async () => {
    port = fakePort(works({ euOn: false }));
    resetShop(port);
    await mount();
    await basketWithAJob();
    const button = document.querySelector<HTMLButtonElement>('.mp-summary [data-kit-contract]')!;
    expect(button.textContent).toBe("Order and pay");
    // The skin kit's locked button: its class and mark, no skin class, outside every slot, never the amount.
    expect(button.classList.contains("kit-contract")).toBe(true);
    expect(contractButtonProblems(document)).toEqual([]);
    const total = String(useShop.getState().basketQuote?.figures?.order["total"] ?? "");
    expect(button.textContent).not.toContain(total.split(".")[0]!);
    expect(document.querySelector('[data-legal="before-order"] .lg-points-total')!.textContent).toContain("Total");
    expect(document.querySelector('[data-legal="guarantee"]')).toBeNull();
    expect(document.querySelector('[data-legal="made-to-design"]')).toBeNull();
    expect(document.querySelector('[data-legal="start"]')!.textContent).toContain("How you can pay:");
    expect(document.querySelector(".lg-accept")!.textContent).toBe("By ordering you accept our Terms of sale. How we use your details is in Privacy.");
  });

  it("in the EU: the guarantee and the no-withdrawal line above the button, the withdrawal information linked, in German legal-kit's 'Zahlungspflichtig bestellen'", async () => {
    port = fakePort(works(EU));
    resetShop(port);
    await mount("de-DE");
    await basketWithAJob();
    const before = document.querySelector('[data-legal="before-order"]')!;
    expect(before.querySelector('[data-legal="guarantee"]')).not.toBeNull();
    expect(before.querySelector('[data-legal="made-to-design"]')!.textContent).toBe(NO_WITHDRAWAL["de-DE"].printedToDesign);
    expect(before.querySelector(".lg-accept")!.textContent).toContain("Widerrufsbelehrung");
    expect(document.querySelector('.mp-summary [data-kit-contract]')!.textContent).toBe("Zahlungspflichtig bestellen");
    expect(contractButtonProblems(document)).toEqual([]);
    // Directly above the button.
    expect(document.querySelector('.mp-summary [data-kit-contract]')!.previousElementSibling).toBe(before);
  });

  it("keeps the button's words after a price moved: the new total stands above it", async () => {
    port = fakePort(works(EU));
    resetShop(port);
    await mount();
    await basketWithAJob();
    const lineId = useShop.getState().basket[0]!.id;
    await act(async () => useShop.setState({ priceMoves: [{ lineId, was: "10.00" }] as never }));
    await settle(1);
    expect(document.querySelector('.mp-summary [data-kit-contract]')!.textContent).toBe("Order and pay");
  });

  it("keeps a keyboard user's place: the focus stays on it while it works and after a failed press, and a live region says it is working", async () => {
    port = fakePort(works({ euOn: false }));
    resetShop(port);
    await mount();
    await basketWithAJob();
    await act(async () => useShop.setState({ details: { name: "Harbour Bakery", email: "orders@harbourbakery.example", line1: "12 Quay Street", line2: "", town: "Marlow", postcode: "SL7 1BT", phone: "", news: false }, delivery: "collect" }));
    await settle();
    // The next check of the total can't reach Adminium, and answers only when let go.
    let fail: (error: Error) => void = () => undefined;
    const quote = port.quote;
    port.quote = () => {
      port.quote = quote;
      return new Promise((_, reject) => (fail = reject)) as ReturnType<typeof quote>;
    };
    const button = document.querySelector<HTMLButtonElement>(".mp-summary [data-kit-contract]")!;
    expect(button.getAttribute("aria-disabled")).toBeNull();
    button.focus();
    await act(async () => button.click());
    await settle(1);
    // The kit's button while it works (skin-kit 0.3.87): never natively disabled, so it keeps the focus; it says it is
    // busy and swallows another press.
    expect(button.disabled).toBe(false);
    expect([button.getAttribute("aria-busy"), button.getAttribute("aria-disabled")]).toEqual(["true", "true"]);
    expect(document.activeElement).toBe(button);
    expect(document.querySelector('.mp-summary [role="status"]')!.textContent).toBe("Checking…");
    const quotes = port.calls.filter((c) => c.call === "quote").length;
    await act(async () => button.click());
    expect(port.calls.filter((c) => c.call === "quote").length).toBe(quotes);
    await act(async () => fail(new TypeError("Failed to fetch")));
    await settle();
    expect(document.querySelector(".mp-summary [role=alert]")).not.toBeNull();
    expect(document.querySelector('.mp-summary [role="status"]')!.textContent).toBe("");
    expect(document.activeElement).toBe(document.querySelector(".mp-summary [data-kit-contract]"));
  });

  it("when the works published new legal texts meanwhile: nothing is ordered, the texts are read again and said above the button with the focus on it, and the next press sends the version now shown", async () => {
    port = fakePort(works({ ...WRITTEN, legal: { version: 1, identity: null } }));
    const published = 2;
    port.legalTexts = async () => ({ version: published, texts: { legal_notice: "Marlow Press Ltd", terms: "§ 1 Scope, as of version 2.", privacy: "We keep your details to make your order." }, identity: null });
    const place = port.place;
    port.place = (body, clientKey, expect, legalVersion = null) => {
      if (legalVersion === published) return place(body, clientKey, expect, legalVersion);
      port.calls.push({ call: "place", body, clientKey, expect, legalVersion });
      return Promise.reject(new ShopError({ code: "LEGAL_VERSION_MOVED", status: 409, column: null, child: null, index: null, reason: null, changed: null, raw: { code: "LEGAL_VERSION_MOVED", params: { latest: published } } }, "moved"));
    };
    resetShop(port);
    await mount();
    await basketWithAJob();
    await fillAndCollect();
    const button = document.querySelector<HTMLButtonElement>(".mp-summary [data-kit-contract]")!;
    button.focus();
    await act(async () => button.click());
    await settle();
    expect(useShop.getState().confirmed).toBeNull();
    const said = document.querySelector<HTMLElement>('[data-legal="terms-moved"]')!;
    expect(said.getAttribute("role")).toBe("alert");
    expect(said.textContent).toContain("Our terms changed while you were ordering");
    expect(said.textContent).toContain("press “Order and pay” again");
    // The focus moved once, to the line that says so (never left on the page itself); the button's words are the law's.
    expect(document.activeElement).toBe(said);
    expect(document.querySelector(".mp-summary [data-kit-contract]")!.textContent).toBe("Order and pay");
    expect(useShop.getState().catalogue!.works.terms).toBe("§ 1 Scope, as of version 2.");
    expect(useShop.getState().catalogue!.works.legal?.version).toBe(2);
    await sweep("en · the terms moved");
    await press(".mp-summary [data-kit-contract]");
    expect(useShop.getState().confirmed).not.toBeNull();
    expect(port.calls.filter((c) => c.call === "place").map((c) => c.legalVersion)).toEqual([1, 2]);
  });

  it("sends no legal texts version while none was shown (an install, or an Adminium, that keeps none)", async () => {
    port = fakePort(works(WRITTEN));
    resetShop(port);
    await mount();
    await basketWithAJob();
    await fillAndCollect();
    await press(".mp-summary [data-kit-contract]");
    expect(port.calls.filter((c) => c.call === "place").map((c) => c.legalVersion)).toEqual([null]);
  });

  it("keeps the button in the tab order while a job has no artwork, says why as its own description, and orders nothing", async () => {
    port = fakePort(works({ euOn: false }));
    resetShop(port);
    await mount();
    const catalogue = useShop.getState().catalogue!;
    const choice = { qty: 250, materialId: 10, sizeId: 12, width: null, height: null, sidesId: 14, laminationId: null, look: "matt", spotUvId: null, cornersId: null, edgesId: null, canvasId: null, packagingId: 1, proof: false, express: false } as const;
    await act(async () => addLinesToBasket([{ productId: catalogue.products[0]!.id, choice: { ...choice }, design: null, features: [], artwork: [] }]));
    await go("basket");
    const button = document.querySelector<HTMLButtonElement>(".mp-summary [data-kit-contract]")!;
    // Unavailable, it stays in the tab order (never natively disabled) and says so; a press orders nothing.
    expect([button.disabled, button.tabIndex, button.getAttribute("aria-disabled")]).toEqual([false, 0, "true"]);
    await act(async () => button.click());
    expect(port.calls.filter((c) => c.call === "place")).toEqual([]);
    const reason = document.getElementById(button.getAttribute("aria-describedby")!)!;
    expect(reason.getAttribute("role")).toBe("alert");
    expect(reason.textContent).toContain(catalogue.products[0]!.name);
  });

  it("draws the basket in Arabic with every legal part, and axe finds nothing", async () => {
    port = fakePort(works(EU));
    resetShop(port);
    await mount("ar-EG");
    await basketWithAJob();
    await sweep("ar · the basket in the EU");
  });
});

describe("how your contract is made (legal-kit's contractSteps)", () => {
  it("is folded to its title above the main points and their total, in the kit's words, the press named by the button's own", async () => {
    port = fakePort(works(EU));
    resetShop(port);
    await mount("de-DE");
    await basketWithAJob();
    const before = document.querySelector('[data-legal="before-order"]')!;
    const fold = before.querySelector<HTMLDetailsElement>('details[data-legal="contract-steps"]')!;
    const steps = contractSteps("order", "de-DE", { stored: true, email: true, languages: [...LOCALE_TAGS], codes: [] });
    expect(fold.open).toBe(false);
    expect(fold.querySelector("summary")!.textContent).toBe(steps.title);
    // Above the total, never between it and the button.
    expect(fold.compareDocumentPosition(before.querySelector(".lg-points-total")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(fold.textContent).toContain("„Zahlungspflichtig bestellen“");
    expect(fold.querySelectorAll("ol li")).toHaveLength(steps.steps.length);
    expect(steps.missing).toEqual([]);
    expect(contractButtonProblems(document)).toEqual([]);
    await press(fold.querySelector("summary")!);
    expect(fold.open).toBe(true);
    await sweep("de · the basket, the steps open");
  });

  it("opens after the terms on the terms page, its title a heading of its own", async () => {
    port = fakePort(works(WRITTEN));
    resetShop(port);
    await mount();
    await go("terms");
    const block = document.querySelector('section[data-legal="contract-steps"]')!;
    expect(block.querySelector("h2")!.textContent).toBe("How your contract is made");
    expect(block.textContent).toContain("We keep the text of your contract after it is made.");
    expect(block.textContent).toContain("Your confirmation e-mail carries the text of your contract");
    expect(block.textContent).toContain("Press “Order and pay”.");
    await sweep("en · the terms page with the steps");
  });

  it("in Arabic too, and axe finds nothing", async () => {
    port = fakePort(works(WRITTEN));
    resetShop(port);
    await mount("ar-EG");
    await go("terms");
    expect(document.querySelector('section[data-legal="contract-steps"] h2')!.textContent).toBe(contractSteps("order", "ar-EG").title);
    await sweep("ar · the terms page with the steps");
  });
});

describe("prices with VAT", () => {
  it("shows the total and the VAT inside it, never tax on top, and says so once on the products list", async () => {
    port = fakePort(works({ ...EU, vatIncluded: true }), { vat: true });
    resetShop(port);
    await mount();
    expect(document.querySelector('[data-legal="vat-list"]')!.textContent).toBe("Prices incl. VAT, plus delivery");
    await basketWithAJob();
    const summary = document.querySelector(".mp-summary")!;
    expect(summary.textContent).not.toContain("Tax (20%)");
    expect(summary.querySelector('[data-legal="vat-inside"]')!.textContent).toContain("Incl. VAT (20%)");
    const order = useShop.getState().basketQuote!.figures!.order;
    expect(order["total"]).toBe(order["subtotal"]);
  });

  it("tax on top, as before, while the prices do not include it; an EU list says they do not", async () => {
    port = fakePort(works({ ...EU, vatIncluded: false }));
    resetShop(port);
    await mount();
    expect(document.querySelector('[data-legal="vat-list"]')!.textContent).toBe("Prices before VAT, plus delivery");
    await basketWithAJob();
    expect(document.querySelector(".mp-summary")!.textContent).toContain("Tax (20%)");
    expect(document.querySelector('[data-legal="vat-inside"]')).toBeNull();
  });
});

describe("one bundle for every install", () => {
  it("an install from before serves none of the new settings: no EU parts, prices as they were, and the order sends nothing new", async () => {
    // The settings row exactly as Print 0.2.7 serves it: no legal texts, no EU switch, no VAT answer.
    const old = catalogueFrom(
      { products: [], options: [], materials: [], sizes: [], finishes: [], breaks: [], packaging: [], bands: [], rules: [], settings: [{ id: 1, works_name: "Marlow Press", home_country: "DE", tax_rate: "19.00", taking_orders: true }] },
      () => null,
    );
    expect(old.works).toMatchObject({ euOn: false, vatIncluded: false, legalNotice: null, terms: null });
    port = fakePort(works({ euOn: old.works.euOn, vatIncluded: old.works.vatIncluded }));
    resetShop(port);
    await mount();
    expect(document.querySelector("[data-band-cancel]")).toBeNull();
    expect(document.querySelector('[data-legal="vat-list"]')).toBeNull();
    await basketWithAJob();
    expect(document.querySelector('[data-legal="guarantee"]')).toBeNull();
    // The dry run the basket asks: the same values a 0.2.7 bundle sent, nothing an older install would refuse.
    const asked = port.calls.filter((c) => c.call === "quote").at(-1)!.body!;
    expect(Object.keys(asked.values).sort()).toEqual(["delivery_method", "language"]);
  });
});
