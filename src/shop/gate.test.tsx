// @vitest-environment jsdom
/**
 * THE CUSTOMER SURFACE'S GATE (Adminium 0.3.83+, plan 84 F4):
 *
 *   - the config's `surface` is read as text only; a config that answers
 *     `503 SURFACE_CLOSED` is a closed shop, and any other failure is a shop
 *     not connected;
 *   - the door hears a refusal for the surface's own reason from any answer,
 *     and the shop draws the gate in place of the screen: closed, sign in,
 *     not invited; the legal pages and "Cancel a contract" open behind every
 *     gate, the sign-in link's page (`/c#…`) behind sign in and not invited;
 *   - behind the gate the nav, the basket and the footer's shop links are
 *     gone; the theme switch and the legal band stay;
 *   - a surface the owner switched off reads only the works' settings;
 *   - signing in at the gate (the code from the e-mail) reads the shop again
 *     with the gate lifted; "Sign in with another address" signs out;
 *   - a sign-in link or code for another surface goes to that surface's
 *     address (`<home>/c#<token>`, `<home>/c`), Adminium's answer only, never
 *     to an address that is no web address or the page it is already on;
 *   - a shop closed with nothing to read draws "This shop is closed" alone.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { continueSignIn, peekSignIn, resetAfter } from "./after.ts";
import { elsewhereOf, enterCode, leaveForHome, leaving, resetGate, sendLink, typeGate } from "./gate.ts";
import { listenForSurface } from "./listen.ts";
import { ShopError, type ShopSurface, type SurfaceGate, type Works } from "./port.ts";
import { ClosedAlone } from "./screens/SurfaceGate.tsx";
import { readShop, surfaceOf } from "./served.ts";
import ShopApp from "./ShopApp.tsx";
import { drawnView, OPEN_PAST_GATE, resetShop, surfaceRefused, useShop } from "./store.ts";
import { fakePort, sampleCatalogue, type FakePort } from "./testing.ts";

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

let root: Root | null = null;
let host: HTMLDivElement;
const went: string[] = [];

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  localStorage.setItem("print-shop-locale", "en-US");
  went.length = 0;
  vi.spyOn(leaving, "to").mockImplementation((url) => void went.push(url));
  resetGate();
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

async function settle(times = 4): Promise<void> {
  for (let i = 0; i < times; i += 1) await act(async () => void (await vi.advanceTimersByTimeAsync(300)));
}

const SURFACE: ShopSurface = { id: "trade", name: "Trade", audience: "signed-in", open: true, primary: "trade.example.com" };

/**
 * A door on a surface: the catalogue refused for `refuse` (the door's listener told first, as the real one is from
 * the answer itself), the works' settings open on every surface. `euOn`: the EU parts on, so "Cancel a contract" shows.
 */
function gatedPort(refuse: SurfaceGate | null, surface: ShopSurface | null = SURFACE, euOn = true): FakePort & { settingsReads: number } {
  const catalogue = sampleCatalogue();
  const works: Works = { ...catalogue.works, euOn, terms: "## Terms\n\nPrinted to your design.", privacy: "## Privacy\n\nWe keep your e-mail." };
  const port = fakePort({ ...catalogue, works }) as FakePort & { settingsReads: number };
  let listener: ((gate: SurfaceGate) => void) | null = null;
  port.settingsReads = 0;
  port.surface = () => surface;
  port.onSurfaceRefused = (l) => {
    listener = l;
  };
  const read = port.catalogue.bind(port);
  port.catalogue = async () => {
    if (refuse === null) return read();
    listener?.(refuse);
    throw new ShopError({ code: refuse === "sign-in" ? "SURFACE_SIGN_IN_REQUIRED" : refuse === "closed" ? "SURFACE_CLOSED" : "SURFACE_NOT_MEMBER", status: refuse === "sign-in" ? 401 : 403, column: null, child: null, index: null, reason: null, changed: null, raw: null }, "refused");
  };
  port.works = async () => {
    port.settingsReads += 1;
    return works;
  };
  return port;
}

