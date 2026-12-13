/**
 * The shop's address bar: which path shows which screen, both ways.
 *
 * The shop's own address is its home page (`home.ts`: the catalogue itself
 * while the works has the home page off, as an update leaves it), and the
 * catalogue is at `products` either way.
 *
 * Paths are relative to where the shop is served (`/apps/printing/customer/`
 * hosted, `/` on its own domain or standalone), so the same bundle reads the
 * same paths wherever it is placed. A product's page carries its code
 * (`product/business-cards`), and the Customiser's two ways in one more step
 * (`product/business-cards/design`, `product/business-cards/blank`). One of
 * the works' own pages is at `pages/<address>` (the skin contract's prefix):
 * a Landing page, or the worn skin package's own.
 */
import type { ShopView } from "./store.ts";

/** A page's address after `pages/`: the Landing pages' slug rule, lower-case letters, digits and dashes. */
export const PAGE_ADDRESS = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;

/** The screens other parts of the shop draw, by their path, with the manifest's route keys. */
export const ELSEWHERE = {
  order: "order",
  find: "find",
  reorder: "reorder",
  proofs: "proofs",
  quotes: "quotes",
  quote: "quote",
  samples: "samples",
  templates: "templates",
  delivery: "delivery",
  findUs: "find-us",
  savedDesign: "design",
  // The legal band's pages and "Cancel a contract".
  legalNotice: "legal-notice",
  terms: "terms",
  privacy: "privacy",
  withdrawalInfo: "withdrawal",
  withdraw: "withdraw",
  // The sign-in link Adminium e-mails lands here, its code in the fragment.
  signIn: "c",
  // Plan 91: every published review (`/reviews?about=<product>` on one product), and the review mail's page
  // (`/review#<token>`).
  reviews: "reviews",
  review: "review",
} as const;
export type Elsewhere = keyof typeof ELSEWHERE;

/**
 * The screens the shop's own router draws, besides `ELSEWHERE`'s: the home page (the shop's own address), the
 * catalogue (`/products`), a product and its two Customiser ways in, artwork, the basket, the confirmation, one of
 * the works' pages (`/pages/<address>`) and the 404.
 */
export const OWN_VIEWS = ["home", "products", "product", "design", "blank", "artwork", "basket", "confirmed", "page", "missing"] as const;

/** Every screen the address bar can name (`placeOf`): what the skin contract's screen lists are held to (N3). */
export const ALL_VIEWS: readonly ShopView[] = [...OWN_VIEWS, ...(Object.keys(ELSEWHERE) as Elsewhere[])];

export interface Place {
  view: ShopView | Elsewhere;
  code: string | null;
}

/** The part of a page's path the shop reads: what follows its own mount. */
export function relativePath(pathname: string, base: string): string {
  const clean = (base.endsWith("/") ? base : `${base}/`).replace(/^\/*/, "/");
  if (pathname.startsWith(clean)) return pathname.slice(clean.length);
  // Mounted for one of several databases, a name before the side: `/apps/printing/<name>/customer/…`.
  const side = /^\/apps\/[^/]+\/(?:[^/]+\/)?customer\/(.*)$/.exec(pathname);
  if (side !== null) return side[1] ?? "";
  return pathname.replace(/^\/+/, "");
}

export function placeOf(relative: string): Place {
  let parts: string[];
  try {
    parts = relative.split("/").filter((p) => p !== "").map((p) => decodeURIComponent(p));
  } catch {
    // Not an address the shop wrote (a stray `%`): no page.
    return { view: "missing", code: null };
  }
  if (parts.length === 0) return { view: "home", code: null };
  const [first, code, more] = parts;
  // `/pages/<address>`: one of the works' pages (a Landing page, or the worn skin's own); a bad address is no page.
  if (first === "pages" && parts.length === 2) return PAGE_ADDRESS.test(code!) ? { view: "page", code: code! } : { view: "missing", code: null };
  // `/product` alone (the manifest's product route, with no product named): the products.
  if (first === "product" && code === undefined) return { view: "products", code: null };
  if (first === "product" && code !== undefined) {
    if (more === undefined) return { view: "product", code };
    if ((more === "design" || more === "blank") && parts.length === 3) return { view: more, code };
  }
  if (parts.length === 1) {
    if (first === "products") return { view: "products", code: null };
    if (first === "artwork") return { view: "artwork", code: null };
    if (first === "basket") return { view: "basket", code: null };
    if (first === "confirmed") return { view: "confirmed", code: null };
    const elsewhere = (Object.entries(ELSEWHERE) as [Elsewhere, string][]).find(([, path]) => path === first);
    if (elsewhere !== undefined) return { view: elsewhere[0], code: null };
  }
  return { view: "missing", code: null };
}

export function pathOf(place: Place): string {
  switch (place.view) {
    case "home":
    case "missing":
      return "";
    case "products":
      return "products";
    case "product":
      return `product/${encodeURIComponent(place.code ?? "")}`;
    case "design":
    case "blank":
      return `product/${encodeURIComponent(place.code ?? "")}/${place.view}`;
    case "artwork":
    case "basket":
    case "confirmed":
      return place.view;
    case "page":
      return `pages/${encodeURIComponent(place.code ?? "")}`;
    // The reviews page standing on one product carries it in the query: `reviews?about=12`.
    case "reviews":
      return place.code === null ? "reviews" : `reviews?about=${encodeURIComponent(place.code)}`;
    default:
      return ELSEWHERE[place.view];
  }
}

/** The mount the shop is served at: Vite's base, as built. */
export function mountBase(): string {
  return import.meta.env.BASE_URL ?? "/";
}

/** The page's mount as the address bar shows it (a mount for one database keeps its name). */
function liveBase(pathname: string, base: string): string {
  const clean = base.endsWith("/") ? base : `${base}/`;
  if (pathname.startsWith(clean)) return clean;
  const side = /^(\/apps\/[^/]+\/(?:[^/]+\/)?customer\/)/.exec(pathname);
  return side?.[1] ?? clean;
}

/** A place's address where the shop is served now: for a link that opens it in a new tab (the legal pages). */
export function hrefOf(place: Place): string {
  return `${liveBase(window.location.pathname, mountBase())}${pathOf(place)}`;
}

/**
 * Keep the address and the screen together: a move writes the path, the
 * back button reads it. `go` opens the screen a path names.
 */
export function attachShopUrl(go: (place: Place) => void): { push: (place: Place) => void; current: () => Place; detach: () => void } {
  const base = () => liveBase(window.location.pathname, mountBase());
  const current = () => {
    const place = placeOf(relativePath(window.location.pathname, mountBase()));
    // `/reviews?about=<product>`: the reviews page, standing on that product.
    const about = place.view === "reviews" ? new URLSearchParams(window.location.search).get("about") : null;
    return about === null || about === "" ? place : { ...place, code: about };
  };
  const onPop = () => go(current());
  window.addEventListener("popstate", onPop);
  return {
    current,
    push(place) {
      const path = `${base()}${pathOf(place)}`;
      if (path === `${window.location.pathname}${window.location.search}` || (place.view !== "reviews" && path === window.location.pathname)) return;
      window.history.pushState(window.history.state, "", path);
    },
    detach: () => window.removeEventListener("popstate", onPop),
  };
}
