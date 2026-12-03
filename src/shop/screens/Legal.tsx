/**
 * The shop's legal pages (as Maker Shop draws them): the legal
 * notice, the terms of sale, privacy, the withdrawal information with the
 * EU's model withdrawal form after it, and "Cancel a contract" in its two
 * steps and its one done page.
 *
 * Rules screens: the shop draws them itself, never a skin. The texts are the
 * works' own, from its settings; an empty one says it has not been written
 * yet. The model form is the statutory one (`../../legal/texts.ts`).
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
import { richOf } from "@adminiumjs/skin-kit";
import { ArrowLeft, Check, CircleAlert } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import "../legal.css";

import { useI18n, type MessageKey, type TFunction } from "../../i18n/index.tsx";
import { MODEL_FORM } from "../../legal/texts.ts";
import type { Tag } from "../../manifest/labels.ts";
import { afterDoor, pageLanguage } from "../after.ts";
import { freshClientKey } from "../door.ts";
import { isShopError, type Row, type Works } from "../port.ts";
import { goView, useShop, worksOf, type ShopView } from "../store.ts";
import { rich } from "../parts.tsx";
import { PrintButton } from "../skin/hosts.tsx";

const Mono = ({ children }: { children: ReactNode }) => <span className="mp-mono">{children}</span>;

/**
 * One of the works' legal texts, a blank line between paragraphs; "not written yet" while it is empty. A rules
 * screen (CD42): its title, the Print button and the words are the shop's own, never a skin's slot; what follows (the
 * model form) is the shop's own block after them.
 */
function TextPage({ title, text, print = false, children }: { title: MessageKey; text: string | null | undefined; print?: boolean; children?: ReactNode }) {
  const { t } = useI18n();
  const blocks = richOf(text, { lines: "keep" });
  return (
    <section className="mp-screen ma-page lg-page" aria-label={t(title)}>
      <h1 className="mp-h1">{t(title)}</h1>
      {print && <PrintButton label={t("legal.print")} />}
      <div className="lg-text">
        {blocks.length === 0 ? <p className="lg-empty">{t("legal.notWritten")}</p> : blocks.map((block, i) => ("p" in block ? <p key={i}>{block.p.map((run) => run.text).join("")}</p> : null))}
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
  return <TextPage title="legal.page.legalNotice" text={useStudio()?.legalNotice} print />;
}

export function TermsScreen() {
  return <TextPage title="legal.band.terms" text={useStudio()?.terms} print />;
}

export function PrivacyScreen() {
  return <TextPage title="legal.band.privacy" text={useStudio()?.privacy} />;
}

export function WithdrawalInfoScreen() {
  return (
    <TextPage title="legal.page.withdrawal" text={useStudio()?.withdrawalInfo} print>
      <ModelFormBlock />
    </TextPage>
  );
}

/** The EU's model withdrawal form, after the works' own text: its name, address and e-mail fill the first line. */
export function ModelFormBlock() {
  const { t, locale } = useI18n();
  const form = MODEL_FORM[locale as Tag] ?? MODEL_FORM["en-US"];
  const studio = useStudio();
  const trader = [studio?.name ?? null, studio?.address ?? null, studio?.email ?? null].filter((p) => p !== null && p.trim() !== "").join(", ");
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

/** The `withdrawals` columns' lengths. */
const MAX = { name: 80, order: 40, which: 200, email: 254 } as const;
const FIELD_ID: Record<FieldName, string> = { name: "wd-name", order: "wd-order", which: "wd-which", email: "wd-email" };
/** The column Adminium names in a refusal, as the form's field. */
const FIELD_OF: Record<string, FieldName | undefined> = { name: "name", order_ref: "order", which: "which", email: "email" };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/**
 * What Adminium's plain-text rule refuses in what is typed (`plainText` on the columns): no `/ # @ < > = %`, no web
 * address, and no more digits than the column takes (so a receipt to any address never carries a phone number).
 * Said on the field before step 2, rather than as a refusal after it.
 */
const NOT_PLAIN = /[/#@<>=%]|:\/\/|www\./i;
const DIGITS = { name: 0, order: 8, which: 6 } as const;
const digitsIn = (s: string) => (s.match(/\p{Nd}/gu) ?? []).length;
/** One line, as the column keeps it: a new line typed in the box is a space. */
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

function plainError(value: string, field: "name" | "order" | "which", t: TFunction): string | undefined {
  if (NOT_PLAIN.test(value)) return t("legal.wd.err.plain");
  if (digitsIn(value) > DIGITS[field]) return t("legal.wd.err.digits");
  return undefined;
}

function errorsOf(v: Typed, t: TFunction): Errors {
  const e: Errors = {};
  if (v.name.trim() === "") e.name = t("legal.wd.err.name");
  else if (plainError(v.name, "name", t) !== undefined) e.name = plainError(v.name, "name", t);
  if (v.order.trim() === "") e.order = t("legal.wd.err.order");
  else if (plainError(v.order, "order", t) !== undefined) e.order = plainError(v.order, "order", t);
  if (v.scope === "some" && v.which.trim() === "") e.which = t("legal.wd.err.which");
  else if (v.scope === "some" && plainError(v.which, "which", t) !== undefined) e.which = plainError(v.which, "which", t);
  if (!EMAIL.test(v.email.trim())) e.email = t("legal.wd.err.email");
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
