/**
 * PRINT SHOP'S CUSTOMER SIDE, DRAWN IN A REAL BROWSER: A SCREENSHOT AND AXE PER STATE.
 *
 * Why this exists. The jsdom suites (`src/shop/*.screens.test.tsx`) sweep the
 * screens with axe but must switch `color-contrast` and `target-size` off,
 * because jsdom lays nothing out; and nothing at all compared what the shop
 * LOOKS like. The next change moves the shop's CSS onto the shared tokens and
 * cuts its header, footer and product card into skin slots. This run is how
 * that change proves it moved nothing: every state below is screenshotted
 * against a Linux baseline, and swept by axe with both rules ON. A change that
 * is meant to show updates the baselines in the same commit, says so in its
 * message, and lists the move in `DECLARED-DIFFS.md`.
 *
 * What it drives. The demo build (`npm run build:demo`), served as the website
 * frames it (the kit's `adminium-app serve-demo`), with no Adminium anywhere: the demo holds Marlow
 * Press in the page and mounts the same `ShopApp` a real shop does. A state is
 * reached by its address, by clicking what a customer clicks, or by the demo
 * card's own messages (`adminium:demo:go` / `do` / `set`, the protocol in
 * `src/demo-types.ts`, the screens and shortcuts in `src/demo/shortcuts.ts`),
 * which a top-level page may post to itself.
 *
 * The EU parts. Marlow Press is in Britain, so the demo as the website opens
 * it shows none of them. `?eu=on` (read once by `src/demo/boot.tsx`) makes the
 * works say it sells to consumers in the EU: the guarantee box and the
 * made-to-design line above the order button, the line on the quote panel, and
 * "Withdrawal" and "Cancel a contract" in the legal band. Each state says
 * which it shows; the checkout is taken both ways.
 *
 * Determinism. The demo's clock is its own (`DEMO_START`, Wed 5 Aug 2026,
 * 10:20 in London); the browser's `Date` is pinned to the same moment. Fonts
 * are waited for (`document.fonts.ready`), motion is reduced, animations and
 * the caret are off in every screenshot, and the server answers nothing but
 * the built files. Each test is a fresh browser context, so a fresh Marlow
 * Press with an empty basket and nobody signed in.
 *
 * ─── THE STATE TABLE ───────────────────────────────────────────────────────
 *
 *   Every state at 1280 light, en-US. About twenty chosen ones again in dark
 *   (1280), at 390, and in Arabic (390, right to left), on the busiest
 *   screens; and the order button in German at 390, once. Long pages are taken
 *   as the viewport shows them, from the top or with the part the state is
 *   about scrolled into view; the home page at 1280 is taken whole.
 *   Every customer review at `/reviews` (plan 91) is taken in all eight looks:
 *   light and dark, 1280 and 390, English and Arabic; the works' Reviews screen
 *   and the checkout's review box at both widths, both themes and in Arabic.
 *
 *   The shop has no phone menu: at 390 its nav wraps under the name. The
 *   Arabic phone shots of the home page and the product page show that header.
 *
 *   Not reachable in the demo, so not here: "we don't deliver to your
 *   country" (the demo lists no country beyond the works' own), a delivery
 *   quote waiting on the order page (only the works' side sends one), and the
 *   toasts (each passes; `still()` waits them out).
 *
 * ─── THE AXE ALLOW-LIST ────────────────────────────────────────────────────
 *
 * The default look as it is today is the baseline. Each violation it already
 * has is listed in `ALLOWED` with its rule, the element, and why, so the run
 * is green today and red the moment anything adds a new one. The shop is NOT
 * fixed here (this run changes nothing visible); an entry is deleted when the
 * shop is fixed, and never widened to let a new element through.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { DEMO_REVIEW_TOKEN } from "../../src/demo/review-token.ts";

// ── the looks ───────────────────────────────────────────────────────────────

type Theme = "light" | "dark";
type Lang = "en-US" | "ar-EG" | "de-DE";
interface Look {
  theme: Theme;
  width: 390 | 1280;
  lang: Lang;
}

const HEIGHT = { 390: 844, 1280: 900 } as const;

const LIGHT: Look = { theme: "light", width: 1280, lang: "en-US" };
const DARK: Look = { theme: "dark", width: 1280, lang: "en-US" };
const PHONE: Look = { theme: "light", width: 390, lang: "en-US" };
const ARABIC: Look = { theme: "light", width: 390, lang: "ar-EG" };
const GERMAN: Look = { theme: "light", width: 390, lang: "de-DE" };
const PHONE_DARK: Look = { theme: "dark", width: 390, lang: "en-US" };
// Plan 91's reviews page, in every look: Arabic dark at 390, and Arabic at 1280 both ways.
const ARABIC_DARK: Look = { theme: "dark", width: 390, lang: "ar-EG" };
const ARABIC_WIDE: Look = { theme: "light", width: 1280, lang: "ar-EG" };
const ARABIC_WIDE_DARK: Look = { theme: "dark", width: 1280, lang: "ar-EG" };

/** The built-in skins beside Press (`src/shop/skins/`), asked for by the demo's address (`?skin=`). */
const SKINS = ["poster", "editorial", "letterpress"] as const;
type Skin = (typeof SKINS)[number];

// ── the demo ────────────────────────────────────────────────────────────────

/** The demo's own "now" (`src/demo/sample.ts` `DEMO_START`): Wed 5 Aug 2026, 10:20 in London. */
const DEMO_START = Date.parse("2026-08-05T09:20:00.000Z");

/** A message of the demo card's protocol (`src/demo-types.ts`), posted by the page to itself. */
type DemoMessage =
  | { type: "adminium:demo:go"; dv: 1; screen: string }
  | { type: "adminium:demo:do"; dv: 1; shortcut: string }
  | { type: "adminium:demo:set"; dv: 1; theme?: Theme; locale?: string };

