/**
 * THE WORKS' PAGES, AS THE NAV AND THE FOOTER NAME THEM (kit 1.1).
 *
 * Two kinds of page show at `/pages/<address>` (`screens/Page.tsx`): the
 * works' live Landing pages, which Adminium serves this install while the
 * Landing pages add-on is attached and switched on, and the worn skin
 * package's own pages. The nav and the footer name them all: the Landing
 * pages in Adminium's order, then the skin's own at any other address (a
 * Landing page wins an address both have, as it does on the page). Behind
 * the customer surface's gate they name none: nothing behind them opens.
 */
import { useContext, useMemo } from "react";

import type { PageEntry } from "../port.ts";
import { useShop } from "../store.ts";
import { SkinPagesContext } from "./kit.tsx";
import type { Link } from "./props.ts";
import { pageRoute } from "./routes.ts";

/** A page the nav may name: its address and its title. */
export interface NamedPage {
  address: string;
  title: string;
}

/** The works' live Landing pages in their order, then the skin's own at any other address. */
export function ownerPages(landing: readonly PageEntry[], skin: readonly NamedPage[]): NamedPage[] {
  const made = new Set(landing.map((p) => p.address));
  return [...landing.map(({ address, title }) => ({ address, title })), ...skin.filter((p) => !made.has(p.address))];
}

/** The pages the nav and the footer name, on this page: none behind the gate. */
export function useOwnerPages(): NamedPage[] {
  const landing = useShop((s) => s.landingPages);
  const gated = useShop((s) => s.gate !== null);
  const skin = useContext(SkinPagesContext);
  return useMemo(() => (gated ? [] : ownerPages(landing, skin)), [landing, skin, gated]);
}

/** The same pages as a slot's links (`page:<address>`). */
export function pageLinks(pages: readonly NamedPage[]): Link[] {
  return pages.map((p) => ({ label: p.title, to: pageRoute(p.address) }));
}