async function mount(path: string, port: FakePort | null): Promise<void> {
  window.history.replaceState(null, "", path);
  resetShop(port);
  if (port !== null) resetAfter(port.after());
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
const h1 = () => main().querySelector("h1")?.textContent ?? null;
const header = () => document.querySelector('[data-slot="header"]')!;
const band = () => document.querySelector<HTMLElement>("[data-kit-band]");

describe("the surface the config names", () => {
  it("reads the surface as text only, and none it cannot read", () => {
    expect(surfaceOf({ id: "trade", name: " Trade ", audience: "group", open: false, primary: "trade.example.com" })).toEqual({ id: "trade", name: "Trade", audience: "group", open: false, primary: "trade.example.com" });
    expect(surfaceOf({ id: "main", name: null, audience: "open", open: true, primary: null })).toEqual({ id: "main", name: null, audience: "open", open: true, primary: null });
    for (const bad of [null, "main", { id: "Main", audience: "open", open: true }, { id: "main", audience: "everyone", open: true }, { id: "main", audience: "open", open: "yes" }]) expect(surfaceOf(bad), JSON.stringify(bad)).toBeNull();
  });

  it("is closed where the config answers 503 SURFACE_CLOSED, and not connected for any other failure", async () => {
    const answer = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;
    const opts = { baked: {}, base: "/apps/printing/customer/", origin: "https://works.example" };
    expect(await readShop({ ...opts, fetchImpl: answer(503, { error: { code: "SURFACE_CLOSED" } }) })).toBe("closed");
    expect(await readShop({ ...opts, fetchImpl: answer(503, { error: { code: "APP_DISABLED" } }) })).toBeNull();
    expect(await readShop({ ...opts, fetchImpl: answer(404, { error: { code: "SURFACE_CLOSED" } }) })).toBeNull();
    const served = await readShop({ ...opts, fetchImpl: answer(200, { publishableKey: "adm_pub_shop", surface: SURFACE, pages: { base: "/apps/printing/customer/_pages/", list: "/apps/printing/customer/_pages/index.json" } }) });
    expect(served !== null && served !== "closed" ? [served.surface, served.pages?.base] : null).toEqual([SURFACE, "/apps/printing/customer/_pages/"]);
  });

  it("hears a refusal for the surface's own reason from any answer, and hands the answer on untouched", async () => {
    const heard: SurfaceGate[] = [];
    const answers: Record<string, [number, unknown]> = {
      "/a": [401, { error: { code: "SURFACE_SIGN_IN_REQUIRED" } }],
      "/b": [403, { error: { code: "SURFACE_NOT_MEMBER" } }],
      "/c": [403, { error: { code: "SURFACE_CLOSED" } }],
      "/d": [403, { error: { code: "PUBLIC_FORBIDDEN" } }],
      "/e": [200, { error: { code: "SURFACE_CLOSED" } }],
      "/f": [401, "not json"],
    };
    const base = (async (url: RequestInfo | URL) => {
      const [status, body] = answers[String(url)]!;
      return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
    }) as typeof fetch;
    const listening = listenForSurface(base, (gate) => heard.push(gate));
    for (const url of Object.keys(answers)) {
      const res = await listening(url);
      expect(res.status).toBe(answers[url]![0]);
      if (url === "/a") expect(await res.json()).toEqual({ error: { code: "SURFACE_SIGN_IN_REQUIRED" } });
    }
    expect(heard).toEqual(["sign-in", "not-member", "closed"]);
  });
});

describe("what a gated shop draws", () => {
  it("draws the gate in place of every screen but the legal pages and Cancel a contract, and the sign-in link's page while one may sign in", () => {
    const s = { view: "products" as const, catalogue: sampleCatalogue(), legal: null };
    expect(drawnView({ ...s, gate: null })).toBe("products");
    for (const gate of ["closed", "sign-in", "not-member"] as const) {
      expect(drawnView({ ...s, gate })).toBe("gate");
      for (const view of ["legalNotice", "terms", "privacy", "withdrawalInfo", "withdraw"] as const) expect(drawnView({ ...s, gate, view })).toBe(view);
      expect(drawnView({ ...s, gate, view: "signIn" })).toBe(gate === "closed" ? "gate" : "signIn");
      // A shop that could read nothing at all: the gate alone.
      expect(drawnView({ view: "terms", gate, catalogue: null, legal: null })).toBe("gate");
    }
    expect(OPEN_PAST_GATE.closed).not.toContain("signIn");
  });

  it("keeps a closed surface closed whatever is heard after it", () => {
    resetShop(null);
    surfaceRefused("closed");
    surfaceRefused("sign-in");
    expect(useShop.getState().gate).toBe("closed");
  });

  it("reads only the works' settings on a surface the owner switched off: closed, the legal band and its pages open, no nav or basket", async () => {
    const port = gatedPort(null, { ...SURFACE, open: false });
    let catalogueReads = 0;
    const read = port.catalogue;
    port.catalogue = async () => {
      catalogueReads += 1;
      return read();
    };
    await mount("/products", port);
    expect(catalogueReads).toBe(0);
    expect(port.settingsReads).toBe(1);
    expect(h1()).toBe("This shop is closed");
    expect(main().textContent).toContain("Trade");
    expect(header().querySelector(".mp-nav-links")).toBeNull();
    expect(header().querySelector(".mp-basket-button")).toBeNull();
    // The theme switch stays, and the footer keeps only its legal links: no "before you order", no "your orders".
    expect(header().querySelector(".mp-icon-button")).not.toBeNull();
    expect(document.querySelector("#mp-footer-before, #mp-footer-orders")).toBeNull();
    expect(band()?.textContent).toContain("Terms of sale");
    expect(band()?.textContent).toContain("Cancel a contract");
    await act(async () => [...band()!.querySelectorAll("button")].find((b) => b.textContent === "Terms of sale")!.click());
    await settle(2);
    expect(h1()).toBe("Terms of sale");
    await act(async () => band()!.querySelector<HTMLButtonElement>("[data-band-cancel]")!.click());
    await settle(2);
    expect(window.location.pathname).toBe("/withdraw");
    expect(main().querySelector("[data-surface-gate]")).toBeNull();
  });

  it("asks a signed-out visitor to sign in, and reads the shop again once the code from the e-mail is typed", async () => {
    const port = gatedPort("sign-in");
    await mount("/basket", port);
    expect(h1()).toBe("Sign in to open this shop");
    expect(main().textContent).toContain("open to customers who sign in");
    typeGate({ email: "hello@harbourbakery.example" });
    expect(await sendLink()).toBe("sent");
    await settle(1);
    expect(h1()).toBe("Check your e-mail");
    // A wrong code says so and opens nothing.
    typeGate({ code: "000000" });
    expect(await enterCode()).toBe("fix");
    // The right one: the shop read again, as the customer, its gate lifted.
    let refuse = true;
    const read = port.catalogue;
    port.catalogue = async () => (refuse ? read() : sampleCatalogue());
    refuse = false;
    typeGate({ code: "123456" });
    await act(async () => void (await enterCode()));
    await settle();
    expect(useShop.getState().gate).toBeNull();
    expect(main().querySelector("[data-surface-gate]")).toBeNull();
    expect(header().querySelector(".mp-basket-button")).not.toBeNull();
  });

  it("tells a signed-in customer not on the list to ask the works, and signs them out to try another address", async () => {
    const port = gatedPort("not-member");
    await mount("/products", port);
    expect(h1()).toBe("This shop is for invited customers");
    expect(main().querySelector<HTMLAnchorElement>('a[href^="mailto:"]')?.getAttribute("href")).toBe(`mailto:${sampleCatalogue().works.email}`);
    await act(async () => [...main().querySelectorAll("button")].find((b) => b.textContent === "Sign in with another address")!.click());
    await settle();
    expect(port.afterPort.calls.map((c) => c.call)).toContain("signOut");
    expect(h1()).toBe("Sign in to open this shop");
  });

  it("opens the sign-in link's page (/c#…) behind the sign-in gate, and the shop as the customer after Continue", async () => {
    const port = gatedPort("sign-in");
    await mount("/c#SIGNIN0000000000", port);
    expect(main().querySelector("#ma-signin-title")).not.toBeNull();
    await act(async () => void (await peekSignIn("SIGNIN0000000000")));
    const read = port.catalogue;
    port.catalogue = async () => (useShop.getState().gate === null ? sampleCatalogue() : read());
    await act(async () => void (await continueSignIn()));
    await settle();
    expect(useShop.getState().gate).toBeNull();
    expect(useShop.getState().view).toBe("home");
  });

  it("draws a closed shop alone where Adminium closed it with nothing to read", async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () => {
      root!.render(
        <I18nProvider>
          <ClosedAlone />
        </I18nProvider>,
      );
    });
    expect(host.querySelector("h1")?.textContent).toBe("This shop is closed");
    expect(host.querySelector("header, footer, [data-kit-band], nav")).toBeNull();
  });
});

