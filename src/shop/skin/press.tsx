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
import { CalendarCheck, Flag, Printer, Scissors, type LucideIcon } from "lucide-react";
import type { ComponentType } from "react";

import { ProductIcon, tintOf } from "../parts.tsx";
import { goView, useShop } from "../store.ts";
import { Host } from "./hosts.tsx";
import type { SlotId, SlotProps } from "./props.ts";
import { follow, placeOfRoute } from "./routes.ts";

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
        <button type="button" className="mp-brand" onClick={() => goView("products")}>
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

function Footer({ brand, blurb, before, orders, line, contact, t }: SlotProps["footer"]) {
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
        </div>
        <FooterColumn id="mp-footer-before" head={t.before} links={before} />
        <FooterColumn id="mp-footer-orders" head={t.orders} links={orders} />
      </div>
      {line !== null && (
        <div className="mp-footer-bottom">
          <div className="mp-footer-bottom-row">
            <span>{line}</span>
            {contact !== null && (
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

function Kinds({ items, t }: SlotProps["home.kinds"]) {
  const catalogue = useShop((s) => s.catalogue);
  // While the dry run that prices them is out and a price is not yet known, its place shimmers.
  const pricing = useShop((s) => s.fromQuote === null || s.fromQuote.state === "busy");
  return (
    <ul className="mp-grid" aria-label={t.title}>
      {items.map((item) => {
        const code = placeOfRoute(item.to)?.code ?? null;
        const family = catalogue?.products.find((p) => p.code === code)?.family ?? "other";
        return (
          <li key={item.to} className="mp-tile-wrap">
            <button type="button" className="mp-tile" onClick={() => follow(item.to)}>
              <span className={`mp-tile-art ${tintOf(family)}`}>
                {item.picture !== null ? <img src={item.picture.url} alt="" /> : <ProductIcon name={item.icon} size={46} />}
                {item.size !== null && <span className="mp-tile-size mp-mono">{item.size}</span>}
                <span className="mp-tile-family">{item.family}</span>
              </span>
              <span className="mp-tile-body">
                <span className="mp-tile-name">{item.name}</span>
                {item.line !== null && <span className="mp-tile-line">{item.line}</span>}
                <span className="mp-tags">
                  {item.sizes.map((name) => (
                    <span key={name} className="mp-tag">
                      {name}
                    </span>
                  ))}
                </span>
                <span className="mp-from">
                  {item.fromPrice === null ? (
                    pricing && <span className="mp-skel" aria-hidden="true" />
                  ) : (
                    <>
                      <span className="mp-sr">{t.from} </span>
                      <span className="mp-from-price">{item.fromPrice}</span>
                      {item.fromNote !== null && <span className="mp-from-note">{item.fromNote}</span>}
                    </>
                  )}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** The strip's icons, by the names its items carry. */
const STRIP_ICONS: Readonly<Record<string, LucideIcon>> = { printer: Printer, flag: Flag, scissors: Scissors, "calendar-check": CalendarCheck };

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

function Text({ title, text, print, t }: SlotProps["page.text"]) {
  return (
    <>
      <h1 className="mp-h1">{title}</h1>
      {print && <Host id="print" />}
      <div className="lg-text">
        {text.length === 0 ? (
          <p className="lg-empty">{t.notWritten}</p>
        ) : (
          text.map((block, i) => ("p" in block ? <p key={i}>{block.p.map((run) => run.text).join("")}</p> : null))
        )}
      </div>
    </>
  );
}

/** Press's drawing of each slot. */
export const PRESS: { [K in SlotId]: ComponentType<SlotProps[K]> } = {
  header: Header,
  footer: Footer,
  "home.hero": Hero,
  "home.kinds": Kinds,
  "home.benefits": Benefits,
  "page.text": Text,
};