async function card(page: Page, message: DemoMessage): Promise<void> {
  await page.evaluate((m) => window.postMessage(m, window.location.origin), message);
}
const go = (page: Page, screen: string) => card(page, { type: "adminium:demo:go", dv: 1, screen });
const shortcut = (page: Page, id: string) => card(page, { type: "adminium:demo:do", dv: 1, shortcut: id });

/**
 * A fresh Marlow Press at an address, in a look: the language as the customer's own saved choice, the theme as the
 * card says it. `home` says whether the works has its home page on (the demo as the website opens it) or off (the
 * shop as an update leaves it: every state from before the home page opens so, and still matches its baseline);
 * `skin` names a built-in skin, Press when none.
 */
async function open(page: Page, look: Look, path: string, eu: boolean, home: "on" | "off" = "off", skin?: Skin, extra: Readonly<Record<string, string>> = {}): Promise<void> {
  await page.setViewportSize({ width: look.width, height: HEIGHT[look.width] });
  await page.emulateMedia({ colorScheme: look.theme, reducedMotion: "reduce" });
  await page.clock.setFixedTime(DEMO_START);
  await page.addInitScript(
    ([theme, lang]) => {
      try {
        localStorage.setItem("print-shop-theme", theme);
        localStorage.setItem("print-shop-locale", lang);
      } catch {
        // storage shut: the card's `set` below still says both
      }
    },
    [look.theme, look.lang] as const,
  );
  const query = new URLSearchParams();
  if (eu) query.set("eu", "on");
  if (home === "off") query.set("home", "off");
  if (skin !== undefined) query.set("skin", skin);
  // The works' Landing pages (`?pages=on`) and a customer surface's gate (`?gate=`), each read once by the demo.
  for (const [key, value] of Object.entries(extra)) query.set(key, value);
  // The query before a hash (the review e-mail's page reads its link from `#<token>&star=4`).
  const [before, hash] = path.split("#") as [string, string | undefined];
  await page.goto(`${before}${query.size === 0 ? "" : `?${query.toString()}`}${hash === undefined ? "" : `#${hash}`}`);
  await expect(page.locator(".mp-app")).toBeVisible();
  await expect(page.locator(".mp-loading")).toHaveCount(0);
  // The skin is on once its sheet is in (`wearSkin`): Press's own sheets are always in.
  await expect(page.locator("html")).toHaveAttribute("data-skin", skin ?? "press");
  // The card says the same theme and language, so the demo's own state agrees with the page's.
  await card(page, { type: "adminium:demo:set", dv: 1, theme: look.theme, locale: look.lang });
  await expect(page.locator("html")).toHaveAttribute("data-theme", look.theme);
  await expect(page.locator("html")).toHaveAttribute("dir", look.lang === "ar-EG" ? "rtl" : "ltr");
  await expect(page.locator("html")).toHaveAttribute("lang", look.lang);
  // `?eu=on` was read: the band offers "Cancel a contract" exactly when the EU parts are on.
  await expect(page.locator(".lg-band-cancel")).toHaveCount(eu ? 1 : 0);
}

/**
 * Everything drawn and still: fonts in, no toast passing, every picture in, two frames painted. A screen
 * is taken from its top, or with the part it is about (`at`) scrolled into the middle; an overlay where
 * it is.
 */
async function still(page: Page, at: string | null, top: boolean): Promise<void> {
  await expect(page.locator(".mp-toast, .wk-toast")).toHaveCount(0, { timeout: 10_000 });
  await page.waitForFunction(() => Array.from(document.images).every((img) => img.complete));
  if (at !== null) await page.locator(at).first().evaluate((el) => el.scrollIntoView({ block: "center", inline: "nearest" }));
  await page.evaluate(async (top) => {
    if (top) window.scrollTo(0, 0);
    await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }, top && at === null);
}

// ── the drives ──────────────────────────────────────────────────────────────

/** The one of two buttons a width shows: the quote panel's at 1280, the quote bar's at 390. */
const shown = (page: Page, selector: string) => page.locator(selector).filter({ visible: true }).first();

/** 500 double-sided laminated business cards, set up on their page (the card's "Set up 500 cards"). */
async function cards(page: Page): Promise<void> {
  await shortcut(page, "cards");
  await expect(page.locator(".mp-quote--panel, .mp-quote-bar").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: /./ }).filter({ visible: true })).toHaveCount(0);
}

/** The cards sent to their artwork step, as the customer presses "Send your artwork". */
async function cardsToArtwork(page: Page): Promise<void> {
  await cards(page);
  await shown(page, ".mp-quote-cta, .mp-quote-bar .mp-button--accent").click();
  await expect(page.locator(".mp-narrow")).toBeVisible();
}

/** The cards in the basket with a good file, and Harbour Bakery's details typed in. */
async function checkout(page: Page): Promise<void> {
  await cardsToArtwork(page);
  await shortcut(page, "file-good");
  const next = page.locator(".mp-narrow .mp-button--wide");
  await expect(next).not.toHaveAttribute("aria-disabled", "true");
  await next.click();
  await expect(page.locator(".mp-basket")).toBeVisible();
  await shortcut(page, "fill-harbour");
  await expect(page.locator("#mp-d-name").first()).not.toHaveValue("");
  // The order button settles: not working, and pressable once the basket's quote is shown (a loaded machine can be slow).
  await expect(page.locator("[data-kit-contract]")).not.toHaveAttribute("aria-busy", "true");
  await expect(page.locator("[data-kit-contract]")).toBeEnabled({ timeout: 15_000 });
}

