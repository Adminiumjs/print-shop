// @vitest-environment jsdom
/**
 * THE WORKS' PAGES AT `/pages/<address>` (Landing pages add-on, kit 1.1):
 *
 *   - the config is asked for the pages in the site format (`?pages=2`), and
 *     its `pages` is taken only as two paths on this site (the list's may
 *     name that format, `?v=2`); the door reads the list and a page (`?v=2`)
 *     beside the shop, with the shop's own cookies, never stored; a page is
 *     the site format, or version 1 from a server that still sends it, and
 *     anything else is none;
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
import { readShopPage } from "@adminiumjs/skin-kit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { demoPage } from "../demo/pages.ts";

import { I18nProvider } from "../i18n/index.tsx";
import { AdminiumShop, servedPage } from "./door.ts";
import type { PageEntry, ServedPage, ShopPages } from "./port.ts";
import { pagesOf, readShop } from "./served.ts";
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

/** "Our story" as a server with sites serves it: a one-page site document (the site format, `?v=2`). */
const STORY: ServedPage = {
  v: 2,
  rev: 0,
  defaultLanguage: "en-US",
  languages: ["en-US"],
  pages: [
    {
      id: "page",
      title: "page.title",
      description: "page.description",
      sections: [
        {
          id: "hero",
          kind: "section",
          children: [
            { id: "hero-1", kind: "text", as: "heading", level: 1, text: "hero.heading" },
            { id: "hero-2", kind: "text", as: "paragraph", text: "hero.text" },
          ],
        },
        { id: "more", kind: "section", children: [{ id: "more-1", kind: "text", as: "paragraph", text: "more.text" }] },
        { id: "on", kind: "section", children: [{ id: "on-1", kind: "button", label: "on.label", link: { kind: "page", page: "visiting" } }] },
      ],
    },
  ],
  words: {
    "en-US": {
      "page.title": "Our story",
      "page.description": "How the press began.",
      "hero.heading": "Our story",
      "hero.text": "A print works on the market square.",
      "more.text": "It started with one press.",
      "on.label": "Visiting",
    },
  },
};

/** The same page as a server without sites (or an Adminium before 0.3.96) serves it: version 1. */
const STORY_V1: ServedPage = {
  v: 1,
  title: "Our story",
  description: "How the press began.",
  language: "en-US",
  blocks: [
    { id: "hero", kind: "hero", heading: "Our story", text: "A print works on the market square." },
    { id: "more", kind: "text", text: "It started with one press." },
    { id: "on", kind: "button", label: "Visiting", link: { kind: "page", key: "visiting" } },
  ],
};

