/**
 * The works' side of the shop's legal duties and prices with VAT (as Maker
 * Shop keeps them), on Today, for whoever may write the settings
 * (the warnings, the country, the VAT card) or check a cancellation (the
 * card). Every check is a permission Adminium gave, never a role's name.
 *
 *   - A warning while a text the shop needs is empty, as Adminium keeps them
 *     (0.3.86, one rule for every app): the legal notice and the privacy
 *     notice always; the terms and the withdrawal information while the shop
 *     sells to consumers in the EU; the business named on them; settings texts
 *     not copied in yet. The texts are written in Studio › Legal texts. Where
 *     Adminium tells nothing (the demo, an Adminium from before), the works'
 *     own settings texts are read as before. Orders are never paused.
 *   - No country set: the shop shows its EU parts (a works that has not said
 *     where it is gets them), and Today asks for the country, set here into
 *     the works' own `home_country`.
 *   - Prices with VAT: while the shop sells to consumers in the EU and
 *     its rate card is typed before tax (a works from before 0.2.8 that has
 *     not said), Today offers "My prices already include VAT" or a previewed
 *     conversion. No rate is picked: each price is converted with the rate the
 *     works applies today, shown per row. The conversion is kept on the
 *     settings row while it runs (`vat_convert`), so one stopped half way is
 *     finished, never converted twice.
 *   - "Cancellations to check": every "Cancel a contract" not yet checked, as
 *     the customer typed it, when it was received, and "Receipt not
 *     delivered" when the outbox says so. The owner links each to an order
 *     and marks it checked. Nothing the customer typed is ever written.
 *
 * Product research, not legal advice.
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check, FileX, Info, Link2, Percent, TriangleAlert } from "lucide-react";

import "./legal.css";

import { useData, useEnv, useRun } from "../env.tsx";
import { useFmt } from "../format.ts";
import { mayEditRates } from "../roles.ts";
import { COUNTRIES, countryName } from "../shipping.ts";
import { go } from "../store.ts";
import type { LegalNeed, Table, WorksData, WorksDoor } from "../door.ts";
import { num, text, type Row } from "../wire.ts";
import { useI18n, useT, type MessageKey } from "../../i18n/index.tsx";

/** Whether the shop's EU parts are on, as Adminium works it out (`eu_on`). */
export const euOn = (settings: Row | null): boolean => {
  const v = settings?.["eu_on"];
  return v === 1 || v === "1" || v === true;
};

export type Gap = LegalNeed;

/**
 * What the shop needs that is still empty, from its own settings (the demo, and an Adminium that keeps no legal texts):
 * the legal notice always, and the terms and withdrawal text while EU is on. On Adminium 0.3.86 the needs are
 * Adminium's own (`WorksData.legalNeeds`), for the texts kept in Studio › Legal texts.
 */
export function legalGaps(settings: Row | null): Gap[] {
  // An install from before 0.2.8 (this bundle serves every install of the app) has no such columns yet: nothing to say.
  if (settings === null || !Object.hasOwn(settings, "legal_notice")) return [];
  const empty = (key: string) => (text(settings[key]) ?? "").trim() === "";
  const eu = euOn(settings);
  return [...(empty("legal_notice") ? ["legalNotice" as const] : []), ...(eu && empty("terms") ? ["terms" as const] : []), ...(eu && empty("withdrawal_info") ? ["withdrawal" as const] : [])];
}

/** No country set, and no word on selling in the EU: the EU parts show until the owner says where the works is. */
export function countryMissing(settings: Row | null): boolean {
  if (settings === null || !Object.hasOwn(settings, "sells_eu")) return false;
  return (text(settings["home_country"]) ?? "").trim() === "" && (settings["sells_eu"] === null || settings["sells_eu"] === undefined);
}

const GAP_WORDS: Record<Gap, MessageKey> = {
  legalNotice: "works.legal.missing.legalNotice",
  privacy: "works.legal.missing.privacy",
  terms: "works.legal.missing.terms",
  withdrawal: "works.legal.missing.withdrawal",
  identity: "works.legal.missing.identity",
  import: "works.legal.missing.import",
};

/** Whether the person may write the settings (the warnings) or check a cancellation (the card): by permission. */
function useMay(table: "settings" | "withdrawals"): boolean {
  const { door } = useEnv();
  return door.who().can(table, "update");
}

