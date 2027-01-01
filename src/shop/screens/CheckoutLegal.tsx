/**
 * The basket's legal lines (as Maker Shop draws them).
 * Product research, not legal advice.
 *
 *   - At its start (§ 312j(1) BGB): where the works delivers (its own country
 *     and the ones the owner listed, or collection) and how one pays (nothing
 *     now; once the proofs are approved, online or the works' own way).
 *   - "How your contract is made" (legal-kit's `contractSteps`, `ContractSteps.tsx`), folded to its title above the
 *     main points and their total (owner ruling 2026-12-04), open on the terms page.
 *   - Directly above the order button (§ 312j(2)): the order's main points
 *     (each job and how many, the delivery, the ready-by, the total, each
 *     figure in mono), the legal-guarantee box and the made-to-design line
 *     while the EU parts are on, and the links to the terms, privacy and
 *     withdrawal pages. No acceptance tick: the button is the acceptance.
 *   - The button's own words (§ 312j(3)): "zahlungspflichtig bestellen",
 *     "Order and pay", whatever the way to pay and after a price moved too;
 *     the total stands above it, never in it (`ContractButton`, the skin
 *     kit's locked component: no skin rule or token reaches it).
 *
 * Every figure is the dry run's, as Adminium priced it: the page only labels.
 */
import { ContractButton as KitContractButton } from "@adminiumjs/skin-kit/react";
import { FileText, Lock, ReceiptText, Truck } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import "../legal.css";

import { useI18n, type MessageKey } from "../../i18n/index.tsx";
import { GuaranteeNotice } from "../GuaranteeNotice.tsx";
import { guarantee, printedToDesign } from "../../i18n/kit.ts";
import { dayFull, money } from "../format.ts";
import { rich } from "../parts.tsx";
import { hrefOf } from "../route.ts";
import { productById, useShop, type ShopView } from "../store.ts";
import { ContractStepsFold } from "./ContractSteps.tsx";

