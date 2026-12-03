// @vitest-environment jsdom
/**
 * THE SHOP'S SKIN START-UP, WIRED: the served `skin` entry booted through the
 * kit's own loader and drawn by the shop's own slots.
 *
 *   - the skin served for this install is loaded, checked against the shop's
 *     contract and worn: its header (with the shop's own nav, basket and
 *     theme switch), footer and home sections, the shop's legal band after it
 *     all, outside every slot;
 *   - a rules screen draws only the skin's header and footer, its main
 *     content marked so it keeps the shop's own faces, and no slot inside it;
 *   - a skin's link is the shop's own address and is followed by the shop's
 *     router;
 *   - `?skin=off`, a package that no longer fits the contract and an entry
 *     that is not well formed all draw Press, and the console says why;
 *   - a skin taken away drops at once when the tab is shown again; `drop()`
 *     brings Press back;
 *   - only the shop's own start boots one: the demo never does.
 *
 * jsdom has no CSS parser, no adopted sheets and no layout, so the browser's
 * features the kit asks for are stood in here and the test skin carries no
 * CSS and no faces; the real browser (`skins.contract.test.ts`) draws the
 * whole package.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { contractButtonProblems, rulesScreenProblems } from "@adminiumjs/skin-kit/testing";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../../i18n/index.tsx";
import ShopApp from "../ShopApp.tsx";
import { goView, resetShop, useShop } from "../store.ts";
import { fakePort, sampleCatalogue } from "../testing.ts";
import { skin } from "./kit.tsx";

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

const REPO = join(__dirname, "..", "..", "..");
const BASE = "/apps/printing/customer/_skin/1.0.0-0123456789ab/";

/** Fernlight's own skin.json, without its CSS and faces (jsdom parses neither). */
function fernlight(change: (skin: Record<string, unknown>) => void = () => undefined): Record<string, unknown> {
  const skinJson = JSON.parse(readFileSync(join(REPO, "skins", "fernlight", "skin.json"), "utf8")) as Record<string, unknown>;
  delete skinJson["styles"];
  delete skinJson["faces"];
  const tokens = skinJson["tokens"] as Record<string, Record<string, string>>;
  for (const theme of Object.values(tokens)) for (const face of ["--font-display", "--font-heading", "--font-text"]) if (theme[face] !== undefined) theme[face] = "'JetBrains Mono', monospace";
  change(skinJson);
  return skinJson;
}

/** The `skin` entry Adminium serves, and the files behind it. */
const entry = { key: "local-fernlight-skin", version: "1.0.0", contract: "1.0", kit: "1.1", base: BASE, files: {}, data: { path: "skin.json", integrity: "sha256-AAAA" } };
let served: Record<string, unknown> = {};
const fetchStub = vi.fn(async (input: RequestInfo | URL) => {
  const url = String(input);
  if (url.endsWith(`${BASE}skin.json`)) return new Response(JSON.stringify(served), { status: 200 });
  return new Response("", { status: 404 });
});

let root: Root | null = null;
let host: HTMLDivElement;
let info: ReturnType<typeof vi.spyOn>;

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

const kitSlots = () => [...document.querySelectorAll("[data-kit-slot]")].map((el) => el.getAttribute("data-kit-slot"));

const stood: { key: string; had: boolean; was: unknown; on: object }[] = [];
/** Stand a browser feature in for the test's jsdom. */
function stand(on: object, key: string, value: unknown): void {
  stood.push({ key, had: Object.hasOwn(on, key), was: (on as Record<string, unknown>)[key], on });
  Object.defineProperty(on, key, { value, configurable: true, writable: true });
}

beforeAll(() => {
  stand(globalThis, "CSS", { supports: () => true });
  stand(globalThis, "CSSLayerBlockRule", function CSSLayerBlockRule() {});
  stand(Element.prototype, "checkVisibility", () => true);
  stand(document, "adoptedStyleSheets", []);
  stand(globalThis, "fetch", fetchStub);
});

afterAll(() => {
  for (const { on, key, had, was } of stood.reverse()) {
    if (had) Object.defineProperty(on, key, { value: was, configurable: true, writable: true });
    else delete (on as Record<string, unknown>)[key];
  }
});

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.history.replaceState(null, "", "/");
  resetShop(fakePort());
  served = fernlight();
  fetchStub.mockClear();
  info = vi.spyOn(console, "info").mockImplementation(() => undefined);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
  skin.drop();
  info.mockRestore();
  vi.useRealTimers();
  localStorage.clear();
});

