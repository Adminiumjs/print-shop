/**
 * "The things we print, priced as you build them.": every product the works
 * shows, each with its "from" price — the job's own price in one dry run of
 * an order holding one job for each product, at its "from" quantity on its
 * cheapest stock, collected.
 *
 * The page's three sections are skin slots (`home.hero`, `home.kinds`,
 * `home.benefits`); the doors to the pages before an order and the VAT line
 * under the list are the shop's own, outside every slot.
 */
import { Layers, Ruler, Truck } from "lucide-react";

import "../legal.css";

import { useI18n } from "../../i18n/index.tsx";
import { BenefitsPoint, HeroPoint, KindsPoint } from "../skin/points.tsx";
import { goView, useShop } from "../store.ts";

export function ProductsScreen() {
  const { t } = useI18n();
  const catalogue = useShop((s) => s.catalogue);
  if (catalogue === null) return null;
  const works = catalogue.works;
  return (
    <section className="mp-screen" aria-labelledby="mp-products-title">
      <HeroPoint works={works} />
      {/* A group, not a nav: the footer's "Before you order" column is the landmark of that name. */}
      <div className="mp-doors" role="group" aria-label={t("shop.products.before")}>
        <button type="button" className="mp-door" onClick={() => goView("samples")}>
          <Layers size={16} aria-hidden="true" />
          {t("shop.door.samples")}
        </button>
        <button type="button" className="mp-door" onClick={() => goView("templates")}>
          <Ruler size={16} aria-hidden="true" />
          {t("shop.door.templates")}
        </button>
        <button type="button" className="mp-door" onClick={() => goView("delivery")}>
          <Truck size={16} aria-hidden="true" />
          {t("shop.door.delivery")}
        </button>
      </div>
      <KindsPoint catalogue={catalogue} />
      {/* Once for the list, while the shop sells to consumers in the EU: what its prices are. Never inside a slot. */}
      {works.euOn === true && (
        <p className="lg-vat-note" data-legal="vat-list">
          {t(works.vatIncluded === true ? "legal.vat.list" : "legal.vat.listNet")}
        </p>
      )}
      <BenefitsPoint works={works} />
    </section>
  );
}
