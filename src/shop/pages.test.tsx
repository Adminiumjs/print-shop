// @vitest-environment jsdom
/**
 * THE WORKS' PAGES AT `/pages/<address>` (Landing pages add-on, kit 1.1):
 *
 *   - the config's `pages` is taken only as two paths on this site; the door
 *     reads the list and a page beside the shop, with the shop's own cookies,
 *     never stored; a page that isn't the kit's served document is none;
 *   - a live page draws inside the shop's header and footer, its title in
 *     the tab; a draft, a page switched off and an address nobody made are
 *     the shop's own 404, at the same address;
 *   - the nav names every live page after the shop's places (current on its
 *     own page) and the footer's "before you order" links start with them;
 *   - with no Landing pages add-on (no `pages` in the config) nothing moves:
 *     no page in the nav or footer, and `/pages/x` is the 404;
 *   - a worn skin package's own page shows only where no Landing page has
 *     that address.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { AdminiumShop, servedPage } from "./door.ts";
import type { PageEntry, ServedPage, ShopPages } from "./port.ts";
import { pagesOf } from "./served.ts";
import ShopApp from "./ShopApp.tsx";
import { ownerPages } from "./skin/pages.ts";
import { resetShop } from "./store.ts";
import { fakePort } from "./testing.ts";

vi.mock("../../vendor/customiser/index.js", () => ({
  CustomiserEditor: () => null,
  WaysIn: () => null,
  designRefusal: () => null,
  heldDesign: () => null,
  hasSavedDesigns: (held: readonly unknown[]) => held.length > 0,
  openSavedLink: async () => "unknown",
  readDesigns: async () => [],
  YourDesigns: () => null,
  REFS: { designs: "printing_designs" },
  customiserApi: () => ({}),
}));
vi.mock("../../vendor/customiser/editor.css", () => ({}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const STORY: ServedPage = {
  v: 1,
  title: "Our story",
  description: "How the press began.",
  language: "en-US",
  blocks: [
    { id: "hero", kind: "hero", heading: "Our story", text: "A print works on the market square." },
    { id: "more", kind: "text", text: "It started with one press." },
  ],
};

/** The works' pages as a door hands them: "our-story" live, "visiting" a draft (the same 404 as an address nobody made). */
function pages(list: PageEntry[] = [{ address: "our-story", title: "Our story", language: "en-US" }]): ShopPages {
  return { list: async () => list, page: async (address) => (address === "our-story" ? structuredClone(STORY) : null) };
}

let root: Root | null = null;
let host: HTMLDivElement;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  localStorage.setItem("print-shop-locale", "en-US");
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
  vi.useRealTimers();
  localStorage.clear();
  document.title = "";
});

async function settle(times = 4): Promise<void> {
  for (let i = 0; i < times; i += 1) await act(async () => void (await vi.advanceTimersByTimeAsync(300)));
}

