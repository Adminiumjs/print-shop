/**
 * THE SHOP'S SKIN SLOTS AND THEIR PROPS, AS TYPES.
 *
 * The shop's chrome is cut into slots a look may draw: the header and the
 * footer on every screen, the home page's three sections (the hero, the
 * catalogue's kinds and the reasons to order with the works) and the text of
 * a text page. Each slot is given exactly the props below and nothing else,
 * so a skin sees what the shop chooses to show and never the store behind
 * it. Press (`press.tsx`) is the built-in drawing of each, from the same
 * props. The contract as data (`skin-contract.json`) is written from this
 * file when the shop's contract is frozen.
 *
 * Never inside a slot, whatever the look (comp map CD32–34, CD42): the legal
 * band (`LegalBand.tsx`, after the footer; the footer is given its links
 * read-only as `legal`, so a skin may repeat them, never replace them), the
 * contract buttons ("Order and pay", "Accept and pay"), every figure on the
 * configurator, the basket and an order, the made-to-design line and the
 * guarantee box above the order button, and the EU's model withdrawal form
 * (the shop's block after `page.text`). The Customiser's design screen and
 * every screen that takes an order or money is a rules screen and draws no
 * slot of its own (`FREE_VIEWS` lists the screens a skin may dress).
 *
 * Prop kinds, as the kit names them:
 *   text    plain words, the shop's or the works'
 *   figure  words drawn in the shop's mono face: a price, a size, a day
 *   image   `{ url, alt } | null`, only ever drawn through `src`
 *   route   a route id the shop's router resolves (`products`, `product:<code>`)
 *   icon    one of the shop's own icon names
 *   rich    the kit's rich text (paragraphs)
 * The shop's words for a slot come as `t`, each already in the shopper's
 * language.
 */
import type { Figure, Image, Link as KitLink, Rich } from "@adminiumjs/skin-kit";

import type { ShopView } from "../store.ts";

/** The fixed routes a slot may link to; `product:<code>` names one product. */
export const FIXED_ROUTES = [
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
] as const;
export type FixedRoute = (typeof FIXED_ROUTES)[number];
export type RouteId = FixedRoute | `product:${string}`;

export type { Figure, Image };
export type Link = KitLink<RouteId>;

/** One kind of printed thing the works sells, as the catalogue lists it on the home page. */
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
  /** The shop's own icon for it, drawn while it has no photo. */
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
    t: Words<"before" | "orders">;
  };
  "home.hero": { title: string; text: string; t: Words<never> };
  "home.kinds": { items: KindItem[]; t: Words<"title" | "from"> };
  "home.benefits": { items: BenefitItem[]; t: Words<never> };
  "page.text": {
    title: string;
    /** The works' text, a paragraph for each run of lines between blank lines; none while it is not written. */
    text: Rich;
    /** Whether the page offers the shop's Print button (the `print` host). */
    print: boolean;
    t: Words<"notWritten">;
  };
}

export type SlotId = keyof SlotProps;

export const SLOT_IDS = ["header", "footer", "home.hero", "home.kinds", "home.benefits", "page.text"] as const satisfies readonly SlotId[];

/**
 * The shop's own controls a skin may place in a slot but never change: each
 * is drawn by the shop (`hosts.tsx`).
 */
export const HOST_IDS = ["nav", "basket", "theme", "print"] as const;
export type HostId = (typeof HOST_IDS)[number];

/** Which hosts each slot may place. */
export const SLOT_HOSTS: Partial<Record<SlotId, readonly HostId[]>> = {
  header: ["nav", "basket", "theme"],
  "page.text": ["print"],
};

/** The slots a rules screen still draws: header and footer only. */
export const RULES_SLOTS = ["header", "footer"] as const satisfies readonly SlotId[];

/**
 * The screens a skin may dress (the kit's `free` list). Every other view is a
 * rules screen, the kit's fail-closed default: the product page and its
 * Customiser (design, blank), artwork, the basket, the confirmation, every
 * screen after an order, sample packs (a form), the sign-in link's page, the
 * legal pages and "Cancel a contract".
 */
export const FREE_VIEWS = ["products", "templates", "delivery", "findUs", "missing"] as const satisfies readonly ShopView[];
