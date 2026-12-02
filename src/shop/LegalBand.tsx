/**
 * THE LEGAL BAND: the works' legal pages and "Cancel a contract", on every
 * screen, after the footer and outside it (as Maker Shop draws it).
 *
 * The legal notice, the terms, privacy and the withdrawal information (EU),
 * and apart from them the withdrawal button "Cancel a contract" (EU; § 356a
 * BGB, "Vertrag widerrufen"), which needs no sign-in. Every Print Shop job is
 * printed to the customer's design, so no order carries a right of
 * withdrawal; the band still shows the button whenever the shop sells to
 * consumers in the EU (a stock item added later would carry the right), and the made-to-design line says so up front.
 * It is the shop's own and never a slot: no skin reaches it. Product
 * research, not legal advice.
 */
import { FileX } from "lucide-react";

import "./legal.css";

import { useI18n, type MessageKey } from "../i18n/index.tsx";
import { goView, useShop, worksOf, type ShopView } from "./store.ts";

/** The band's links, in order; `eu` ones only while the shop's EU parts are on. */
const LINKS: { view: ShopView; label: MessageKey; eu?: true }[] = [
  { view: "legalNotice", label: "legal.band.legalNotice" },
  { view: "terms", label: "legal.band.terms" },
  { view: "privacy", label: "legal.band.privacy" },
  { view: "withdrawalInfo", label: "legal.band.withdrawal", eu: true },
];

export function LegalBand() {
  const { t } = useI18n();
  const euOn = useShop((s) => worksOf(s)?.euOn === true);
  const here = useShop((s) => s.view);
  return (
    <nav className="lg-band" data-kit-band="" data-noprint="" aria-label={t("legal.band.label")}>
      <div className="lg-band-row">
        {LINKS.filter((l) => l.eu !== true || euOn).map((l) => (
          <button key={l.view} type="button" className="lg-band-link" aria-current={here === l.view ? "page" : undefined} onClick={() => goView(l.view)}>
            {t(l.label)}
          </button>
        ))}
        {euOn && (
          <button type="button" className="lg-band-cancel" data-band-cancel="" aria-current={here === "withdraw" ? "page" : undefined} onClick={() => goView("withdraw")}>
            <FileX size={14} aria-hidden="true" />
            {t("legal.band.cancel")}
          </button>
        )}
      </div>
    </nav>
  );
}
