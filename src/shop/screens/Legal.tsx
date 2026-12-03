/**
 * The shop's legal pages (as Maker Shop draws them): the legal
 * notice, the terms of sale, privacy, the withdrawal information with the
 * EU's model withdrawal form after it, and "Cancel a contract" in its two
 * steps and its one done page.
 *
 * Rules screens: the shop draws them itself, never a skin. The texts are the
 * works' own, as Adminium keeps them for this install (the newest published
 * version; the works' settings texts while none is), read by legal-kit's
 * small Markdown and drawn as text, never as HTML; an empty one says it has
 * not been written yet. The model form is the statutory one (legal-kit's
 * `MODEL_FORM`), naming the business Adminium names on the texts.
 *
 * "Cancel a contract" looks nothing up, so it tells no one whether an order exists. Step 1 asks for the name, the
 * order number as typed, the whole order or some items (as typed, never a
 * list of the order's pieces) and an e-mail; step 2 repeats it with
 * "Confirm the cancellation"; Adminium stamps when it was received. Every
 * case gets the same done page, whatever was typed. The human check is
 * invisible (the engine's proof of work, solved before the write is sent);
 * its caps per address and per IP answer "Too many tries", one line on
 * step 2.
 *
 * Product research, not legal advice.
 */
import { checkWithdrawal, localeOf, MODEL_FORM, parse, sectionsOf, TOC_FROM, WITHDRAW_FIELDS, written, type Block, type FieldProblem, type Inline } from "@adminiumjs/legal-kit";
import { ArrowLeft, Check, CircleAlert } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import "../legal.css";

import { useI18n, type MessageKey, type TFunction } from "../../i18n/index.tsx";
import { afterDoor, pageLanguage } from "../after.ts";
import { freshClientKey } from "../door.ts";
import { isShopError, type Row, type Works } from "../port.ts";
import { goView, useShop, worksOf, type ShopView } from "../store.ts";
import { rich } from "../parts.tsx";
import { PrintButton } from "../skin/hosts.tsx";

const Mono = ({ children }: { children: ReactNode }) => <span className="mp-mono">{children}</span>;

/** A line of a text: its words, and its links to web, e-mail and phone addresses (legal-kit keeps no other). */
function Words({ parts }: { parts: readonly Inline[] }) {
  return parts.map((part, i) =>
    part.kind === "link" ? (
      <a key={i} href={part.href} rel="noopener noreferrer" target={part.href.startsWith("http") ? "_blank" : undefined}>
        {part.text}
      </a>
    ) : (
      <span key={i}>{part.text}</span>
    ),
  );
}

/** One part's blocks, as text nodes: a heading inside a part is an `h3`, the part's own is drawn by the page. */
function Blocks({ blocks }: { blocks: readonly Block[] }) {
  return blocks.map((block, i) => {
    if (block.kind === "heading") return <h3 key={i}>{block.text}</h3>;
    if (block.kind === "para") {
      return (
        <p key={i}>
          <Words parts={block.text} />
        </p>
      );
    }
    const items = block.items.map((item, j) => (
      <li key={j}>
        <Words parts={item} />
      </li>
    ));
    return block.ordered ? <ol key={i}>{items}</ol> : <ul key={i}>{items}</ul>;
  });
}

/**
 * One of the works' legal texts, cut at its headings into numbered parts (legal-kit's `sectionsOf`), with "On this
 * page" above them from five parts; "not written yet" while it is empty. A rules screen: its title, the Print button
 * and the words are the shop's own, never a skin's slot; what follows (the model form) is the shop's own block after
 * them.
 */
