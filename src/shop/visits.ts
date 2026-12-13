/**
 * What the shop tells Adminium for the owner's Visitors tab (Adminium 0.3.98): the screen the customer is shown, by
 * the name the manifest's customer `routes` give it, and a look at one product, by reading its row.
 *
 * Once a change, never a render: each is an effect keyed on a plain value (the screen's name and which one, the
 * product's id), never on a function. Nothing is sent before the shop is drawn, for the gate, or for an address that
 * names nothing. Adminium decides whether any of it is counted, and asks the customer first where the owner said so;
 * the shop keeps no consent of its own.
 */
import { useEffect } from "react";

import { drawnView, useShop, type ShopState, type ShopView } from "./store.ts";

/** Each screen by its name in the manifest's customer `routes`; null: not counted (an address that names nothing). */
export const SCREENS: Readonly<Record<ShopView, string | null>> = {
  home: "home",
  products: "products",
  product: "product",
  design: "design",
  blank: "blank",
  artwork: "artwork",
  basket: "basket",
  confirmed: "confirmed",
  page: "page",
  order: "order",
  find: "find",
  reorder: "reorder",
  proofs: "proofs",
  quotes: "quotes",
  quote: "quote",
  samples: "samples",
  templates: "templates",
  delivery: "delivery",
  findUs: "findUs",
  savedDesign: "customiserDesign",
  legalNotice: "legalNotice",
  terms: "terms",
  privacy: "privacy",
  withdrawalInfo: "withdrawal",
  withdraw: "withdraw",
  signIn: "link",
  // Plan 91.
  reviews: "reviews",
  review: "review",
  missing: null,
};

type Shown = Pick<ShopState, "view" | "gate" | "catalogue" | "legal" | "loading" | "productCode">;

/** Screens that are a new one for each product or page they show. */
const BY_CODE: readonly ShopView[] = ["product", "design", "blank", "page"];

/** The screen shown now and which one it is (`product\nbusiness-cards`); null while the shop is not drawn, or shows the gate. */
export function shownScreen(s: Shown): string | null {
  if (s.loading !== "ok") return null;
  const view = drawnView(s);
  if (view === "gate") return null;
  const name = SCREENS[view];
  if (name === null) return null;
  return BY_CODE.includes(view) ? `${name}\n${s.productCode ?? ""}` : name;
}

/** The product whose page is shown now, by its id; null on any other screen, or for a code no product has. */
export function lookedProduct(s: Shown): string | null {
  if (s.loading !== "ok" || drawnView(s) !== "product") return null;
  const product = s.catalogue?.products.find((p) => p.code === s.productCode);
  return product === undefined ? null : String(product.id);
}

/** Tell Adminium each screen the customer is shown, and each product they look at: once a change. */
export function useCountedVisits(): void {
  const port = useShop((s) => s.port);
  const shown = useShop(shownScreen);
  const product = useShop(lookedProduct);
  useEffect(() => {
    if (shown !== null) port?.seen?.(shown.split("\n")[0]!);
  }, [port, shown]);
  useEffect(() => {
    if (product !== null) port?.looked?.(product);
  }, [port, product]);
}
