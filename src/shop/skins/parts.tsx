/**
 * WHAT THE BUILT-IN SKINS' DRAWINGS SHARE: a route id's link, the works'
 * mark, a product's picture or icon, a kind's "from" price, the footer's ways
 * to reach the works. Each reads only the slot's props (`../skin/props.ts`)
 * and the shop's own parts and router, never the store's rows.
 *
 * Every link is a real link to the shop's own address for its route (so it
 * opens in a new tab too), followed by the shop's router on a plain click.
 * Every figure (a price, a size, a phone number) is drawn in the shop's mono
 * face (`mp-mono`), whatever the skin's faces.
 */
import { Printer } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";

import { ProductIcon } from "../parts.tsx";
import { hrefOf } from "../route.ts";
import type { Image, KindItem, SlotProps } from "../skin/props.ts";
import { follow, placeOfRoute } from "../skin/routes.ts";

/** A route id as a link to the shop's own address for it, followed by the shop's router on a plain click. */
export function To({ to, className, children, current }: { to: string; className: string; children: ReactNode; current?: boolean }) {
  const place = placeOfRoute(to);
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    // A new tab or window keeps the browser's own way; a plain click stays in the page.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    follow(to);
  };
  return (
    <a href={place === null ? undefined : hrefOf(place)} className={className} onClick={onClick} {...(current === true ? { "aria-current": "page" as const } : {})}>
      {children}
    </a>
  );
}

/** The works' logo, or the shop's press mark while it has none; the name beside it says who it is, so it is never read out. */
export function Mark({ logo, className, size = 18 }: { logo: Image; className: string; size?: number }) {
  return <span className={className}>{logo !== null ? <img src={logo.url} alt="" /> : <Printer size={size} aria-hidden="true" />}</span>;
}

/** A product's own photo, or its icon on the skin's paper while it has none: decoration, never read out (its name follows). */
export function Picture({ picture, icon, size, className }: { picture: Image; icon: string; size: number; className: string }) {
  return (
    <span className={className} aria-hidden="true">
      {picture !== null ? <img src={picture.url} alt="" /> : <ProductIcon name={icon} size={size} />}
    </span>
  );
}

/** "From £24.00 for 500": the word, the figure in the shop's mono face, what it buys. Nothing while it is not priced. */
export function From({ item, from, className }: { item: Pick<KindItem, "fromPrice" | "fromNote">; from: string; className: string }) {
  if (item.fromPrice === null) return null;
  return (
    <span className={className}>
      <span className="sk-from-word">{from}</span> <span className="mp-mono sk-from-figure">{item.fromPrice}</span>
      {item.fromNote !== null && <span className="sk-from-note"> {item.fromNote}</span>}
    </span>
  );
}

/** A stable small number from a route id, so a skin can cycle its colours by product without an index. */
export function cycleOf(to: string, of: number): number {
  let n = 0;
  for (const ch of to) n = (n * 31 + ch.charCodeAt(0)) % 9973;
  return n % of;
}

/**
 * An owner's link the shop checked (`../theme.ts`): one of the shop's pages by its route id, as `To` draws it, or an
 * `https:` or `mailto:` address as it is. A route id the shop doesn't know draws its words with no link.
 */
export function Target({ to, className, children }: { to: string; className: string; children: ReactNode }) {
  if (/^(https|mailto):/i.test(to)) {
    return (
      <a href={to} className={className} {...(/^https:/i.test(to) ? { rel: "noopener noreferrer" } : {})}>
        {children}
      </a>
    );
  }
  return placeOfRoute(to) === null ? (
    <span className={className}>{children}</span>
  ) : (
    <To to={to} className={className}>
      {children}
    </To>
  );
}

/** The works' one line (Skin pane), centred, and its link. Each skin sets the ground and the type in its own classes. */
export function AnnouncementLine({ text, link, t, className, on }: SlotProps["announcement"] & { className: string; on?: "accent" }) {
  return (
    <div className={`mp-ann ${className}`} role="region" aria-label={t.label} {...(on === undefined ? {} : { "data-on": on })} data-noprint="">
      <p className="mp-ann-in">
        <span dir="auto">{text}</span>
        {link !== null && (
          <Target to={link.to} className="mp-ann-link">
            <span dir="auto">{link.label}</span>
          </Target>
        )}
      </p>
    </div>
  );
}

/** The works' pages elsewhere (Skin pane): one link a network, by its name. Nothing while it has set none. */
export function Social({ social, className, linkClass }: { social: SlotProps["footer"]["social"]; className: string; linkClass: string }) {
  if (social.length === 0) return null;
  return (
    <ul className={`mp-social ${className}`}>
      {social.map((link) => (
        <li key={`${link.label} ${link.to}`}>
          <Target to={link.to} className={linkClass}>
            {link.label}
          </Target>
        </li>
      ))}
    </ul>
  );
}

/**
 * How to reach the works, as the footer is given it: the works' own lines where it wrote them on its Skin pane,
 * else the phone in the shop's mono face, the e-mail and the hours from its settings.
 */
export function Contact({ contact, lines = [], className }: { contact: SlotProps["footer"]["contact"]; lines?: readonly string[]; className: string }) {
  if (lines.length > 0) {
    return (
      <span className={`${className} mp-own-lines`}>
        {lines.map((line, i) => (
          <span key={`${String(i)} ${line}`} dir="auto">
            {line}
          </span>
        ))}
      </span>
    );
  }
  if (contact === null) return null;
  return (
    <span className={className}>
      {contact.phone !== null && (
        <a className="mp-mono" href={`tel:${contact.phone.replace(/\s/g, "")}`}>
          {contact.phone}
        </a>
      )}
      {contact.email !== null && <a href={`mailto:${contact.email}`}>{contact.email}</a>}
      {contact.hours !== null && <span>{contact.hours}</span>}
    </span>
  );
}

/** A footer's column of links, a landmark of its own named by its heading. */
export function Column({ id, head, links, className, headClass, linkClass }: { id: string; head: string; links: SlotProps["footer"]["before"]; className: string; headClass: string; linkClass: string }) {
  // No links (behind a customer surface's gate): no column, never an empty landmark.
  if (links.length === 0) return null;
  return (
    <nav className={className} aria-labelledby={id}>
      <h2 id={id} className={headClass}>
        {head}
      </h2>
      <ul>
        {links.map((link) => (
          <li key={link.to}>
            <To to={link.to} className={linkClass}>
              {link.label}
            </To>
          </li>
        ))}
      </ul>
    </nav>
  );
}
