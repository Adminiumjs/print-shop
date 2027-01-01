/**
 * THE LEGAL BAND: the works' legal pages and "Cancel a contract", on every
 * screen, after the footer and outside it (as Maker Shop draws it).
 *
 * The legal notice, the terms, privacy and the withdrawal information (EU),
 * each only once it is written (a page the works has not written yet is not
 * linked; the works is told on Today), and apart from them the withdrawal
 * button "Cancel a contract" (EU; § 356a BGB, "Vertrag widerrufen"), which
 * needs no sign-in and is there whatever is written. Every Print Shop job is
 * printed to the customer's design, so no order carries a right of
 * withdrawal; the band still shows the button whenever the shop sells to
 * consumers in the EU (a stock item added later would carry the right), and the made-to-design line says so up front.
 * It is the shop's own and never a slot: no skin reaches it. "Visit
 * counting" sits beside the links wherever the server counts something here
 * (Adminium 0.3.98), and "Your legal guarantee rights" opens the EU's own
 * notice (EU; `GuaranteeNotice`). Product research, not legal advice.
 */
import { written } from "@adminiumjs/legal-kit";
import { FileX } from "lucide-react";

import "./legal.css";

import { useI18n, type MessageKey } from "../i18n/index.tsx";
import { GuaranteeNotice } from "./GuaranteeNotice.tsx";
import type { Works } from "./port.ts";
import { goView, useShop, worksOf, type ShopView } from "./store.ts";
import { ShopVisitLink } from "./Visits.tsx";

/** The band's links, in order, each with the text it opens; `eu` ones only while the shop's EU parts are on. */
const LINKS: { view: ShopView; label: MessageKey; text: keyof Pick<Works, "legalNotice" | "terms" | "privacy" | "withdrawalInfo">; eu?: true }[] = [
  { view: "legalNotice", label: "legal.band.legalNotice", text: "legalNotice" },
  { view: "terms", label: "legal.band.terms", text: "terms" },
  { view: "privacy", label: "legal.band.privacy", text: "privacy" },
  { view: "withdrawalInfo", label: "legal.band.withdrawal", text: "withdrawalInfo", eu: true },
];

/** The views the band links now: a written page (and the EU ones while the EU parts are on), by the works' texts. */
const linkedOf = (works: Works | null): string =>
  LINKS.filter((l) => (l.eu !== true || works?.euOn === true) && written(works?.[l.text]))
    .map((l) => l.view)
    .join(" ");

export function LegalBand() {
  const { t } = useI18n();
  const euOn = useShop((s) => worksOf(s)?.euOn === true);
  // A string, so the selector answers the same value while nothing changed.
  const linked = useShop((s) => linkedOf(worksOf(s)));
  const here = useShop((s) => s.view);
  const shown = LINKS.filter((l) => linked.split(" ").includes(l.view));
  // Nothing written and no "Cancel a contract": no band at all, rather than an empty landmark.
  if (shown.length === 0 && !euOn) return null;
  return (
    <nav className="lg-band" data-kit-band="" data-noprint="" aria-label={t("legal.band.label")}>
      <div className="lg-band-row">
        {shown.map((l) => (
          <button key={l.view} type="button" className="lg-band-link" aria-current={here === l.view ? "page" : undefined} onClick={() => goView(l.view)}>
            {t(l.label)}
          </button>
        ))}
        <GuaranteeNotice className="lg-band-link" />
        {euOn && (
          <button type="button" className="lg-band-cancel" data-band-cancel="" aria-current={here === "withdraw" ? "page" : undefined} onClick={() => goView("withdraw")}>
            <FileX size={14} aria-hidden="true" />
            {t("legal.band.cancel")}
          </button>
        )}
        {/* "Visit counting" (Adminium 0.3.98): drawn only where the server says something is counted here. */}
        <ShopVisitLink className="lg-band-link" />
      </div>
    </nav>
  );
}
