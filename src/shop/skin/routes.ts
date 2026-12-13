/**
 * A slot's links, both ways: the shop's places as the route ids a slot is
 * given, and a route id back to where it goes.
 *
 * A slot never builds an address: it names a route (`products`,
 * `product:<code>`) and the shop's own router resolves it, so a skin's links
 * follow the shop wherever it is mounted.
 */
import { PAGE_ADDRESS, type Place } from "../route.ts";
import { goView, openProduct } from "../store.ts";
import { FIXED_ROUTES, type FixedRoute, type RouteId } from "./props.ts";

const FIXED: Record<FixedRoute, Place> = {
  home: { view: "home", code: null },
  products: { view: "products", code: null },
  basket: { view: "basket", code: null },
  order: { view: "order", code: null },
  proofs: { view: "proofs", code: null },
  reorder: { view: "reorder", code: null },
  quotes: { view: "quotes", code: null },
  samples: { view: "samples", code: null },
  templates: { view: "templates", code: null },
  delivery: { view: "delivery", code: null },
  "find-us": { view: "findUs", code: null },
  designs: { view: "savedDesign", code: null },
  "legal-notice": { view: "legalNotice", code: null },
  terms: { view: "terms", code: null },
  privacy: { view: "privacy", code: null },
  withdrawal: { view: "withdrawalInfo", code: null },
  withdraw: { view: "withdraw", code: null },
  reviews: { view: "reviews", code: null },
};

/** A product's code as the works writes them: letters, digits and `-_.~`, nothing that could leave the path. */
const CODE = /^[A-Za-z0-9][A-Za-z0-9._~-]{0,119}$/;

const isFixed = (id: string): id is FixedRoute => (FIXED_ROUTES as readonly string[]).includes(id);

/** The place a route id names, or null when it names nothing the shop has. */
export function placeOfRoute(id: string): Place | null {
  if (isFixed(id)) return FIXED[id];
  // One of the works' pages: a Landing page, or the worn skin's own; a bad address names nothing.
  const page = /^page:(.+)$/.exec(id);
  if (page !== null) return PAGE_ADDRESS.test(page[1]!) ? { view: "page", code: page[1]! } : null;
  const m = /^product:(.+)$/.exec(id);
  if (m === null || !CODE.test(m[1]!)) return null;
  return { view: "product", code: m[1]! };
}

/** The route id of a fixed place, or null for one a slot cannot name. */
export function routeOfView(view: Place["view"]): FixedRoute | null {
  return (Object.entries(FIXED) as [FixedRoute, Place][]).find(([, place]) => place.view === view)?.[0] ?? null;
}

/** One of the works' pages' route id (the kit's `page:<address>`). */
export const pageRoute = (address: string): RouteId => `page:${address}`;

/** A product's route id. */
export const productRoute = (code: string): RouteId => `product:${code}`;

/** Follow a route id with the shop's own router; nothing for one it doesn't know. */
export function follow(to: string): void {
  const place = placeOfRoute(to);
  if (place === null) return;
  if (place.view === "product" && place.code !== null) openProduct(place.code);
  else if (place.view === "page") goView("page", place.code);
  else goView(place.view);
}
