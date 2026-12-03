/**
 * THE BUILT-IN SKINS: Press, and the three a works may wear instead (Print
 * Shop › Settings › Skin): Poster and Editorial, the family every shop app
 * wears, and Letterpress, Print Shop's own.
 *
 * A built-in skin is ours, compiled into the shop: its tokens and faces in a
 * stylesheet of its own, scoped to `:root[data-skin="<id>"]` and loaded only
 * while it is worn, and its own drawing of each slot. Being ours, it may also
 * restyle the shop's own blocks (comp map CD43): their controls, names, order
 * and keyboard path stay the shop's, and its decoration is hidden from a
 * screen reader. Press keeps its id and its drawings (N5, CD41).
 *
 * Which drawing a slot gets, in order: an install's own skin package (the
 * kit, `../skin/kit.tsx`), then the chosen built-in skin's, then Press's.
 *
 * What no skin moves (CD32–34, CD40): the contract buttons ("Order and pay",
 * "Accept and pay": the kit's locked component, in the shop's own face and
 * shape), every figure (the shop's mono face), the legal band, the
 * made-to-design line, the guarantee box and the model withdrawal form. No
 * skin rule names one of them (`skins.test.ts`); a skin's tokens colour them
 * as they colour the page, and the owner's own accent outweighs a skin's.
 */
import type { HoldLook } from "@adminiumjs/skin-kit";
import { createContext, useContext, useEffect, useLayoutEffect, useState, type ComponentType } from "react";

import { DEMO } from "../../surface.ts";
import { PRESS_LOOK } from "../brand.ts";
import type { SlotId, SlotProps } from "../skin/props.ts";
import { EDITORIAL, EDITORIAL_LOOK } from "./editorial/index.tsx";
import { LETTERPRESS, LETTERPRESS_LOOK } from "./letterpress/index.tsx";
import { POSTER, POSTER_LOOK } from "./poster/index.tsx";

/** The skins, Press first: the default keeps its id and its name, the shop's own (N5). */
export const SKIN_IDS = ["press", "poster", "editorial", "letterpress"] as const;
export type SkinId = (typeof SKIN_IDS)[number];

export interface BuiltInSkin {
  /** Its own drawing of each slot. Press's are the shop's (`../skin/press.tsx`). */
  drawings: { [K in SlotId]?: ComponentType<SlotProps[K]> };
  /** Its stylesheet (tokens, faces, rules), loaded while it is worn. Press's is the shop's own sheets. */
  sheet?: () => Promise<unknown>;
  /** Its colours as the owner's accent is held to them (`brand.ts`): each skin's `tokens.test.ts` holds this to its `tokens.css`. */
  look: HoldLook;
}

const SKINS: Record<SkinId, BuiltInSkin> = {
  press: { drawings: {}, look: PRESS_LOOK },
  poster: { drawings: POSTER, sheet: () => import("./poster/poster.css"), look: POSTER_LOOK },
  editorial: { drawings: EDITORIAL, sheet: () => import("./editorial/editorial.css"), look: EDITORIAL_LOOK },
  letterpress: { drawings: LETTERPRESS, sheet: () => import("./letterpress/letterpress.css"), look: LETTERPRESS_LOOK },
};

export const isSkinId = (value: unknown): value is SkinId => typeof value === "string" && (SKIN_IDS as readonly string[]).includes(value);

/** The address as the page opened: the shop's own moves rewrite it, and the demo's `?skin=` must outlive them. */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.search;

/**
 * The skin the shop wears: the works' choice, or Press. The demo also takes
 * `?skin=<id>`, read as the page opens, so the visual run can show each (a
 * hosted shop reads only `?skin=off`, the kit's, which takes a skin package
 * off).
 */
export function skinOf(chosen: unknown, search: string = OPENED_WITH): SkinId {
  if (DEMO) {
    const asked = new URLSearchParams(search).get("skin");
    if (isSkinId(asked)) return asked;
  }
  return isSkinId(chosen) ? chosen : "press";
}

export function skinFor(id: SkinId): BuiltInSkin {
  return SKINS[id];
}

/**
 * Wear a skin: its sheet loaded first, then its name on the page's root, where
 * its tokens and rules hang; so a page that says it wears a skin has its sheet.
 */
export async function wearSkin(id: SkinId): Promise<void> {
  if (typeof document === "undefined") return;
  await SKINS[id].sheet?.();
  document.documentElement.dataset["skin"] = id;
}

const useBeforePaint = typeof document === "undefined" ? useEffect : useLayoutEffect;

/** The skin the page wears now (its sheet in), for the slots: `ShopApp` provides it. */
export const WornSkin = createContext<SkinId>("press");

/** The worn skin's drawing of a slot, or Press's where it has none. */
export function useSkinDrawing<K extends SlotId>(id: K): ComponentType<SlotProps[K]> | undefined {
  return SKINS[useContext(WornSkin)].drawings[id];
}

/** Wear a skin while the shop is drawn, and say which one is on: the slots draw it once its sheet is in. */
export function useWornSkin(id: SkinId): SkinId {
  const [worn, setWorn] = useState<SkinId>(() => (SKINS[id].sheet === undefined ? id : "press"));
  useBeforePaint(() => {
    let live = true;
    void wearSkin(id).then(() => {
      if (live) setWorn(id);
    });
    return () => {
      live = false;
      // The demo draws the works' own screens on the same page, in the shop's own tokens: the skin comes off with the shop.
      if (document.documentElement.dataset["skin"] === id) delete document.documentElement.dataset["skin"];
    };
  }, [id]);
  return worn;
}
