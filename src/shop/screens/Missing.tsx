/**
 * The shop's 404: an address it has no screen for, or one of the works'
 * pages that isn't live (a draft, switched off, never made).
 */
import { FileQuestion } from "lucide-react";

import { useI18n } from "../../i18n/index.tsx";
import { goView } from "../store.ts";

/** "This one never went to press.": an address the shop has no screen for, or a page that isn't live. */
export function Missing() {
  const { t } = useI18n();
  return (
    <section className="mp-screen mp-empty" aria-labelledby="mp-404-title">
      <span className="mp-empty-icon">
        <FileQuestion size={32} aria-hidden="true" />
      </span>
      <div className="mp-mono mp-small">{t("shop.missing.code")}</div>
      <h1 id="mp-404-title" className="mp-h1">
        {t("shop.missing.title")}
      </h1>
      <p>{t("shop.missing.body")}</p>
      <div className="mp-confirmed-actions">
        <button type="button" className="mp-button mp-button--accent" onClick={() => goView("products")}>
          {t("shop.basket.see")}
        </button>
        <button type="button" className="mp-button" onClick={() => goView("order")}>
          {t("shop.nav.follow")}
        </button>
      </div>
    </section>
  );
}
