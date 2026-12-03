/**
 * POSTER'S DRAWINGS OF PRINT SHOP'S SLOTS: the family's loud, screen-printed
 * skin, redrawn for a print works (comp `Marlow Press Looks`, its
 * `[data-skin=poster]` frames).
 *
 *   header         an outlined bar on the page, the mark a tomato disc, the
 *                  name in Bricolage Grotesque, the nav as outlined chips
 *   footer         an outlined card: the works and its blurb, the two
 *                  columns, the line and how to reach it, and the works' name
 *                  set huge across the foot (decoration, hidden)
 *   home.hero      the headline at poster size, the line under it, and a
 *                  stack of colour blocks beside it (decoration, hidden)
 *   home.kinds     colour-block tiles, each kind's name big, its sizes, its
 *                  "from" price in a chip
 *   home.benefits  outlined cards, the icon on an accent disc
 *   product.card   an outlined card with a hard shadow, a flat colour block
 *                  for its picture, its sizes and its "from" price in a chip
 *
 * Each reads only its props (`../../skin/props.ts`) and the shop's own
 * controls (`Host`); every link is the shop's own address (`../parts.tsx`).
 */
import type { HoldLook } from "@adminiumjs/skin-kit";
import type { ComponentType } from "react";

import { ShopIcon } from "../../parts.tsx";
import { Host } from "../../skin/hosts.tsx";
import type { SlotId, SlotProps } from "../../skin/props.ts";
import { Column, Contact, cycleOf, From, Mark, Picture, To } from "../parts.tsx";

/** Poster's colours as the owner's accent is held to them: `tokens.test.ts` holds this to `tokens.css`. */
export const POSTER_LOOK: HoldLook = {
  accent: { light: "#1c3dd1", dark: "#93a8ff" },
  tokens: {
    light: { "--bg": "#fff8e6", "--surface": "#ffffff", "--surface-2": "#fff2d1", "--surface-3": "#ffe6a6", "--border-control": "#18181c", "--fg": "#111114", "--fg-muted": "#3b3b43", "--fg-subtle": "#4a4a53", "--accent-fg": "#ffffff", "--accent-2-fg": "#111114", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc" },
    dark: { "--bg": "#0e0e11", "--surface": "#18181d", "--surface-2": "#202027", "--surface-3": "#2b2b34", "--border-control": "#f3f1ea", "--fg": "#f8f6f0", "--fg-muted": "#cecbc3", "--fg-subtle": "#b3b0a8", "--accent-fg": "#0e0e11", "--accent-2-fg": "#0e0e11", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff" },
  },
};

function Header({ brand }: SlotProps["header"]) {
  return (
    <header className="po-header">
      <div className="po-header-in">
        <To to="home" className="po-brand">
          <Mark logo={brand.logo} className="po-mark" />
          <span className="po-brand-words">
            <span className="po-name">{brand.name}</span>
            {brand.tagline !== null && <span className="po-tagline">{brand.tagline}</span>}
          </span>
        </To>
        <div className="po-actions">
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
    <footer className="po-footer">
      <div className="po-footer-card">
        <div className="po-footer-top">
          <div className="po-footer-brand">
            <div className="po-footer-name">
              <Mark logo={brand.logo} className="po-mark po-mark--small" size={14} />
              {brand.name}
            </div>
            <p>{blurb}</p>
          </div>
          <Column id="po-footer-before" head={t.before} links={before} className="po-footer-col" headClass="po-footer-head" linkClass="po-footer-link" />
          <Column id="po-footer-orders" head={t.orders} links={orders} className="po-footer-col" headClass="po-footer-head" linkClass="po-footer-link" />
        </div>
        {line !== null && (
          <div className="po-footer-bottom">
            <span>{line}</span>
            <Contact contact={contact} className="po-footer-contact" />
          </div>
        )}
      </div>
      <div className="po-giant" aria-hidden="true">
        {brand.name}
      </div>
    </footer>
  );
}

function Hero({ title, text }: SlotProps["home.hero"]) {
  return (
    <div className="po-hero">
      <div className="po-hero-words">
        <h1 id="mp-products-title" className="po-hero-title">
          {title}
        </h1>
        <p className="po-hero-text" dir="auto">{text}</p>
      </div>
      <div className="po-hero-blocks" aria-hidden="true">
        <span className="po-block po-block--a" />
        <span className="po-block po-block--b" />
        <span className="po-block po-block--c" />
      </div>
    </div>
  );
}

function Kinds({ items, t }: SlotProps["home.kinds"]) {
  return (
    <section className="po-kinds" aria-labelledby="mp-kinds-title">
      <h2 id="mp-kinds-title" className="po-h2">
        {t.title}
      </h2>
      <ul className="po-kinds-list">
        {items.map((item) => (
          <li key={item.to}>
            <To to={item.to} className={`po-kind po-tone--${String(cycleOf(item.to, 4))}`}>
              <span className="po-kind-name" dir="auto">{item.name}</span>
              {item.sizes.length > 0 && <span className="po-kind-meta">{item.sizes.join(" · ")}</span>}
              <From item={item} from={t.from} className="po-chip" />
            </To>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Benefits({ items }: SlotProps["home.benefits"]) {
  return (
    <div className="po-benefits">
      {items.map((item) => (
        <div key={item.icon} className="po-benefit">
          <ShopIcon name={item.icon} size={18} className="po-benefit-icon" />
          <h3 className="po-benefit-title">{item.title}</h3>
          <p className="po-benefit-text">{item.text}</p>
        </div>
      ))}
    </div>
  );
}

function Card({ name, to, picture, icon, size, family, sizes, fromPrice, fromNote, t }: SlotProps["product.card"]) {
  return (
    <To to={to} className="po-card">
      <span className={`po-card-art po-tone--${String(cycleOf(to, 3))}`}>
        <Picture picture={picture} icon={icon} size={42} className="po-card-picture" />
        <span className="po-card-family">{family}</span>
      </span>
      <span className="po-card-body">
        <span className="po-card-name" dir="auto">{name}</span>
        <span className="po-card-sizes">
          {size !== null && !sizes.includes(size) && <span className="mp-mono">{size}</span>}
          {sizes.length > 0 && <span>{sizes.join(" · ")}</span>}
        </span>
        <From item={{ fromPrice, fromNote }} from={t.from} className="po-chip" />
      </span>
    </To>
  );
}

/** Poster's drawing of each slot. */
export const POSTER: { [K in SlotId]: ComponentType<SlotProps[K]> } = {
  header: Header,
  footer: Footer,
  "home.hero": Hero,
  "home.kinds": Kinds,
  "home.benefits": Benefits,
  "product.card": Card,
};
