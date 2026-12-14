// @vitest-environment jsdom
/**
 * PLAN 91 ON THE SHOP: the reviews module's block on a product's page, every review at `/reviews`, the review mail's
 * page at `/review#<token>`, the works' switch that hides them all, and the checkout's box that says no to the review
 * e-mail. Through the fake door, with Forms' reviews read by the demo's reader.
 */
import axe from "axe-core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MESSAGES } from "../i18n/messages/index.ts";
import { I18nProvider } from "../i18n/index.tsx";
import { RV_KEYS } from "../reviews-module/index.ts";
import { resetAfter } from "./after.ts";
import { resetPay } from "./pay.ts";
import type { Catalogue, Works } from "./port.ts";
import { RV_WORDS } from "./reviews.tsx";
import { pathOf, placeOf } from "./route.ts";
import ShopApp from "./ShopApp.tsx";
import { detailValues, goView, openProduct, resetShop } from "./store.ts";
import { fakePort, sampleCatalogue, sampleReviews, type FakePort } from "./testing.ts";

vi.mock("../../vendor/customiser/index.js", () => ({
  CustomiserEditor: () => null,
  WaysIn: () => null,
  YourDesigns: () => null,
  designRefusal: () => null,
  heldDesign: () => null,
  hasSavedDesigns: () => false,
  readDesigns: async () => [],
  openSavedLink: async () => "unknown",
}));
vi.mock("../../vendor/customiser/editor.css", () => ({}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const TOKEN = "t".repeat(48);
let port: FakePort;
let root: Root | null = null;
let host: HTMLDivElement;

async function settle(times = 6): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
  }
}

async function mount(path = "/", works: Partial<Works> = {}): Promise<void> {
  window.history.replaceState(null, "", path);
  const catalogue: Catalogue = sampleCatalogue();
  port = fakePort({ ...catalogue, works: { ...catalogue.works, ...works } });
  port.reviewRows = sampleReviews();
  port.reviewLinks = links;
  resetShop(port);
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
async function unmount(): Promise<void> {
  await act(async () => root?.unmount());
  root = null;
  host.remove();
}

let links: FakePort["reviewLinks"];
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector);
const text = () => (document.body.textContent ?? "").replace(/\s+/g, " ");
/** axe over the page, the two rules jsdom cannot judge switched off (the visual run judges them). */
async function clean(label: string): Promise<void> {
  vi.useRealTimers();
  const found = await axe.run(document.body, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  vi.useFakeTimers();
  expect(found.violations.map((v) => `${label}: ${v.id}`)).toEqual([]);
}

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  localStorage.clear();
  localStorage.setItem("print-shop-locale", "en-US");
  window.scrollTo = () => {};
  resetAfter(null);
  resetPay();
  links = {};
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  vi.useRealTimers();
  window.history.replaceState(null, "", "/");
});

describe("the module's words", () => {
  it("names a shop word for every one of the module's keys, in every language the shop ships", () => {
    expect(Object.keys(RV_WORDS).sort()).toEqual([...RV_KEYS].sort());
    for (const [tag, words] of Object.entries(MESSAGES)) {
      for (const key of [...Object.values(RV_WORDS), "shop.product.reviewsNote", "shop.product.aCustomer", "shop.checkout.reviewsNo", "shop.checkout.reviewsLine", "shop.reviews.none", "shop.nav.reviews"]) {
        expect((words as Record<string, string>)[key], `${tag} ${key}`).toBeTruthy();
      }
      // LEG-5: the notice names where to say no.
      expect((words as Record<string, string>)["shop.checkout.reviewsLine"], tag).toContain("{email}");
    }
  });
});

describe("the reviews' addresses", () => {
  it("reads /reviews, with a product chosen, and /review, both ways", () => {
    expect(placeOf("reviews")).toEqual({ view: "reviews", code: null });
    expect(pathOf({ view: "reviews", code: "2" })).toBe("reviews?about=2");
    expect(pathOf({ view: "reviews", code: null })).toBe("reviews");
    expect(placeOf("review")).toEqual({ view: "review", code: null });
    expect(pathOf({ view: "review", code: null })).toBe("review");
  });
});

describe("a product's reviews", () => {
  it("keeps #reviews on the product's page: its published reviews only, with the line on how they are checked (LEG-8)", async () => {
    await mount();
    await act(async () => openProduct("letterheads"));
    await settle();
    const block = $("#reviews");
    expect(block).not.toBeNull();
    expect(block!.querySelectorAll(".rv-card").length).toBe(2);
    expect(block!.textContent).toContain("Every review is from a customer who ordered the product they review, sent through the link in the e-mail we send once their order was collected or sent.");
    // A business's name as Adminium cut it, read by staff before it went up.
    expect(block!.textContent).toContain("Harbour B.");
    expect(block!.textContent).toContain("Thank you, Harbour Bakery.");
    await clean("a product's reviews");
  });

  it("shows nothing for a product with no published review, and nothing anywhere while the works hides them", async () => {
    await mount();
    // The banner's one review still waits.
    await act(async () => openProduct("pvc-banners"));
    await settle();
    expect($("#reviews")).toBeNull();
    await unmount();
    await mount("/", { reviewsPublic: false });
    await act(async () => openProduct("letterheads"));
    await settle();
    expect($("#reviews")).toBeNull();
    await act(async () => goView("reviews"));
    await settle();
    expect($(".rv-page")).toBeNull();
    expect($(".rv-card")).toBeNull();
  });

  it("shows nothing and leads nowhere without Forms", async () => {
    window.history.replaceState(null, "", "/");
    // The fake's Forms is off until a test hands it reviews.
    port = fakePort(sampleCatalogue());
    resetShop(port);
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
    await act(async () => openProduct("letterheads"));
    await settle();
    expect($("#reviews")).toBeNull();
    await act(async () => goView("reviews"));
    await settle();
    expect($(".rv-card")).toBeNull();
  });
});

