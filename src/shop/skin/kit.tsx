/**
 * A SHOP'S OWN SKIN PACKAGE, WORN THROUGH THE KIT.
 *
 * Adminium hands this install's skin in `surface-config.json` (`skin`): one
 * works' own look, as data. The kit's start-up (`createSkinBoot`) does the
 * rest, the same way in every app:
 *
 *   - `skin.boot(entry, reread)` loads it within the kit's budget (checked
 *     against this build's contract, the CSS through the browser's own
 *     parser) or not at all, before the shop's first paint. `?skin=off`
 *     never loads one; nor does the demo, which never calls it.
 *   - Anything the kit refuses (a package that no longer fits the contract,
 *     a file that fails its integrity, a slot that throws or hides one of the
 *     shop's own controls) draws Press, the shop's own look, there instead.
 *     The console says why; the owner reads it in Studio, where the package's
 *     row says which shop wears it and why one doesn't.
 *   - An open tab asks again when it is shown (at most every five minutes): a
 *     skin taken away drops at once, a newer one waits for the next screen.
 *   - `skin.Provider` gives every slot below the loaded skin for the screen
 *     showing; `skin.isRulesScreen(view)` says where only the header and the
 *     footer draw and the main content keeps the shop's own faces. A view is
 *     free only when `FREE_VIEWS` says so: one nobody listed is a rules screen.
 *
 * Per shop: the contract (`public/skin-contract.json`, the same file Adminium
 * reads beside `index.html`), the hosts (`hosts.tsx`), the icons
 * (`parts.tsx`), the routes (`routes.ts`, followed by the shop's own router)
 * and the free screens (`props.ts`).
 */
import type { SkinContract } from "@adminiumjs/skin-kit";
import { createSkinBoot, kebabView } from "@adminiumjs/skin-kit/boot";
import { createContext, useCallback, type ReactNode } from "react";

import CONTRACT_JSON from "../../../public/skin-contract.json";
import { useI18n } from "../../i18n/index.tsx";
import { ShopIcon } from "../parts.tsx";
import { hrefOf } from "../route.ts";
import type { DrawnView } from "../store.ts";
import { HOST_DRAWERS } from "./hosts.tsx";
import { FREE_VIEWS, type SlotId } from "./props.ts";
import { follow, placeOfRoute } from "./routes.ts";
import { WORDS } from "./slot.tsx";

/** The contract this build speaks: the same file is served beside `index.html`, where Adminium reads it. */
export const CONTRACT = CONTRACT_JSON as unknown as SkinContract;

/** The shop's skin start-up: one per page. */
export const skin = createSkinBoot(CONTRACT, {
  hosts: HOST_DRAWERS,
  icon: (name, className) => <ShopIcon name={name} size={20} {...(className === undefined ? {} : { className })} />,
  free: FREE_VIEWS.map(kebabView),
  // A route id's address where the shop is served now, so a skin's link opens in a new tab too; the router follows a plain click.
  href: (route) => {
    const place = placeOfRoute(route);
    return place === null ? null : hrefOf(place);
  },
  follow,
});

/** Give every slot below the loaded skin, for this screen, with each slot's words in the shopper's language. */
export function ShopSkin({ view, children }: { view: DrawnView; children: ReactNode }) {
  const { t, locale } = useI18n();
  const words = useCallback((slot: string) => (Object.hasOwn(WORDS, slot) ? WORDS[slot as SlotId](t) : {}), [t]);
  return (
    <skin.Provider view={view} language={locale} words={words}>
      <SkinPages>{children}</SkinPages>
    </skin.Provider>
  );
}

/** The worn skin package's own pages, by address with each one's title: none with no package, or one with none. */
export const SkinPagesContext = createContext<readonly { address: string; title: string }[]>([]);

/** The worn skin's own pages, for the nav and the footer (`pages.ts`): read below the kit's provider. */
function SkinPages({ children }: { children: ReactNode }): ReactNode {
  const pages = skin.usePages();
  return <SkinPagesContext.Provider value={pages}>{children}</SkinPagesContext.Provider>;
}
