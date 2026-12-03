/**
 * The shop's home page, while the works has it on (`home.ts`): the hero, the
 * kinds of thing the works prints with their "from" prices, a way to the
 * whole catalogue, and the reasons to order with the works. The hero, the
 * kinds and the reasons are skin slots; the way to the catalogue and the VAT
 * line under the kinds are the shop's own, outside every slot.
 */
import { ArrowRight } from "lucide-react";

import "../legal.css";

import { useI18n } from "../../i18n/index.tsx";
import { BenefitsPoint, HeroPoint, KindsPoint } from "../skin/points.tsx";
import { goView, useShop } from "../store.ts";

export function HomeScreen() {
  const { t } = useI18n();
  const catalogue = useShop((s) => s.catalogue);
  if (catalogue === null) return null;
  const works = catalogue.works;
  return (
    <section className="mp-screen mp-home" aria-labelledby="mp-products-title">
      <HeroPoint works={works} />
      <KindsPoint catalogue={catalogue} />
      {/* Once for the list, while the shop sells to consumers in the EU: what its prices are. Never inside a slot. */}
      {works.euOn === true && (
        <p className="lg-vat-note" data-legal="vat-list">
          {t(works.vatIncluded === true ? "legal.vat.list" : "legal.vat.listNet")}
        </p>
      )}
      <div className="mp-see-all">
        <button type="button" className="mp-button mp-flip" onClick={() => goView("products")}>
          {t("shop.home.seeAll")}
          <ArrowRight size={15} aria-hidden="true" />
        </button>
      </div>
      <BenefitsPoint works={works} />
    </section>
  );
}
