/**
 * PRESS: THE SHOP'S BUILT-IN DRAWING OF EACH SLOT.
 *
 * Press is today's look (its shown name is the app's own, never the demo
 * works'). Each drawing is given the slot's props (`props.ts`) and draws
 * exactly what the shop drew before the slots were cut: the same elements,
 * classes and words, so the visual run sees no change. A skin package draws
 * the same slots from the same props; where the kit refuses one, Press's is
 * drawn.
 *
 * Press is the app's own code, so beyond its props it may read the store for
 * what only it draws: which page is current (a link's `aria-current`), a
 * product's family tint, and the skeleton while the "from" prices are worked
 * out.
 */
import { Printer } from "lucide-react";
import type { ComponentType } from "react";

import { ProductIcon, STRIP_ICONS, tintOf } from "../parts.tsx";
import { goView, useShop } from "../store.ts";
import { Host } from "./hosts.tsx";
import type { SlotId, SlotProps } from "./props.ts";
import { follow, placeOfRoute } from "./routes.ts";
import { AnnouncementLine, Contact, Social } from "../skins/parts.tsx";

/** The look's id, for tests and classes; what an owner reads is the app's own name for it. */
export const PRESS_ID = "press";

function BrandMark({ logo, size, icon }: { logo: SlotProps["header"]["brand"]["logo"]; size: number; icon: number }) {
  // The name beside it says who it is, so a logo is not read out twice.
  return logo !== null ? <img className="mp-brand-logo" src={logo.url} alt="" width={size} height={size} /> : <Printer size={icon} aria-hidden="true" />;
}

function Header({ brand }: SlotProps["header"]) {
  return (
    <header className="mp-header">
      <div className="mp-header-row">
        <button type="button" className="mp-brand" onClick={() => goView("home")}>
          <span className={brand.logo !== null ? "mp-brand-mark mp-brand-mark--logo" : "mp-brand-mark"}>
            <BrandMark logo={brand.logo} size={34} icon={18} />
          </span>
          <span className="mp-brand-text">
            <span className="mp-brand-name">{brand.name}</span>
            {brand.tagline !== null && <span className="mp-brand-tag">{brand.tagline}</span>}
          </span>
        </button>
        <div className="mp-nav">
          <Host id="nav" />
          <Host id="basket" />
          <Host id="theme" />
        </div>
      </div>
    </header>
  );
}

function FooterColumn({ id, head, links }: { id: string; head: string; links: SlotProps["footer"]["before"] }) {
  // No links (behind a customer surface's gate): no column, never an empty landmark.
  if (links.length === 0) return null;
  return (
    <nav className="mp-footer-col" aria-labelledby={id}>
      <h2 id={id} className="mp-footer-head">
        {head}
      </h2>
      {links.map((link) => (
        <button key={link.to} type="button" className="mp-footer-link" onClick={() => follow(link.to)}>
          {link.label}
        </button>
      ))}
    </nav>
  );
}

/** The works' one line above the header, on the accent: its link and the focus ring in the accent's own words (CD36). */
function Announcement(props: SlotProps["announcement"]) {
  return <AnnouncementLine {...props} className="mp-ann--press" on="accent" />;
}

function Footer({ brand, blurb, before, orders, line, contact, lines, social, t }: SlotProps["footer"]) {
  return (
    <footer className="mp-footer">
      <div className="mp-footer-top">
        <div className="mp-footer-brand">
          <div className="mp-footer-mark">
            <span className={brand.logo !== null ? "mp-footer-mark--logo" : undefined}>
              <BrandMark logo={brand.logo} size={26} icon={14} />
            </span>
            {brand.name}
          </div>
          <p>{blurb}</p>
          <Social social={social} className="mp-footer-social" linkClass="mp-footer-social-link" />
        </div>
        <FooterColumn id="mp-footer-before" head={t.before} links={before} />
        <FooterColumn id="mp-footer-orders" head={t.orders} links={orders} />
      </div>
      {line !== null && (
        <div className="mp-footer-bottom">
          <div className="mp-footer-bottom-row">
            <span>{line}</span>
            {lines.length > 0 ? (
              <Contact contact={contact} lines={lines} className="mp-footer-contact" />
            ) : contact !== null && (
              <span className="mp-footer-contact">
                {contact.phone !== null && (
                  <a className="mp-mono" href={`tel:${contact.phone.replace(/\s/g, "")}`}>
                    {contact.phone}
                  </a>
                )}
                {contact.email !== null && <a href={`mailto:${contact.email}`}>{contact.email}</a>}
                {contact.hours !== null && <span>{contact.hours}</span>}
              </span>
            )}
          </div>
        </div>
      )}
    </footer>
  );
}

