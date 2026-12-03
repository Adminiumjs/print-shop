/**
 * EDITORIAL'S DRAWINGS OF PRINT SHOP'S SLOTS: the family's magazine skin,
 * redrawn for a print works (comp `Marlow Press Looks`, its
 * `[data-skin=editorial]` frames).
 *
 *   header         a rule above and below, no mark (the works' logo where it
 *                  has one), the name in Fraunces with its line in small
 *                  capitals under it
 *   footer         a heavy rule, the works' name large, its blurb, the two
 *                  columns headed in small capitals, the line and how to
 *                  reach it in the shop's mono face
 *   home.hero      the headline set large under a rule, the line under it
 *   home.kinds     a numbered list in two columns: the number in the
 *                  accent, the name in Fraunces, its "from" price
 *   home.benefits  ruled columns, no icons: the title in small capitals
 *   product.card   no box: a paper tile with the icon, the name in Fraunces,
 *                  its sizes, its "from" price
 *
 * Each reads only its props (`../../skin/props.ts`) and the shop's own
 * controls (`Host`); every link is the shop's own address (`../parts.tsx`).
 */
import type { HoldLook } from "@adminiumjs/skin-kit";
import type { ComponentType } from "react";

import { Host } from "../../skin/hosts.tsx";
import type { SlotId, SlotProps } from "../../skin/props.ts";
import { Column, Contact, From, Picture, To } from "../parts.tsx";

/** Editorial's colours as the owner's accent is held to them: `tokens.test.ts` holds this to `tokens.css`. */
export const EDITORIAL_LOOK: HoldLook = {
  accent: { light: "#8a1d14", dark: "#f2a091" },
  tokens: {
    light: { "--bg": "#f4f0e8", "--surface": "#fbf9f4", "--surface-2": "#f7f3ec", "--surface-3": "#ebe5d9", "--border-control": "#8c8270", "--fg": "#17150f", "--fg-muted": "#47423a", "--fg-subtle": "#57513f", "--accent-fg": "#ffffff", "--accent-2-fg": "#ffffff", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc" },
    dark: { "--bg": "#12110e", "--surface": "#1a1915", "--surface-2": "#211f1a", "--surface-3": "#2b2822", "--border-control": "#8d8676", "--fg": "#f2eee4", "--fg-muted": "#c8c1b2", "--fg-subtle": "#ada596", "--accent-fg": "#17150f", "--accent-2-fg": "#12110e", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff" },
  },
};

/** Two digits, as a magazine numbers its list: 01, 02 … */
const two = (n: number) => String(n).padStart(2, "0");

function Header({ brand }: SlotProps["header"]) {
  return (
    <header className="ed-header">
      <div className="ed-header-in">
        <To to="home" className="ed-brand">
          {brand.logo !== null && <img className="ed-logo" src={brand.logo.url} alt="" />}
          <span className="ed-brand-words">
            <span className="ed-name">{brand.name}</span>
            {brand.tagline !== null && <span className="ed-tagline">{brand.tagline}</span>}
          </span>
        </To>
        <div className="ed-actions">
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
    <footer className="ed-footer">
      <div className="ed-footer-in">
        <div className="ed-footer-brand">
          <div className="ed-footer-name">{brand.name}</div>
          <p>{blurb}</p>
        </div>
        <Column id="ed-footer-before" head={t.before} links={before} className="ed-footer-col" headClass="ed-footer-head" linkClass="ed-footer-link" />
        <Column id="ed-footer-orders" head={t.orders} links={orders} className="ed-footer-col" headClass="ed-footer-head" linkClass="ed-footer-link" />
      </div>
      {line !== null && (
        <div className="ed-footer-bottom">
          <span>{line}</span>
          <Contact contact={contact} className="ed-footer-contact" />
        </div>
      )}
    </footer>
  );
}

function Hero({ title, text }: SlotProps["home.hero"]) {
  return (
    <div className="ed-hero">
      <h1 id="mp-products-title" className="ed-hero-title">
        {title}
      </h1>
      <p className="ed-hero-text" dir="auto">{text}</p>
    </div>
  );
}

function Kinds({ items, t }: SlotProps["home.kinds"]) {
  return (
    <section className="ed-kinds" aria-labelledby="mp-kinds-title">
      <h2 id="mp-kinds-title" className="ed-h2">
        {t.title}
      </h2>
      <ol className="ed-kinds-list">
        {items.map((item, i) => (
          <li key={item.to}>
            <To to={item.to} className="ed-kind">
              <span className="ed-kind-n mp-mono" aria-hidden="true">
                {two(i + 1)}
              </span>
              <span className="ed-kind-name" dir="auto">{item.name}</span>
              <span className="ed-kind-leader" aria-hidden="true" />
              <From item={item} from={t.from} className="ed-kind-price" />
            </To>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Benefits({ items }: SlotProps["home.benefits"]) {
  return (
    <div className="ed-benefits">
      {items.map((item) => (
        <div key={item.icon} className="ed-benefit">
          <h3 className="ed-benefit-title">{item.title}</h3>
          <p className="ed-benefit-text">{item.text}</p>
        </div>
      ))}
    </div>
  );
}

function Card({ name, to, picture, icon, size, sizes, fromPrice, fromNote, t }: SlotProps["product.card"]) {
  return (
    <To to={to} className="ed-card">
      <Picture picture={picture} icon={icon} size={40} className="ed-card-picture" />
      <span className="ed-card-name" dir="auto">{name}</span>
      <span className="ed-card-sizes">
        {size !== null && !sizes.includes(size) && <span className="mp-mono">{size}</span>}
        {sizes.length > 0 && <span>{sizes.join(" · ")}</span>}
      </span>
      <From item={{ fromPrice, fromNote }} from={t.from} className="ed-card-price" />
    </To>
  );
}

/** Editorial's drawing of each slot. */
export const EDITORIAL: { [K in SlotId]: ComponentType<SlotProps[K]> } = {
  header: Header,
  footer: Footer,
  "home.hero": Hero,
  "home.kinds": Kinds,
  "home.benefits": Benefits,
  "product.card": Card,
};
