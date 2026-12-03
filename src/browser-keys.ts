/**
 * THE NAMES THE SHOP KEEPS THINGS UNDER IN THE BROWSER, ONE SET PER INSTALL.
 *
 * Adminium serves one install of the shop per database. A shop on a domain of
 * its own has an origin of its own, so its basket and session are its own.
 * But every install is also served on the dashboard's host, at
 * `/apps/printing/<name>/customer/`: two shops opened there share one origin,
 * and with fixed names they shared one basket, one language, one theme, the
 * same saved quotes and designs. There, every name carries the install's
 * `<name>` (`printing.shop.basket@<name>`).
 *
 * The bare mount (`/apps/printing/customer/`), a mapped domain and the demo
 * keep the names they always had, so a customer's basket there survives this
 * change with nothing moved.
 */

/** Every name, as the bare mount and a mapped domain use it. */
export const KEYS = {
  basket: "printing.shop.basket",
  designs: "printing.shop.designs",
  quotes: "printing.shop.quotes",
  lookedFor: "printing.shop.lookedFor",
  paying: "printing.shop.paying",
  locale: "print-shop-locale",
  theme: "print-shop-theme",
} as const;

/**
 * The install a page is served for: the `<name>` of
 * `/apps/<app>/<name>/customer/…`, or null on the bare mount (`base`), a
 * domain of the shop's own, the demo or the works' side.
 */
export function instanceOf(pathname: string, base: string): string | null {
  const m = /^\/apps\/[^/]+\/([^/]+)\/customer(?:\/|$)/.exec(pathname);
  if (m === null || m[1] === "customer" || m[1] === "staff") return null;
  const mount = base.endsWith("/") ? base : `${base}/`;
  if (mount !== "/" && pathname.startsWith(mount)) return null;
  return decodeURIComponent(m[1]!);
}

function here(): string | null {
  if (typeof window === "undefined" || typeof window.location === "undefined") return null;
  return instanceOf(window.location.pathname, import.meta.env.BASE_URL ?? "/");
}

/** A name as this page keeps it: with `@<name>` when the shop is served for one install on a shared host. */
export function browserKey(name: string): string {
  const instance = here();
  return instance === null ? name : `${name}@${instance}`;
}