function TextPage({ id, title, text, print = false, children }: { id: string; title: MessageKey; text: string | null | undefined; print?: boolean; children?: ReactNode }) {
  const { t } = useI18n();
  const sections = written(text) ? sectionsOf(parse(text), `${id}-part`) : [];
  const headed = sections.filter((part) => part.heading !== null);
  const jump = (to: string) => {
    const heading = document.getElementById(to);
    heading?.scrollIntoView?.({ block: "start" });
    heading?.focus();
  };
  return (
    <section className="mp-screen ma-page lg-page" aria-labelledby={id}>
      <h1 id={id} className="mp-h1">
        {t(title)}
      </h1>
      {print && <PrintButton label={t("legal.print")} />}
      <div className="lg-text">
        {sections.length === 0 && <p className="lg-empty">{t("legal.notWritten")}</p>}
        {headed.length >= TOC_FROM && (
          <nav className="lg-toc" aria-labelledby={`${id}-toc`} data-noprint="">
            <h2 id={`${id}-toc`}>{t("legal.toc")}</h2>
            <ol>
              {headed.map((part) => (
                <li key={part.id}>
                  <button type="button" className="mp-link" onClick={() => jump(part.id)}>
                    {part.heading}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        )}
        {sections.map((part) =>
          part.heading === null ? (
            <Blocks key={part.id} blocks={part.blocks} />
          ) : (
            <section key={part.id} aria-labelledby={part.id}>
              <h2 id={part.id} tabIndex={-1}>
                {part.heading}
              </h2>
              <Blocks blocks={part.blocks} />
            </section>
          ),
        )}
      </div>
      {children}
      <div data-noprint="">
        <button type="button" className="mp-link" onClick={() => goView("products")}>
          {t("shop.basket.see")}
        </button>
      </div>
    </section>
  );
}

const useStudio = (): Works | null => useShop((s) => worksOf(s));

export function LegalNoticeScreen() {
  return <TextPage id="lg-notice-title" title="legal.page.legalNotice" text={useStudio()?.legalNotice} print />;
}

export function TermsScreen() {
  return <TextPage id="lg-terms-title" title="legal.band.terms" text={useStudio()?.terms} print />;
}

export function PrivacyScreen() {
  return <TextPage id="lg-privacy-title" title="legal.band.privacy" text={useStudio()?.privacy} />;
}

export function WithdrawalInfoScreen() {
  return (
    <TextPage id="lg-withdrawal-title" title="legal.page.withdrawal" text={useStudio()?.withdrawalInfo} print>
      <ModelFormBlock />
    </TextPage>
  );
}

/**
 * The EU's model withdrawal form, after the works' own text: the business's name, address and e-mail fill the first
 * line. The business is the one Adminium names on this install's texts (the owner's in Studio, else the works'
 * settings), never another install's; the works' own settings where Adminium names none.
 */
export function ModelFormBlock() {
  const { t, locale } = useI18n();
  const form = MODEL_FORM[localeOf(locale)];
  const studio = useStudio();
  const named = studio?.legal?.identity ?? null;
  const parts = named === null ? [studio?.name ?? null, studio?.address ?? null, studio?.email ?? null] : [named.name, named.address?.split("\n").join(", ") ?? null, named.email];
  const trader = parts.filter((p): p is string => p !== null && p.trim() !== "").join(", ");
  return (
    <section className="mp-card lg-form" data-model-form="" aria-labelledby="lg-form-h">
      <div className="lg-form-head">
        <h2 id="lg-form-h" className="mp-card-title">
          {form.title}
        </h2>
        <PrintButton part="form" label={t("legal.printForm")} />
      </div>
      {form.translation !== null && <p className="lg-tag">{form.translation}</p>}
      <p className="mp-small">{form.intro}</p>
      <p className="lg-to">{form.to.replace("{to}", trader)}</p>
      {form.lines.map((line, i) => (
        <div key={i} className="lg-line">
          <span>{line}</span>
          <span className="lg-rule" aria-hidden="true" />
        </div>
      ))}
      <p className="mp-small">{form.note}</p>
    </section>
  );
}

// ── "Cancel a contract" ───────────────────────────────────────────────────

type Scope = "all" | "some";
interface Typed {
  name: string;
  order: string;
  scope: Scope;
  which: string;
  email: string;
}
type FieldName = "name" | "order" | "which" | "email";
type Errors = Partial<Record<FieldName, string>>;

/** The declaration's fields, as legal-kit holds them (the same numbers build the `withdrawals` table). */
const MAX = { name: WITHDRAW_FIELDS.name.max, order: WITHDRAW_FIELDS.order_ref.max, which: WITHDRAW_FIELDS.which.max, email: WITHDRAW_FIELDS.email.max } as const;
const FIELD_ID: Record<FieldName, string> = { name: "wd-name", order: "wd-order", which: "wd-which", email: "wd-email" };
/** The column Adminium names in a refusal, as the form's field. */
const FIELD_OF: Record<string, FieldName | undefined> = { name: "name", order_ref: "order", which: "which", email: "email" };
/** One line, as the column keeps it: a new line typed in the box is a space. */
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

const MISSING: Record<FieldName, MessageKey> = { name: "legal.wd.err.name", order: "legal.wd.err.order", which: "legal.wd.err.which", email: "legal.wd.err.email" };

/** A field's problem in the shop's words: what legal-kit's form rules say of it (plain text, few digits). */
function problemWords(field: FieldName, problem: FieldProblem, t: TFunction): string {
  if (problem === "missing" || (problem === "email" && field === "email")) return t(MISSING[field]);
  if (problem === "digits") return t("legal.wd.err.digits");
  return t("legal.wd.err.plain");
}

/**
 * Every field's problem before step 2, by legal-kit's rules (`checkWithdrawal`): no web or e-mail address, ordinary
 * punctuation, and no more digits than the column takes (8 in the order number, 6 in which items), so a receipt to
 * any address never carries a phone number. Adminium holds the stored row to the same rules, and its answer wins.
 */
function errorsOf(v: Typed, t: TFunction): Errors {
  const found = checkWithdrawal({ name: v.name, order_ref: v.order, scope: v.scope, which: v.scope === "some" ? oneLine(v.which) : null, email: v.email });
  const e: Errors = {};
  if (found.name !== undefined) e.name = problemWords("name", found.name, t);
  if (found.order_ref !== undefined) e.order = problemWords("order", found.order_ref, t);
  if (v.scope === "some" && found.which !== undefined) e.which = problemWords("which", found.which, t);
  if (found.email !== undefined) e.email = problemWords("email", found.email, t);
  return e;
}

/** "Tuesday 18 August 2026, 07:05": when Adminium received it, on the works' clock, with its year (a receipt is kept). */
function useReceivedAt(at: unknown): string {
  const { locale } = useI18n();
  const timezone = useShop((s) => s.config.timezone);
  if (typeof at !== "string" || at === "") return "";
  const moment = new Date(at);
  if (Number.isNaN(moment.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(locale, { timeZone: timezone, weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(moment);
  } catch {
    return moment.toISOString();
  }
}

/** What was declared, as typed: the rows step 2 and the done page repeat. */
function Declared({ v, extra = [] }: { v: Typed; extra?: { key: string; label: string; value: string; mono?: boolean }[] }) {
  const { t } = useI18n();
  const rows = [
    ...extra,
    { key: "name", label: t("legal.wd.k.name"), value: v.name.trim() },
    { key: "order", label: t("legal.wd.k.order"), value: v.order.trim(), mono: true },
    { key: "scope", label: t("legal.wd.k.cancelling"), value: v.scope === "some" ? t("legal.wd.someOf", { which: v.which.trim() }) : t("legal.wd.all") },
    { key: "email", label: t("legal.wd.k.receipt"), value: v.email.trim() },
  ];
  return (
    <dl className="lg-facts">
      {rows.map((r) => (
        <div key={r.key} className="lg-fact">
          <dt>{r.label}</dt>
          <dd dir="auto" className={r.mono === true ? "mp-mono" : undefined}>
            {r.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Problem({ id, children }: { id: string; children: ReactNode }) {
  return (
    <span id={id} className="mp-field-error">
      <CircleAlert size={14} aria-hidden="true" />
      {children}
    </span>
  );
}


export function WithdrawScreen() {
  const { t } = useI18n();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [v, setV] = useState<Typed>({ name: "", order: "", scope: "all", which: "", email: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<"tooMany" | "failed" | null>(null);
  const [receipt, setReceipt] = useState<Row | null>(null);
  const key = useRef<string | null>(null);
  const focusNext = useRef<string | null>(null);
  const received = useReceivedAt(receipt?.["received_at"]);

  // Each step starts at its heading, and a wrong field takes the focus.
  useEffect(() => {
    if (focusNext.current === null) return;
    document.getElementById(focusNext.current)?.focus();
    focusNext.current = null;
  });

  /** A change is a new attempt: the next send gets a new retry key. */
  const edit = (field: FieldName | "scope", next: Partial<Typed>) => {
    setV({ ...v, ...next });
    key.current = null;
    if (field !== "scope" && errors[field] !== undefined) setErrors({ ...errors, [field]: undefined });
  };

  const next = () => {
    const found = errorsOf(v, t);
    setErrors(found);
    const first = (["name", "order", "which", "email"] as const).find((k) => found[k] !== undefined);
    if (first !== undefined) {
      focusNext.current = FIELD_ID[first];
      return;
    }
    setRefusal(null);
    setStep(2);
    focusNext.current = "wd-h";
  };

  const confirm = async () => {
    const door = afterDoor();
    if (busy) return;
    if (door === null) {
      setRefusal("failed");
      return;
    }
    key.current ??= freshClientKey();
    setBusy(true);
    setRefusal(null);
    try {
      const made = await door.withdraw({
        name: v.name.trim(),
        order_ref: v.order.trim(),
        scope: v.scope,
        ...(v.scope === "some" ? { which: oneLine(v.which) } : {}),
        email: v.email.trim(),
        language: pageLanguage(),
        client_key: key.current,
      });
      key.current = null;
      setReceipt(made);
      setStep(3);
      focusNext.current = "wd-h";
    } catch (error) {
      // The rate limit (429), or the caps per address and per IP (`PUBLIC_LIMIT_REACHED`): both are "too many tries".
      const tooMany = isShopError(error) && (error.refused.status === 429 || error.refused.code === "PUBLIC_LIMIT_REACHED");
      // A field Adminium refused (its plain-text rule, a malformed address): back to step 1, said on that field.
      const field = isShopError(error) && !tooMany ? FIELD_OF[error.refused.column ?? ""] : undefined;
      if (field !== undefined) {
        setErrors({ [field]: t(field === "email" ? "legal.wd.err.email" : "legal.wd.err.plain") });
        setStep(1);
        focusNext.current = FIELD_ID[field];
        return;
      }
      setRefusal(tooMany ? "tooMany" : "failed");
    } finally {
      setBusy(false);
    }
  };

  if (step === 3 && receipt !== null) {
    return (
      <section className="mp-screen ma-page lg-wd" aria-labelledby="wd-h">
        <div className="mp-card lg-card lg-done" role="status">
          <span className="lg-done-icon" aria-hidden="true">
            <Check size={24} />
          </span>
          <h1 id="wd-h" className="mp-h1" tabIndex={-1}>
            {t("legal.wd.done")}
          </h1>
          <p className="lg-lead">{rich(t, "legal.wd.doneBody", { when: <Mono>{received}</Mono>, email: <strong dir="auto">{v.email.trim()}</strong> })}</p>
          <Declared
            v={v}
            extra={[
              { key: "reference", label: t("legal.wd.k.reference"), value: typeof receipt["number"] === "string" ? receipt["number"] : "", mono: true },
              { key: "received", label: t("legal.wd.k.received"), value: received, mono: true },
            ]}
          />
          <div className="lg-actions" data-noprint="">
            <PrintButton label={t("legal.wd.print")} />
            <button type="button" className="mp-link" onClick={() => goView("products")}>
              {t("shop.basket.see")}
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (step === 2) {
    return (
      <section className="mp-screen ma-page lg-wd" aria-labelledby="wd-h">
        <p className="lg-step mp-mono">{t("legal.wd.step2")}</p>
        <h1 id="wd-h" className="mp-h1" tabIndex={-1}>
          {t("legal.wd.check")}
        </h1>
        <p className="lg-lead">{t("legal.wd.checkLead")}</p>
        <div className="mp-card lg-card">
          <Declared v={v} />
          {refusal !== null && (
            <div role="alert">
              <Problem id="wd-err">{t(refusal === "tooMany" ? "legal.wd.tooMany" : "after.err.unreachable")}</Problem>
            </div>
          )}
          <div className="lg-actions">
            <button type="button" className="mp-button mp-button--accent lg-go" aria-busy={busy} onClick={() => void confirm()}>
              {busy && <span className="mp-spinner" aria-hidden="true" />}
              {t("legal.wd.confirm")}
            </button>
            <button
              type="button"
              className="mp-button"
              onClick={() => {
                setRefusal(null);
                setStep(1);
                focusNext.current = "wd-h";
              }}
            >
              <ArrowLeft size={15} aria-hidden="true" className="lg-flip" />
              {t("legal.wd.back")}
            </button>
          </div>
        </div>
      </section>
    );
  }

  const input = (name: FieldName) => ({
    id: FIELD_ID[name],
    className: "mp-input",
    "aria-invalid": errors[name] !== undefined,
    "aria-describedby": errors[name] === undefined ? undefined : `${FIELD_ID[name]}-err`,
  });
  const problem = (name: FieldName) => (errors[name] === undefined ? null : <Problem id={`${FIELD_ID[name]}-err`}>{errors[name]}</Problem>);

  return (
    <section className="mp-screen ma-page lg-wd" aria-labelledby="wd-h">
      <p className="lg-step mp-mono">{t("legal.wd.step1")}</p>
      <h1 id="wd-h" className="mp-h1" tabIndex={-1}>
        {t("legal.wd.title")}
      </h1>
      <p className="lg-lead">{t("legal.wd.lead")}</p>
      <form
        noValidate
        className="mp-card lg-card"
        aria-labelledby="wd-h"
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
      >
        <div className="mp-field">
          <label className="mp-field-label" htmlFor={FIELD_ID.name}>
            {t("legal.wd.name")}
          </label>
          <input {...input("name")} autoComplete="name" maxLength={MAX.name} value={v.name} onChange={(e) => edit("name", { name: e.target.value })} />
          {problem("name")}
        </div>
        <div className="mp-field lg-short">
          <label className="mp-field-label" htmlFor={FIELD_ID.order}>
            {t("legal.wd.order")}
          </label>
          <input {...input("order")} autoComplete="off" spellCheck={false} maxLength={MAX.order} value={v.order} onChange={(e) => edit("order", { order: e.target.value })} />
          {problem("order")}
        </div>
        <fieldset className="lg-scope">
          <legend className="mp-field-label">{t("legal.wd.what")}</legend>
          {(["all", "some"] as const).map((scope) => (
            <label key={scope} className="lg-choice" data-on={v.scope === scope ? "" : undefined}>
              <input type="radio" name="wd-scope" value={scope} checked={v.scope === scope} onChange={() => edit("scope", { scope })} />
              <span>{t(scope === "all" ? "legal.wd.all" : "legal.wd.some")}</span>
            </label>
          ))}
          {v.scope === "some" && (
            <div className="mp-field">
              <label htmlFor={FIELD_ID.which} className="mp-field-label">
                {t("legal.wd.which")}
              </label>
              <textarea
                {...input("which")}
                className="mp-input ma-textarea"
                dir="auto"
                rows={2}
                maxLength={MAX.which}
                value={v.which}
                aria-describedby={["wd-which-hint", errors.which === undefined ? null : "wd-which-err"].filter(Boolean).join(" ")}
                onChange={(e) => edit("which", { which: e.target.value })}
              />
              <span id="wd-which-hint" className="mp-field-hint">
                {t("legal.wd.whichHint")}
              </span>
              {problem("which")}
            </div>
          )}
        </fieldset>
        <div className="mp-field">
          <label className="mp-field-label" htmlFor={FIELD_ID.email}>
            {t("legal.wd.email")}
          </label>
          <input {...input("email")} type="email" inputMode="email" autoComplete="email" maxLength={MAX.email} value={v.email} onChange={(e) => edit("email", { email: e.target.value })} />
          {problem("email")}
        </div>
        <button type="submit" className="mp-button mp-button--accent lg-go">
          {t("legal.wd.next")}
        </button>
      </form>
    </section>
  );
}

/** The screens the legal band and "Cancel a contract" open, by view. */
export const LEGAL_SCREENS: Partial<Record<ShopView, () => ReactNode>> = {
  legalNotice: LegalNoticeScreen,
  terms: TermsScreen,
  privacy: PrivacyScreen,
  withdrawalInfo: WithdrawalInfoScreen,
  withdraw: WithdrawScreen,
};
