// @vitest-environment jsdom
/**
 * WHAT THE SHOP TELLS ADMINIUM FOR THE VISITORS TAB (Adminium 0.3.98).
 *
 * The whole shop is mounted against a stand-in for Adminium and walked: each
 * screen it is shown is named once, by the manifest's customer route, never
 * again on a re-render; a product's page reads that product's one row (the
 * look Adminium counts); nothing is named before the shop is drawn or for the
 * gate. The door hands the name to the public client's `pageSeen` and reads
 * the product by its key. The visit banner is mounted once, "Visit counting"
 * sits in the legal band, and nothing is drawn where the server says nothing
 * is counted, or in the demo.
 */
import type { VisitChoiceClient, VisitChoiceRead, VisitWords } from "@adminiumjs/skin-kit/visits";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CUSTOMER_ROUTES } from "../manifest/build.ts";
import { COUNTED_PRODUCTS } from "../manifest/public.ts";
import { I18nProvider } from "../i18n/index.tsx";
import { AdminiumShop } from "./door.ts";
import { ShopError, type SurfaceGate } from "./port.ts";
import ShopApp from "./ShopApp.tsx";
import { goView, openProduct, resetShop, toast, useShop } from "./store.ts";
import { fakePort, sampleCatalogue, type FakePort } from "./testing.ts";
import { SCREENS, shownScreen } from "./visits.ts";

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

let port: FakePort;
let root: Root | null = null;
let host: HTMLDivElement | null = null;

async function settle(times = 4): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      if (vi.isFakeTimers()) await vi.advanceTimersByTimeAsync(300);
      else await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
}

async function mount(path = "/"): Promise<void> {
  window.history.replaceState(null, "", path);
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

const move = async (to: () => void): Promise<void> => {
  await act(async () => to());
  await settle();
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  localStorage.setItem("print-shop-locale", "en-US");
  sessionStorage.clear();
  window.scrollTo = () => {};
  port = fakePort();
  resetShop(port);
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  host = null;
  vi.useRealTimers();
  localStorage.clear();
});

describe("the screens' names", () => {
  it("are each a customer route the manifest declares, so Adminium counts them", () => {
    const named = Object.values(SCREENS).filter((name): name is string => name !== null);
    for (const name of named) expect(Object.keys(CUSTOMER_ROUTES), name).toContain(name);
    // Every screen but an address that names nothing has one.
    expect(Object.entries(SCREENS).filter(([, name]) => name === null).map(([view]) => view)).toEqual(["missing"]);
  });

  it("name nothing before the shop is drawn, nor for the gate in its place", () => {
    const at = { view: "basket" as const, gate: null, catalogue: null, legal: null, productCode: null };
    expect(shownScreen({ ...at, loading: "loading" })).toBeNull();
    expect(shownScreen({ ...at, loading: "failed" })).toBeNull();
    expect(shownScreen({ ...at, loading: "ok" })).toBe("basket");
    expect(shownScreen({ ...at, loading: "ok", gate: "sign-in" satisfies SurfaceGate })).toBeNull();
    // The legal pages stay open past the gate, and are named.
    expect(shownScreen({ ...at, view: "terms", loading: "ok", gate: "closed", catalogue: sampleCatalogue() })).toBe("terms");
  });
});

describe("walking the shop", () => {
  it("names each screen once as the customer moves, and nothing on a re-render", async () => {
    await mount();
    expect(port.screens).toEqual(["home"]);
    await move(() => goView("products"));
    await move(() => goView("findUs"));
    await move(() => goView("withdrawalInfo"));
    expect(port.screens).toEqual(["home", "products", "findUs", "withdrawal"]);
    // A toast re-renders the shop: no new screen.
    await move(() => toast("after.toast.proofFailed", undefined, "warn"));
    await move(() => goView("withdrawalInfo"));
    expect(port.screens).toEqual(["home", "products", "findUs", "withdrawal"]);
    expect(port.looks).toEqual([]);
  });

  it("reads a product's one row each time its page opens, and names the page again for another product", async () => {
    await mount();
    await move(() => openProduct("business-cards"));
    await move(() => openProduct("business-cards", "blank"));
    await move(() => openProduct("letterheads"));
    expect(port.screens).toEqual(["home", "product", "blank", "product"]);
    expect(port.looks).toEqual(["1", "2"]);
    // A code no product has: no look.
    await move(() => openProduct("no-such-product"));
    expect(port.looks).toEqual(["1", "2"]);
  });

  it("names the screen the address opens, once the shop is drawn", async () => {
    await mount("/product/pvc-banners");
    expect(port.screens).toEqual(["product"]);
    expect(port.looks).toEqual(["3"]);
  });

  it("names nothing for the gate a surface draws in the shop's place", async () => {
    let listener: ((gate: SurfaceGate) => void) | null = null;
    port.onSurfaceRefused = (l) => {
      listener = l;
    };
    port.catalogue = async () => {
      listener?.("sign-in");
      throw new ShopError({ code: "SURFACE_SIGN_IN_REQUIRED", status: 401, column: null, child: null, index: null, reason: null, changed: null, raw: null }, "refused");
    };
    await mount();
    expect(useShop.getState().gate).toBe("sign-in");
    expect(port.screens).toEqual([]);
  });

  it("sends nothing from a port that does not count (the demo)", async () => {
    delete (port as Partial<FakePort>).seen;
    delete (port as Partial<FakePort>).looked;
    await mount();
    await move(() => openProduct("business-cards"));
    expect(port.screens).toEqual([]);
    expect(port.looks).toEqual([]);
  });
});

