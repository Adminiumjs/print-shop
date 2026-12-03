/**
 * THE CUSTOMER SURFACE'S GATE (plan 84 F4), drawn in place of any screen the
 * visitor may not open (`gate.ts`):
 *
 *   - closed: "This shop is closed";
 *   - sign in: the e-mail a sign-in link and a code go to, then the code, or
 *     the link from the e-mail (its own page, `/c#…`, stays open);
 *   - not invited: signed in with an address the works has not asked in,
 *     "ask the works", and a way to sign in with another address.
 *
 * Each says that the legal pages (and, while the EU parts are on, "Cancel a
 * contract") open without signing in: the legal band under it is unchanged.
 * A rules screen (the skin contract's `gate`): a skin draws only the header
 * and the footer round it.
 */
import { CircleAlert, Lock, Mail, Store, UserX } from "lucide-react";
import { useEffect, type FormEvent, type ReactNode } from "react";

import { useI18n, type MessageKey } from "../../i18n/index.tsx";
import { enterCode, otherAddress, sendLink, signOutOfGate, typeGate, useGate, type GateError } from "../gate.ts";
import { useShop, worksOf } from "../store.ts";

const ERRORS: Record<GateError, MessageKey> = {
  emailEmpty: "gate.err.emailEmpty",
  emailShape: "after.lookup.err.emailShape",
  unreachable: "after.err.unreachable",
  noMail: "after.lookup.err.noMail",
  short: "after.code.err.short",
  wrong: "after.code.err.wrong",
  spent: "after.code.err.spent",
  locked: "gate.err.locked",
};

const focusSoon = (id: string) => setTimeout(() => document.getElementById(id)?.focus(), 0);

