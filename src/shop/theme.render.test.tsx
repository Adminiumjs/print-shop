// @vitest-environment jsdom
/**
 * THE OWNER'S THEME LAYER, DRAWN: the announcement above the header in every
 * skin, the footer's own lines and links, the home page's sections in the
 * owner's order, and a preview's unsaved values over the live shop.
 *
 *   - the announcement is one region named "Announcement", above the header,
 *     after nothing but the preview band; on the accent in Press, Poster and
 *     Letterpress (marked `data-on="accent"`, its focus ring the accent's own
 *     words), on the page's ground in Editorial; its link a real link to the
 *     shop's page, or the address the owner typed; on a rules screen too;
 *   - the footer draws the works' own lines in place of the phone, e-mail and
 *     hours, and its pages elsewhere as links, in every skin;
 *   - the home page draws its sections in the owner's order, a hidden one not
 *     at all, and keeps its heading when the hero is hidden; the way to the
 *     catalogue stays;
 *   - a preview's values are read through the same checks and drawn over the
 *     live rows, under a band that says so, with "Make it live" and "Close";
 *     a tab that is no preview, or a message from anywhere else, shows the
 *     live shop.
 */
import { previewKinds } from "@adminiumjs/skin-kit/preview";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import type { Works } from "./port.ts";
import { previewNow, showPreview, startSkinPreview, stopPreview } from "./preview.tsx";
import ShopApp from "./ShopApp.tsx";
import { SKIN_IDS } from "./skins/looks.ts";
import { goView, resetShop } from "./store.ts";
import { fakePort, sampleCatalogue } from "./testing.ts";
import { PREVIEW_SHAPE } from "./theme.ts";

vi.mock("../../vendor/customiser/index.js", () => ({
  CustomiserEditor: () => null,
  WaysIn: () => null,
  designRefusal: () => null,
  heldDesign: () => null,
  hasSavedDesigns: (held: readonly unknown[]) => held.length > 0,
  openSavedLink: async () => "unknown",
  readDesigns: async () => [],
  YourDesigns: () => null,
}));
vi.mock("../../vendor/customiser/editor.css", () => ({}));
// The built-in skins' sheets: jsdom parses no CSS, and the drawings are what is tested.
vi.mock("./skins/poster/poster.css", () => ({}));
vi.mock("./skins/editorial/editorial.css", () => ({}));
vi.mock("./skins/letterpress/letterpress.css", () => ({}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLDivElement;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.history.replaceState(null, "", "/");
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
  stopPreview();
  vi.useRealTimers();
  localStorage.clear();
});

async function settle(times = 4): Promise<void> {
  for (let i = 0; i < times; i += 1) await act(async () => void (await vi.advanceTimersByTimeAsync(300)));
}