describe("the skin start-up", () => {
  it("wears the install's skin: its header with the shop's own controls, its footer and home sections, the band after it all", async () => {
    // The works' home page on: the skin's hero, kinds and reasons.
    const c = sampleCatalogue();
    resetShop(fakePort({ ...c, works: { ...c.works, homePage: true } }));
    await skin.boot(entry);
    expect(fetchStub).toHaveBeenCalledWith(`${BASE}skin.json`, expect.objectContaining({ integrity: "sha256-AAAA", credentials: "same-origin", redirect: "error" }));
    expect(skin.getState().skin?.config.key).toBe("local-fernlight-skin");
    expect(document.documentElement.getAttribute("data-kit-skin")).toBe("local-fernlight-skin");
    await mount();
    expect(kitSlots()).toEqual(["header", "home.hero", "home.kinds", "home.benefits", "footer"]);
    // Press draws none of them: the skin does.
    expect(document.querySelector(".mp-header, .mp-footer, .mp-intro, .mp-strip")).toBeNull();
    const header = document.querySelector('[data-kit-slot="header"]')!;
    expect([...header.querySelectorAll("[data-kit-host]")].map((h) => h.getAttribute("data-kit-host"))).toEqual(["nav", "basket", "theme"]);
    expect(header.querySelector('.kit-host[data-kit-host="nav"] nav.mp-nav-links')).not.toBeNull();
    // The kinds list is the catalogue's, each a link to its product; its price a figure in the shop's face.
    const cards = [...document.querySelectorAll<HTMLAnchorElement>('[data-kit-slot="home.kinds"] a')];
    expect(cards.length).toBe(useShop.getState().catalogue!.products.length);
    expect(cards[0]!.getAttribute("href")).toBe(`/product/${useShop.getState().catalogue!.products[0]!.code}`);
    // The legal band is the shop's own, after the skin's footer and outside it.
    const band = document.querySelector("[data-kit-band]")!;
    expect(band.closest("[data-kit-slot], [data-slot]")).toBeNull();
    expect(document.querySelector('[data-kit-slot="footer"]')!.compareDocumentPosition(band) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.querySelector("[data-kit-rules-main]")).toBeNull();
  });

  it("draws only the skin's header and footer on a rules screen, its main content marked and holding no slot", async () => {
    await skin.boot(entry);
    await mount();
    for (const view of ["basket", "product", "order", "terms", "withdraw", "samples", "signIn"] as const) {
      await act(async () => goView(view));
      await settle(2);
      expect(kitSlots(), view).toEqual(["header", "footer"]);
      expect(document.querySelector("main.mp-main > .mp-page[data-kit-rules-main]"), view).not.toBeNull();
      expect(rulesScreenProblems(document), view).toEqual([]);
      expect(contractButtonProblems(document), view).toEqual([]);
    }
    // A free screen again: the information pages are the skin's to dress.
    await act(async () => goView("findUs"));
    await settle(2);
    expect(document.querySelector("[data-kit-rules-main]")).toBeNull();
  });

  it("follows a skin's link with the shop's own router, at the shop's own address", async () => {
    await skin.boot(entry);
    await mount();
    const follow = [...document.querySelectorAll<HTMLAnchorElement>('[data-kit-slot="footer"] a')].find((a) => a.textContent === "Follow an order")!;
    expect(follow.getAttribute("href")).toBe("/order");
    await act(async () => follow.click());
    await settle();
    expect(useShop.getState().view).toBe("order");
    expect(window.location.pathname).toBe("/order");
  });

  it("draws Press with ?skin=off, and never asks for the skin", async () => {
    window.history.replaceState(null, "", "/?skin=off");
    await skin.boot(entry);
    expect(fetchStub).not.toHaveBeenCalled();
    await mount();
    expect(kitSlots()).toEqual([]);
    expect(document.querySelector(".mp-header")).not.toBeNull();
  });

  it("draws Press, and says why, for a package that no longer fits the shop's contract or an entry not well formed", async () => {
    served = fernlight((s) => {
      ((s["slots"] as Record<string, { c: unknown[] }>)["header"]!.c as unknown[]).push({ t: "text", text: "{brand.motto}" });
    });
    await skin.boot(entry);
    expect(skin.getState().skin).toBeNull();
    expect(info).toHaveBeenCalledWith("[skin] the app's own look: skin.json does not fit this shop", expect.anything());
    await skin.boot({ ...entry, base: "https://elsewhere.example/_skin/1/" });
    expect(info).toHaveBeenCalledWith("[skin] the app's own look: the skin entry is not well-formed", "");
    await mount();
    expect(kitSlots()).toEqual([]);
    expect(document.querySelector(".mp-header .mp-basket-button")).not.toBeNull();
    expect(document.documentElement.hasAttribute("data-kit-skin")).toBe(false);
  });

  it("drops a skin taken away when the tab is shown again, and Press is back", async () => {
    let next: unknown = entry;
    await skin.boot(entry, async () => next);
    await mount();
    expect(kitSlots()).toContain("header");
    next = null;
    // Shown again after five minutes: the config is asked again, and says the skin is gone.
    vi.setSystemTime(Date.now() + 6 * 60_000);
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await vi.advanceTimersByTimeAsync(10);
    });
    await settle(2);
    expect(skin.getState().skin).toBeNull();
    expect(kitSlots()).toEqual([]);
    expect(document.querySelector(".mp-header")).not.toBeNull();
    expect(document.documentElement.hasAttribute("data-kit-skin")).toBe(false);
  });
});