describe("the door", () => {
  it("hands the screen's name to the public client, and reads a product by its key", async () => {
    const asked: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      asked.push(`${init?.method ?? "GET"} ${new URL(String(input)).pathname}`);
      return new Response(JSON.stringify({ data: { id: 7, name: "Business cards" } }), { status: 200, headers: { "content-type": "application/json" } });
    }) as typeof fetch;
    const shop = new AdminiumShop({ baseUrl: "https://shop.example.test", publishableKey: "adm_pub_shop" }, { fetch: fetchImpl, humanCheck: false });
    const pageSeen = vi.spyOn(shop.client, "pageSeen").mockImplementation(() => undefined);
    shop.seen("basket");
    expect(pageSeen).toHaveBeenCalledWith("basket");
    shop.looked(7);
    await vi.waitFor(() => expect(asked.filter((a) => a.includes("/records/"))).toEqual([expect.stringMatching(/^GET \/api\/v1\/public\/records\/[a-z_]*products\/7$/)]));
    expect(COUNTED_PRODUCTS).toBe("Products");
    // The banner's client is the shop's own, the same on every call: its store (and what it read) is the page's one.
    expect(shop.visits()).toBe(shop.client);
    expect(shop.visits()).toBe(shop.visits());
  });

  it("never throws when the read of a product fails", async () => {
    const shop = new AdminiumShop({ baseUrl: "https://shop.example.test", publishableKey: "adm_pub_shop" }, { fetch: (async () => { throw new TypeError("offline"); }) as typeof fetch, humanCheck: false });
    expect(() => shop.looked(7)).not.toThrow();
    await vi.advanceTimersByTimeAsync(50);
  });
});

/** The banner's words as the server would send them: each its own key, so a test can find it. */
function words(): VisitWords {
  const keys = ["title", "text", "acceptAll", "rejectAll", "choose", "save", "footerLink", "optOut", "deleteHistory", "lead", "withYes", "sheetTitle", "sheetText", "sheetFoot", "close", "panelText", "yes", "yesSince", "no", "panelHelp", "change", "noticeLine", "how", "sayNo", "saved", "optedOut", "deleted", "failed", "privacyNotice"] as const;
  const group = (name: string) => ({ name: `${name}.name`, text: `${name}.text`, doing: `${name}.doing` });
  return { ...(Object.fromEntries(keys.map((k) => [k, `w.${k}`])) as Omit<VisitWords, "groups">), groups: { measure: group("measure"), remember: group("remember"), link: group("link") } };
}

/** A public client's visit choice, answering every read with `read`; the languages it was asked in, kept. */
function visitClient(read: VisitChoiceRead): VisitChoiceClient & { languages: string[] } {
  const languages: string[] = [];
  return {
    languages,
    visitChoice: async (options) => {
      languages.push(options?.language ?? "");
      return read;
    },
    answerVisitChoice: async () => read,
    dontMeasureMyVisits: async () => read,
    deleteMyHistory: async () => true,
  };
}

/** The shop with its terms written and sold to consumers in the EU, so the legal band is drawn. */
function bandedPort(): FakePort {
  const catalogue = sampleCatalogue();
  const banded = fakePort({ ...catalogue, works: { ...catalogue.works, euOn: true, terms: "## Terms\n\nPrinted to your design." } });
  resetShop(banded);
  return banded;
}

describe("the visit banner", () => {
  const drawn = () => document.querySelectorAll("[data-kit-visits]").length;

  it("asks the server in the shop's language, and draws nothing where it says nothing is counted", async () => {
    port = bandedPort();
    const client = visitClient({ state: "not-counted", reason: "no-door" });
    Object.assign(port, { visits: () => client });
    await mount();
    await move(() => goView("terms"));
    expect(client.languages.length).toBeGreaterThan(0);
    expect(new Set(client.languages)).toEqual(new Set(["en-US"]));
    expect(drawn()).toBe(0);
    expect(document.querySelector(".lg-band")).not.toBeNull();
  });

  it("draws nothing when the read fails, nor in the demo, which has no client", async () => {
    // One client for the page, as the door holds it: the banner's store is the client's own.
    const failing = visitClient({ state: "failed" });
    Object.assign(port, { visits: () => failing });
    await mount();
    expect(drawn()).toBe(0);
    await act(async () => root?.unmount());
    root = null;
    host?.remove();
    resetShop(fakePort());
    await mount();
    expect(drawn()).toBe(0);
  });

  it("is mounted once, with \"Visit counting\" in the legal band, where the server asks the customer first", async () => {
    vi.useRealTimers();
    port = bandedPort();
    const client = visitClient({ state: "ok", ask: ["measure"], groups: ["measure"], said: {}, optOut: false, footer: true, notice: false, held: false, since: {}, words: words(), privacyNotice: null });
    Object.assign(port, { visits: () => client });
    await mount();
    await vi.waitFor(() => expect(document.querySelectorAll('[data-kit-visits="band"]')).toHaveLength(1), { timeout: 5000 });
    expect(document.body.textContent).toContain("w.acceptAll");
    // The legal band holds the link, so the banner draws no second one under the page.
    const links = document.querySelectorAll("[data-kit-visits-link]");
    expect(links).toHaveLength(1);
    expect(links[0]!.closest(".lg-band")).not.toBeNull();
    expect(links[0]!.textContent).toBe("w.footerLink");
  });
});
