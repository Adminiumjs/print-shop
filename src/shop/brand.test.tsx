// @vitest-environment jsdom
/**
 * THE WORKS' OWN LOOK, FROM ITS SETTINGS ROW.
 *
 * An owner reskins the shop on the dashboard: a logo, a tagline, an accent
 * colour (and its dark-theme pair). Held here: what the settings row becomes
 * in the catalogue; that any accent typed comes out AA in both themes by the
 * skin kit's own hold, and a colour that already reads is kept; that nothing
 * typed but a colour reaches the page's CSS; and that the header and footer
 * show the logo and the tagline, falling back to the press mark and the
 * shop's own line.
 */
import { contrast, mix } from "@adminiumjs/skin-kit";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { applyBrand, brandCss, heldAccent, PRESS_LOOK } from "./brand.ts";
import { catalogueFrom } from "./door.ts";
import type { Catalogue, Works } from "./port.ts";
import ShopApp from "./ShopApp.tsx";
import { resetShop } from "./store.ts";
import { fakePort, sampleCatalogue } from "./testing.ts";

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

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const GROUNDS = ["--bg", "--surface", "--surface-2", "--surface-3"] as const;

/** Every place the accent is drawn in a theme reads at 4.5:1: its words on it, it on each ground and on its tint. */
function reads(accent: string, theme: "light" | "dark"): boolean {
  const t = PRESS_LOOK.tokens[theme];
  const soft = theme === "light" ? 10 : 20;
  const deepest = t["--surface-3"]!;
  return (
    contrast(t["--accent-fg"]!, accent) >= 4.5 &&
    GROUNDS.every((g) => contrast(accent, t[g]!) >= 4.5) &&
    contrast(accent, mix(accent, deepest, soft)) >= 4.5
  );
}

describe("the settings row", () => {
  it("becomes the works' logo, tagline and accent pair; empty, the shop keeps its own", () => {
    const rows = { products: [], options: [], materials: [], sizes: [], finishes: [], breaks: [], packaging: [], bands: [], rules: [] };
    const logo = (row: Record<string, unknown>) => `https://shop.example/pictures/settings/${String(row["id"])}/logo`;
    const own = catalogueFrom({ ...rows, settings: [{ id: 1, works_name: "Quayside Print", logo: "f1", tagline: "Since Tuesday", accent: "#0055ff", accent_dark: "" }] }, () => null, logo).works;
    expect([own.logo, own.tagline, own.accent, own.accentDark]).toEqual(["https://shop.example/pictures/settings/1/logo", "Since Tuesday", "#0055ff", null]);
    const none = catalogueFrom({ ...rows, settings: [{ id: 1, works_name: "Quayside Print" }] }, () => null, logo).works;
    expect([none.logo, none.tagline, none.accent, none.accentDark]).toEqual([null, null, null, null]);
  });
});

describe("the accent pair", () => {
  it("is held to AA in both themes, whatever is typed", () => {
    for (const typed of ["#ffcc00", "#00ff00", "#ff69b4", "#ffffff", "#000000", "#0055ff", "#7a7a7a"]) {
      const pair = heldAccent({ accent: typed, accentDark: null })!;
      expect(reads(pair.light, "light"), `${typed} light → ${pair.light}`).toBe(true);
      expect(reads(pair.dark, "dark"), `${typed} dark → ${pair.dark}`).toBe(true);
    }
  });

  it("keeps a colour that already reads, and the owner's own dark one where it reads", () => {
    expect(heldAccent({ accent: "#0b4f8a", accentDark: "#9fc6ff" })).toEqual({ light: "#0b4f8a", dark: "#9fc6ff" });
  });

  it("keeps the shop's own where nothing, or no colour, is typed", () => {
    expect(heldAccent({ accent: null, accentDark: null })).toBeNull();
    expect(heldAccent({ accent: "red; } body { display: none", accentDark: null })).toBeNull();
    expect(brandCss(null)).toBeNull();
  });

  it("writes only the two held colours, never what was typed", () => {
    const css = brandCss({ accent: "#ffcc00", accentDark: "url(https://x.example)" })!;
    expect(css).toMatch(/^:root:root \{ --accent-light: #[0-9a-f]{6}; --accent-dark: #[0-9a-f]{6}; \}$/);
    expect(css).not.toContain("url(");
  });

  it("puts the rule on the page and takes it away again", () => {
    const take = applyBrand({ accent: "#0b4f8a", accentDark: null });
    expect(document.head.querySelector('style[data-brand="works"]')!.textContent).toContain("--accent-light: #0b4f8a");
    take();
    expect(document.head.querySelector('style[data-brand="works"]')).toBeNull();
  });
});

describe("the header and the footer", () => {
  let root: Root | null = null;
  let host: HTMLDivElement;

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    window.history.replaceState(null, "", "/");
  });
  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    host.remove();
    vi.useRealTimers();
    localStorage.clear();
    for (const style of document.head.querySelectorAll('style[data-brand="works"]')) style.remove();
  });

  async function mount(more: Partial<Works>): Promise<void> {
    const c: Catalogue = sampleCatalogue();
    resetShop(fakePort({ ...c, works: { ...c.works, ...more } }));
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
    for (let i = 0; i < 4; i += 1) await act(async () => void (await vi.advanceTimersByTimeAsync(300)));
  }

  it("draws the works' logo, named once, and its own tagline; and its held accent on the page", async () => {
    await mount({ logo: "https://shop.example/logo.png", tagline: "Printers since Tuesday", accent: "#ffcc00" });
    const header = document.querySelector('[data-slot="header"]')!;
    const img = header.querySelector<HTMLImageElement>(".mp-brand-logo")!;
    expect(img.getAttribute("src")).toBe("https://shop.example/logo.png");
    // The name beside it says who it is.
    expect(img.getAttribute("alt")).toBe("");
    expect(header.querySelector(".mp-brand-tag")!.textContent).toBe("Printers since Tuesday");
    expect(document.querySelector('[data-slot="footer"] .mp-brand-logo')).not.toBeNull();
    expect(document.head.querySelector('style[data-brand="works"]')!.textContent).toMatch(/--accent-light: #[0-9a-f]{6}/);
  });

  it("falls back to the press mark and the shop's own line, and sets no accent", async () => {
    await mount({});
    const header = document.querySelector('[data-slot="header"]')!;
    expect(header.querySelector(".mp-brand-logo")).toBeNull();
    expect(header.querySelector(".mp-brand-mark svg")).not.toBeNull();
    expect(header.querySelector(".mp-brand-tag")!.textContent).toBe("PRINT WORKS · EST 1994");
    expect(document.head.querySelector('style[data-brand="works"]')).toBeNull();
  });
});