/** Harbour Bakery's order MP-4113 looked up, the code e-mailed to it typed back. */
async function signedIn(page: Page): Promise<void> {
  await go(page, "order");
  await shortcut(page, "fill-lookup");
  await page.locator(".ma-gate-send").click();
  await expect(page.locator(".ma-code")).toBeVisible();
  await shortcut(page, "fill-code");
  await page.locator(".ma-code .mp-button--accent").click();
  await expect(page.locator(".ma-session")).toBeVisible();
}

/** "Cancel a contract", step one, typed as a customer types it. */
async function withdrawTyped(page: Page, name: string): Promise<void> {
  await page.locator("#wd-name").fill(name);
  await page.locator("#wd-order").fill("MP-4113");
  await page.locator("#wd-email").fill("hello@harbourbakery.example");
  await page.locator(".lg-wd .lg-go").click();
}

// ── what the owner does on the works' Skin pane (`src/studio/screens/Skin.tsx`) ──

/** The works' Skin pane, as the owner opens it from the card ("Skin" on the works' side). */
async function skinPane(page: Page): Promise<void> {
  await go(page, "skin");
  await expect(page.locator(".wk-skin-bar")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

/**
 * The works' Reviews screen, as the owner opens it from the works' own sidebar (its Reviews row shows once Forms keeps
 * the works' reviews); at 390 the sidebar is behind the menu button.
 */
async function worksReviews(page: Page): Promise<void> {
  await go(page, "today");
  await expect(page.locator(".wk-nav")).toBeAttached();
  const menu = page.locator(".wk-menu-btn");
  if (await menu.isVisible()) await menu.click();
  // The sidebar's own row, or the menu's at 390 (both are in the page there).
  await page.locator(".wk-nav-item:has(svg.lucide-star)").filter({ visible: true }).first().click();
  await expect(page.locator(".wk-rv-screen")).toBeVisible();
  await page.mouse.move(1, 600);
}

/** The owner turns "Ask customers for a review" on (it starts off on every install), and the works says it is saved. */
async function askOn(page: Page): Promise<void> {
  await worksReviews(page);
  const ask = page.locator('[aria-labelledby="wk-rv-on-h"]');
  await ask.click();
  await expect(ask).toHaveAttribute("aria-checked", "true");
  await expect(page.locator(".wk-toast")).toHaveCount(0, { timeout: 10_000 });
}

/** "Make it live", and the pane says everything is live. */
async function makeLive(page: Page): Promise<void> {
  await page.locator(".wk-skin-bar .wk-btn--primary").click();
  await expect(page.locator('.wk-skin-bar[data-tone="pos"]')).toBeVisible();
}

/** Back to the shop's front, as a customer opens it, once its rows are read again. */
async function shopFront(page: Page): Promise<void> {
  await go(page, "products");
  await expect(page.locator(".mp-app")).toBeVisible();
  await expect(page.locator(".mp-loading")).toHaveCount(0);
  // The front itself, so the card's move has landed: a later move cannot be overtaken by this one.
  await expect(page.locator(".mp-grid, .mp-home").first()).toBeVisible();
}

/** The works' announcement, linked to its delivery page, made live; then the shop's front. */
async function announced(page: Page): Promise<void> {
  await skinPane(page);
  await page.locator("#wk-skin-ann-text").fill("Proofs by e-mail within the hour, every working day.");
  await page.locator("#wk-skin-ann-link").selectOption("delivery");
  await page.locator("#wk-skin-ann-label").fill("Delivery times");
  await makeLive(page);
  await shopFront(page);
}

/** The owner's own theme over the skin, typed as the owner types it, made live; then the shop's front. */
async function ownerTheme(page: Page): Promise<void> {
  await skinPane(page);
  // A deep teal accent, a warm paper page (a dark slate at night), a pale yellow second accent, and serif headings.
  await page.locator("#wk-skin-c-accent-light").fill("#0b4f6c");
  await page.locator("#wk-skin-c-bg-light").fill("#f3efe6");
  await page.locator("#wk-skin-c-surface-light").fill("#fffdf8");
  await page.locator("#wk-skin-c-bg-dark").fill("#141a1f");
  await page.locator("#wk-skin-c-accent2-light").fill("#ffe14d");
  await page.locator("#wk-skin-face-heading").selectOption("serif");
  await page.locator(".wk-skin-corner").nth(3).click();
  // The reasons first, then the kinds; the welcome hidden.
  for (let i = 0; i < 2; i += 1) await page.locator("#wk-skin-sec-benefits-up").click();
  await page.locator('[aria-labelledby="wk-skin-sec-hero-name"]').click();
  // The footer's own line and a link elsewhere.
  await page.locator(".wk-skin-add").first().click();
  await page.locator('.wk-skin-rowfield input[dir="auto"]').first().fill("Ring the bell at the green door, 8:00 to 17:00");
  await page.locator(".wk-skin-add").nth(1).click();
  await page.locator('.wk-skin-rowfield input[placeholder="https://"]').first().fill("https://instagram.com/marlowpress");
  await makeLive(page);
  await shopFront(page);
}

// ── the states ──────────────────────────────────────────────────────────────

interface State {
  id: string;
  /** Where the page opens, relative to the demo's mount. */
  path: string;
  /** With `?eu=on`: the works sells to consumers in the EU. */
  eu?: boolean;
  /** The works' home page on, as the website's demo opens it; off when absent, as an update leaves an install. */
  home?: "on";
  /** What a customer (or the card) does after it opens. */
  drive?: (page: Page) => Promise<void>;
  /** The selector that proves the state was reached. */
  proof: string;
  /** Every state is taken at 1280 light; these are its other looks. */
  also?: Look[];
  /** A dialog or sheet: taken as the viewport shows it, where it is. */
  overlay?: boolean;
  /** The part the state is about, scrolled into view before the shot; the top when absent. */
  at?: string;
  /** Only in these looks (a state that exists only at one width); `[LIGHT, ...also]` when absent. */
  only?: Look[];
  /** With `?pages=on`: the demo serves Marlow Press's Landing page, "Our story" (`src/demo/pages.ts`). */
  pages?: boolean;
  /** With `?gate=`: the shop behind a customer surface's gate (`src/demo/surface.ts`). */
  gate?: "closed" | "sign-in" | "not-member";
  /** With `?admin=on`: the demo's owner also runs the server, so may delete a review (`src/demo/reviews.ts`). */
  admin?: boolean;
}

const CONTRACT = "[data-kit-contract]";

const STATES: State[] = [
  // The products: the home page, taken whole at 1280.
  { id: "home", path: "./", proof: ".mp-grid", also: [DARK, PHONE, ARABIC] },
  // The works' home page on (plan 84 A3w): the hero, the kinds, the reasons at the shop's address, taken whole at
  // 1280; the catalogue's cards at `/products`.
  { id: "home-page", path: "./", home: "on", proof: ".mp-home", also: [DARK, PHONE, ARABIC] },
  { id: "products-page", path: "products", home: "on", proof: "ul.mp-grid", also: [PHONE] },

  // The owner's theme over the skin (the works' Skin pane, made live): the announcement above the header, and the
  // colours, faces, corners, the home page's sections and the footer's own lines; and the pane's Preview, the shop
  // under its band.
  { id: "announcement", path: "./", home: "on", drive: announced, proof: '[data-slot="announcement"] a', also: [DARK, PHONE, ARABIC] },
  // To the basket as a customer goes, from the front once it is drawn; the announcement alone cannot prove the move.
  { id: "announcement-rules", path: "./", drive: async (p) => { await announced(p); await p.locator(".mp-header .mp-basket-button").click(); await p.mouse.move(1, 600); await expect(p.locator(".mp-empty")).toBeVisible(); }, proof: '[data-slot="announcement"] a' },
  { id: "owner-theme", path: "./", home: "on", drive: ownerTheme, proof: '[data-slot="home.benefits"]', also: [DARK, PHONE] },
  {
    id: "preview",
    path: "./",
    home: "on",
    drive: async (p) => {
      await skinPane(p);
      await p.locator('input[name="wk-skin-pick"]').nth(3).check();
      await p.locator("#wk-skin-ann-text").fill("Open late every Thursday until nine.");
      await p.locator(".wk-skin-bar .wk-btn").first().click();
      await expect(p.locator("html")).toHaveAttribute("data-skin", "letterpress");
    },
    proof: ".mp-preview",
    also: [ARABIC],
  },

  // The works' Skin pane itself (comp P7 C): untouched; with changes ("Shown as" a nearby colour that reads); with
  // fields that can't be saved (the bar names them, "Make it live" off).
  { id: "skin-pane", path: "./", drive: skinPane, proof: ".wk-skin-thumbs", also: [DARK, PHONE, ARABIC] },
  {
    id: "skin-pane-changed",
    path: "./",
    drive: async (p) => {
      await skinPane(p);
      await p.locator('input[name="wk-skin-pick"]').nth(2).check();
      // A dark grey page under Editorial's dark words, and a yellow accent: each shown as a nearby colour that reads.
      await p.locator("#wk-skin-c-bg-light").fill("#444444");
      await p.locator("#wk-skin-c-accent-light").fill("#ffd60a");
    },
    proof: "#wk-skin-c-bg-light-msg",
    at: ".wk-skin-crow",
    also: [DARK],
  },
  {
    id: "skin-pane-problems",
    path: "./",
    drive: async (p) => {
      await skinPane(p);
      await p.locator("#wk-skin-c-accent-dark").fill("teal");
      await p.locator(".wk-skin-add").nth(1).click();
      await p.locator('.wk-skin-rowfield input[placeholder="https://"]').first().fill("instagram.com/marlowpress");
    },
    proof: '.wk-skin-bar[data-tone="danger"]',
    also: [PHONE],
  },

  // A product's page (the configurator), its sheets and dialogs.
  { id: "product", path: "./", drive: cards, proof: ".mp-quote--panel, .mp-quote-bar", also: [DARK, PHONE, ARABIC] },
  { id: "product-eu", path: "./", eu: true, drive: cards, proof: "[data-legal='made-to-design']", at: ".mp-quote--panel" },
  { id: "product-large", path: "product/pvc-banners", proof: ".mp-quote--panel" },
  { id: "product-too-big", path: "./", drive: (p) => shortcut(p, "too-big"), proof: ".mp-fix-text" },
  {
    id: "product-why",
    path: "product/business-cards",
    drive: async (p) => {
      // The chip says `aria-disabled` (the finish is not offered), which Playwright reads as not clickable; a press still opens its reason.
      await p.locator(".mp-choice--off").first().click({ force: true });
    },
    proof: "[aria-labelledby='mp-why-title']",
    overlay: true,
  },
  {
    id: "quote-sheet",
    path: "./",
    eu: true,
    drive: async (p) => {
      await cards(p);
      await p.locator(".mp-quote-bar .mp-link").click();
    },
    proof: "[aria-labelledby='mp-sheet-title']",
    overlay: true,
    only: [PHONE, ARABIC],
  },
  {
    id: "save-quote",
    path: "./",
    drive: async (p) => {
      await cards(p);
      await p.locator(".mp-quote-save").click();
    },
    proof: "[aria-labelledby='ma-save-title']",
    overlay: true,
  },

  // The Customiser's two ways in: a design to fill in, or the editor on a blank card.
  { id: "design", path: "product/business-cards/design", proof: ".mp-design" },
  { id: "blank", path: "product/business-cards/blank", proof: ".mp-design canvas, .mp-design svg" },

  // The artwork step: empty, a good file, a file with a warning to accept, two refused.
  { id: "artwork", path: "./", drive: cardsToArtwork, proof: ".mp-narrow" },
  { id: "artwork-good", path: "./", drive: async (p) => { await cardsToArtwork(p); await shortcut(p, "file-good"); }, proof: ".mp-narrow .mp-button--wide:not([aria-disabled='true'])" },
  { id: "artwork-warn", path: "./", drive: async (p) => { await cardsToArtwork(p); await shortcut(p, "file-warn"); }, proof: ".mp-narrow .mp-accept", also: [PHONE] },
  { id: "artwork-type", path: "./", drive: async (p) => { await cardsToArtwork(p); await shortcut(p, "file-type"); }, proof: ".mp-narrow .mp-refusal" },
  { id: "artwork-big", path: "./", drive: async (p) => { await cardsToArtwork(p); await shortcut(p, "file-big"); }, proof: ".mp-narrow .mp-refusal" },

  // The basket and the checkout in it: empty, filled (EU off and on), a price that moved, a job without artwork.
  { id: "basket-empty", path: "basket", proof: ".mp-empty" },
  { id: "checkout", path: "./", drive: checkout, proof: CONTRACT, at: CONTRACT, also: [DARK, PHONE, ARABIC] },
  { id: "checkout-eu", path: "./", eu: true, drive: checkout, proof: "[data-legal='guarantee']", at: CONTRACT, also: [PHONE, GERMAN] },
  {
    id: "checkout-moved",
    path: "./",
    drive: async (p) => {
      await checkout(p);
      // The details just typed are quoted again 250 ms later; the price must move after that quote, not
      // before it, or the page is shown the new total and nothing has moved under it.
      await p.waitForTimeout(1_000);
      await shortcut(p, "price-up");
      // The shortcut reads the catalogue again after it moves the price, and says nothing when done; the
      // basket's own quote is not asked again (nothing the customer chose changed), so the page still holds
      // the total it showed. A second's wait is far longer than that local read takes.
      await p.waitForTimeout(1_000);
      await p.locator(CONTRACT).click();
    },
    proof: ".mp-alert",
  },
  {
    id: "checkout-terms-moved",
    path: "./",
    drive: async (p) => {
      await checkout(p);
      // The works publishes new legal texts while the customer is at the checkout: the press is refused, nothing is
      // ordered, the texts are read again and the line above the button says so, with the focus on it.
      await shortcut(p, "terms-new");
      await p.locator(CONTRACT).click();
      await expect(p.locator("[data-legal='terms-moved']")).toBeFocused();
    },
    proof: "[data-legal='terms-moved']",
    at: "[data-legal='terms-moved']",
  },
  { id: "basket-artwork", path: "./", drive: (p) => shortcut(p, "heavy"), proof: ".mp-lines" },
  {
    id: "confirmed",
    path: "./",
    drive: async (p) => {
      await checkout(p);
      await p.locator(CONTRACT).click();
    },
    proof: ".mp-confirmed",
    also: [PHONE],
  },

  // After an order: the gate (look up, then the six-digit code), the order and what opens with it.
  { id: "order-find", path: "order", proof: ".ma-gate", also: [ARABIC] },
  { id: "order-find-errors", path: "order", drive: (p) => p.locator(".ma-gate-send").click(), proof: ".ma-gate .mp-field-error, #ma-lu-err" },
  {
    id: "order-code",
    path: "order",
    drive: async (p) => {
      await shortcut(p, "fill-lookup");
      await p.locator(".ma-gate-send").click();
    },
    proof: ".ma-code",
  },
  { id: "order", path: "./", drive: signedIn, proof: ".ma-pay-now", also: [DARK, PHONE] },
  { id: "order-proof", path: "./", drive: (p) => shortcut(p, "proof-waiting"), proof: ".ma-proof" },
  { id: "proofs-find", path: "proofs", proof: ".ma-gate" },
  { id: "proofs", path: "./", drive: async (p) => { await signedIn(p); await go(p, "proof"); }, proof: ".ma-session" },
  { id: "reorder-find", path: "reorder", proof: ".ma-gate" },
  { id: "reorder", path: "./", drive: async (p) => { await signedIn(p); await go(p, "reorder"); }, proof: ".ma-session" },
  { id: "quotes-find", path: "quotes", proof: ".ma-gate" },
  { id: "quotes", path: "./", drive: async (p) => { await signedIn(p); await go(p, "saved"); }, proof: ".ma-session" },

  // The pages before an order, and the rest of the routed views.
  { id: "samples", path: "./", drive: (p) => shortcut(p, "same-address"), proof: ".ma-page--wide form, .ma-page--wide .mp-card" },
  { id: "templates", path: "templates", proof: ".ma-page--wide" },
  { id: "delivery", path: "delivery", proof: ".ma-page" },
  { id: "find-us", path: "find-us", proof: ".ma-page" },
  { id: "designs", path: "design", proof: ".ma-page" },
  { id: "sign-in", path: "c", proof: ".ma-signin" },
  // The works' own pages (plan 84 A5): a live Landing page at `/pages/<address>` inside the shop's header and footer,
  // the nav naming it; a draft is the shop's own 404 at its address.
  { id: "owner-page", path: "pages/our-story", pages: true, proof: ".kit-page h1", also: [DARK, PHONE] },
  { id: "owner-page-nav", path: "products", pages: true, proof: '.mp-nav-links button[aria-current]' },
  { id: "owner-page-draft", path: "pages/visiting", pages: true, proof: "#mp-404-title" },

  // A customer surface's gate (plan 84 F4): closed, sign in (the e-mail, then the code), not invited; the legal
  // pages open behind it, the nav and the basket gone.
  { id: "gate-closed", path: "products", eu: true, gate: "closed", proof: "[data-surface-gate] h1", also: [DARK, PHONE] },
  { id: "gate-terms", path: "terms", eu: true, gate: "closed", proof: ".lg-page" },
  { id: "gate-sign-in", path: "basket", gate: "sign-in", proof: "#mp-gate-email", also: [ARABIC] },
  {
    id: "gate-sign-in-code",
    path: "basket",
    gate: "sign-in",
    drive: async (p) => {
      await p.locator("#mp-gate-email").fill("hello@harbourbakery.example");
      await p.locator("[data-surface-gate] .ma-gate-send").click();
    },
    proof: "#mp-gate-code",
  },
  { id: "gate-not-member", path: "products", gate: "not-member", proof: '[data-surface-gate] a[href^="mailto:"]' },
  { id: "missing", path: "no/such/page", proof: ".mp-empty-icon" },

  // The legal band's pages (empty in the demo: the works has written none) and "Cancel a contract".
  { id: "legal-notice", path: "legal-notice", proof: ".lg-page" },
  { id: "terms", path: "terms", proof: ".lg-page", also: [DARK, ARABIC] },
  { id: "privacy", path: "privacy", proof: ".lg-page" },
  { id: "withdrawal", path: "withdrawal", eu: true, proof: ".lg-form-head", also: [PHONE] },
  { id: "withdraw", path: "withdraw", eu: true, proof: ".lg-wd #wd-name", also: [DARK, PHONE, ARABIC] },
  { id: "withdraw-refused", path: "withdraw", eu: true, drive: (p) => withdrawTyped(p, "Harbour <Bakery>"), proof: "#wd-name-err" },
  { id: "withdraw-check", path: "withdraw", eu: true, drive: (p) => withdrawTyped(p, "Harbour Bakery"), proof: ".lg-wd dl, .lg-wd .lg-go" },
  {
    id: "withdraw-sent",
    path: "withdraw",
    eu: true,
    drive: async (p) => {
      await withdrawTyped(p, "Harbour Bakery");
      await expect(p.locator("#wd-name")).toHaveCount(0);
      await p.locator(".lg-wd .lg-go").click();
    },
    proof: ".lg-wd .lg-done",
  },

  // Plan 91: every customer review at `/reviews`, in every look; a product's own on its page (the letterheads: the
  // business cards and the banners have none, so their states stay as they were); and the review e-mail's page opened
  // on the star tapped in it (the demo's one link, `DEMO_REVIEW_TOKEN`).
  { id: "reviews", path: "reviews", proof: ".rv-page .rv-card", also: [DARK, PHONE, PHONE_DARK, ARABIC, ARABIC_DARK, ARABIC_WIDE, ARABIC_WIDE_DARK] },
  { id: "product-reviews", path: "product/letterheads", proof: "#reviews .rv-card", at: "#reviews", also: [DARK, PHONE, ARABIC] },
  { id: "review-link", path: `review#${DEMO_REVIEW_TOKEN}&star=4`, proof: '.rv-form [aria-checked="true"]', also: [DARK, PHONE, ARABIC] },
  // The works' Reviews screen (T09): as an install starts (asking off: the note says where it is turned on), The Little
  // Gallery's review waiting with the name the shop would show; a review being hidden, Forms' reasons; the published
  // ones with the works' replies. And the checkout once the owner asks for reviews: the customer's own "no" for this
  // order and the notice under the e-mail's ticks.
  { id: "works-reviews", path: "./", drive: worksReviews, proof: ".wk-rv-card", also: [DARK, PHONE, PHONE_DARK, ARABIC] },
  {
    id: "works-reviews-hide",
    path: "./",
    drive: async (p) => {
      await worksReviews(p);
      // The Little Gallery's review (Bramble Yoga's waits beside it).
      await p.locator(".wk-rv-card").filter({ hasText: "Rich colours" }).locator(".wk-rv-moves .wk-btn").filter({ has: p.locator("svg.lucide-eye-off") }).click();
      await p.locator(".wk-rv-hide input[value='author-asked']").check();
    },
    proof: ".wk-rv-hide",
    at: ".wk-rv-hide",
    also: [ARABIC],
  },
  {
    id: "works-reviews-published",
    path: "./",
    drive: async (p) => {
      await askOn(p);
      await p.locator(".wk-filter").nth(1).click();
      await expect(p.locator(".wk-rv-reply").first()).toBeVisible();
    },
    proof: ".wk-rv-reply",
    at: ".wk-rv-list",
    also: [DARK, ARABIC],
  },
  {
    id: "checkout-reviews",
    path: "./",
    drive: async (p) => {
      await askOn(p);
      // Back to the shop as a customer opens it, its rows read again with asking on; the card's "Set up 500 cards"
      // asked again until the product's page is there (the persona's move can overtake the first ask).
      await shopFront(p);
      await expect(async () => {
        await shortcut(p, "cards");
        await expect(p.locator(".mp-quote--panel, .mp-quote-bar").filter({ visible: true }).first()).toBeVisible({ timeout: 3000 });
      }).toPass({ timeout: 20_000 });
      await checkout(p);
    },
    proof: "#mp-review-line",
    at: "#mp-review-line",
    also: [DARK, PHONE, ARABIC],
  },
  // How new reviews go out: the owner picks "publish at once, hold flagged ones" under the switches (which answers the
  // one-time note); Bramble Yoga's review, held for the phone number the check found; Delete open on a review, the
  // reasons and "This can't be undone"; and the review e-mail's page once sent, thanked as waiting (the demo checks
  // each first).
  {
    id: "works-reviews-mode",
    path: "./",
    drive: async (p) => {
      await worksReviews(p);
      await p.locator('#wk-rv-settings input[value="hold"]').check();
      await expect(p.locator(".wk-toast")).toHaveCount(0, { timeout: 10_000 });
    },
    proof: '#wk-rv-settings input[value="hold"]:checked',
    at: "#wk-rv-settings",
    also: [DARK, ARABIC],
  },
  { id: "works-reviews-held", path: "./", drive: worksReviews, proof: ".wk-rv-card .rv-st-held", at: ".wk-rv-screen .wk-filters", also: [DARK, ARABIC] },
  {
    id: "works-reviews-delete",
    path: "./",
    drive: async (p) => {
      await worksReviews(p);
      await p.locator(".wk-rv-card .wk-rv-moves .wk-btn").filter({ has: p.locator("svg.lucide-trash2") }).first().click();
      await p.locator(".wk-rv-delete input[value='looks-fake']").check();
    },
    proof: ".wk-rv-delete",
    at: ".wk-rv-delete",
    admin: true,
    also: [DARK, ARABIC],
  },
  {
    id: "review-link-sent",
    path: `review#${DEMO_REVIEW_TOKEN}&star=4`,
    drive: async (p) => {
      await p.locator(".rv-form").locator('button[type="submit"]').click();
    },
    proof: ".rv-status",
    also: [DARK, ARABIC],
  },
];

// ── axe ─────────────────────────────────────────────────────────────────────

/** The jsdom suites' tags, with the two rules jsdom cannot run switched ON. */
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

interface Allowed {
  rule: string;
  /** The node's axe target, joined with a space; a pattern matches any part of it. */
  target: RegExp;
  /** Only in these states; every state when absent. */
  states?: string[];
  /** Only in this theme; both when absent. */
  theme?: Theme;
  why: string;
}

/**
 * TODAY'S VIOLATIONS, EACH ONE NAMED. A0 listed eight; the skin seam fixed
 * them all (the accent as words, a refused file's name, the order's strip,
 * the doors' landmark), so none is left. Never add one to let a new element
 * through: fix the shop.
 */
const ALLOWED: Allowed[] = [];

/** The two rules this run exists for: each must have looked at something, or the run proves nothing about it. */
const MUST_RUN = ["color-contrast", "target-size"];

function allowed(rule: string, target: string, state: string, theme: Theme): boolean {
  return ALLOWED.some((a) => a.rule === rule && a.target.test(target) && (a.states === undefined || a.states.includes(state)) && (a.theme === undefined || a.theme === theme));
}

// ── the run ─────────────────────────────────────────────────────────────────

/**
 * EACH BUILT-IN SKIN'S REDUCED TABLE (plan 84 §7.3, Q13; V24), the same for Poster, Editorial and Letterpress,
 * 38 shots a skin, every one swept by axe as Press's are:
 *
 *   - the skin's own screens (the home page, the catalogue, Templates & sizes, Find us, Delivery, the 404): light
 *     and dark at 1280 and 390 where they matter, in English; the home page once in Arabic at 390. Print Shop has no
 *     phone menu (its nav wraps under the name), so the Arabic 390 shots of the home page and the product page show
 *     its header there;
 *   - the rules screens (the product page, the checkout, an order, the Customiser's design, artwork, the terms,
 *     "Cancel a contract", the withdrawal page with its model form, and every customer review, plan 91): light at
 *     1280 and dark at 390, viewport only;
 *   - the order button in German at 390 ("Zahlungspflichtig bestellen", V24).
 *
 * The home page at 1280 is shot whole; everything else as the viewport shows it.
 */
const SKIN_TABLE: { id: string; looks: Look[] }[] = [
  { id: "home-page", looks: [LIGHT, DARK, PHONE, PHONE_DARK, ARABIC] },
  { id: "products-page", looks: [LIGHT, DARK, PHONE, PHONE_DARK] },
  { id: "templates", looks: [LIGHT, DARK, PHONE_DARK] },
  { id: "find-us", looks: [LIGHT, PHONE_DARK] },
  { id: "delivery", looks: [LIGHT] },
  { id: "missing", looks: [LIGHT, PHONE_DARK] },
  { id: "product", looks: [LIGHT, PHONE_DARK, ARABIC] },
  { id: "checkout", looks: [LIGHT, PHONE_DARK] },
  { id: "checkout-eu", looks: [GERMAN] },
  { id: "order", looks: [LIGHT, PHONE_DARK] },
  { id: "design", looks: [LIGHT] },
  { id: "artwork", looks: [LIGHT] },
  { id: "terms", looks: [LIGHT, PHONE_DARK] },
  { id: "withdraw", looks: [LIGHT, PHONE_DARK] },
  { id: "withdrawal", looks: [LIGHT] },
  // A4: the skin's own drawing of the announcement, and the owner's theme held over the skin.
  { id: "announcement", looks: [LIGHT, PHONE_DARK] },
  { id: "owner-theme", looks: [LIGHT] },
  // A5: one of the works' pages, a free screen the skin dresses round the kit's page renderer.
  { id: "owner-page", looks: [LIGHT] },
  // Plan 91 (skin contract 1.5): every customer review, a rules screen the skin dresses round the module's page.
  { id: "reviews", looks: [LIGHT, PHONE_DARK] },
];

/** One state in one look (and a built-in skin, or Press): shot, swept by axe. */
function shoot(state: State, look: Look, skin?: Skin): void {
      const name = `${skin === undefined ? "" : `${skin}-`}${state.id}--${look.theme}-${look.width}-${look.lang}`;
      test(name, async ({ page }, info) => {
        const outside: string[] = [];
        page.on("request", (r) => {
          const url = new URL(r.url());
          if (url.protocol !== "data:" && url.protocol !== "blob:" && url.host !== new URL(info.project.use.baseURL!).host) outside.push(r.url());
        });

        await open(page, look, state.path, state.eu === true, state.home ?? "off", skin, { ...(state.pages === true ? { pages: "on" } : {}), ...(state.gate === undefined ? {} : { gate: state.gate }), ...(state.admin === true ? { admin: "on" } : {}) });
        await state.drive?.(page);
        await expect(page.locator(state.proof).filter({ visible: true }).first(), `never reached ${state.proof}`).toBeVisible({ timeout: 15_000 });
        await still(page, state.overlay === true ? null : (state.at ?? null), state.overlay !== true);

        // Long pages as the viewport shows them; the home page at 1280 whole.
        const whole = (state.id === "home" || state.id === "home-page") && look.width === 1280;
        await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: whole });

        const result = await new AxeBuilder({ page })
          .withTags(TAGS)
          .options({ rules: { "color-contrast": { enabled: true }, "target-size": { enabled: true } } })
          .analyze();
        const nodes = (rules: typeof result.violations) => rules.flatMap((v) => v.nodes.map((n) => ({ rule: v.id, impact: v.impact ?? "?", target: n.target.join(" "), summary: n.failureSummary ?? "" })));
        const found = nodes(result.violations);
        // What axe could not decide (text over a picture, a gradient) is kept for a reader, not failed on.
        await info.attach("axe.json", { body: JSON.stringify({ violations: found, incomplete: nodes(result.incomplete) }, null, 2), contentType: "application/json" });
        expect(result.passes.length, "axe examined nothing").toBeGreaterThan(0);
        const looked = new Set([...result.passes, ...result.violations, ...result.incomplete].map((r) => r.id));
        for (const rule of MUST_RUN) expect(looked.has(rule), `${rule} never ran`).toBe(true);
        expect(
          found.filter((f) => !allowed(f.rule, f.target, state.id, look.theme)).map((f) => `${f.rule} (${f.impact}): ${f.target}`),
          `${name}: axe found violations not in ALLOWED`,
        ).toEqual([]);

        expect(outside, "the page reached outside the static server").toEqual([]);
      });
}