/** The country, set into the works' own `home_country`: the field the EU parts and a new order's country follow. */
function CountrySetter() {
  const t = useT();
  const { locale } = useI18n();
  const data = useData();
  const { busy, run } = useRun();
  const [pick, setPick] = useState("");
  const options = useMemo(() => COUNTRIES.map((code) => ({ code, name: countryName(code, locale) })).sort((a, b) => a.name.localeCompare(b.name, locale)), [locale]);
  return (
    <span className="lg-wk-country">
      <label className="wk-sr" htmlFor="lg-wk-country">
        {t("works.legal.country")}
      </label>
      <select id="lg-wk-country" className="wk-input lg-wk-select" value={pick} onChange={(e) => setPick(e.target.value)}>
        <option value="">{t("works.legal.country")}</option>
        {options.map((o) => (
          <option key={o.code} value={o.code}>
            {o.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="wk-btn wk-btn--small"
        disabled={busy || pick === "" || data.settings === null}
        onClick={() =>
          void run(async (door) => {
            await door.updateSettings(data.settings!, { home_country: pick });
            return t("works.legal.toastCountry");
          })
        }
      >
        {t("works.legal.setCountry")}
      </button>
    </span>
  );
}

/** One warning for each empty page the shop needs, with where to write it, and the country when none is set. Never a pause. */
export function LegalWarnings() {
  const t = useT();
  const data = useData();
  const may = useMay("settings");
  if (!may) return null;
  return (
    <>
      {countryMissing(data.settings) && (
        <div className="lg-wk-warn" role="note" data-legal-gap="country">
          <TriangleAlert size={16} aria-hidden="true" />
          <span>
            {t("works.legal.missing.country")} <CountrySetter />
          </span>
        </div>
      )}
      {(data.legalNeeds ?? legalGaps(data.settings)).map((gap) => (
        <div key={gap} className="lg-wk-warn" role="note" data-legal-gap={gap}>
          <TriangleAlert size={16} aria-hidden="true" />
          <span>
            {t(GAP_WORDS[gap])} <span className="lg-wk-where">{t("works.legal.fill")}</span>
          </span>
        </div>
      ))}
      {/* Plan 91 (LEG-13): what the privacy text should say while the works asks for reviews. */}
      {data.settings?.["reviews_on"] === true && (
        <div className="lg-wk-warn lg-wk-note" role="note" data-legal-gap="reviews">
          <Info size={16} aria-hidden="true" />
          <span>
            {t("works.legal.reviewsLine")} <span className="lg-wk-where">{t("works.legal.fill")}</span>
          </span>
        </div>
      )}
    </>
  );
}

// ── prices with VAT ─────────────────────────────────────────────────────────

/** One price on the rate card the conversion touches: where it lives, what it is now, and what it becomes. */
export interface PricePlan {
  /** `table:row:column`; a delivery country by its code (`delivery_countries:DE:price`). */
  key: string;
  from: string;
  to: string;
}

/** A price as the conversion makes it: with the VAT the works adds today, rounded half up to the cent. Exact decimals, no float. */
export function withVat(amount: unknown, rate: unknown): string {
  const milli = Math.round(Number(amount ?? 0) * 1000);
  const basis = Math.round(Number(rate ?? 0) * 100);
  const cents = Math.round((milli * (10000 + basis)) / 100000);
  return (cents / 100).toFixed(2);
}

const same2 = (a: unknown, b: unknown): boolean => num(a) !== null && num(b) !== null && Math.round(num(a)! * 1000) === Math.round(num(b)! * 1000);

/** One line of the conversion's preview: the price, by the words the price list names it, and its row. */
export interface PriceLine {
  key: string;
  label: string;
  table: Table | "delivery_countries";
  row: Row | null;
  column: string;
  now: string;
}

/**
 * Every price on the rate card, those not offered just now included (they would be offered again at the old basis):
 * the settings' single figures, each stock, finish, packing and delivery band, each design feature's price, and each
 * country the works delivers to beyond its own. A price of nothing stays nothing and is left out.
 */
export function priceLines(data: WorksData, countries: Readonly<Record<string, string>>, words: { t: ReturnType<typeof useT>; locale: string }): PriceLine[] {
  const { t, locale } = words;
  const out: PriceLine[] = [];
  const settings = data.settings;
  const SETTING: [string, MessageKey][] = [
    ["setup", "works.prices.setup"],
    ["print_single", "works.prices.single"],
    ["print_double", "works.prices.double"],
    ["proof_post_price", "works.prices.proof"],
    ["large_format_minimum", "works.prices.minimum"],
  ];
  if (settings !== null) for (const [column, label] of SETTING) out.push({ key: `settings:${String(settings.id)}:${column}`, label: t(label), table: "settings", row: settings, column, now: String(settings[column] ?? "0") });
  const rows = (table: Table, list: Row[], label: (row: Row) => string, keep: (row: Row) => boolean = () => true) => {
    for (const row of list.filter(keep)) out.push({ key: `${table}:${String(row.id)}:${table === "materials" ? "rate" : "price"}`, label: label(row), table, row, column: table === "materials" ? "rate" : "price", now: String(row[table === "materials" ? "rate" : "price"] ?? "0") });
  };
  rows("materials", data.materials, (r) => text(r["name"]) ?? "");
  rows("finishes", data.finishes, (r) => text(r["name"]) ?? "");
  rows("packaging", data.packaging, (r) => text(r["name"]) ?? "");
  rows("delivery_bands", data.bands, (r) => text(r["name"]) ?? "");
  rows("van_areas", data.vanAreas, (r) => text(r["name"]) ?? "");
  const productName = (id: unknown) => text(data.products.find((p) => String(p.id) === String(id))?.["name"]) ?? "";
  rows("options", data.options, (r) => t("works.vat.feature", { product: productName(r["product_id"]), name: text(r["name"]) ?? "" }), (r) => r["kind"] === "feature");
  for (const [code, amount] of Object.entries(countries).sort(([a], [b]) => a.localeCompare(b))) {
    out.push({ key: `delivery_countries:${code}:price`, label: t("works.vat.delivery", { country: countryName(code, locale) }), table: "delivery_countries", row: null, column: "price", now: amount });
  }
  return out.filter((line) => (num(line.now) ?? 0) > 0);
}

/** The conversion in progress, as the settings row keeps it; null when none is. */
export function planOf(settings: Row | null): PricePlan[] | null {
  const raw = settings?.["vat_convert"];
  const parsed = typeof raw === "string" ? (() => { try { return JSON.parse(raw) as unknown; } catch { return null; } })() : raw;
  if (!Array.isArray(parsed)) return null;
  const plan = parsed.filter((p): p is PricePlan => typeof p === "object" && p !== null && typeof (p as PricePlan).key === "string" && typeof (p as PricePlan).from === "string" && typeof (p as PricePlan).to === "string");
  return plan.length === 0 ? null : plan;
}

/**
 * What Today asks about VAT, if anything: a conversion stopped half way ("resume"); a works from before 0.2.8 selling
 * in the EU with tax added on top that has not said ("before": say so, or convert); a works set up since that has not
 * said ("since": its default follows the EU parts until it does, so it is asked once, never left to flip unseen).
 */
export type VatAsk = "resume" | "before" | "since" | null;
export function vatAsk(settings: Row | null): VatAsk {
  if (settings === null) return null;
  if (planOf(settings) !== null) return "resume";
  if (text(settings["tax_mode"]) !== null) return null;
  if (text(settings["set_up_at"]) !== null) return "since";
  return euOn(settings) && num(settings["vat_in_prices"]) !== 1 ? "before" : null;
}
export const vatAsks = (settings: Row | null): boolean => vatAsk(settings) !== null;

/** What each line of a plan does on the way: convert it, leave it (converted already), or leave it (changed by hand since). */
export type Step = "convert" | "done" | "changed";
export function stepOf(entry: PricePlan, now: string | null): Step {
  if (now === null) return "changed";
  if (same2(now, entry.to)) return "done";
  return same2(now, entry.from) ? "convert" : "changed";
}

/** Each plan line's price as it stands now: its row's column, or a country's price. */
function nowOf(entry: PricePlan, lines: PriceLine[]): string | null {
  return lines.find((l) => l.key === entry.key)?.now ?? null;
}

/** Write one plan line: a rate-card row's column, or a country's price. */
async function writeLine(door: WorksDoor, line: PriceLine, to: string): Promise<void> {
  if (line.table === "delivery_countries") await door.saveCountryPrice(line.key.split(":")[1]!, to);
  else await door.saveRate(line.table, line.row!, { [line.column]: Number(to) });
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** A small dialog of Today's own: focus starts and stays inside it, Escape and the scrim close it, focus goes back. */
function Dialog({ labelledBy, describedBy, onClose, children }: { labelledBy: string; describedBy: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    return () => before?.focus?.();
  }, []);
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== "Tab" || box.current === null) return;
    const all = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (all.length === 0) return;
    const first = all[0]!;
    const last = all[all.length - 1]!;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };
  return (
    <div className="wk-scrim wk-scrim--wide" onClick={onClose} onKeyDown={onKey}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby={labelledBy} aria-describedby={describedBy} className="wk-wide lg-wk-dialog" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

/** The conversion's preview, then the conversion: each price, the rate it is converted with, and what it becomes. */
function ConvertSheet({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { locale } = useI18n();
  const fmt = useFmt();
  const data = useData();
  const { door } = useEnv();
  const { busy, run } = useRun();
  const [countries, setCountries] = useState<Readonly<Record<string, string>> | null>(null);
  useEffect(() => {
    let live = true;
    door.countryPrices().then(
      (got) => live && setCountries(got),
      () => live && setCountries({}),
    );
    return () => {
      live = false;
    };
  }, [door]);
  const settings = data.settings;
  const rate = num(settings?.["tax_rate"]) ?? 0;
  const lines = countries === null ? [] : priceLines(data, countries, { t, locale });
  const kept = planOf(settings);
  // A conversion stopped half way goes on from what it kept; a new one from the prices as they are now.
  const plan: PricePlan[] = kept ?? lines.map((l) => ({ key: l.key, from: l.now, to: withVat(l.now, rate) }));
  const rows = plan.map((entry) => ({ entry, line: lines.find((l) => l.key === entry.key) ?? null, step: stepOf(entry, nowOf(entry, lines)) }));
  const convert = () =>
    void run(async (d) => {
      // The plan and the answer first, in one write: a conversion stopped half way is finished from the plan, never
      // converted twice, and meanwhile no customer pays tax on top of a price that already holds it.
      if (kept === null) await d.updateSettings(settings!, { vat_convert: plan, tax_mode: "included" });
      for (const { entry, line, step } of rows) if (step === "convert" && line !== null) await writeLine(d, line, entry.to);
      await d.updateSettings(settings!, { vat_convert: null });
      onClose();
      return t("works.vat.toastDone");
    });
  return (
    <Dialog labelledBy="lg-vat-sheet-h" describedBy="lg-vat-sheet-lede" onClose={onClose}>
      <div className="wk-sheet-head">
        <h2 className="wk-sheet-title" id="lg-vat-sheet-h">
          {t("works.vat.sheetTitle")}
        </h2>
      </div>
      <p className="wk-sheet-lede" id="lg-vat-sheet-lede">
        {kept !== null ? t("works.vat.resume") : t("works.vat.sheetLead")}
      </p>
      {countries === null ? (
        <div className="wk-skel" aria-busy="true" />
      ) : (
        <div className="wk-table-wrap lg-wk-table">
          <table className="wk-table">
            <thead>
              <tr>
                <th scope="col">{t("works.vat.col.price")}</th>
                <th scope="col" className="wk-end">
                  {t("works.vat.col.now")}
                </th>
                <th scope="col" className="wk-end">
                  {t("works.vat.col.rate")}
                </th>
                <th scope="col" className="wk-end">
                  {t("works.vat.col.after")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ entry, line, step }) => (
                <tr key={entry.key} data-vat-row={entry.key} data-step={step}>
                  <th scope="row">
                    {line?.label ?? entry.key}
                    {step === "changed" && <span className="lg-wk-step"> · {t("works.vat.changed")}</span>}
                    {step === "done" && kept !== null && <span className="lg-wk-step"> · {t("works.vat.doneRow")}</span>}
                  </th>
                  <td className="wk-end wk-mono">{fmt.money(entry.from)}</td>
                  <td className="wk-end wk-mono">{t("works.prices.percent", { n: fmt.number(rate, 2) })}</td>
                  <td className="wk-end wk-mono">{fmt.money(entry.to)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="wk-sheet-foot wk-sheet-foot--end">
        <button type="button" className="wk-btn" onClick={onClose}>
          {t("works.vat.cancel")}
        </button>
        <button type="button" className="wk-btn wk-btn--primary" disabled={busy || countries === null || settings === null} onClick={convert}>
          {kept !== null ? t("works.vat.finish") : t("works.vat.apply")}
        </button>
      </div>
    </Dialog>
  );
}

/** Today's card while the shop sells to consumers in the EU and its prices are typed before tax: say so, or convert. */
export function VatCard() {
  const t = useT();
  const fmt = useFmt();
  const data = useData();
  const { door } = useEnv();
  const { busy, run } = useRun();
  const [open, setOpen] = useState(false);
  // The owner's: the settings and every table of the rate card.
  const may = door.who().can("settings", "update") && mayEditRates(door.who());
  const settings = data.settings;
  const ask = vatAsk(settings);
  if (!may || ask === null) return null;
  const resuming = ask === "resume";
  const rate = fmt.number(num(settings!["tax_rate"]) ?? 0, 2);
  const say = (mode: "included" | "added") =>
    void run(async (d) => {
      await d.updateSettings(settings!, { tax_mode: mode });
      return t(mode === "included" ? "works.vat.toastAlready" : "works.vat.toastAdded");
    });
  if (ask === "since") {
    // Set up from 0.2.8: asked once how the rate card is typed, so its default never flips unseen with the country.
    return (
      <section className="lg-wk-card lg-wk-vat" aria-labelledby="lg-vat-h" data-legal="vat-card">
        <div className="lg-wk-card-head">
          <Percent size={16} aria-hidden="true" />
          <h2 id="lg-vat-h" className="lg-wk-card-title">
            {t("works.vat.askTitle")}
          </h2>
        </div>
        <p className="lg-wk-muted lg-wk-sub">{t("works.vat.askBody")}</p>
        <div className="lg-wk-choices">
          <div className="lg-wk-choice">
            <button type="button" className="wk-btn" disabled={busy} onClick={() => say("included")}>
              <Check size={14} aria-hidden="true" />
              {t("works.vat.already")}
            </button>
            <button type="button" className="wk-btn" disabled={busy} onClick={() => say("added")}>
              {t("works.vat.added")}
            </button>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className="lg-wk-card lg-wk-vat" aria-labelledby="lg-vat-h" data-legal="vat-card">
      <div className="lg-wk-card-head">
        <Percent size={16} aria-hidden="true" />
        <h2 id="lg-vat-h" className="lg-wk-card-title">
          {t("works.vat.title")}
        </h2>
      </div>
      <p className="lg-wk-muted lg-wk-sub">{resuming ? t("works.vat.resume") : t("works.vat.body")}</p>
      <div className="lg-wk-choices">
        {!resuming && (
          <div className="lg-wk-choice">
            <button type="button" className="wk-btn" disabled={busy} onClick={() => say("included")}>
              <Check size={14} aria-hidden="true" />
              {t("works.vat.already")}
            </button>
            <span className="lg-wk-muted">{t("works.vat.alreadyHint")}</span>
          </div>
        )}
        <div className="lg-wk-choice">
          <button type="button" className="wk-btn wk-btn--primary" disabled={busy} onClick={() => setOpen(true)}>
            {resuming ? t("works.vat.finish") : t("works.vat.convert")}
          </button>
          {!resuming && <span className="lg-wk-muted">{t("works.vat.convertHint", { rate })}</span>}
        </div>
      </div>
      {open && <ConvertSheet onClose={() => setOpen(false)} />}
    </section>
  );
}

// ── cancellations to check ─────────────────────────────────────────────────

/** Not checked yet, oldest first: the one waiting longest is on top. */
export function toCheck(data: WorksData): Row[] {
  return (data.withdrawals ?? []).filter((w) => w["checked"] !== true).sort((a, b) => String(a["received_at"] ?? "").localeCompare(String(b["received_at"] ?? "")) || Number(a["id"]) - Number(b["id"]));
}

/** Whether the outbox says the receipt did not go: its message failed, was skipped (a stopped address, mail off), or is held past the day's cap until staff let it go. */
export function receiptFailed(data: WorksData, withdrawal: Row): boolean {
  return (data.receipts ?? []).some((m) => String(m["withdrawal_id"]) === String(withdrawal["id"]) && ["failed", "skipped", "held"].includes(text(m["status"]) ?? ""));
}

const fold = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
const digits = (s: string): string => s.replace(/\D/g, "");
const words = (s: string): string[] => fold(s).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2);

export type Hint = "sameNumber" | "sameEmail" | "similarName";

/** Why an order may be the one a cancellation is about: never a decision, only a hint the owner reads. */
export function hintsFor(withdrawal: Row, order: Row): Hint[] {
  const out: Hint[] = [];
  const typed = text(withdrawal["order_ref"]) ?? "";
  const number = text(order["number"]) ?? "";
  const stripped = (s: string) => fold(s).replace(/[^\p{L}\p{N}]/gu, "");
  if (typed !== "" && number !== "" && (stripped(typed) === stripped(number) || (digits(typed) !== "" && digits(typed) === digits(number)))) out.push("sameNumber");
  const email = (text(withdrawal["email"]) ?? "").trim().toLowerCase();
  if (email !== "" && email === (text(order["email"]) ?? "").trim().toLowerCase()) out.push("sameEmail");
  const mine = new Set(words(text(withdrawal["name"]) ?? ""));
  if (words(text(order["name"]) ?? "").some((w) => mine.has(w))) out.push("similarName");
  return out;
}

const WEIGHT: Record<Hint, number> = { sameNumber: 4, sameEmail: 2, similarName: 1 };

/** The orders a cancellation may be about, likeliest first, then the rest a search finds. */
export function candidates(data: WorksData, withdrawal: Row, query: string): { order: Row; hints: Hint[] }[] {
  const q = fold(query.trim());
  const scored = data.orders.map((order) => ({ order, hints: hintsFor(withdrawal, order) }));
  const found = scored.filter(({ order, hints }) => {
    if (q === "") return hints.length > 0;
    return [order["number"], order["name"], order["email"]].some((v) => fold(text(v) ?? "").includes(q));
  });
  const score = (hints: Hint[]) => hints.reduce((n, h) => n + WEIGHT[h], 0);
  return found.sort((a, b) => score(b.hints) - score(a.hints) || Number(b.order["id"]) - Number(a.order["id"])).slice(0, 12);
}

const HINT_WORDS: Record<Hint, MessageKey> = { sameNumber: "works.legal.sameNumber", sameEmail: "works.legal.sameEmail", similarName: "works.legal.similarName" };

function LinkDialog({ withdrawal, onClose }: { withdrawal: Row; onClose: () => void }) {
  const t = useT();
  const fmt = useFmt();
  const data = useData();
  const { busy, run } = useRun();
  const [query, setQuery] = useState("");
  const list = useMemo(() => candidates(data, withdrawal, query), [data, withdrawal, query]);
  const link = (order: Row) =>
    void run(async (door) => {
      await door.saveWithdrawal(withdrawal, { order_id: order["id"] as never });
      onClose();
      return t("works.legal.toastLinked", { number: text(order["number"]) ?? "" });
    });
  return (
    <Dialog labelledBy="lg-link-h" describedBy="lg-link-sub" onClose={onClose}>
      <h2 id="lg-link-h" className="wk-sheet-title">
        {t("works.legal.pick")}
      </h2>
      <p id="lg-link-sub" className="wk-sheet-lede">
        {t("works.legal.pickSub", { typed: text(withdrawal["order_ref"]) ?? "" })}
      </p>
      <div className="wk-field">
        <label className="wk-field-label" htmlFor="lg-link-q">
          {t("works.legal.search")}
        </label>
        <input id="lg-link-q" className="wk-input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {list.length === 0 ? (
        <div className="wk-empty">{t("works.legal.noMatch")}</div>
      ) : (
        <ul className="lg-wk-picks" role="list">
          {list.map(({ order, hints }) => (
            <li key={String(order["id"])} className="lg-wk-pick">
              <span className="wk-mono">{text(order["number"])}</span>
              <span className="lg-wk-strong">{text(order["name"])}</span>
              <span className="lg-wk-muted">{fmt.moment(order["placed_at"])}</span>
              <span className="lg-wk-hints">
                {hints.map((h) => (
                  <span key={h} className="lg-wk-hint">
                    {t(HINT_WORDS[h])}
                  </span>
                ))}
              </span>
              <button type="button" className="wk-btn wk-btn--small" disabled={busy} aria-label={`${t("works.legal.choose")} · ${text(order["number"]) ?? ""}`} onClick={() => link(order)}>
                {t("works.legal.choose")}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="wk-sheet-foot wk-sheet-foot--end">
        <button type="button" className="wk-btn" onClick={onClose}>
          {t("works.legal.close")}
        </button>
      </div>
    </Dialog>
  );
}

/** An order as the works opens one: the ticket of its first job. */
function openOrder(data: WorksData, order: Row): void {
  const job = data.jobs.filter((j) => String(j["order_id"]) === String(order.id)).sort((a, b) => (num(a["position"]) ?? 0) - (num(b["position"]) ?? 0))[0];
  if (job !== undefined) go("ticket", { jobId: job.id });
}

/** "6 Aug · 17:41": when Adminium received it, on the works' clock. */
function receivedAt(fmt: ReturnType<typeof useFmt>, at: unknown): string {
  return typeof at === "string" && at !== "" ? `${fmt.moment(at)} · ${fmt.time(at)}` : "—";
}

function CancellationRow({ withdrawal, onLink }: { withdrawal: Row; onLink: () => void }) {
  const t = useT();
  const fmt = useFmt();
  const data = useData();
  const { busy, run } = useRun();
  const linkedId = withdrawal["order_id"];
  const linked = linkedId === null || linkedId === undefined ? undefined : data.orders.find((o) => String(o["id"]) === String(linkedId));
  const scope = text(withdrawal["scope"]) === "some" ? t("works.legal.some", { which: text(withdrawal["which"]) ?? "" }) : t("works.legal.whole");
  const number = text(withdrawal["number"]) ?? "";
  return (
    <li className="lg-wk-wd" data-withdrawal={number}>
      <div className="lg-wk-head">
        <span className="wk-mono">{number}</span>
        <span className="lg-wk-muted">{t("works.legal.received", { when: receivedAt(fmt, withdrawal["received_at"]) })}</span>
        {receiptFailed(data, withdrawal) && <span className="lg-wk-bad">{t("works.legal.receiptFailed")}</span>}
      </div>
      <div className="lg-wk-body">
        <span className="lg-wk-strong" dir="auto">
          {text(withdrawal["name"])}
        </span>
        <span className="lg-wk-muted" dir="ltr">
          {text(withdrawal["email"])}
        </span>
        <span>
          {t("works.legal.typed")}: <span className="wk-mono">{text(withdrawal["order_ref"])}</span>
        </span>
        <span dir="auto">{scope}</span>
      </div>
      <div className="lg-wk-actions">
        {linked !== undefined && (
          <button type="button" className="wk-btn wk-btn--link" onClick={() => openOrder(data, linked)}>
            {t("works.legal.linked", { number: text(linked["number"]) ?? "" })}
          </button>
        )}
        <button type="button" className="wk-btn wk-btn--small" aria-label={`${t("works.legal.linkTo")} · ${number}`} onClick={onLink}>
          <Link2 size={14} aria-hidden="true" />
          {t("works.legal.linkTo")}
        </button>
        <button
          type="button"
          className="wk-btn wk-btn--small wk-btn--primary"
          disabled={busy}
          aria-label={`${t("works.legal.check")} · ${number}`}
          onClick={() =>
            void run(async (door) => {
              await door.saveWithdrawal(withdrawal, { checked: true });
              return t("works.legal.toastChecked");
            })
          }
        >
          <Check size={14} aria-hidden="true" />
          {t("works.legal.check")}
        </button>
      </div>
    </li>
  );
}

/** Today's card: shown to whoever may check a cancellation while one is waiting, never empty space. */
export function CancellationsCard() {
  const t = useT();
  const data = useData();
  const may = useMay("withdrawals");
  const [linking, setLinking] = useState<Row | null>(null);
  const rows = toCheck(data);
  if (!may || rows.length === 0) return null;
  return (
    <section className="lg-wk-card" aria-labelledby="lg-wk-card-h">
      <div className="lg-wk-card-head">
        <FileX size={16} aria-hidden="true" />
        <h2 id="lg-wk-card-h" className="lg-wk-card-title">
          {t("works.legal.cancelTitle")}
        </h2>
        <span className="lg-wk-count">{String(rows.length)}</span>
      </div>
      <p className="lg-wk-muted lg-wk-sub">{t("works.legal.cancelSub")}</p>
      <ul className="lg-wk-list" role="list">
        {rows.map((w) => (
          <CancellationRow key={String(w["id"])} withdrawal={w} onLink={() => setLinking(w)} />
        ))}
      </ul>
      {linking !== null && <LinkDialog withdrawal={linking} onClose={() => setLinking(null)} />}
    </section>
  );
}
