/**
 * THE SLOT POINTS: the shop's state, turned into each slot's props.
 *
 * This is the one place that reads the store for a slot. A slot is given
 * plain values (words, figures already formatted, route ids, pictures as
 * `{ url, alt }`) and never a product row, a settings row or the store, so
 * what a skin can show is exactly what is built here.
 */
import { written } from "@adminiumjs/legal-kit";
import { useContext } from "react";

import { useI18n, type MessageKey, type TFunction } from "../../i18n/index.tsx";
import { dayShort, money } from "../format.ts";
import type { Catalogue, Product, Works } from "../port.ts";
import { familyKey, productIconName } from "../parts.tsx";
import { fromFigures, useShop, worksOf } from "../store.ts";
import { LookContext } from "./hosts.tsx";
import type { BenefitItem, Image, KindItem, Link } from "./props.ts";
import { pageLinks, useOwnerPages } from "./pages.ts";
import { productRoute } from "./routes.ts";
import { Slot } from "./slot.tsx";
import { useLook } from "../look.ts";
import { announcementOf, contactLinesOf, footerLinksOf } from "../theme.ts";

/** The works' name as the shop shows it: its own, or the shop's while it has none. */
function nameOf(works: Works | null, t: TFunction): string {
  return works?.name ?? t("chrome.brand");
}

/** The works' logo as a picture, named by the works; null while it has none (the shop's own mark is drawn). */
function logoOf(works: Works | null, name: string): Image {
  return works?.logo != null && works.logo !== "" ? { url: works.logo, alt: name } : null;
}

export function HeaderPoint() {
  const { t } = useI18n();
  // The catalogue's works, or the settings alone where only they were read (a gated shop).
  const works = useShop(worksOf);
  const { theme } = useContext(LookContext);
  const name = nameOf(works, t);
  // The works' own line under its name, or the shop's in the shopper's language while it has none.
  const tagline = works?.tagline != null && works.tagline.trim() !== "" ? works.tagline : t("chrome.brandTag");
  return <Slot id="header" props={{ brand: { name, logo: logoOf(works, name), tagline }, theme }} />;
}

const BEFORE: [Link["to"], MessageKey][] = [
  ["samples", "shop.door.samples"],
  ["templates", "shop.door.templates"],
  ["delivery", "shop.door.delivery"],
];
const ORDERS: [Link["to"], MessageKey][] = [
  ["order", "shop.nav.follow"],
  ["proofs", "shop.footer.proofs"],
  ["quotes", "shop.footer.quotes"],
  ["reorder", "shop.footer.again"],
];

/** The legal band's links, as the band shows them (a page only once it is written): what a footer may repeat. */
function legalLinks(works: Works | null, t: TFunction): Link[] {
  const euOn = works?.euOn === true;
  const page = (text: string | null | undefined, link: Link): Link[] => (written(text) ? [link] : []);
  return [
    ...page(works?.legalNotice, { label: t("legal.band.legalNotice"), to: "legal-notice" }),
    ...page(works?.terms, { label: t("legal.band.terms"), to: "terms" }),
    ...page(works?.privacy, { label: t("legal.band.privacy"), to: "privacy" }),
    ...(euOn ? [...page(works?.withdrawalInfo, { label: t("legal.band.withdrawal"), to: "withdrawal" } as Link), { label: t("legal.band.cancel"), to: "withdraw" } as Link] : []),
  ];
}

export function FooterPoint() {
  const { t } = useI18n();
  const works = useShop(worksOf);
  const look = useLook();
  const { theme } = useContext(LookContext);
  const name = nameOf(works, t);
  // Behind the customer surface's gate only the legal links open: "before you order" and "your orders" are empty.
  const gated = useShop((s) => s.gate !== null);
  // The works' own pages first, then the shop's "before you order" pages.
  const pages = pageLinks(useOwnerPages());
  return (
    <Slot
      id="footer"
      props={{
        brand: { name, logo: logoOf(works, name) },
        blurb: t("shop.footer.blurb"),
        before: gated ? [] : [...pages, ...BEFORE.map(([to, key]) => ({ label: t(key), to }))],
        orders: gated ? [] : ORDERS.map(([to, key]) => ({ label: t(key), to })),
        line: works === null ? null : t("shop.footer.line", { works: works.name, address: works.address ?? "" }),
        contact: works === null ? null : { phone: works.phone, email: works.email, hours: works.hours },
        legal: legalLinks(works, t),
        theme,
        // The works' own lines and its pages elsewhere (Skin pane, 1.2): none until it sets them.
        lines: contactLinesOf(look["footer_contact"]),
        social: footerLinksOf(look["footer_links"]).map((link) => ({ label: link.network, to: link.to })),
      }}
    />
  );
}