for (const state of STATES) {
  test.describe(state.id, () => {
    for (const look of state.only ?? [LIGHT, ...(state.also ?? [])]) shoot(state, look);
  });
}

for (const skin of SKINS) {
  test.describe(`skin ${skin}`, () => {
    for (const row of SKIN_TABLE) {
      const state = STATES.find((s) => s.id === row.id);
      if (state === undefined) throw new Error(`no state ${row.id}`);
      for (const look of row.looks) shoot(state, look, skin);
    }
  });
}

// ── words on a painted tile ─────────────────────────────────────────────────

/**
 * Axe cannot measure words over a gradient (it reports them as incomplete), so
 * this does: each chip's words are hidden, the chip is screenshotted, and its
 * words' own colour is laid over every pixel of what was under them. The
 * lightest pixel decides. The product tiles' size and family chips, at 1280,
 * light and dark (the tiles are the same paint in both).
 */
for (const look of [LIGHT, DARK]) {
  test(`tile chips read at 4.5:1--${look.theme}`, async ({ page }) => {
    await open(page, look, "./", false);
    await expect(page.locator(".mp-grid")).toBeVisible();
    const chips = await page.locator(".mp-tile-size, .mp-tile-family").all();
    expect(chips.length, "no chip on a tile").toBeGreaterThan(0);
    const low: string[] = [];
    for (const chip of chips) {
      await chip.scrollIntoViewIfNeeded();
      const words = await chip.evaluate((n) => {
        const c = getComputedStyle(n as HTMLElement).color;
        (n as HTMLElement).style.color = "transparent";
        return c;
      });
      const box = (await chip.boundingBox())!;
      const shot = await page.screenshot({ clip: box });
      await chip.evaluate((n) => ((n as HTMLElement).style.color = ""));
      const worst = await page.evaluate(
        async ([png, colour]) => {
          const img = new Image();
          img.src = `data:image/png;base64,${png}`;
          await img.decode();
          const canvas = document.createElement("canvas");
          [canvas.width, canvas.height] = [img.width, img.height];
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(img, 0, 0);
          const px = ctx.getImageData(0, 0, img.width, img.height).data;
          // The words' colour as the browser computed it, in whatever syntax: painted once on a clear pixel and read back.
          const probe = document.createElement("canvas").getContext("2d")!;
          probe.fillStyle = colour;
          probe.fillRect(0, 0, 1, 1);
          const [r, g, b, alpha] = probe.getImageData(0, 0, 1, 1).data;
          const a = alpha! / 255;
          const lum = (c: number[]) => {
            const f = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
            return 0.2126 * f(c[0]!) + 0.7152 * f(c[1]!) + 0.0722 * f(c[2]!);
          };
          let low = 99;
          // The outer 2px are the chip's anti-aliased corners, not a ground its words sit on.
          for (let y = 2; y < img.height - 2; y++) {
            for (let x = 2; x < img.width - 2; x++) {
              const i = (y * img.width + x) * 4;
              const under = [px[i]!, px[i + 1]!, px[i + 2]!];
              const over = [r! * a + under[0]! * (1 - a), g! * a + under[1]! * (1 - a), b! * a + under[2]! * (1 - a)];
              const [hi, lo] = [lum(over), lum(under)].sort((p, q) => q - p);
              low = Math.min(low, (hi! + 0.05) / (lo! + 0.05));
            }
          }
          return low;
        },
        [shot.toString("base64"), words] as const,
      );
      if (worst < 4.5) low.push(`${(await chip.textContent())?.trim()} ${worst.toFixed(2)}`);
    }
    expect(low, "a chip's words under 4.5:1 on its tile").toEqual([]);
  });
}