describe("the announcement under a works' own package", () => {
  const withLine = () => {
    const c = sampleCatalogue();
    resetShop(fakePort({ ...c, works: { ...c.works, look: { announcement_text: "Proofs by e-mail within the hour", announcement_link: "delivery", announcement_link_label: "Delivery times" } } }));
  };
  const line = () => document.querySelector('[role="region"][aria-label="Announcement"]');

  it("draws the shop's own line above a 1.0 package's header: the package knows no announcement", async () => {
    withLine();
    await skin.boot(entry);
    await mount();
    expect(kitSlots()[0]).toBe("header");
    expect(line()?.closest('[data-slot="announcement"]')).not.toBeNull();
    expect(line()!.compareDocumentPosition(document.querySelector('[data-kit-slot="header"]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const link = line()!.querySelector<HTMLAnchorElement>("a")!;
    expect([link.textContent, link.getAttribute("href")]).toEqual(["Delivery times", "/delivery"]);
  });

  it("draws a 1.2 package's own announcement on a free screen, and the shop's on a rules screen", async () => {
    withLine();
    served = fernlight((s) => {
      (s["of"] as Record<string, string>)["contract"] = "1.2";
      (s["slots"] as Record<string, unknown>)["announcement"] = { t: "stack", cls: "ann", c: [{ t: "text", cls: "line", text: "{text}" }, { t: "link", when: "link", to: "{link.to}", cls: "a", text: "{link.label}" }] };
    });
    await skin.boot({ ...entry, contract: "1.2" });
    expect(skin.getState().skin?.config.key).toBe("local-fernlight-skin");
    await mount();
    expect(kitSlots()).toEqual(["announcement", "header", "home.hero", "home.benefits", "footer"]);
    expect(document.querySelector('[data-kit-slot="announcement"]')!.textContent).toContain("Proofs by e-mail within the hour");
    // A rules screen: only the header and footer are the package's; the line is the shop's own.
    await act(async () => goView("basket"));
    await settle(2);
    expect(kitSlots()).toEqual(["header", "footer"]);
    expect(line()?.textContent).toContain("Proofs by e-mail within the hour");
    expect(rulesScreenProblems(document)).toEqual([]);
  });
});

describe("who boots a skin", () => {
  it("is the shop's own start alone: the demo and the works' side never do", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(path);
      }
    };
    walk(join(REPO, "src"));
    // A call, not a comment that names one.
    const booting = files.filter((file) => /^(?!\s*(?:\*|\/\/)).*\bskin\.boot\(/m.test(readFileSync(file, "utf8"))).map((file) => file.slice(REPO.length + 1));
    expect(booting).toEqual(["src/shop/boot.tsx"]);
  });
});