describe("every review, at /reviews", () => {
  it("lists the works' published reviews newest first, in one main with one h1", async () => {
    await mount("/reviews");
    expect($("h1")?.textContent).toBe("Customer reviews");
    expect([...document.querySelectorAll(".rv-card")].map((c) => (/Kestrel J\.|Harbour B\./.exec(c.textContent ?? "") ?? [""])[0])).toEqual(["Kestrel J.", "Harbour B."]);
    expect(document.querySelectorAll("main")).toHaveLength(1);
    expect(document.querySelectorAll("h1")).toHaveLength(1);
    expect(text()).toContain("Marlow Press");
    // The waiting one is never shown.
    expect(text()).not.toContain("Bright and strong.");
    await clean("every review");
  });

  it("says so plainly while the works has no published review", async () => {
    window.history.replaceState(null, "", "/reviews");
    const catalogue = sampleCatalogue();
    port = fakePort(catalogue);
    port.reviewRows = sampleReviews().map((r) => ({ ...r, state: "waiting" }));
    resetShop(port);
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
    expect($("h1")?.textContent).toBe("Customer reviews");
    expect($(".rv-card")).toBeNull();
  });
});

describe("the review mail's page", () => {
  it("opens with the star pressed in the mail, in one main the skip link reaches, and sends the review once", async () => {
    links[TOKEN] = { open: true, reviewedAt: null, shownName: "Acme G.", about: "Letterheads", detail: null };
    await mount(`/review#${TOKEN}&star=4`, { reviewLink: "https://reviews.example/marlow-press" });
    expect($("h1")?.textContent).toBe("How was it?");
    expect(document.querySelectorAll("main")).toHaveLength(1);
    expect($("main")?.id).toBe("main");
    expect($('[role="radio"][aria-checked="true"]')?.getAttribute("data-star")).toBe("4");
    await clean("the review e-mail's page");
    // A company's name, cut as Adminium cuts any name: step 1 takes it, staff read it before publishing.
    // The name isolated, so an Arabic sentence keeps its full stop and quotes where they belong.
    expect(text()).toContain("If it goes on our site, it shows as “\u2068Acme G.\u2069”.");
    expect(text()).toContain("Want it taken down later? Write to \u2068hello@marlowpress.example\u2069.");
    await act(async () => $<HTMLFormElement>(".rv-form")!.requestSubmit());
    await settle();
    expect(port.reviewsSent).toEqual([{ token: TOKEN, review: { stars: 4, title: null, body: null } }]);
    expect(text()).toContain("Thank you for your review");
    // An engine that says neither published nor waiting: the thanks promise nothing they can't keep.
    expect(text()).not.toContain("It's on our site now.");
    expect(text()).not.toContain("We'll check it before it goes up.");
    expect($<HTMLAnchorElement>('a[href="https://reviews.example/marlow-press"]')).not.toBeNull();
  });

  it("promises what the works' way says before the send, and thanks with what Adminium says it did", async () => {
    links[TOKEN] = { open: true, reviewedAt: null, shownName: "Acme G.", about: "Letterheads", detail: null };
    await mount(`/review#${TOKEN}&star=5`, { reviewsPublish: "open" });
    expect(text()).toContain("It goes on our site now, as “\u2068Acme G.\u2069”.");
    port.reviewTaken = "published";
    await act(async () => $<HTMLFormElement>(".rv-form")!.requestSubmit());
    await settle();
    expect(text()).toContain("It's on our site now.");
    await unmount();
    links[TOKEN] = { open: true, reviewedAt: null, shownName: "Acme G.", about: "Letterheads", detail: null };
    await mount(`/review#${TOKEN}&star=5`, { reviewsPublish: "hold" });
    // Publish at once, hold flagged ones: the page promises "now"; a review the check holds is thanked as waiting.
    expect(text()).toContain("It goes on our site now");
    port.reviewTaken = "waiting";
    await act(async () => $<HTMLFormElement>(".rv-form")!.requestSubmit());
    await settle();
    expect(text()).toContain("We'll check it before it goes up.");
    await clean("the review e-mail's thanks, held");
  });

  it("promises the review stays with the works while the shop shows none, and reads a dead link plainly", async () => {
    links[TOKEN] = { open: true, reviewedAt: null, shownName: "", about: "PVC banners", detail: null };
    await mount(`/review#${TOKEN}`, { reviewsPublic: false });
    expect(text()).toContain("Only our team will read this. It won't go on our site.");
    await unmount();
    await mount(`/review#${"x".repeat(48)}`);
    expect(text()).toContain("This review link no longer works");
  });
});

describe("the checkout's box (Q10)", () => {
  it("sends the customer's no for this order only when ticked", () => {
    const details = { name: "A", email: "a@example.com", line1: "1", line2: "", town: "T", postcode: "P", phone: "", news: false };
    expect(detailValues(details, "collect")).not.toHaveProperty("no_review_request");
    expect(detailValues({ ...details, noReview: false }, "collect")).not.toHaveProperty("no_review_request");
    expect(detailValues({ ...details, noReview: true }, "collect")["no_review_request"]).toBe(true);
  });
});