async function mount(path: string, shopPages: ShopPages | null): Promise<void> {
  window.history.replaceState(null, "", path);
  const port = fakePort();
  if (shopPages !== null) port.pages = () => shopPages;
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

const main = () => document.querySelector("main.mp-main")!;
const navButtons = () => [...document.querySelectorAll<HTMLButtonElement>(".mp-nav-links button")];
const footerBefore = () => [...document.querySelectorAll<HTMLButtonElement>("#mp-footer-before ~ button")].map((b) => b.textContent);

describe("where the shop reads its pages", () => {
  it("takes the config's pages only as two paths on this site", () => {
    expect(pagesOf({ base: "/apps/printing/customer/_pages/", list: "/apps/printing/customer/_pages/index.json" })).toEqual({ base: "/apps/printing/customer/_pages/", list: "/apps/printing/customer/_pages/index.json" });
    for (const bad of [null, "x", [], { base: "https://evil.example/", list: "/x" }, { base: "//evil.example/", list: "/x" }, { base: "/a", list: "/a/index.json" }, { base: "/a/", list: 7 }]) expect(pagesOf(bad), JSON.stringify(bad)).toBeNull();
  });

  it("reads the list and a page beside the shop with its own cookies, never kept, and takes only the kit's document", async () => {
    const asked: [string, RequestInit | undefined][] = [];
    const fetchImpl = (async (url: RequestInfo | URL, init?: RequestInit) => {
      asked.push([String(url), init]);
      if (String(url).endsWith("index.json")) return new Response(JSON.stringify({ pages: [{ address: "our-story", title: "Our story", language: "en" }, { address: "Bad Address", title: "x" }, { address: "no-title", title: " " }] }), { status: 200 });
      if (String(url).endsWith("/our-story")) return new Response(JSON.stringify(STORY), { status: 200 });
      return new Response(JSON.stringify({ error: { code: "NOT_FOUND" } }), { status: 404 });
    }) as typeof fetch;
    const door = new AdminiumShop({ baseUrl: "https://shop.example", publishableKey: "pk_test", pages: { base: "/apps/printing/customer/_pages/", list: "/apps/printing/customer/_pages/index.json" } }, { fetch: fetchImpl });
    const read = door.pages()!;
    expect(await read.list()).toEqual([{ address: "our-story", title: "Our story", language: "en" }]);
    expect(await read.page("our-story")).toEqual(STORY);
    expect(await read.page("visiting")).toBeNull();
    // An address the slug rule refuses is never asked for.
    expect(await read.page("../x")).toBeNull();
    expect(asked.map(([url]) => url)).toEqual(["/apps/printing/customer/_pages/index.json", "/apps/printing/customer/_pages/our-story", "/apps/printing/customer/_pages/visiting"]);
    for (const [, init] of asked) expect([init?.credentials, init?.cache]).toEqual(["same-origin", "no-store"]);
    // No `pages` in the config (no Landing pages add-on): none.
    expect(new AdminiumShop({ baseUrl: "https://shop.example", publishableKey: "pk_test" }, { fetch: fetchImpl }).pages()).toBeNull();
    expect(servedPage({ ...STORY, v: 2 })).toBeNull();
    expect(servedPage({ title: "x", blocks: [] })).toBeNull();
  });

  it("names the Landing pages first, then the skin's own at any other address", () => {
    const landing = [{ address: "our-story", title: "Our story", language: "en" }];
    expect(ownerPages(landing, [{ address: "our-story", title: "Skin's story" }, { address: "visiting", title: "Visiting" }])).toEqual([
      { address: "our-story", title: "Our story" },
      { address: "visiting", title: "Visiting" },
    ]);
  });
});

describe("a page inside the shop", () => {
  it("draws a live page inside the header and footer, its title in the tab", async () => {
    await mount("/pages/our-story", pages());
    expect(main().querySelector("h1")?.textContent).toBe("Our story");
    expect(main().textContent).toContain("It started with one press.");
    expect(document.querySelector('[data-slot="header"]')).not.toBeNull();
    expect(document.querySelector('[data-slot="footer"]')).not.toBeNull();
    expect(document.title).toBe("Our story");
    expect(window.location.pathname).toBe("/pages/our-story");
  });

  it("answers a draft, a page switched off and an address nobody made with the shop's own 404, at that address", async () => {
    for (const address of ["visiting", "never-made"]) {
      await mount(`/pages/${address}`, pages());
      expect(main().querySelector("#mp-404-title")).not.toBeNull();
      expect(window.location.pathname).toBe(`/pages/${address}`);
      act(() => root?.unmount());
      host.remove();
    }
    await mount("/pages/Not_An_Address", pages());
    expect(main().querySelector("#mp-404-title")).not.toBeNull();
  });

  it("names every live page in the nav, current on its own page, and first in the footer's 'before you order'", async () => {
    await mount("/pages/our-story", pages());
    const page = navButtons().find((b) => b.textContent === "Our story")!;
    expect(page.getAttribute("aria-current")).toBe("page");
    expect(navButtons().findIndex((b) => b.textContent === "Our story")).toBe(navButtons().length - 1);
    expect(footerBefore()[0]).toBe("Our story");
    // Followed by the shop's own router, from another screen.
    await act(async () => navButtons()[0]!.click());
    await settle(2);
    expect(page.isConnected ? page.getAttribute("aria-current") : null).toBeNull();
    await act(async () => navButtons().find((b) => b.textContent === "Our story")!.click());
    await settle(2);
    expect(window.location.pathname).toBe("/pages/our-story");
    expect(main().querySelector("h1")?.textContent).toBe("Our story");
  });

  it("moves nothing without the Landing pages add-on: no page named, and /pages/x is the 404", async () => {
    await mount("/pages/our-story", null);
    expect(main().querySelector("#mp-404-title")).not.toBeNull();
    expect(navButtons().map((b) => b.textContent)).not.toContain("Our story");
    expect(footerBefore()).toHaveLength(3);
    expect(footerBefore()).not.toContain("Our story");
  });
});
