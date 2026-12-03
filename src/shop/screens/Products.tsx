/**
 * The catalogue: every product the works shows, each a card with its "from"
 * price (the job's own price in one dry run of an order holding one job for
 * each product, at its "from" quantity on its cheapest stock, collected).
 *
 * It is at `/products` always, and at the shop's own address too while the
 * works has its home page off (`home.ts`), as an update leaves an install:
 * then it is the page it always was, the works' introduction (`home.hero`)
 * above it and the reasons to order (`home.benefits`) below. With the home
 * page on, those are the home page's, and the catalogue is named for what it
 * is.
 *
 * Each card is a skin slot (`product.card`); the doors to the pages before an
 * order, the list itself and the VAT line under it are the shop's own,
 * outside every slot.
 */
import { Layers, Ruler, Truck } from "lucide-react";

import "../legal.css";

import { useI18n } from "../../i18n/index.tsx";
import { useHomeOn } from "../home.ts";
import { BenefitsPoint, CardsPoint, HeroPoint } from "../skin/points.tsx";
import { goView, useShop } from "../store.ts";

export function ProductsScreen() {
  const { t } = useI18n();
  const catalogue = useShop((s) => s.catalogue);
  const home = useHomeOn();
  if (catalogue === null) return null;
  const works = catalogue.works;
  return (
    <section className="mp-screen" aria-labelledby="mp-products-title">
      {home ? (
        <h1 id="mp-products-title" className="mp-h1 mp-catalogue-title">
          {t("shop.products.everything")}
        </h1>
      ) : (
        <HeroPoint works={works} />
      )}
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
      <CardsPoint catalogue={catalogue} />
      {/* Once for the list, while the shop sells to consumers in the EU: what its prices are. Never inside a slot. */}
      {works.euOn === true && (
        <p className="lg-vat-note" data-legal="vat-list">
          {t(works.vatIncluded === true ? "legal.vat.list" : "legal.vat.listNet")}
        </p>
      )}
      {!home && <BenefitsPoint works={works} />}
    </section>
  );
}
