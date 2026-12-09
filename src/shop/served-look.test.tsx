// @vitest-environment jsdom
/**
 * A SERVED LOOK (plan 86 K2): a preview or throwaway server names one of the
 * shop's built-in skins in the customer `surface-config.json` (`look`), and
 * the shop wears it for that page load instead of the works' choice:
 *
 *   - each of the shop's skin ids is read from the config and worn (the
 *     page's `data-skin`);
 *   - an unknown id, a non-string or "" is ignored: the works' choice stays;
 *   - nothing is stored: no write sent, nothing in local or session storage,
 *     and the next page load (nothing served) wears the choice again;
 *   - a preview tab's unsaved skin still wins over it; a preview that leaves
 *     the skin alone does not undo it.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { chosenSkin } from "./look.ts";
import { showPreview, stopPreview } from "./preview.tsx";
import { readShop } from "./served.ts";
import ShopApp from "./ShopApp.tsx";
import { servedLook, takeServedLook } from "./skins/index.ts";
import { SKIN_IDS, type SkinId } from "./skins/looks.ts";
import { resetShop } from "./store.ts";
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
}));
vi.mock("../../vendor/customiser/editor.css", () => ({}));
// The built-in skins' sheets: jsdom parses no CSS, and the skin the page wears is what is tested.
vi.mock("./skins/poster/poster.css", () => ({}));
vi.mock("./skins/editorial/editorial.css", () => ({}));
vi.mock("./skins/letterpress/letterpress.css", () => ({}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let port: FakePort;
/** The works' saved look columns, as the port holds them. */
let saved: Record<string, unknown>;
let root: Root | null = null;
let host: HTMLDivElement | null = null;

/** The customer config as a preview server serves it, with `look` as given. */
async function served(look: unknown) {
  const fetchImpl = (async (url: string) => {
    if (!String(url).endsWith("/apps/printing/customer/surface-config.json?pages=2")) return new Response(null, { status: 404 });
    return Response.json({ publishableKey: "adm_pub_shop", baseUrl: "https://works.example", look });
  }) as typeof fetch;
  const read = await readShop({ baked: {}, base: "/apps/printing/customer/", origin: "https://works.example", fetchImpl });
  if (read === null || read === "closed") throw new Error("no config read");
  return read;
}

async function settle(times = 4): Promise<void> {
  for (let i = 0; i < times; i += 1) await act(async () => void (await vi.advanceTimersByTimeAsync(300)));
}

/** The page loading as `bootShop` does it: the config's look taken, then the shop drawn over the works' choice. */
async function load(look: unknown, chosen: SkinId | null): Promise<void> {
  takeServedLook((await served(look)).look);
  const c = sampleCatalogue();
  saved = { skin: chosen };
  port = fakePort({ ...c, works: { ...c.works, look: saved } });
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

async function unload(): Promise<void> {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  host = null;
}

const worn = () => document.documentElement.dataset["skin"];

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.history.replaceState(null, "", "/");
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(async () => {
  await unload();
  stopPreview();
  takeServedLook(undefined);
  vi.useRealTimers();
  localStorage.clear();
  sessionStorage.clear();
  delete document.documentElement.dataset["skin"];
});

describe("the served config's look", () => {
  for (const id of SKIN_IDS) {
    it(`wears ${id} when the config names it, over the works' choice`, async () => {
      // The works chose another skin, so wearing the served one shows.
      const chosen: SkinId = id === "poster" ? "editorial" : "poster";
      expect((await served(id)).look).toBe(id);
      await load(id, chosen);
      expect(worn()).toBe(id);
    });
  }

  it("ignores an unknown id, a non-string and an empty string: the works' choice stays", async () => {
    for (const look of ["glitter", "Poster", 3, "", null, { id: "poster" }, ["poster"]]) {
      const read = await served(look);
      expect("look" in read, JSON.stringify(look)).toBe(false);
    }
    await load("glitter", "letterpress");
    expect(servedLook()).toBeNull();
    expect(worn()).toBe("letterpress");
  });

  it("stores nothing: no write, no storage, and the next load wears the choice again", async () => {
    await load("letterpress", "editorial");
    expect(worn()).toBe("letterpress");
    // The works' choice is untouched, and nothing the shop sent names the served look.
    expect(saved).toEqual({ skin: "editorial" });
    expect(JSON.stringify(port.calls)).not.toMatch(/letterpress/i);
    // Nothing the page kept for the tab or the browser names the served look.
    for (const store of [localStorage, sessionStorage]) {
      for (let i = 0; i < store.length; i += 1) {
        const key = store.key(i)!;
        expect(`${key}=${store.getItem(key)}`).not.toMatch(/letterpress/i);
      }
    }
    // The next page load: a config with no look leaves nothing behind, and the choice is worn.
    await unload();
    await load(undefined, "editorial");
    expect(servedLook()).toBeNull();
    expect(worn()).toBe("editorial");
  });

  it("stands in for the saved choice only: a preview tab's unsaved skin still wins", async () => {
    await load("editorial", "poster");
    expect(worn()).toBe("editorial");
    // A preview that changes something else leaves the served look on.
    await act(async () => showPreview({ announcement_text: "Preview line" }));
    await settle(2);
    expect(worn()).toBe("editorial");
    // The pane's unsaved skin wins over the served one.
    await act(async () => showPreview({ skin: "letterpress" }));
    await settle(2);
    expect(worn()).toBe("letterpress");
    // And the order, as the shop reads it: preview, then served, then saved.
    expect(chosenSkin({ skin: "poster" }, null)).toBe("editorial");
    expect(chosenSkin({ skin: null }, { settings: { skin: null }, state: "shown" })).toBe("press");
    takeServedLook(undefined);
    expect(chosenSkin({ skin: "poster" }, null)).toBe("poster");
  });
});
