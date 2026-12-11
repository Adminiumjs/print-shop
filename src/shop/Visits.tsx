/**
 * THE VISIT BANNER AND "VISIT COUNTING" (Adminium 0.3.98), as the skin kit draws them.
 *
 * The banner is mounted once in the shop's layout, outside every slot; "Visit counting" sits in the legal band beside
 * the legal pages (where the band is drawn at all; else the kit draws it under the page). Every word is the server's, in the shop's language; what is asked, and whether anything is drawn
 * at all, is the server's to say. Off a customer surface, on an older Adminium, or in the demo (no client), nothing is
 * drawn, and the kit loads the parts that draw only when there is something to draw. The shop keeps no consent of
 * its own.
 */
import { VisitBanner, VisitCountingLink } from "@adminiumjs/skin-kit/visits";

import { useI18n } from "../i18n/index.tsx";
import { hrefOf } from "./route.ts";
import { useShop } from "./store.ts";

/** The banner's client and words: the shop's language, and its own privacy page where the server names none. */
function useVisitProps() {
  const { locale } = useI18n();
  const client = useShop((s) => s.port?.visits?.() ?? null);
  return { client, language: locale, privacyNotice: hrefOf({ view: "privacy", code: null }) };
}

/** The visit banner: once, in the shop's layout. */
export function ShopVisitBanner() {
  return <VisitBanner {...useVisitProps()} />;
}

/** "Visit counting", in the legal band: opens what this browser said, to change it, stop it or delete its history. */
export function ShopVisitLink({ className }: { className: string }) {
  return <VisitCountingLink {...useVisitProps()} className={className} />;
}
