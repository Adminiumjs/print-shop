/**
 * The shop's screens as Adminium lists them for the customer side
 * (`surface.json`): a path under the shop's mount, and the name it goes by,
 * as a message every language carries. The shop's own address bar reads
 * `route.ts`; these are the doors into it.
 */
import type { MessageKey } from "../i18n/messages/index.ts";
import type { SurfaceNavEntry } from "@adminiumjs/app-kit/url";

export type ShopNavEntry = SurfaceNavEntry<string> & { labelKey: MessageKey };

export const SHOP_NAV = [
  { id: "home", path: "", view: "home", side: "customer", labelKey: "chrome.nav.products" },
  { id: "basket", path: "basket", view: "basket", side: "customer", labelKey: "chrome.nav.order" },
  { id: "order", path: "order", view: "order", side: "customer", labelKey: "shop.nav.follow" },
  { id: "reorder", path: "reorder", view: "reorder", side: "customer", labelKey: "shop.nav.reorder" },
  { id: "find-us", path: "find-us", view: "findUs", side: "customer", labelKey: "chrome.nav.findus" },
  // Plan 91: every published review (empty until the works publishes one).
  { id: "reviews", path: "reviews", view: "reviews", side: "customer", labelKey: "shop.nav.reviews" },
] as const satisfies readonly ShopNavEntry[];