/** The works' one line and its link (Skin pane), or nothing while it has none or it is switched off. */
export function AnnouncementPoint() {
  const announcement = announcementOf(useLook());
  return announcement === null ? null : <Slot id="announcement" props={announcement} />;
}

export function HeroPoint({ works }: { works: Works }) {
  const { t } = useI18n();
  return <Slot id="home.hero" props={{ title: t("shop.products.title"), text: works.about ?? t("shop.products.lede") }} />;
}

/** One product as the kinds list gives it: plain words and figures, each already in the shopper's language. */
export function kindItem(product: Product, catalogue: Catalogue, from: { currency: string | null; locale: string; t: TFunction; figures: Record<string, unknown> | null }): KindItem {
  const { t, locale } = from;
  const n = (v: number) => new Intl.NumberFormat(locale).format(v);
  const price = from.figures?.["price"];
  const priced = price !== null && price !== undefined && price !== "";
  const ready = from.figures?.["ready_by"];
  const presets =
    product.kind === "large"
      ? []
      : catalogue.options
          .filter((o) => String(o.productId) === String(product.id) && o.kind === "size")
          .map((o) => catalogue.sizes.find((s) => String(s.id) === String(o.sizeId)))
          .filter((s): s is NonNullable<typeof s> => s !== undefined);
  const first = presets[0];
  return {
    name: product.name,
    to: productRoute(product.code),
    fromPrice: priced ? money(price, from.currency, locale) : null,
    fromNote: !priced ? null : product.kind === "sheet" ? t("shop.products.fromFor", { qty: n(product.fromQty) }) : t("shop.products.fromEach", { w: n(product.defaultWidth ?? 0), h: n(product.defaultHeight ?? 0) }),
    readyBy: typeof ready === "string" && ready !== "" ? dayShort(ready, locale) : null,
    family: t(familyKey(product.family)),
    line: product.line,
    size: product.kind === "large" ? t("shop.products.customSize") : first === undefined ? null : t("shop.mm2", { w: first.width, h: first.height }),
    sizes: product.kind === "large" ? [t("shop.products.customSize")] : presets.slice(0, 4).map((s) => s.name),
    picture: product.photo === null ? null : { url: product.photo, alt: product.name },
    icon: productIconName(product.icon),
  };
}

/** Every product as a kind, in the catalogue's order, each priced as the dry run says. */
function useKinds(catalogue: Catalogue): KindItem[] {
  const { t, locale } = useI18n();
  const currency = useShop((s) => s.config.currency);
  // Read so the list draws again as the dry run's prices come in.
  useShop((s) => s.fromQuote);
  return catalogue.products.map((product) => kindItem(product, catalogue, { currency, locale, t, figures: fromFigures(product) }));
}

/** The home page's kinds: one slot for the whole list. */
export function KindsPoint({ catalogue }: { catalogue: Catalogue }) {
  return <Slot id="home.kinds" props={{ items: useKinds(catalogue) }} />;
}

/**
 * The catalogue's cards: the list is the shop's own (one landmark, named "What we print"), each card a slot of its
 * own (`product.card`), so a skin draws a card and never the list around it.
 */
export function CardsPoint({ catalogue }: { catalogue: Catalogue }) {
  const { t } = useI18n();
  const items = useKinds(catalogue);
  return (
    <ul className="mp-grid" aria-label={t("shop.products.list")}>
      {items.map((item) => (
        <li key={item.to} className="mp-tile-wrap">
          <Slot id="product.card" props={item} />
        </li>
      ))}
    </ul>
  );
}

export function BenefitsPoint({ works }: { works: Works }) {
  const { t } = useI18n();
  const days = works.standardDays ?? 0;
  const items: BenefitItem[] = [
    { icon: "printer", title: t("shop.products.strip.sheet.title"), text: t("shop.products.strip.sheet.body") },
    { icon: "flag", title: t("shop.products.strip.large.title"), text: t("shop.products.strip.large.body") },
    { icon: "scissors", title: t("shop.products.strip.finishing.title"), text: t("shop.products.strip.finishing.body") },
    { icon: "calendar-check", title: t("shop.products.strip.days.title", undefined, days), text: t("shop.products.strip.days.body", { express: works.expressDays ?? 0 }, days) },
  ];
  return <Slot id="home.benefits" props={{ items }} />;
}
