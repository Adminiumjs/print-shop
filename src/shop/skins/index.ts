/**
 * THE BUILT-IN SKINS: Press, and the three a works may wear instead (the
 * works' Skin pane, or Print Shop › Settings › Skin): Poster and Editorial,
 * the family every shop app wears, and Letterpress, Print Shop's own. Their
 * colours and faces, as the owner's theme is held to them, are `looks.ts`.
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
import { createContext, useContext, useEffect, useLayoutEffect, useState, type ComponentType } from "react";

import { DEMO } from "../../surface.ts";
import type { SlotId, SlotProps } from "../skin/props.ts";
import { EDITORIAL } from "./editorial/index.tsx";
import { LETTERPRESS } from "./letterpress/index.tsx";
import { isSkinId, LOOKS, type SkinId, type SkinLook } from "./looks.ts";
import { POSTER } from "./poster/index.tsx";

export { SKIN_IDS, isSkinId, type SkinId } from "./looks.ts";

export interface BuiltInSkin {
  /** Its own drawing of each slot. Press's are the shop's (`../skin/press.tsx`). */
  drawings: { [K in SlotId]?: ComponentType<SlotProps[K]> };
  /** Its stylesheet (tokens, faces, rules), loaded while it is worn. Press's is the shop's own sheets. */
  sheet?: () => Promise<unknown>;
  /** Its colours and faces as the owner's theme is held to them (`looks.ts`, `brand.ts`): each skin's `tokens.test.ts` holds them to its `tokens.css`. */
  look: SkinLook;
}

const SKINS: Record<SkinId, BuiltInSkin> = {
  press: { drawings: {}, look: LOOKS.press },
  poster: { drawings: POSTER, sheet: () => import("./poster/poster.css"), look: LOOKS.poster },
  editorial: { drawings: EDITORIAL, sheet: () => import("./editorial/editorial.css"), look: LOOKS.editorial },
  letterpress: { drawings: LETTERPRESS, sheet: () => import("./letterpress/letterpress.css"), look: LOOKS.letterpress },
};

/** The address as the page opened: the shop's own moves rewrite it, and the demo's `?skin=` must outlive them. */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.search;

/**
 * The built-in skin a preview or throwaway server names in the served config (`look`, plan 86 K2), for this page load
 * only: held here and nowhere else (no setting, no storage), so the next load wears the works' choice again.
 */
let served: SkinId | null = null;

/** Take the served config's `look`: one of the shop's own ids, or nothing (an unknown id, a non-string or "" is ignored). */
export function takeServedLook(value: unknown): void {
  served = isSkinId(value) ? value : null;
}

/** The served config's look for this page load, or null: it stands in for the works' saved choice. */
export const servedLook = (): SkinId | null => served;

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
