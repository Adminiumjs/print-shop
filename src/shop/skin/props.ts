/**
 * THE SHOP'S SKIN SLOTS AND THEIR PROPS, AS TYPES.
 *
 * The shop's chrome is cut into slots a look may draw: the header and the
 * footer on every screen, the home page's three sections (the hero, the
 * catalogue's kinds and the reasons to order with the works), and the
 * catalogue's product card (contract 1.1), one slot per product on
 * `/products`. Each slot is given exactly the props below and nothing else,
 * so a skin sees what the shop chooses to show and never the store behind
 * it. Press (`press.tsx`) is the built-in drawing of each, from the same
 * props. The contract as data (`public/skin-contract.json`, released ones in
 * `skin-contracts/`) says the same, and `contract.test.ts` holds the two
 * together.
 *
 * Never inside a slot, whatever the look (comp map CD32–34, CD42): the legal
 * band (`LegalBand.tsx`, after the footer; the footer is given its links
 * read-only as `legal`, so a skin may repeat them, never replace them), the
 * contract buttons ("Order and pay", "Accept and pay"), every figure on the
 * configurator, the basket and an order, the made-to-design line and the
 * guarantee box above the order button, the legal text pages with their
 * Print button and the EU's model withdrawal form. The Customiser's design
 * screen and every screen that takes an order or money is a rules screen and
 * draws no slot of its own (`FREE_VIEWS` lists the screens a skin may dress).
 *
 * The announcement (contract 1.2): one line of the works' plain words and an
 * optional link the shop checked (`../theme.ts`), set on the works' Skin pane,
 * drawn above the header on every screen. On a rules screen a skin package's
 * drawing of it is not used: the shop draws its own there. The footer (1.2)
 * also gets the works' own lines and its pages elsewhere from the same pane.
 *
 * No text page slot: the shop's only text pages are its legal pages, which
 * are rules screens, and a rules screen's main content carries no slot
 * (CD42). The works' own pages at `/pages/<address>` (a live Landing page,
 * or the worn skin package's own) are drawn by the kit's page renderer on a
 * free screen; the nav host names them after the shop's places, and the
 * footer's "before you order" links start with them (`page:<address>`).
 *
 * Prop kinds, as the kit names them:
 *   text    plain words, the shop's or the works'
 *   figure  words drawn in the shop's mono face: a price, a size, a day
 *   image   `{ url, alt } | null`, only ever drawn through `src`
 *   route   a route id the shop's router resolves (`products`, `product:<code>`)
 *   icon    one of the shop's own icon names (`SHOP_ICONS`)
 * The shop's words for a slot come as `t`, each already in the shopper's
 * language.
 */
import type { Figure, Image, Link as KitLink } from "@adminiumjs/skin-kit";

import type { ShopView } from "../store.ts";

/** The fixed routes a slot may link to; `product:<code>` names one product. */
export const FIXED_ROUTES = [
  "home",
  "products",
  "basket",
  "order",
  "proofs",
  "reorder",
  "quotes",
  "samples",
  "templates",
  "delivery",
  "find-us",
  "designs",
  "legal-notice",
  "terms",
  "privacy",
  "withdrawal",
  "withdraw",
  // 1.5 (plan 91): every published review.
  "reviews",
] as const;
export type FixedRoute = (typeof FIXED_ROUTES)[number];
/** A fixed route, one product (`product:<code>`), or one of the works' pages (`page:<address>`, kit 1.1). */
export type RouteId = FixedRoute | `product:${string}` | `page:${string}`;

export type { Figure, Image };
export type Link = KitLink<RouteId>;

/** One kind of printed thing the works sells, as the home page's kinds and the catalogue's cards give it. */
export interface KindItem {
  name: string;
  to: RouteId;
  /** Its "from" price ("£24.00"): the job's own price in Adminium's dry run at its "from" quantity; null while it is priced or when it can't be. */
  fromPrice: Figure | null;
  /** What the "from" price buys ("for 500", "each, 841×594mm"); null with no price. */
  fromNote: string | null;
  /** The day a standard job ordered now is ready ("Mon 10 Aug"), as Adminium stamps it; null while it is priced. */
  readyBy: Figure | null;
  /** Its family, in the shopper's language ("Cards"). */
  family: string;
  /** The works' own line under its name; null when it has none. */
  line: string | null;
  /** Its first size ("85×55mm"), or "custom size" for a large-format job; null with no size set. */
  size: Figure | null;
  /** Up to four of its sizes' names ("A6", "A5"…). */
  sizes: string[];
  picture: Image;
  /** The shop's own icon for it (one of `SHOP_ICONS`), drawn while it has no photo. */
  icon: string;
}