/** An address that is an address and nothing else, for "Write to the works". */
const MAILBOX = /^[^\s@<>"'`\\]+@[^\s@<>"'`\\]+\.[^\s@<>"'`\\]+$/;

function Frame({ icon, title, children }: { icon: ReactNode; title: MessageKey; children: ReactNode }) {
  const { t } = useI18n();
  // The owner's name for this surface ("Trade"), above the heading; surface one's is the shop's own.
  const name = useShop((s) => s.surface?.name ?? null);
  const euOn = useShop((s) => worksOf(s)?.euOn === true);
  return (
    <section className="mp-screen ma-page" aria-labelledby="mp-gate-title" data-surface-gate="">
      <div className="ma-code-head">
        <span className="ma-icon">{icon}</span>
        <div>
          {name !== null && (
            <div className="ma-muted" dir="auto">
              {name}
            </div>
          )}
          <h1 id="mp-gate-title" className="mp-h1">
            {t(title)}
          </h1>
        </div>
      </div>
      {children}
      <p className="ma-muted mp-gate-legal">{t(euOn ? "gate.legalCancel" : "gate.legal")}</p>
    </section>
  );
}

function Problem({ id, error }: { id: string; error: GateError | null }) {
  const { t } = useI18n();
  if (error === null) return null;
  return (
    <span id={id} role="alert" className="mp-field-error">
      <CircleAlert size={13} aria-hidden="true" />
      {t(ERRORS[error])}
    </span>
  );
}

function Closed() {
  const { t } = useI18n();
  return (
    <Frame icon={<Store size={17} aria-hidden="true" />} title="gate.closed.title">
      <p className="mp-lede">{t("gate.closed.body")}</p>
    </Frame>
  );
}

function SignIn() {
  const { t } = useI18n();
  const form = useGate();
  const audience = useShop((s) => s.surface?.audience ?? "signed-in");
  const send = async (e: FormEvent) => {
    e.preventDefault();
    const done = await sendLink();
    if (done === "sent") focusSoon("mp-gate-code");
    else if (done === "fix") focusSoon("mp-gate-email");
  };
  const enter = async (e: FormEvent) => {
    e.preventDefault();
    if ((await enterCode()) === "fix") focusSoon("mp-gate-code");
  };
  if (form.step === "sent") {
    return (
      <Frame icon={<Mail size={17} aria-hidden="true" />} title="gate.sent.title">
        <p className="mp-lede" role="status">
          {t("gate.sent.body", { email: form.email.trim() })}
        </p>
        <form className="mp-card ma-gate" onSubmit={(e) => void enter(e)} noValidate>
          <div className="ma-gate-row">
            <label className="mp-field">
              <span className="mp-field-label">{t("gate.code")}</span>
              <input
                id="mp-gate-code"
                className="mp-input mp-mono"
                value={form.code}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                dir="ltr"
                aria-invalid={form.err !== null}
                aria-describedby={form.err === null ? undefined : "mp-gate-code-err"}
                onChange={(e) => typeGate({ code: e.target.value.replace(/\D/g, "").slice(0, 6) })}
              />
              <Problem id="mp-gate-code-err" error={form.err} />
            </label>
            <button type="submit" className="mp-button mp-button--accent ma-gate-send" aria-busy={form.busy || undefined}>
              {form.busy ? t("after.code.checking") : t("gate.enter")}
            </button>
          </div>
          <div className="ma-row">
            <button
              type="button"
              className="mp-link"
              onClick={() => {
                otherAddress();
                focusSoon("mp-gate-email");
              }}
            >
              {t("gate.other")}
            </button>
          </div>
        </form>
      </Frame>
    );
  }
  const emailError = form.err === "emailEmpty" || form.err === "emailShape" ? form.err : null;
  return (
    <Frame icon={<Lock size={17} aria-hidden="true" />} title="gate.signIn.title">
      <p className="mp-lede">{t(audience === "group" ? "gate.signIn.group" : "gate.signIn.signedIn")}</p>
      <form className="mp-card ma-gate" onSubmit={(e) => void send(e)} noValidate>
        <div className="ma-gate-row">
          <label className="mp-field">
            <span className="mp-field-label">{t("gate.email")}</span>
            <input
              id="mp-gate-email"
              type="email"
              inputMode="email"
              className="mp-input"
              value={form.email}
              autoComplete="email"
              aria-invalid={emailError !== null}
              aria-describedby={form.err === null ? undefined : "mp-gate-email-err"}
              onChange={(e) => typeGate({ email: e.target.value })}
            />
            <Problem id="mp-gate-email-err" error={form.err} />
          </label>
          <button type="submit" className="mp-button mp-button--accent ma-gate-send" aria-busy={form.busy || undefined}>
            {form.busy ? t("after.sending") : t("gate.send")}
          </button>
        </div>
      </form>
    </Frame>
  );
}

function NotMember() {
  const { t } = useI18n();
  // The works' own address, where it gives one that checks out as an address and nothing else.
  const email = useShop((s) => worksOf(s)?.email?.trim() ?? "");
  const busy = useGate((s) => s.busy);
  return (
    <Frame icon={<UserX size={17} aria-hidden="true" />} title="gate.member.title">
      <p className="mp-lede">{t("gate.member.body")}</p>
      <div className="ma-row">
        {MAILBOX.test(email) && (
          <a className="mp-button mp-button--accent" href={`mailto:${email}`}>
            {t("gate.member.write")}
          </a>
        )}
        <button type="button" className="mp-link" aria-busy={busy || undefined} onClick={() => void signOutOfGate()}>
          {t("gate.member.other")}
        </button>
      </div>
    </Frame>
  );
}

export function SurfaceGateScreen() {
  const gate = useShop((s) => s.gate);
  if (gate === "sign-in") return <SignIn />;
  if (gate === "not-member") return <NotMember />;
  return <Closed />;
}

/**
 * A shop Adminium closed with nothing to read by (`503 SURFACE_CLOSED` on the config: its key was taken back, or its
 * host names a surface that is gone): "This shop is closed", in the customer's language, and nothing else. No header,
 * footer or skin: there is no works' name, look or legal text to draw.
 */
export function ClosedAlone() {
  const { t } = useI18n();
  useEffect(() => {
    const dark = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  }, []);
  return (
    <div className="mp-app">
      <main className="mp-main">
        <div className="mp-page">
          <section className="mp-screen mp-empty" aria-labelledby="mp-closed-title" data-surface-gate="closed">
            <span className="mp-empty-icon">
              <Store size={32} aria-hidden="true" />
            </span>
            <h1 id="mp-closed-title" className="mp-h1">
              {t("gate.closed.title")}
            </h1>
            <p>{t("gate.closed.body")}</p>
          </section>
        </div>
      </main>
    </div>
  );
}
