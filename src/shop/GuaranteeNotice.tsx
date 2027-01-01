/**
 * THE EU'S NOTICE ON THE LEGAL GUARANTEE: since 27 September 2026 a shop that
 * sells goods to consumers in the EU shows it before the order (Implementing
 * Regulation (EU) 2025/1960). Its words and look are fixed, so the shop shows
 * `@adminiumjs/legal-kit`'s file of it, whole and in colour, and nothing in
 * the shop or a skin changes it.
 *
 * Two parts, as the Commission's guidelines for shops online have it: a line
 * that opens it on the first press (every screen's legal band, a product's
 * page, above the order button), and the notice itself with a link to where
 * its QR code leads. It is in the shopper's language, in English where the EU
 * has none, and the notice's own words are never translated by the shop.
 *
 * Product research, not legal advice.
 */
import { GUARANTEE, GUARANTEE_NOTICE, kitSetIn, noticeLanguageOf, noticeLink, type NoticeLanguage } from "@adminiumjs/legal-kit";
import { ExternalLink, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";

import "./legal.css";

import { useI18n } from "../i18n/index.tsx";
import { useShop } from "./store.ts";

/** Each language's file by its address: fetched only when it is shown. */
const FILES = import.meta.glob<string>("/node_modules/@adminiumjs/legal-kit/notice/*.svg", { query: "?url&no-inline", import: "default", eager: true });
export const noticeFile = (language: NoticeLanguage): string => FILES[`/node_modules/@adminiumjs/legal-kit/notice/${language}.svg`] ?? "";

/** The notice in the shopper's language and the words around it. */
function useNotice() {
  const { locale, legal } = useI18n();
  const language = noticeLanguageOf(locale);
  const words = kitSetIn(GUARANTEE_NOTICE, "guaranteeNotice", locale, legal);
  const said = kitSetIn(GUARANTEE, "guarantee", locale, legal);
  // Only a language the EU has no notice in says that this one is English.
  const english = language === "en" && !locale.toLowerCase().startsWith("en");
  return { language, words, alt: [words.name, ...said.paras].join(" "), note: english ? words.translation : null };
}

function NoticeDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { language, words, alt, note } = useNotice();
  const box = useRef<HTMLDivElement>(null);
  const shut = useRef<HTMLButtonElement>(null);
  const title = useId();
  useEffect(() => {
    // The reader lands on the way out, and goes back to the line they pressed.
    const from = document.activeElement as HTMLElement | null;
    shut.current?.focus();
    return () => from?.focus?.();
  }, []);
  const key = (e: KeyboardEvent) => {
    if (e.key === "Escape") onClose();
    if (e.key !== "Tab") return;
    const stops = [...(box.current?.querySelectorAll<HTMLElement>("button, a[href]") ?? [])];
    const last = e.shiftKey ? stops[0] : stops.at(-1);
    if (document.activeElement !== last) return;
    e.preventDefault();
    (e.shiftKey ? stops.at(-1) : stops[0])?.focus();
  };
  return (
    <div className="mp-scrim lg-notice-scrim" onClick={onClose} onKeyDown={key}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby={title} className="lg-notice" data-legal="guarantee-notice" onClick={(e) => e.stopPropagation()}>
        <div className="lg-notice-head">
          <h2 id={title} className="lg-notice-title">
            {words.name}
          </h2>
          <button ref={shut} type="button" className="lg-notice-close" aria-label={t("shop.close")} onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="lg-notice-body">
          {note !== null && <p className="lg-notice-note">{note}</p>}
          <img src={noticeFile(language)} alt={alt} width={595} height={842} className="lg-notice-img" />
          <a href={noticeLink(language)} target="_blank" rel="noopener" className="lg-notice-more">
            {words.more}
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}

/**
 * The line that opens the notice, while the shop's EU parts are on. `picture`: with the notice itself, small, above
 * the order button. The dialog is drawn on the shop's own frame, so no slot's look reaches the notice.
 */
export function GuaranteeNotice({ className, picture = false }: { className?: string | undefined; picture?: boolean }) {
  const euOn = useShop((s) => s.catalogue?.works.euOn === true);
  const { language, words } = useNotice();
  const [open, setOpen] = useState(false);
  if (!euOn) return null;
  return (
    <>
      <button type="button" className={className ?? "lg-notice-open"} aria-haspopup="dialog" data-legal="guarantee-open" onClick={() => setOpen(true)}>
        {picture && <img src={noticeFile(language)} alt="" width={595} height={842} className="lg-notice-small" />}
        <span>{words.open}</span>
      </button>
      {open && createPortal(<NoticeDialog onClose={() => setOpen(false)} />, document.querySelector(".mp-app") ?? document.body)}
    </>
  );
}
