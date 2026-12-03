/**
 * THE SHOP'S OWN CONTROLS A SLOT MAY PLACE, IN ONE PLACE.
 *
 * A skin draws its header from data, but it never draws the nav, the basket
 * button or the theme switch: those are the shop's, with their behaviour,
 * their words and their accessibility, and a slot only says where each one
 * goes (`<Host id="basket" />`). Press places them where they always were.
 * The legal pages' Print button is the shop's own too, on screens no skin
 * dresses (`PrintButton`).
 *
 * The theme is held by the app (`ShopApp`, which the demo card can drive), so
 * the theme host reads and sets it through `LookContext`.
 *
 * The nav names the works' own pages after the shop's places (`pages.ts`).
 * While the customer surface keeps the shop from the visitor (`gate.ts`:
 * closed, sign in, not invited) the nav and the basket draw nothing: there
 * is nothing behind them to open. The theme switch stays. A skin package's
 * slot is told they are off (the kit's `HOST_OFF`), so it keeps its header.
 */
import { FolderHeart, Moon, Printer, ShoppingBasket, Sun } from "lucide-react";
import { HOST_OFF } from "@adminiumjs/skin-kit/react";
import { createContext, useContext, type ReactNode } from "react";

import { hasSavedDesigns } from "../../../vendor/customiser/index.js";
import { useI18n, type MessageKey } from "../../i18n/index.tsx";
import { useAfter } from "../after.ts";
import { useHomeOn } from "../home.ts";
import { goView, useShop, type ShopView } from "../store.ts";
import { useOwnerPages } from "./pages.ts";
import type { HostId } from "./props.ts";

/** The look the page is drawn in, and how to change it. */
export const LookContext = createContext<{ theme: "light" | "dark"; setTheme: (next: "light" | "dark") => void }>({ theme: "light", setTheme: () => {} });

const NAV: [ShopView, MessageKey][] = [
  ["products", "chrome.nav.products"],
  ["reorder", "shop.nav.reorder"],
  ["order", "shop.nav.follow"],
  ["findUs", "chrome.nav.findus"],
];

/**
 * The shop's nav: a landmark of its own (`display: contents`, so the words lay
 * out in whatever row holds it), with "Your designs" while this browser holds
 * a design's link, or an order's or a sign-in that names one.
 */
function NavHost() {
  const { t } = useI18n();
  const view = useShop((s) => s.view);
  const held = useShop((s) => hasSavedDesigns(s.held));
  const ordered = useAfter((s) => (s.opened?.read?.jobs ?? s.mine.rows?.jobs ?? []).some((j) => typeof j["design_code"] === "string" && j["design_code"] !== ""));
  // The catalogue is current on its own page and a product's, and on the shop's address while that is the catalogue.
  const home = useHomeOn();
  const current = (target: ShopView) => view === target || (target === "products" && (view === "product" || view === "design" || view === "blank" || (view === "home" && !home)));
  const pages = useOwnerPages();
  const address = useShop((s) => (s.view === "page" ? s.productCode : null));
  const shut = useShop((s) => s.gate !== null);
  if (shut) return null;
  return (
    <nav className="mp-nav-links" aria-label={t("shop.nav.label")}>
      {NAV.map(([target, key]) => (
        <button key={target} type="button" className="mp-nav-item" aria-current={current(target) ? "page" : undefined} onClick={() => goView(target)}>
          {t(key)}
        </button>
      ))}
      {(held || ordered) && (
        <button type="button" className="mp-nav-item mp-nav-designs" aria-current={view === "savedDesign" ? "page" : undefined} onClick={() => goView("savedDesign")}>
          <FolderHeart size={15} aria-hidden="true" />
          {t("after.designs.nav")}
        </button>
      )}
      {/* The works' own pages after the shop's places. */}
      {pages.map((page) => (
        <button key={`page:${page.address}`} type="button" className="mp-nav-item" aria-current={address === page.address ? "page" : undefined} onClick={() => goView("page", page.address)}>
          {page.title}
        </button>
      ))}
    </nav>
  );
}

function BasketHost() {
  const { t, locale } = useI18n();
  const view = useShop((s) => s.view);
  const jobs = useShop((s) => s.basket.length);
  const shut = useShop((s) => s.gate !== null);
  if (shut) return null;
  return (
    <button type="button" className="mp-basket-button" aria-current={view === "basket" ? "page" : undefined} aria-label={t("shop.nav.basketAria", undefined, jobs)} onClick={() => goView("basket")}>
      <ShoppingBasket size={16} aria-hidden="true" />
      <span>{t("chrome.nav.order")}</span>
      {jobs > 0 && <span className="mp-count">{new Intl.NumberFormat(locale).format(jobs)}</span>}
    </button>
  );
}

function ThemeHost() {
  const { t } = useI18n();
  const { theme, setTheme } = useContext(LookContext);
  return (
    <button type="button" className="mp-icon-button" aria-label={t("shop.theme")} title={theme === "dark" ? t("shop.theme.toLight") : t("shop.theme.toDark")} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
      {theme === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
    </button>
  );
}

/** Print the page, or only its model form (`legal.css` keeps the rest off the paper). */
export function printPart(part: "page" | "form"): void {
  if (typeof window === "undefined" || typeof window.print !== "function") return;
  document.body.dataset["print"] = part;
  try {
    window.print();
  } catch {
    // a browser that prints nothing (a test's) says nothing
  } finally {
    delete document.body.dataset["print"];
  }
}

export function PrintButton({ part = "page", label }: { part?: "page" | "form"; label: string }) {
  return (
    <button type="button" className="mp-button lg-print" data-noprint="" onClick={() => printPart(part)}>
      <Printer size={15} aria-hidden="true" />
      {label}
    </button>
  );
}

const HOSTS: Record<HostId, () => ReactNode> = {
  nav: () => <NavHost />,
  basket: () => <BasketHost />,
  theme: () => <ThemeHost />,
};

/** One of the shop's own controls, where a slot places it. */
export function Host({ id }: { id: HostId }) {
  return <>{HOSTS[id]()}</>;
}

/** Whether the surface's gate is up: the nav and the basket are off (a skin's slot keeps its header all the same). */
const gated = (): boolean => useShop.getState().gate !== null;

/** Each host as the kit's runtime takes them (`createSkinBoot`'s `hosts`, wired with the contract). */
export const HOST_DRAWERS: Readonly<Record<HostId, () => ReactNode | typeof HOST_OFF>> = {
  nav: () => (gated() ? HOST_OFF : <NavHost />),
  basket: () => (gated() ? HOST_OFF : <BasketHost />),
  theme: () => <ThemeHost />,
};