/** The works' pages as a door hands them: "our-story" live, "visiting" a draft (the same 404 as an address nobody made). */
function pages(list: PageEntry[] = [{ address: "our-story", title: "Our story", language: "en-US" }], story: ServedPage = STORY): ShopPages {
  return { list: async () => list, page: async (address) => (address === "our-story" ? structuredClone(story) : null) };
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
  it("takes the config's pages only as two paths on this site, the list's naming the site format or not", () => {
    expect(pagesOf({ base: "/apps/printing/customer/_pages/", list: "/apps/printing/customer/_pages/index.json?v=2" })).toEqual({ base: "/apps/printing/customer/_pages/", list: "/apps/printing/customer/_pages/index.json?v=2" });
    // A server without sites names the list as it always did.
    expect(pagesOf({ base: "/apps/printing/customer/_pages/", list: "/apps/printing/customer/_pages/index.json" })).toEqual({ base: "/apps/printing/customer/_pages/", list: "/apps/printing/customer/_pages/index.json" });
    for (const bad of [null, "x", [], { base: "https://evil.example/", list: "/x" }, { base: "//evil.example/", list: "/x" }, { base: "/a", list: "/a/index.json" }, { base: "/a/", list: 7 }, { base: "/a/", list: "/x?v=3" }, { base: "/a/?v=2", list: "/x" }]) expect(pagesOf(bad), JSON.stringify(bad)).toBeNull();
  });

  it("asks the config for the pages in the site format", async () => {
    const asked: string[] = [];
    const fetchImpl = (async (url: RequestInfo | URL) => {
      asked.push(String(url));
      return new Response(JSON.stringify({ publishableKey: "adm_pub_shop", pages: { base: "/apps/printing/customer/_pages/", list: "/apps/printing/customer/_pages/index.json?v=2" } }), { status: 200 });
    }) as typeof fetch;
    const served = await readShop({ hosted: true, base: "/apps/printing/customer/", baked: {}, fetchImpl });
    expect(served !== null && served !== "closed" ? served.pages : null).toEqual({ base: "/apps/printing/customer/_pages/", list: "/apps/printing/customer/_pages/index.json?v=2" });
    expect(asked).toEqual(["/apps/printing/customer/surface-config.json?pages=2"]);
  });

  it("reads the list and a page (`?v=2`) beside the shop with its own cookies, never kept, in either format", async () => {
    const asked: [string, RequestInit | undefined][] = [];
    const fetchImpl = (async (url: RequestInfo | URL, init?: RequestInit) => {
      asked.push([String(url), init]);
      if (String(url).endsWith("index.json?v=2")) return new Response(JSON.stringify({ pages: [{ address: "our-story", title: "Our story", language: "en" }, { address: "Bad Address", title: "x" }, { address: "no-title", title: " " }] }), { status: 200 });
      if (String(url).endsWith("/our-story?v=2")) return new Response(JSON.stringify(STORY), { status: 200 });
      if (String(url).endsWith("/as-before?v=2")) return new Response(JSON.stringify(STORY_V1), { status: 200 });
      if (String(url).endsWith("/old-shape?v=2")) return new Response(JSON.stringify({ address: "old-shape", title: "Old", description: "x", blocks: [] }), { status: 200 });
      return new Response(JSON.stringify({ error: { code: "NOT_FOUND" } }), { status: 404 });
    }) as typeof fetch;
    const door = new AdminiumShop({ baseUrl: "https://shop.example", publishableKey: "pk_test", pages: { base: "/apps/printing/customer/_pages/", list: "/apps/printing/customer/_pages/index.json?v=2" } }, { fetch: fetchImpl });
    const read = door.pages()!;
    expect(await read.list()).toEqual([{ address: "our-story", title: "Our story", language: "en" }]);
    expect(await read.page("our-story")).toEqual(STORY);
    expect(await read.page("as-before")).toEqual(STORY_V1);
    expect(await read.page("visiting")).toBeNull();
    expect(await read.page("old-shape")).toBeNull();
    // An address the slug rule refuses is never asked for.
    expect(await read.page("../x")).toBeNull();
    expect(asked.map(([url]) => url)).toEqual([
      "/apps/printing/customer/_pages/index.json?v=2",
      "/apps/printing/customer/_pages/our-story?v=2",
      "/apps/printing/customer/_pages/as-before?v=2",
      "/apps/printing/customer/_pages/visiting?v=2",
      "/apps/printing/customer/_pages/old-shape?v=2",
    ]);
    for (const [, init] of asked) expect([init?.credentials, init?.cache]).toEqual(["same-origin", "no-store"]);
    // No `pages` in the config (no Landing pages add-on): none.
    expect(new AdminiumShop({ baseUrl: "https://shop.example", publishableKey: "pk_test" }, { fetch: fetchImpl }).pages()).toBeNull();
  });

  it("takes a served page as a one-page site document or the kit's version 1 document, and nothing else", () => {
    expect(servedPage(STORY)).toBe(STORY);
    expect(servedPage(STORY_V1)).toBe(STORY_V1);
    const site = STORY as unknown as Record<string, unknown>;
    for (const bad of [{ ...site, v: 3 }, { ...site, pages: [] }, { ...site, pages: [{}, {}] }, { ...site, words: [] }, { ...site, words: null }, { ...site, defaultLanguage: 1 }, { ...site, languages: "en-US" }]) expect(servedPage(bad), JSON.stringify(bad)).toBeNull();
    for (const bad of [{ ...STORY_V1, v: 2 }, { ...STORY_V1, blocks: "x" }, { ...STORY_V1, language: 3 }, { title: "x", blocks: [] }, null, []]) expect(servedPage(bad), JSON.stringify(bad)).toBeNull();
  });

  it("has a test page and a demo page the kit reads as served site-format pages", () => {
    for (const page of [STORY, demoPage("our-story")]) expect(readShopPage(page, { kind: "served" })).toMatchObject({ ok: true, format: 2 });
    expect(readShopPage(STORY_V1, { kind: "served" })).toMatchObject({ ok: true, format: 1 });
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
    expect(main().querySelector(".kit-page")?.getAttribute("data-format")).toBe("2");
    expect(main().querySelector("h1")?.textContent).toBe("Our story");
    expect(main().textContent).toContain("It started with one press.");
    expect(main().querySelector('a[href="/pages/visiting"]')?.textContent).toBe("Visiting");
    expect(document.querySelector('[data-slot="header"]')).not.toBeNull();
    expect(document.querySelector('[data-slot="footer"]')).not.toBeNull();
    expect(document.title).toBe("Our story");
    expect(window.location.pathname).toBe("/pages/our-story");
  });

  it("draws a version 1 page as before, from a server that still sends one", async () => {
    await mount("/pages/our-story", pages(undefined, STORY_V1));
    expect(main().querySelector(".kit-page")?.getAttribute("data-format")).toBe("1");
    expect(main().querySelector("h1")?.textContent).toBe("Our story");
    expect(main().textContent).toContain("It started with one press.");
    expect(main().querySelector('a[href="/pages/visiting"]')?.textContent).toBe("Visiting");
    expect(document.title).toBe("Our story");
  });

  it("is the shop's own 404 for a page the kit refuses, in either format", async () => {
    const site = STORY as Extract<ServedPage, { v: 2 }>;
    const withForm = { ...site, pages: [{ id: "page", title: "page.title", sections: [{ id: "f", kind: "section", children: [{ id: "f-1", kind: "form", addOn: "forms", form: "contact" }] }] }] };
    await mount("/pages/our-story", pages(undefined, withForm));
    expect(main().querySelector("#mp-404-title")).not.toBeNull();
    act(() => root?.unmount());
    host.remove();
    await mount("/pages/our-story", pages(undefined, { ...(STORY_V1 as Extract<ServedPage, { v: 1 }>), blocks: [{ id: "x", kind: "form" }] }));
    expect(main().querySelector("#mp-404-title")).not.toBeNull();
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