/** A country's name in the reader's language; its code where the browser has none. */
function countryName(code: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Names as the reader's language lists them. */
function listOf(names: readonly string[], locale: string): string {
  try {
    return new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(names);
  } catch {
    return names.join(", ");
  }
}

const Mono = ({ children }: { children: ReactNode }) => <span className="mp-mono">{children}</span>;

/** At the start of the basket: where the works delivers, and how one pays (`paying` is the page's own line). */
export function CheckoutStartLines({ paying }: { paying: string }) {
  const { t, locale } = useI18n();
  const catalogue = useShop((s) => s.catalogue);
  if (catalogue === null) return null;
  const home = catalogue.works.homeCountry;
  const codes = home === null ? [] : [...new Set([home, ...catalogue.countries.map((c) => c.code)])];
  const names = codes.map((code) => countryName(code, locale)).sort((a, b) => a.localeCompare(b, locale));
  return (
    <div className="lg-co-start" data-legal="start">
      <p>
        <Truck size={16} aria-hidden="true" />
        <span>
          <strong>{t("legal.co.delivers")}</strong> <span className="lg-co-say">{names.length === 0 ? t("legal.co.addressCollect") : t("legal.co.countriesCollect", { countries: listOf(names, locale) })}</span>
        </span>
      </p>
      <p>
        <ReceiptText size={16} aria-hidden="true" />
        <span>
          <strong>{t("legal.co.pays")}</strong> <span className="lg-co-say">{paying}</span>
        </span>
      </p>
    </div>
  );
}

/** The legal-guarantee box, while the EU parts are on (legal-kit's `GUARANTEE` has its words and why). */
export function GuaranteeBox() {
  const { locale, legal } = useI18n();
  const g = guarantee(locale, legal);
  return (
    <div className="lg-guarantee" role="note" aria-labelledby="lg-guarantee-h" data-legal="guarantee">
      <span className="lg-guarantee-mark" aria-hidden="true">
        EU
      </span>
      <div className="lg-guarantee-body">
        {g.translation !== null && <span className="lg-tag">{g.translation}</span>}
        <h3 id="lg-guarantee-h">{g.title}</h3>
        {g.paras.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        {/* The EU's own notice, which the words above don't replace. */}
        <GuaranteeNotice picture />
      </div>
    </div>
  );
}

/**
 * The locked line: every job is printed to the customer's own design, so there is no right of withdrawal (legal-kit's
 * `printedToDesign`, § 312g(2) Nr. 1 BGB: it says no right exists, never that a job "can't be returned").
 */
export function MadeToDesign() {
  const { locale, legal } = useI18n();
  return (
    <p className="lg-locked" data-legal="made-to-design">
      <Lock size={14} aria-hidden="true" />
      <span>{printedToDesign(locale, legal)}</span>
    </p>
  );
}

/** A link to a legal page, in a new tab: the order in progress stays as it is. */
function PageLink({ view, label }: { view: ShopView; label: MessageKey }) {
  const { t } = useI18n();
  return (
    <a href={hrefOf({ view, code: null })} target="_blank" rel="noopener">
      {t(label)}
    </a>
  );
}

/**
 * "By ordering you accept our terms…": the pages the contract button accepts, the withdrawal information while EU is
 * on; "By accepting the quote…" above the delivery quote's button.
 */
export function AcceptLine({ quote = false }: { quote?: boolean }) {
  const { t } = useI18n();
  const euOn = useShop((s) => s.catalogue?.works.euOn === true);
  const links = { terms: <PageLink view="terms" label="legal.co.terms" />, privacy: <PageLink view="privacy" label="legal.co.privacy" /> };
  return (
    <p className="lg-accept">
      {euOn
        ? rich(t, quote ? "legal.dq.acceptEu" : "legal.co.acceptEu", { ...links, withdrawal: <PageLink view="withdrawalInfo" label="legal.co.withdrawal" /> })
        : rich(t, quote ? "legal.dq.accept" : "legal.co.accept", links)}
    </p>
  );
}

/**
 * THE CONTRACT BUTTON: every press that creates a duty to pay (the order, the press again after a price moved, the
 * delivery quote accepted). It is the skin kit's locked component (`kit-contract`): its words are the law's and a
 * string, never the amount; it is drawn in the app's own text face and colours (`--app-contract-*` in `tokens.css`),
 * which no skin rule or token reaches; the total stands above it, in mono. While it works, it says so (`busyWords`)
 * and can't be pressed again; the spinner is the class's own `::before`, so the words stay the button's only child.
 *
 * The kit's button is never natively disabled (skin-kit 0.3.87): while it works or can't be pressed it keeps the focus
 * and its place in the tab order, says so (`aria-busy`, `aria-disabled`) and swallows the press; why it can't be
 * pressed (a job with no artwork) is its description while it can't (`reasonId`). The kit says nothing aloud while
 * it works, so the words it shows then are also said in a live region beside it.
 */
export function ContractButton({ words, busy, unavailable, onPress, busyWords, reasonId }: { words: "legal.orderButton" | "legal.acceptButton"; busy: boolean; unavailable: boolean; onPress: () => void; busyWords?: string; reasonId?: string }) {
  const { t } = useI18n();
  return (
    <>
      <KitContractButton type="button" className="mp-button mp-button--accent mp-button--wide lg-contract" busy={busy} unavailable={unavailable} onClick={onPress} {...(reasonId === undefined ? {} : { reasonId })}>
        {busy && busyWords !== undefined ? busyWords : t(words)}
      </KitContractButton>
      {busyWords !== undefined && (
        <span className="mp-sr" role="status">
          {busy ? busyWords : ""}
        </span>
      )}
    </>
  );
}

/**
 * Adminium refused the legal texts version the page showed (the works published new texts while the customer
 * ordered): nothing was ordered, the texts were read again, and this line says so above the button, with the pages
 * as they are now. It takes the focus once, so a screen reader hears it and the next Tab reaches the pages and the
 * button; the next press sends the version now shown.
 */
export function TermsMoved() {
  const { t } = useI18n();
  const euOn = useShop((s) => s.catalogue?.works.euOn === true);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);
  const links = { terms: <PageLink view="terms" label="legal.co.terms" />, privacy: <PageLink view="privacy" label="legal.co.privacy" />, button: t("legal.orderButton") };
  return (
    <div ref={box} tabIndex={-1} role="alert" className="mp-alert lg-moved" data-legal="terms-moved">
      <FileText size={18} aria-hidden="true" />
      <span>
        {t("legal.moved.title")}
        <span className="mp-alert-sub">{euOn ? rich(t, "legal.moved.bodyEu", { ...links, withdrawal: <PageLink view="withdrawalInfo" label="legal.co.withdrawal" /> }) : rich(t, "legal.moved.body", links)}</span>
      </span>
    </div>
  );
}

/** Above the order button: how the contract is made (folded), then directly above it the main points, the guarantee and the locked line (EU), and the pages it accepts. */
export function BeforeOrder() {
  const { t, locale } = useI18n();
  const euOn = useShop((s) => s.catalogue?.works.euOn === true);
  const currency = useShop((s) => s.config.currency);
  const figures = useShop((s) => s.basketQuote?.figures ?? null);
  const basket = useShop((s) => s.basket);
  const delivery = useShop((s) => s.delivery);
  const m = (value: unknown) => money(value, currency, locale);
  const order = figures?.order ?? null;
  const toQuote = delivery === "deliver" && Number(order?.["delivery_to_quote"] ?? 0) === 1;
  const ready = order?.["ready_by"];
  return (
    <div className="lg-before" data-legal="before-order">
      <ContractStepsFold kind="order" />
      <section className="lg-points" aria-labelledby="lg-points-h">
        <h3 id="lg-points-h">{t("legal.co.points")}</h3>
        <ul>
          {basket.map((line, i) => {
            const job = figures?.jobs[i] ?? null;
            return (
              <li key={line.id}>
                <span>{rich(t, "legal.co.line", { name: productById(line.productId)?.name ?? "", qty: <Mono>{new Intl.NumberFormat(locale).format(line.choice.qty)}</Mono> })}</span>
                <Mono>{m(job?.["price"])}</Mono>
              </li>
            );
          })}
          {order !== null && (
            <li>
              <span>{t("legal.co.delivery")}</span>
              {toQuote ? <span>{t("legal.co.toQuote")}</span> : <Mono>{m(order["delivery"])}</Mono>}
            </li>
          )}
          {typeof ready === "string" && ready !== "" && (
            <li>
              <span>{t("legal.co.ready")}</span>
              <Mono>{dayFull(ready, locale)}</Mono>
            </li>
          )}
          {order !== null && (
            <li className="lg-points-total">
              <span>{t("legal.co.total")}</span>
              <Mono>{m(order["total"])}</Mono>
            </li>
          )}
        </ul>
      </section>
      {euOn && <GuaranteeBox />}
      {euOn && <MadeToDesign />}
      <AcceptLine />
    </div>
  );
}
