/**
 * THE LOOK THE SHOP WEARS NOW, in one place: the look's columns of the works'
 * settings row (with a preview's unsaved values over them while this tab is a
 * preview the works' pane opened), the built-in skin they choose (a served
 * config's `look` standing in for the saved choice, for one load), a works' own
 * skin package over it while one is loaded, and the owner's theme held over
 * both (`brand.ts`). The shop's shell puts it on the page; the home page, the
 * nav, the announcement and the footer read their parts of it here.
 */
import type { HoldLook, OwnerTheme } from "@adminiumjs/skin-kit";
import { useMemo } from "react";

import { packageLook } from "./brand.ts";
import { previewed, usePreview, type Preview } from "./preview.tsx";
import { skin } from "./skin/kit.tsx";
import { servedLook, skinOf } from "./skins/index.ts";
import { LOOKS, type SkinId } from "./skins/looks.ts";
import type { Works } from "./port.ts";
import { useShop } from "./store.ts";
import { ownerThemeOf } from "./theme.ts";

const NONE: Readonly<Record<string, unknown>> = Object.freeze({});

/** The look's columns of the works' row; a works read some other way names only its skin, home page and accent. */
export function lookOfWorks(works: Works | null | undefined): Readonly<Record<string, unknown>> {
  if (works === null || works === undefined) return NONE;
  if (works.look !== undefined) return works.look;
  const named: Record<string, unknown> = { skin: works.skin, home_page: works.homePage, accent: works.accent, accent_dark: works.accentDark };
  return Object.fromEntries(Object.entries(named).filter(([, v]) => v !== undefined));
}

/** The look's columns as the shop reads them now: the saved row's, a preview's over them. */
export function useLook(): Readonly<Record<string, unknown>> {
  const works = useShop((s) => s.catalogue?.works ?? null);
  const preview = usePreview();
  return useMemo(() => previewed(lookOfWorks(works), preview), [works, preview]);
}

export interface WornLook {
  /** The built-in skin chosen (Press where none is). */
  skin: SkinId;
  /** The colours the owner's theme is held to: the built-in skin's, or a worn package's over them. */
  look: HoldLook;
  packageWorn: boolean;
  /** The owner's theme over it, as the settings row (or a preview) says. */
  owner: OwnerTheme;
}

/**
 * The built-in skin the look's columns choose, in order: a preview tab's unsaved one (the works' pane is showing it),
 * then the one a preview or throwaway server's config names for this page load (`look`, plan 86 K2), then the saved one.
 */
export function chosenSkin(row: Readonly<Record<string, unknown>>, preview: Preview | null): SkinId {
  const previewing = preview !== null && Object.hasOwn(preview.settings, "skin");
  return skinOf(previewing ? row["skin"] : (servedLook() ?? row["skin"]));
}

/** The skin and theme the shop wears now. */
export function useWornLook(): WornLook {
  const row = useLook();
  const preview = usePreview();
  const loaded = skin.useSkin();
  const chosen = chosenSkin(row, preview);
  // By its values: the row is a new object on every catalogue read.
  const ownerKey = JSON.stringify(ownerThemeOf(row));
  return useMemo(
    () => ({ skin: chosen, look: packageLook(LOOKS[chosen], loaded?.tokens ?? null), packageWorn: loaded !== null, owner: JSON.parse(ownerKey) as OwnerTheme }),
    [chosen, loaded, ownerKey],
  );
}