function Hero({ title, text }: SlotProps["home.hero"]) {
  return (
    <div className="mp-intro">
      <h1 id="mp-products-title">{title}</h1>
      <p>{text}</p>
    </div>
  );
}

/**
 * A product's card on the catalogue: its family's tint (or its photo) with its first size and its family on it, then
 * its name, the works' line, its sizes and its "from" price. The list around it is the shop's (`CardsPoint`).
 */
function Card({ name, to, picture, icon, size, family, line, sizes, fromPrice, fromNote, t }: SlotProps["product.card"]) {
  const catalogue = useShop((s) => s.catalogue);
  // While the dry run that prices them is out and a price is not yet known, its place shimmers.
  const pricing = useShop((s) => s.fromQuote === null || s.fromQuote.state === "busy");
  const code = placeOfRoute(to)?.code ?? null;
  const tint = catalogue?.products.find((p) => p.code === code)?.family ?? "other";
  return (
    <button type="button" className="mp-tile" onClick={() => follow(to)}>
      <span className={`mp-tile-art ${tintOf(tint)}`}>
        {picture !== null ? <img src={picture.url} alt="" /> : <ProductIcon name={icon} size={46} />}
        {size !== null && <span className="mp-tile-size mp-mono">{size}</span>}
        <span className="mp-tile-family">{family}</span>
      </span>
      <span className="mp-tile-body">
        <span className="mp-tile-name">{name}</span>
        {line !== null && <span className="mp-tile-line">{line}</span>}
        <span className="mp-tags">
          {sizes.map((one) => (
            <span key={one} className="mp-tag">
              {one}
            </span>
          ))}
        </span>
        <span className="mp-from">
          {fromPrice === null ? (
            pricing && <span className="mp-skel" aria-hidden="true" />
          ) : (
            <>
              <span className="mp-sr">{t.from} </span>
              <span className="mp-from-price">{fromPrice}</span>
              {fromNote !== null && <span className="mp-from-note">{fromNote}</span>}
            </>
          )}
        </span>
      </span>
    </button>
  );
}

/**
 * The home page's kinds, as a list to read down: each kind's name, its sizes and its "from" price, one row each,
 * every row a way to its page. The catalogue's cards are at `/products`.
 */
function Kinds({ items, t }: SlotProps["home.kinds"]) {
  return (
    <section className="mp-kinds-block" aria-labelledby="mp-kinds-title">
      <h2 id="mp-kinds-title" className="mp-sec-h">
        {t.title}
      </h2>
      <ul className="mp-kinds">
        {items.map((item) => (
          <li key={item.to}>
            <button type="button" className="mp-kind" onClick={() => follow(item.to)}>
              <span className="mp-kind-name">{item.name}</span>
              {item.sizes.length > 0 && <span className="mp-kind-meta">{item.sizes.join(" · ")}</span>}
              {item.fromPrice !== null && (
                <span className="mp-kind-price">
                  {t.from} <span className="mp-mono mp-kind-figure">{item.fromPrice}</span>
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Benefits({ items }: SlotProps["home.benefits"]) {
  return (
    <div className="mp-strip">
      {items.map((item) => {
        const Icon = STRIP_ICONS[item.icon] ?? Printer;
        return (
          <div key={item.icon} className="mp-strip-item">
            <span className="mp-strip-icon">
              <Icon size={18} aria-hidden="true" />
            </span>
            <div className="mp-strip-title">{item.title}</div>
            <div className="mp-strip-body">{item.text}</div>
          </div>
        );
      })}
    </div>
  );
}

/** Press's drawing of each slot. */
export const PRESS: { [K in SlotId]: ComponentType<SlotProps[K]> } = {
  announcement: Announcement,
  header: Header,
  footer: Footer,
  "home.hero": Hero,
  "home.kinds": Kinds,
  "home.benefits": Benefits,
  "product.card": Card,
};