describe("a sign-in link for another surface", () => {
  const here = { origin: "https://works.example", pathname: "/apps/printing/customer/c" };

  it("goes to that surface's address, as Adminium answered it, with the same link", () => {
    expect(leaveForHome("https://trade.example.com", "c#TOKEN123456", here)).toBe(true);
    expect(leaveForHome("https://works.example/apps/printing/trade/customer", "c", here)).toBe(true);
    expect(went).toEqual(["https://trade.example.com/c#TOKEN123456", "https://works.example/apps/printing/trade/customer/c"]);
  });

  it("stays for an address that is no web address, carries a password, or is the page it is on", () => {
    for (const home of [null, "", "javascript:alert(1)", "data:text/html,x", "https://user:pw@trade.example.com", "not a url", "https://works.example/apps/printing/customer"]) expect(leaveForHome(home, "c", here), String(home)).toBe(false);
    expect(went).toEqual([]);
  });

  it("reads the address from the client's refusal, through the shop's or as the client threw it", () => {
    const raw = { code: "SURFACE_ELSEWHERE", elsewhere: { surface: "trade", home: "https://trade.example.com" } };
    expect(elsewhereOf(raw)).toBe("https://trade.example.com");
    expect(elsewhereOf(new ShopError({ code: "SURFACE_ELSEWHERE", status: 409, column: null, child: null, index: null, reason: null, changed: null, raw }, "x"))).toBe("https://trade.example.com");
    expect(elsewhereOf(new Error("offline"))).toBeNull();
    expect(elsewhereOf({ elsewhere: null })).toBeNull();
  });

  it("sends Continue on a link for another surface to that surface, the link spent nowhere", async () => {
    const port = gatedPort(null, null);
    const raw = { code: "SURFACE_ELSEWHERE", elsewhere: { surface: "trade", home: "https://trade.example.com" } };
    port.afterPort.openSignInLink = async () => {
      throw new ShopError({ code: "SURFACE_ELSEWHERE", status: 409, column: null, child: null, index: null, reason: null, changed: null, raw }, "elsewhere");
    };
    await mount("/c#SIGNIN0000000000", port);
    await act(async () => void (await peekSignIn("SIGNIN0000000000")));
    await act(async () => void (await continueSignIn()));
    expect(went).toEqual(["https://trade.example.com/c#SIGNIN0000000000"]);
  });
});
