/**
 * A SLOT POINT: where the shop hands a part of its chrome to its look.
 *
 * The skin kit's `makeSlot` gives the shop its `Slot`: each slot is given its
 * props (`props.ts`) and its own words in the shopper's language (`t`, filled
 * here from the shop's messages), and is drawn by the worn skin package when
 * there is one (with the built-in skin as the fallback wherever the kit
 * refuses it), and by the built-in skin the works chose otherwise (`../skins/`:
 * Press, Poster, Editorial or Letterpress). The skin start-up (`kit.tsx`) gives every slot below
 * its `Provider` the loaded skin; with none (the demo, `?skin=off`, a skin the
 * kit refused), every slot draws Press.
 *
 * The wrapper is `display: contents` (`.mp-slot`), so it draws no box and the
 * page lays out as it always did; it marks where a slot's DOM begins and ends
 * (`data-slot`).
 */
import { makeSlot } from "@adminiumjs/skin-kit/react";
import type { ComponentType } from "react";

import { useI18n, type TFunction } from "../../i18n/index.tsx";
import { useSkinDrawing } from "../skins/index.ts";
import { PRESS } from "./press.tsx";
import type { SlotId, SlotProps } from "./props.ts";

/** Each slot's own words, from the shop's messages. */
export const WORDS: { [K in SlotId]: (t: TFunction) => SlotProps[K]["t"] } = {
  announcement: (t) => ({ label: t("shop.announcement.label") }),
  header: (t) => ({ home: t("chrome.nav.products") }),
  footer: (t) => ({ before: t("shop.footer.before"), orders: t("chrome.footer.yourOrders") }),
  "home.hero": () => ({}),
  "home.kinds": (t) => ({ title: t("shop.products.list"), from: t("shop.products.from") }),
  "home.benefits": () => ({}),
  "product.card": (t) => ({ from: t("shop.products.from") }),
};

export const Slot = makeSlot<SlotProps, TFunction>({
  className: "mp-slot",
  words: WORDS,
  useT: () => useI18n().t,
  // The built-in skin the works wears (`../skins/`), or Press where it draws none.
  useDrawing: <K extends SlotId>(id: K) => (useSkinDrawing(id) ?? PRESS[id]) as ComponentType<SlotProps[K]>,
});