/** One reason to order with the works, as the home page's strip says it. */
export interface BenefitItem {
  icon: string;
  title: string;
  text: string;
}

/** A slot's own words, each in the shopper's language. */
type Words<K extends string> = { readonly [k in K]: string };

export interface SlotProps {
  /** One line of the works' own words, and its link: a page of the shop's (a route id), or an `https:` or `mailto:` address. */
  announcement: {
    text: string;
    /** The link's words and its target, checked by the shop (`../theme.ts`); null when it has none. */
    link: { label: string; to: string } | null;
    t: Words<"label">;
  };
  header: {
    brand: { name: string; logo: Image; tagline: string | null };
    theme: "light" | "dark";
    t: Words<"home">;
  };
  footer: {
    brand: { name: string; logo: Image };
    /** The works' own line about itself. */
    blurb: string;
    /** "Before you order": sample packs, templates, delivery. */
    before: Link[];
    /** "Your orders": follow an order, proofs, saved quotes, order again. */
    orders: Link[];
    /** "© Marlow Press · 3 Market Square, …": the works' name and address; null before the shop has loaded. */
    line: string | null;
    /** How to reach the works; null before the shop has loaded. */
    contact: { phone: Figure | null; email: string | null; hours: string | null } | null;
    /** The legal band's links, read-only: a footer may repeat them, the band is drawn after it all the same. */
    legal: Link[];
    theme: "light" | "dark";
    /** The works' own lines (Skin pane), plain words, at most four: drawn in place of `contact` (1.2). */
    lines: string[];
    /** The works' pages elsewhere (Skin pane): a network's name and its `https:` address, at most six (1.2). */
    social: { label: string; to: string }[];
    t: Words<"before" | "orders">;
  };
  "home.hero": { title: string; text: string; t: Words<never> };
  "home.kinds": { items: KindItem[]; t: Words<"title" | "from"> };
  "home.benefits": { items: BenefitItem[]; t: Words<never> };
  /**
   * One product on the catalogue (`/products`): the kind's own props, one card a slot. The VAT line under the
   * list is the shop's, once, outside every card (CD39).
   */
  "product.card": KindItem & { t: Words<"from"> };
}

export type SlotId = keyof SlotProps;

export const SLOT_IDS = ["announcement", "header", "footer", "home.hero", "home.kinds", "home.benefits", "product.card"] as const satisfies readonly SlotId[];

/**
 * The shop's own controls a skin may place in a slot but never change: each
 * is drawn by the shop (`hosts.tsx`).
 */
export const HOST_IDS = ["nav", "basket", "theme"] as const;
export type HostId = (typeof HOST_IDS)[number];

/** Which hosts each slot may place. */
export const SLOT_HOSTS: Partial<Record<SlotId, readonly HostId[]>> = {
  header: ["nav", "basket", "theme"],
};

/** The slots a rules screen still draws: header and footer only. */
export const RULES_SLOTS = ["header", "footer"] as const satisfies readonly SlotId[];

/**
 * The screens a skin may dress (the kit's `free` list, by the shop's view
 * names; the contract writes them `kebab-case`). Every other view is a rules
 * screen, the kit's fail-closed default: the product page and its Customiser
 * (design, blank), artwork, the basket, the confirmation, every screen after
 * an order, sample packs (a form), the sign-in link's page, the legal pages
 * and "Cancel a contract". The contract lists each of them as `rules` too, so
 * Studio and a skin's author read the same list (`contract.test.ts`).
 */
export const FREE_VIEWS = ["home", "products", "templates", "delivery", "findUs", "page", "missing"] as const satisfies readonly ShopView[];
