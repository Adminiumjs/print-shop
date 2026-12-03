/**
 * The shop's home page, switched on or off by the works (Print Shop ›
 * Settings › Home page).
 *
 * Off, as every install updated from an older Print Shop has it, the shop's
 * address opens on the catalogue as it always did: its introduction, the
 * doors to the pages before an order, every product's card and the reasons
 * to order with the works. On, it opens on a home page of its own (the hero,
 * the kinds of thing the works prints, the reasons), and the catalogue is at
 * `/products`, where the nav's "Products" goes. `/products` answers either
 * way: one address for the catalogue.
 */
import type { Works } from "./port.ts";
import { useShop } from "./store.ts";

/** Whether the works' shop opens on its home page. */
export function homeOn(works: Pick<Works, "homePage"> | null | undefined): boolean {
  return works?.homePage === true;
}

export function useHomeOn(): boolean {
  return useShop((s) => homeOn(s.catalogue?.works));
}
