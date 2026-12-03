/**
 * The shop's home page, while the works has it on (`home.ts`): the hero, the
 * kinds of thing the works prints with their "from" prices, and the reasons
 * to order with the works, in the order the owner set on the works' Skin pane
 * (`theme.ts` `home_sections`), each shown or hidden there; the home page
 * itself is still the works' "Home page" switch. The hero, the kinds and the
 * reasons are skin slots; the way to the catalogue and the VAT line under the
 * kinds are the shop's own, outside every slot. The way to the catalogue keeps
 * the kinds' place, so it is there even while the kinds are hidden.
 */
import { ArrowRight } from "lucide-react";
import { Fragment } from "react";

import "../legal.css";

import { useI18n } from "../../i18n/index.tsx";
import { useLook } from "../look.ts";
import { BenefitsPoint, HeroPoint, KindsPoint } from "../skin/points.tsx";
import { goView, useShop } from "../store.ts";
import { sectionsOf } from "../theme.ts";

export function HomeScreen() {
  const { t } = useI18n();
  const catalogue = useShop((s) => s.catalogue);
  const look = useLook();
  if (catalogue === null) return null;
  const works = catalogue.works;
  const sections = sectionsOf(look["home_sections"]);
  const heroShown = sections.some((row) => row.section === "hero" && row.shown);
  return (
    <section className="mp-screen mp-home" aria-labelledby="mp-products-title">
      {/* The page keeps its heading while the owner hides the hero, for a screen reader's outline. */}
      {!heroShown && (
        <h1 id="mp-products-title" className="mp-sr">
          {t("shop.products.title")}
        </h1>
      )}
      {sections.map(({ section, shown }) => (
        <Fragment key={section}>
          {section === "hero" && shown && <HeroPoint works={works} />}
          {section === "kinds" && (
            <>
              {shown && <KindsPoint catalogue={catalogue} />}
              {/* Once for the list, while the shop sells to consumers in the EU: what its prices are. Never inside a slot. */}
              {shown && works.euOn === true && (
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
            </>
          )}
          {section === "benefits" && shown && (
            <>
              {/* The reasons' own heading for a screen reader's outline, wherever the owner puts them: never in the slot. */}
              <h2 className="mp-sr">{t("shop.home.reasons")}</h2>
              <BenefitsPoint works={works} />
            </>
          )}
        </Fragment>
      ))}
    </section>
  );
}
