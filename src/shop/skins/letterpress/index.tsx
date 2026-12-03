/**
 * LETTERPRESS'S DRAWINGS OF PRINT SHOP'S SLOTS: Print Shop's own skin, a
 * jobbing printer's proof (comp `Marlow Press Looks`, its
 * `[data-skin=letterpress]` frames and its Tokens screen).
 *
 *   header         a double rule under it, the mark an ink block, the name in
 *                  Zilla Slab, the line in small capitals, the nav in small
 *                  capitals
 *   footer         a double rule over it, the works and its blurb, the two
 *                  columns headed in small capitals, and an imprint line in
 *                  the shop's mono face: the works' line and how to reach it
 *   home.hero      the headline in Zilla Slab inside crop marks, with a
 *                  registration mark over it (decoration, hidden)
 *   home.kinds     a type specimen: each kind's name set large, its sizes in
 *                  small capitals, a dotted leader, its "from" price in mono
 *   home.benefits  numbered plates ("No. 1"), each title in small capitals
 *   product.card   a ruled card: its picture on paper inside crop marks, the
 *                  name in Zilla Slab, its sizes in small capitals, its
 *                  "from" price, and a CMYK strip along its foot (hidden)
 *
 * Each reads only its props (`../../skin/props.ts`) and the shop's own
 * controls (`Host`); every link is the shop's own address (`../parts.tsx`).
 */
import type { HoldLook } from "@adminiumjs/skin-kit";
import type { ComponentType } from "react";

import { Host } from "../../skin/hosts.tsx";
import type { SlotId, SlotProps } from "../../skin/props.ts";
import { Column, Contact, From, Mark, Picture, To } from "../parts.tsx";

/** Letterpress's colours as the owner's accent is held to them: `tokens.test.ts` holds this to `tokens.css`. */
export const LETTERPRESS_LOOK: HoldLook = {
  accent: { light: "#ab301a", dark: "#ff8a68" },
  tokens: {
    light: { "--bg": "#f2ead8", "--surface": "#f9f4e8", "--surface-2": "#efe6d1", "--surface-3": "#e6dbc2", "--border-control": "#7a6b54", "--fg": "#1d1a16", "--fg-muted": "#463f35", "--fg-subtle": "#574e41", "--accent-fg": "#fbf6ea", "--accent-2-fg": "#1d1a16", "--pos": "#2c6a37", "--warn": "#844a00", "--danger": "#a3261d", "--info": "#1f5590" },
    dark: { "--bg": "#16130f", "--surface": "#1e1a15", "--surface-2": "#25201a", "--surface-3": "#2f2921", "--border-control": "#9a8b74", "--fg": "#f1e8d6", "--fg-muted": "#cfc3ad", "--fg-subtle": "#b6aa92", "--accent-fg": "#16130f", "--accent-2-fg": "#16130f", "--pos": "#6cc77f", "--warn": "#e7ac5c", "--danger": "#ff7a6b", "--info": "#82b4ee" },
  },
};

/** The four corners' crop marks and, where asked, a registration mark: a printer's marks, never read out. */
function Marks({ registration }: { registration?: boolean }) {
  return (
    <>
      <span className="lp-crop lp-crop--ss" aria-hidden="true" />
      <span className="lp-crop lp-crop--se" aria-hidden="true" />
      <span className="lp-crop lp-crop--es" aria-hidden="true" />
      <span className="lp-crop lp-crop--ee" aria-hidden="true" />
      {registration === true && <span className="lp-reg" aria-hidden="true" />}
    </>
  );
}

function Header({ brand }: SlotProps["header"]) {
  return (
    <header className="lp-header">
      <div className="lp-header-in">
        <To to="home" className="lp-brand">
          <Mark logo={brand.logo} className="lp-mark" />
          <span className="lp-brand-words">
            <span className="lp-name">{brand.name}</span>
            {brand.tagline !== null && <span className="lp-tagline">{brand.tagline}</span>}
          </span>
        </To>
        <div className="lp-actions">
          <Host id="nav" />
          <Host id="basket" />
          <Host id="theme" />
        </div>
      </div>
    </header>
  );
}

function Footer({ brand, blurb, before, orders, line, contact, t }: SlotProps["footer"]) {
  return (
    <footer className="lp-footer">
      <div className="lp-footer-in">
        <div className="lp-footer-brand">
          <div className="lp-footer-name">
            <Mark logo={brand.logo} className="lp-mark lp-mark--small" size={14} />
            {brand.name}
          </div>
          <p>{blurb}</p>
        </div>
        <Column id="lp-footer-before" head={t.before} links={before} className="lp-footer-col" headClass="lp-footer-head" linkClass="lp-footer-link" />
        <Column id="lp-footer-orders" head={t.orders} links={orders} className="lp-footer-col" headClass="lp-footer-head" linkClass="lp-footer-link" />
      </div>
      {line !== null && (
        <div className="lp-imprint">
          <span>{line}</span>
          <Contact contact={contact} className="lp-imprint-contact" />
        </div>
      )}
    </footer>
  );
}

function Hero({ title, text }: SlotProps["home.hero"]) {
  return (
    <div className="lp-hero">
      <Marks registration />
      <h1 id="mp-products-title" className="lp-hero-title">
        {title}
      </h1>
      <p className="lp-hero-text" dir="auto">{text}</p>
    </div>
  );
}

function Kinds({ items, t }: SlotProps["home.kinds"]) {
  return (
    <section className="lp-kinds" aria-labelledby="mp-kinds-title">
      <h2 id="mp-kinds-title" className="lp-h2">
        {t.title}
      </h2>
      <ul className="lp-kinds-list">
        {items.map((item) => (
          <li key={item.to}>
            <To to={item.to} className="lp-kind">
              <span className="lp-kind-name" dir="auto">{item.name}</span>
              {item.sizes.length > 0 && <span className="lp-kind-meta">{item.sizes.join(" · ")}</span>}
              <span className="lp-kind-leader" aria-hidden="true" />
              <From item={item} from={t.from} className="lp-kind-price" />
            </To>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Benefits({ items }: SlotProps["home.benefits"]) {
  return (
    <div className="lp-benefits">
      {items.map((item, i) => (
        <div key={item.icon} className="lp-benefit">
          <span className="lp-plate mp-mono" aria-hidden="true">
            № {i + 1}
          </span>
          <h3 className="lp-benefit-title">{item.title}</h3>
          <p className="lp-benefit-text">{item.text}</p>
        </div>
      ))}
    </div>
  );
}

function Card({ name, to, picture, icon, size, sizes, fromPrice, fromNote, t }: SlotProps["product.card"]) {
  return (
    <To to={to} className="lp-card">
      <span className="lp-card-art">
        <Picture picture={picture} icon={icon} size={40} className="lp-card-picture" />
        <Marks />
      </span>
      <span className="lp-card-body">
        <span className="lp-card-name" dir="auto">{name}</span>
        <span className="lp-card-sizes">
          {size !== null && !sizes.includes(size) && <span className="mp-mono">{size}</span>}
          {sizes.length > 0 && <span>{sizes.join(" · ")}</span>}
        </span>
        <From item={{ fromPrice, fromNote }} from={t.from} className="lp-card-price" />
      </span>
      <span className="lp-cmyk" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </span>
    </To>
  );
}

/** Letterpress's drawing of each slot. */
export const LETTERPRESS: { [K in SlotId]: ComponentType<SlotProps[K]> } = {
  header: Header,
  footer: Footer,
  "home.hero": Hero,
  "home.kinds": Kinds,
  "home.benefits": Benefits,
  "product.card": Card,
};