async function mount(look: Record<string, unknown>, more: Partial<Works> = {}): Promise<void> {
  const c = sampleCatalogue();
  resetShop(fakePort({ ...c, works: { ...c.works, ...more, look } }));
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

const LINE = { announcement_text: "Proofs by e-mail within the hour", announcement_link: "delivery", announcement_link_label: "Delivery times" };
const region = () => document.querySelector<HTMLElement>('[role="region"][aria-label="Announcement"]');

describe("the announcement", () => {
  for (const skin of SKIN_IDS) {
    it(`is one line above ${skin}'s header, its link the shop's own page`, async () => {
      await mount({ ...LINE, skin });
      const line = region()!;
      expect(line.textContent).toContain("Proofs by e-mail within the hour");
      expect(line.closest('[data-slot="announcement"]')).not.toBeNull();
      const header = document.querySelector('[data-slot="header"]')!;
      expect(line.compareDocumentPosition(header) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      const link = line.querySelector<HTMLAnchorElement>("a")!;
      expect([link.textContent, link.getAttribute("href")]).toEqual(["Delivery times", "/delivery"]);
      // On the accent its focus ring is the accent's own words; Editorial draws it on the page's own ground.
      expect(line.getAttribute("data-on")).toBe(skin === "editorial" ? null : "accent");
    });
  }

  it("follows its page with the shop's router, and opens an address as it is", async () => {
    await mount(LINE);
    await act(async () => region()!.querySelector("a")!.click());
    await settle(2);
    expect(window.location.pathname).toBe("/delivery");
    act(() => root?.unmount());
    host.remove();
    await mount({ ...LINE, announcement_link: "https://marlow.example/news", announcement_link_label: "News" });
    const link = region()!.querySelector("a")!;
    expect([link.getAttribute("href"), link.getAttribute("rel")]).toEqual(["https://marlow.example/news", "noopener noreferrer"]);
  });

  it("is drawn on a rules screen too, and never while switched off or unwritten", async () => {
    await mount(LINE);
    await act(async () => goView("basket"));
    await settle(2);
    expect(region()?.textContent).toContain("Proofs by e-mail");
    act(() => root?.unmount());
    host.remove();
    await mount({ ...LINE, announcement_on: false });
    expect(region()).toBeNull();
    act(() => root?.unmount());
    host.remove();
    await mount({ announcement_link: "delivery" });
    expect(region()).toBeNull();
  });
});

describe("the footer's own lines and links", () => {
  for (const skin of SKIN_IDS) {
    it(`draws them in ${skin}'s footer, the lines in place of the phone, e-mail and hours`, async () => {
      await mount({ skin, footer_contact: "Kanalstraße 14, Hamburg\n+49 40 5550 1234", footer_links: "Instagram https://instagram.com/marlowpress\nMastodon http://not-https.example" });
      const footer = document.querySelector('[data-slot="footer"]')!;
      expect(footer.textContent).toContain("Kanalstraße 14, Hamburg");
      expect(footer.querySelector('a[href^="tel:"]')).toBeNull();
      const social = [...footer.querySelectorAll<HTMLAnchorElement>(".mp-social a")].map((a) => [a.textContent, a.getAttribute("href")]);
      expect(social).toEqual([["Instagram", "https://instagram.com/marlowpress"]]);
    });
  }

  it("draws the works' own phone and e-mail while it has set no lines", async () => {
    await mount({});
    const footer = document.querySelector('[data-slot="footer"]')!;
    expect(footer.querySelector('a[href^="tel:"]')).not.toBeNull();
    expect(footer.querySelector(".mp-social")).toBeNull();
  });
});

describe("the home page's sections", () => {
  const order = () => [...document.querySelectorAll(".mp-home [data-slot]")].map((el) => el.getAttribute("data-slot"));

  it("are drawn in the owner's order, a hidden one not at all, the way to the catalogue kept", async () => {
    await mount({ home_page: true, home_sections: "benefits,kinds,-hero" });
    expect(order()).toEqual(["home.benefits", "home.kinds"]);
    expect(document.querySelector(".mp-see-all")).not.toBeNull();
    // The page keeps its heading for a screen reader with the hero hidden.
    expect(document.querySelector("h1#mp-products-title")?.className).toBe("mp-sr");
  });

  it("are Press's own order, all shown, while the owner set none; and the home page switch stays the master", async () => {
    await mount({ home_page: true });
    expect(order()).toEqual(["home.hero", "home.kinds", "home.benefits"]);
    act(() => root?.unmount());
    host.remove();
    await mount({ home_page: false, home_sections: "benefits,kinds,-hero" });
    expect(document.querySelector(".mp-home")).toBeNull();
  });
});

describe("a preview the works' Skin pane opened", () => {
  it("draws the unsaved values over the live rows, read through the saved row's checks, under a band that says so", async () => {
    await mount({ skin: "press" });
    expect(document.querySelector(".mp-preview")).toBeNull();
    await act(async () => showPreview({ skin: "letterpress", announcement_text: "Preview line", announcement_link: "javascript:alert(1)", accent: "not a colour" }));
    await settle(2);
    expect(previewNow()?.settings).toEqual({ skin: "letterpress", announcement_text: "Preview line" });
    expect(document.documentElement.dataset["skin"]).toBe("letterpress");
    expect(region()?.textContent).toBe("Preview line");
    const band = document.querySelector('.mp-preview[role="region"]')!;
    expect(band.getAttribute("aria-label")).toBe("Preview: not live");
    expect([...band.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["Make it live", "Close preview"]);
    // The band is first on the page, before the announcement and the header.
    expect(band.compareDocumentPosition(region()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await act(async () => stopPreview());
    await settle(2);
    expect(region()).toBeNull();
    expect(document.querySelector(".mp-preview")).toBeNull();
  });

  it("asks only its opener, only from an origin it trusts, only with its number", () => {
    const kinds = previewKinds(PREVIEW_SHAPE.prefix);
    const posted: unknown[] = [];
    const listeners: ((e: MessageEvent) => void)[] = [];
    const opener = { postMessage: (m: unknown) => posted.push(m) };
    const win = { location: { hash: "#look-preview=abcdefghijklmnopqrstuvwxyz012345" }, opener, addEventListener: (_: string, l: (e: MessageEvent) => void) => listeners.push(l), removeEventListener: () => undefined };
    expect(startSkinPreview(["https://shop.example"], win as never)).toBe(true);
    expect(posted).toEqual([{ kind: kinds.ready, nonce: "abcdefghijklmnopqrstuvwxyz012345" }]);
    const send = (origin: string, source: unknown, nonce: string) =>
      listeners.forEach((l) => l({ origin, source, data: { kind: kinds.values, nonce, values: { settings: { skin: "poster", announcement_text: "Hello" }, lists: {} } } } as unknown as MessageEvent));
    send("https://evil.example", opener, "abcdefghijklmnopqrstuvwxyz012345");
    send("https://shop.example", {}, "abcdefghijklmnopqrstuvwxyz012345");
    send("https://shop.example", opener, "another-number-another-number-12");
    expect(previewNow()).toBeNull();
    send("https://shop.example", opener, "abcdefghijklmnopqrstuvwxyz012345");
    expect(previewNow()?.settings).toEqual({ skin: "poster", announcement_text: "Hello" });
    // A tab opened with no number, or with no opener, is the live shop.
    stopPreview();
    expect(startSkinPreview(["https://shop.example"], { ...win, location: { hash: "" } } as never)).toBe(false);
    expect(startSkinPreview(["https://shop.example"], { ...win, opener: null } as never)).toBe(false);
  });
});
