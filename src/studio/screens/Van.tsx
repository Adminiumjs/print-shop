/**
 * THE WORKS' OWN VAN: the card on an order that goes with it, what is ready for it, a delivery that did not work out,
 * the money its driver took at the door, and its set-up.
 *
 * What it says is the last Deliveries told the order; this asks Deliveries nothing. NOTHING HERE DECIDES: a delivery
 * that failed leaves the order and its money as they are, and the card says who may do what. A driver's phone may be
 * behind, so "not heard yet" is never written as "not delivered".
 *
 * The money: a driver is told an amount, and what they took of it nobody knows until somebody at the works has it in
 * their hand. So it is counted here, once, and recorded as a payment of the order; less than was asked leaves the rest open.
 */
import { useId, useState, type ReactNode } from "react";
import { CalendarDays, Check, CircleHelp, CloudOff, HandCoins, Inbox, Lock, MapPin, Navigation, PackageCheck, Plus, TriangleAlert, Truck, Undo2, UserX, X } from "lucide-react";

import "./van.css";

import { driverBrings, HOW, howOf, isVan, paysDriver, roundDay, stageOf, STAGES, vanDay, vanGoesTo } from "../../van.ts";
import { useI18n, useT, type MessageKey } from "../../i18n/index.tsx";
import { countDriver, markHandedOver, typedAmount } from "../actions.ts";
import type { Person, VanArea, VanDoor, WorksData } from "../door.ts";
import { useData, useEnv, useRun } from "../env.tsx";
import { byId, driverToCount, handedAnyway, handedInPart, jobsOf, vanAreaOf, removedLately, removedStillInVan, stopNamesNobody, vanRun, vanRuns, vanToDecide } from "../facts.ts";
import { useFmt, weekdayName, type Fmt } from "../format.ts";
import { isOwner, mayEditRates, mayKeepVan } from "../roles.ts";
import { go, toast, useWorks } from "../store.ts";
import { Mono, Typed } from "../ui.tsx";
import { dayOf, isApiError, num, text, type Row } from "../wire.ts";
import { close, Modal } from "./Modal.tsx";

type VanChip = "needsDay" | "newDay" | "set" | "onVan" | "onWay" | "checking" | "delivered" | "part" | "failed" | "takenBack";
type Tone = "plain" | "accent" | "warn" | "pos" | "danger";
const CHIP: Record<VanChip, { word: MessageKey; tone: Tone; icon: ReactNode }> = {
  needsDay: { word: "works.van.chip.needsDay", tone: "plain", icon: <Inbox size={13} /> },
  newDay: { word: "works.van.chip.newDay", tone: "warn", icon: <CalendarDays size={13} /> },
  set: { word: "works.van.chip.set", tone: "plain", icon: <CalendarDays size={13} /> },
  onVan: { word: "works.van.chip.onVan", tone: "accent", icon: <Truck size={13} className="wk-flip" /> },
  onWay: { word: "works.van.chip.onWay", tone: "accent", icon: <Navigation size={13} /> },
  checking: { word: "works.van.chip.checking", tone: "warn", icon: <CircleHelp size={13} /> },
  delivered: { word: "works.van.chip.delivered", tone: "pos", icon: <Check size={13} /> },
  part: { word: "works.van.chip.part", tone: "warn", icon: <Check size={13} /> },
  failed: { word: "works.van.chip.failed", tone: "danger", icon: <X size={13} /> },
  takenBack: { word: "works.van.chip.takenBack", tone: "plain", icon: <Undo2 size={13} className="wk-flip" /> },
};

/** Where its stop is; null while Deliveries has said nothing about it. */
export function vanChip(order: Row, today: string): VanChip | null {
  switch (stageOf(order)) {
    case STAGES.stopped:
      return "takenBack";
    case STAGES.waiting:
      // A day that went by without it says nothing any more.
      return text(order["delivery_day"]) === null ? "needsDay" : roundDay(order, today) === null ? "newDay" : "set";
    case STAGES.onVan:
      return "onVan";
    case STAGES.onWay:
      return text(order["delivery_state"]) === "in_doubt" ? "checking" : "onWay";
    case STAGES.delivered:
      return handedInPart(order) === null ? "delivered" : "part";
    case STAGES.failed:
      return "failed";
    default:
      return null;
  }
}

/** A chip with its mark: the state is said by word and shape, never by colour alone. */
export function VanChipOf({ chip }: { chip: VanChip }) {
  const t = useT();
  const { word, tone, icon } = CHIP[chip];
  return (
    <span className="wk-van-chip" data-tone={tone}>
      <span aria-hidden="true">{icon}</span>
      {t(word)}
    </span>
  );
}

/** The day an order that is ready goes with the van, in place of "Ready". */
export function VanDayChip({ order }: { order: Row }) {
  const t = useT();
  const fmt = useFmt();
  const day = roundDay(order, fmt.today(useEnv().door.now())) ?? vanDay(order);
  return (
    <span className="wk-van-chip" data-tone="plain" data-testid="van-day">
      <Truck size={12} aria-hidden="true" className="wk-flip" />
      {day === null ? t("works.van.title") : <bdi>{fmt.day(day)}</bdi>}
    </span>
  );
}

const comma = (locale: string): string => (locale.startsWith("ar") ? "، " : locale.startsWith("zh") ? "，" : ", ");

/** "Thu 11 Mar, 14:00–16:00", or the day alone while the round has no times. */
function whenOf(fmt: Fmt, order: Row, locale: string): string {
  const day = dayOf(order["delivery_day"]);
  const [from, to] = [text(order["window_from"]), text(order["window_to"])];
  return [day === null ? "" : fmt.day(day), from === null || to === null ? "" : `${fmt.time(from)}–${fmt.time(to)}`].filter(Boolean).join(comma(locale));
}

const REASON: Record<string, MessageKey> = {
  nobody_there: "works.van.reason.nobody",
  wrong_address: "works.van.reason.address",
  refused: "works.van.reason.refused",
  damaged: "works.van.reason.damaged",
  no_access: "works.van.reason.access",
  out_of_time: "works.van.reason.time",
  called_back: "works.van.reason.calledBack",
};
const DONE: Record<number, MessageKey> = { [HOW.door]: "works.van.how.door", [HOW.neighbour]: "works.van.how.neighbour", [HOW.left]: "works.van.how.left", [HOW.counter]: "works.van.how.counter" };

/** How it ended, with its time: "Nobody there, 15:20". The works' own words stand in quotes, as they were written. */
function Ended({ order }: { order: Row }) {
  const t = useT();
  const fmt = useFmt();
  const { locale } = useI18n();
  const note = text(order["delivery_note"]);
  const done = stageOf(order) === STAGES.delivered;
  const part = handedInPart(order);
  const key = done ? DONE[howOf(order) ?? 0] : note === null ? undefined : REASON[note];
  const at = text(order["delivered_at"]);
  return (
    <p className="wk-van-big">
      {part !== null ? t("works.van.part", { some: fmt.number(part.some), all: fmt.number(part.all) }) : key !== undefined ? t(key) : note === null ? t(done ? "works.van.chip.delivered" : "works.van.chip.failed") : <bdi>“{note}”</bdi>}
      {at !== null && (
        <>
          {comma(locale)}
          <bdi>{fmt.time(at)}</bdi>
        </>
      )}
    </p>
  );
}

const KEPT = ["placed", "ready", "dispatched"];

/**
 * Whether this person may put a van order's address right now: whoever hands work over, while the driver is not at the
 * door. While Deliveries is switched off, only an order it has said nothing of: a stop would keep the old address, and
 * Adminium refuses the change. Not on a stop that names nobody any more: the correction would name them again.
 */
export const mayCorrectAddress = (data: WorksData, order: Row, who: Person, addOns: readonly string[]): boolean =>
  isVan(order) && !stopNamesNobody(data, order) && (vanRuns(addOns) || stageOf(order) === null) && mayKeepVan(who) && num(order["address_open"]) === 1 && KEPT.includes(String(order["status"])) && text(order["address_line1"]) !== null;

/** The card on an order that goes with the works' own van. */
export function VanCard({ order }: { order: Row }) {
  const t = useT();
  const fmt = useFmt();
  const { locale } = useI18n();
  const data = useData();
  const { door } = useEnv();
  const { busy, run } = useRun();
  const id = useId();
  const who = door.who();
  const keeps = mayKeepVan(who);
  const s = String(order["status"]);
  if (!isVan(order)) return null;
  const addOns = door.facts().addOns;
  const on = vanRuns(addOns);
  const today = fmt.today(door.now());
  const chip = vanChip(order, today);
  // Cancelled before the van heard of it, or handed over without it: there is nothing to say.
  if (chip === null && !["placed", "ready"].includes(s)) return null;

  const status = t("works.stage.dispatched");
  const when = whenOf(fmt, order, locale);
  const again = dayOf(order["again_on"]);
  const likely = vanDay(order);
  const big = (words: ReactNode) => <p className="wk-van-big">{words}</p>;
  const say = (key: MessageKey, vars?: Record<string, string>) => <p className="wk-van-say">{t(key, vars)}</p>;
  const mark = (icon: ReactNode, lead: MessageKey, rest: MessageKey) => (
    <div className="wk-van-mark" role="note">
      <span aria-hidden="true">{icon}</span>
      <p>
        <strong>{t(lead)}</strong> {t(rest)}
      </p>
    </div>
  );
  const forDay = likely !== null && big(t("works.van.for", { day: fmt.day(likely) }));

  let body: ReactNode;
  if (!on) {
    body =
      chip === null ? (
        say("works.van.off")
      ) : (
        <>
          {when !== "" && big(when)}
          {mark(<CloudOff size={16} />, "works.van.gone", "works.van.goneNote")}
        </>
      );
  } else if (chip === null) {
    body = (
      <>
        {forDay}
        {say(s === "ready" ? "works.van.handing" : "works.van.notYet")}
      </>
    );
  } else {
    switch (chip) {
      case "needsDay":
        body = (
          <>
            {forDay}
            {say("works.van.inDeliveries")}
            {say("works.van.backNote")}
          </>
        );
        break;
      case "newDay":
        body = (
          <>
            {big(t("works.van.chip.newDay"))}
            {say("works.van.newDayNote", { day: fmt.day(dayOf(order["delivery_day"])) })}
          </>
        );
        break;
      case "set":
        body = (
          <>
            {big(when)}
            {say("works.van.noLabel")}
            {say("works.van.backNote")}
          </>
        );
        break;
      case "onVan":
        body = (
          <>
            {when !== "" && big(when)}
            {say(s === "ready" ? "works.van.turns" : "works.van.said", { status })}
            {s === "ready" && say("works.van.backNote")}
          </>
        );
        break;
      case "onWay":
        body = (
          <>
            {when !== "" && big(when)}
            {say("works.van.said", { status })}
          </>
        );
        break;
      case "checking":
        body = (
          <>
            {when !== "" && big(when)}
            {say("works.van.checking")}
          </>
        );
        break;
      case "delivered":
      case "part":
        body = (
          <>
            <Ended order={order} />
            {when !== "" && say("works.van.setFor", { when })}
            {howOf(order) === HOW.neighbour && say("works.van.whichNeighbour")}
            {howOf(order) === HOW.left && say("works.van.photo")}
            {chip === "part" && say("works.van.partNote")}
            {(s === "placed" || s === "cancelled") && say("works.van.deliveredAnyway")}
            {handedAnyway(order) && isOwner(who) && (
              <button
                type="button"
                className="wk-action wk-action--pos"
                disabled={busy}
                onClick={() =>
                  void run(async (d, fresh) => {
                    await markHandedOver(d, fresh, byId(fresh.orders, order.id) ?? order);
                    return t("works.van.markedHanded", { ref: text(order["number"]) ?? "" });
                  })
                }
              >
                <PackageCheck size={16} aria-hidden="true" />
                {t("works.actions.dispatched")}
              </button>
            )}
          </>
        );
        break;
      case "failed":
        body = (
          <>
            <Ended order={order} />
            {paysDriver(order) && say("works.van.money.nothingTaken")}
            {again !== null ? (
              <>
                <p className="wk-van-next">{t("works.van.again", { day: fmt.day(again) })}</p>
                {say("works.van.nothing")}
              </>
            ) : (
              <>
                {say("works.van.comesBack")}
                <p className="wk-van-next">{t("works.van.decide")}</p>
                {say("works.van.sendAgain")}
                {(num(order["paid"]) ?? 0) > 0 && say(isOwner(who) ? "works.van.orMoney" : "works.van.ownerMoney")}
              </>
            )}
          </>
        );
        break;
      default: {
        // A job went back to the floor, or it was taken off in Deliveries. Until its round knows, the van may still hand it over.
        const known = ["withdrawn", "cancelled"].includes(text(order["delivery_state"]) ?? "");
        const at = text(order["delivered_at"]);
        body = (
          <>
            {big(at === null || !known ? t("works.van.chip.takenBack") : t("works.van.takenBackAt", { time: fmt.time(at) }))}
            {!known && mark(<Truck size={16} className="wk-flip" />, "works.van.told", "works.van.toldNote")}
            {s === "placed" && say("works.van.readyAgain")}
            {s === "ready" && say("works.van.takenOff")}
          </>
        );
      }
    }
  }
  const area = vanAreaOf(data, order);
  // Its stop names nobody any more: the driver has to be told the door.
  const nameless = on && [STAGES.waiting, STAGES.onVan, STAGES.onWay].some((stage) => stage === stageOf(order)) && stopNamesNobody(data, order);
  const outside = on && ["placed", "ready"].includes(s) && area !== undefined && text(order["postcode"]) !== null && !vanGoesTo(area["postcodes"], order["postcode"]);
  // Given at checkout, if they liked, for the driver.
  const phone = KEPT.includes(s) && keeps ? text(order["phone"]) : null;
  // What the driver is told to take, until they were at the door.
  // Not after a failed try that nobody has given a new day: nothing is on its way to that door.
  const collects = on && (chip !== "failed" || again !== null) && chip !== "delivered" && chip !== "part" && chip !== "takenBack" && KEPT.includes(s) && paysDriver(order) && (num(order["driver_due"]) ?? 0) > 0;
  return (
    <section className="wk-panel wk-van" aria-labelledby={id} data-van={chip ?? "none"} data-testid="van-card">
      <div className="wk-van-head">
        <h2 className="wk-panel-head wk-panel-head--small" id={id}>
          {t("works.van.title")}
        </h2>
        {chip !== null && <VanChipOf chip={chip} />}
      </div>
      {body}
      {collects && (
        <p className="wk-van-money" data-testid="van-collects">
          <HandCoins size={15} aria-hidden="true" />
          <span>{t("works.van.money.collects", { amount: fmt.money(order["driver_due"], order) })}</span>
        </p>
      )}
      {phone !== null && (
        <p className="wk-van-say">
          {t("works.phone.label")}: <Mono>{phone}</Mono>
        </p>
      )}
      {nameless && say("works.van.nameless")}
      {on && removedStillInVan(data, order) && say("works.van.removed")}
      {outside && mark(<TriangleAlert size={16} />, "works.van.outside", "works.van.outsideNote")}
      {on && keeps && chip === "onWay" && mark(<Lock size={16} />, "works.van.locked", "works.van.lockedNote")}
      {mayCorrectAddress(data, order, who, addOns) && (
        <button type="button" className="wk-btn wk-btn--small wk-van-link" onClick={() => useWorks.setState({ overlay: { kind: "address", orderId: order.id } })}>
          <MapPin size={14} aria-hidden="true" />
          {t("works.van.address")}
        </button>
      )}
    </section>
  );
}

// ── what the driver brought ─────────────────────────────────────────────────

const APPROVAL = /^[A-Za-z0-9]{1,12}$/;
const LAST4 = /^\d{4}$/;

/**
 * What the driver took at the door, counted at the works and recorded as one payment of the order: all of it, less (the
 * rest stays open), or nothing. Shown from the moment the order is delivered until somebody counted it, to whoever
 * hands work over.
 */
export function DriverMoney({ order }: { order: Row }) {
  const t = useT();
  const fmt = useFmt();
  const { door } = useEnv();
  const { busy, run } = useRun();
  const id = useId();
  const due = num(order["due"]) ?? 0;
  const asked = num(order["driver_amount"]) ?? due;
  const [amount, setAmount] = useState(Math.min(asked, due).toFixed(2));
  const [way, setWay] = useState<"cash" | "card">("cash");
  const [approval, setApproval] = useState("");
  const [last4, setLast4] = useState("");
  const [tried, setTried] = useState(false);
  if (!driverBrings(order) || !mayKeepVan(door.who())) return null;
  const records = door.payments() !== null && door.facts().payments?.on === true;
  const ref = text(order["number"]) ?? "";
  const typed = typedAmount(amount);
  const bad = {
    amount: typed === null || typed <= 0,
    tooMuch: typed !== null && typed > due,
    approval: way === "card" && !APPROVAL.test(approval.trim()),
    last4: way === "card" && !LAST4.test(last4.trim()),
  };
  const less = typed !== null && typed > 0 && typed < due;
  const count = (brought: boolean) => {
    if (brought) {
      setTried(true);
      if (Object.values(bad).some(Boolean)) return;
    }
    void run(async (d, fresh) => {
      const now = byId(fresh.orders, order.id) ?? order;
      // The day they were at the door, on the works' clock.
      const paidOn = fmt.today(Date.parse(String(now["delivered_at"])) || d.now());
      try {
        await countDriver(d, now, brought ? { amount: typed!.toFixed(2), way, approvalCode: way === "card" ? approval.trim() : null, last4: way === "card" ? last4.trim() : null, paidOn } : null);
      } catch (error) {
        const said: MessageKey | null = !isApiError(error) ? null : error.status === 403 || error.status === 404 ? "works.van.money.owner" : error.params["reason"] === "BALANCE_EXCEEDED" ? "works.take.tooMuch" : null;
        if (said === null) throw error;
        toast(t(said), "warn");
        return;
      }
      return !brought ? t("works.van.money.saidNone", { ref }) : t(less ? "works.van.money.saidLess" : "works.van.money.said", { ref, amount: fmt.money(typed) });
    });
  };
  const field = (key: "amount" | "approval" | "last4", label: string, value: string, set: (value: string) => void, wrong: string | null, more: { inputMode?: "decimal" | "numeric"; maxLength?: number } = {}) => (
    <label className="wk-field">
      <span className="wk-field-label">{label}</span>
      <input className="wk-input wk-mono" dir="ltr" autoComplete="off" value={value} aria-invalid={wrong !== null} aria-describedby={wrong === null ? undefined : `${id}-${key}`} onChange={(e) => set(e.target.value)} data-testid={`driver-${key}`} {...more} />
      {wrong !== null && (
        <span className="wk-error" id={`${id}-${key}`}>
          {wrong}
        </span>
      )}
    </label>
  );
  const radio = (value: "cash" | "card", title: string) => (
    <button type="button" role="radio" aria-checked={way === value} className="wk-radio" onClick={() => setWay(value)}>
      <span className="wk-radio-ring" aria-hidden="true">
        <span className="wk-radio-dot" />
      </span>
      <span className="wk-radio-title">{title}</span>
    </button>
  );
  return (
    <section className="wk-panel wk-van" aria-labelledby={`${id}-title`} data-testid="driver-money">
      <h2 className="wk-panel-head wk-panel-head--small" id={`${id}-title`}>
        {t("works.van.money.title")}
      </h2>
      <p className="wk-van-big">{t("works.van.money.asked", { amount: fmt.money(asked) })}</p>
      <p className="wk-van-say">{t("works.van.money.count")}</p>
      {records ? (
        <>
          {field("amount", t("works.van.money.amount", { currency: door.facts().currency }), amount, setAmount, !tried ? null : bad.amount ? t("works.van.badPrice") : bad.tooMuch ? t("works.van.money.tooMuch", { amount: fmt.money(due) }) : null, { inputMode: "decimal" })}
          {order["driver_takes"] === "cash_card" && (
            <div className="wk-radios" role="radiogroup" aria-label={t("works.van.money.how")}>
              {radio("cash", t("works.take.cash"))}
              {radio("card", t("works.take.card"))}
            </div>
          )}
          {way === "card" && (
            <div className="wk-take-card">
              {field("approval", t("works.take.approval"), approval, setApproval, tried && bad.approval ? t("works.take.approvalBad") : null, { maxLength: 12 })}
              {field("last4", t("works.take.last4"), last4, setLast4, tried && bad.last4 ? t("works.take.last4Bad") : null, { inputMode: "numeric", maxLength: 4 })}
            </div>
          )}
          {less && (
            <p className="wk-van-say" role="status" data-testid="driver-less">
              {t("works.van.money.less")}
            </p>
          )}
          <button type="button" className="wk-action wk-action--pos" disabled={busy} onClick={() => count(true)} data-testid="driver-record">
            <HandCoins size={16} aria-hidden="true" />
            {t("works.van.money.record")}
          </button>
        </>
      ) : (
        <p className="wk-van-say">{t("works.van.money.off")}</p>
      )}
      <button type="button" className="wk-action" disabled={busy} onClick={() => count(false)} data-testid="driver-none">
        <X size={16} aria-hidden="true" />
        {t("works.van.money.none")}
      </button>
    </section>
  );
}

// ── today ───────────────────────────────────────────────────────────────────

/** How many of the van's orders are listed before "Show all". */
const ROWS = 5;

/** Opens an order's first job that is still on it: the works' ticket is a job's. */
function useOpen(): (order: Row) => void {
  const data = useData();
  return (order) => {
    const jobs = jobsOf(data, order);
    const job = jobs.find((j) => j["stage"] !== "cancelled") ?? jobs[0];
    if (job !== undefined) go("ticket", { jobId: job.id });
  };
}

/** What is ready for the van, under the board: nothing to book, no number to type. For whoever hands work over. */
export function VanRun() {
  const t = useT();
  const fmt = useFmt();
  const { locale } = useI18n();
  const data = useData();
  const { door } = useEnv();
  const open = useOpen();
  const [all, setAll] = useState(false);
  const { rows, onBoard } = vanRun(data, door.facts().addOns);
  if (!mayKeepVan(door.who()) || (rows.length === 0 && onBoard === 0)) return null;
  const today = fmt.today(door.now());
  return (
    <section className="wk-panel wk-van wk-van-run" aria-labelledby="wk-van-run" data-testid="van-run">
      <div className="wk-van-head">
        <h2 className="wk-panel-head wk-panel-head--small" id="wk-van-run">
          {t("works.van.goes")}
        </h2>
        <Mono>{fmt.number(rows.length)}</Mono>
      </div>
      {rows.length > 0 && (
        <ul className="wk-van-rows" role="list">
          {(all ? rows : rows.slice(0, ROWS)).map((order) => {
            const chip = vanChip(order, today);
            const likely = vanDay(order);
            const when = chip === "set" ? whenOf(fmt, order, locale) : likely === null ? "" : t("works.van.for", { day: fmt.day(likely) });
            const jobs = jobsOf(data, order).filter((j) => j["stage"] !== "cancelled");
            return (
              <li key={String(order.id)}>
                <button type="button" className="wk-van-row" onClick={() => open(order)}>
                  <Mono className="wk-van-ref">{text(order["number"])}</Mono>
                  <span className="wk-van-row-words">
                    <strong>
                      <Typed>{text(order["name"]) ?? ""}</Typed>
                    </strong>
                    <span className="wk-muted">{jobs.map((j) => t("works.card.title", { product: text(j["product_name"]) ?? "", qty: String(j["qty"] ?? "") })).join(comma(locale))}</span>
                    {when !== "" && <span className="wk-muted">{when}</span>}
                  </span>
                  {chip !== null && <VanChipOf chip={chip} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {rows.length > ROWS && !all && (
        <button type="button" className="wk-btn wk-btn--small wk-van-link" onClick={() => setAll(true)}>
          {t("works.van.showAll", { count: rows.length })}
        </button>
      )}
      <p className="wk-van-say">{t("works.van.byThemselves", { status: t("works.stage.dispatched") })}</p>
      {onBoard > 0 && <p className="wk-van-say">{t("works.van.onBoard", { count: onBoard }, onBoard)}</p>}
    </section>
  );
}

/** On Today, for whoever hands work over: the deliveries that did not work out and wait for a word, the money a driver brought, and a removed person's stop still named. */
export function VanNotes() {
  const t = useT();
  const data = useData();
  const { door } = useEnv();
  const open = useOpen();
  if (!mayKeepVan(door.who())) return null;
  const note = (kind: string, icon: ReactNode, words: MessageKey, orders: Row[]) =>
    orders.length > 0 && (
      <div className="lg-wk-warn" role="note" data-van-note={kind}>
        {icon}
        <span>
          {t(words)}{" "}
          {orders.map((order) => (
            <button key={String(order.id)} type="button" className="wk-inline-link wk-van-ref" onClick={() => open(order)}>
              <bdi>{text(order["number"])}</bdi>
            </button>
          ))}
        </span>
      </div>
    );
  return (
    <>
      {note("decide", <Truck size={16} aria-hidden="true" className="wk-flip" />, "works.van.tile", vanToDecide(data, door.now()))}
      {note("money", <HandCoins size={16} aria-hidden="true" />, "works.van.money.tile", driverToCount(data))}
      {vanRuns(door.facts().addOns) && note("removed", <UserX size={16} aria-hidden="true" />, "works.van.removed", removedLately(data, door.now()))}
    </>
  );
}

// ── the address ─────────────────────────────────────────────────────────────

/** The parts of an address that may be put right while an order is with the van; the price stays as bought. */
const ADDRESS_PARTS = [
  { column: "name", label: "works.address.name", needed: true, max: 80 },
  { column: "address_line1", label: "works.address.line1", needed: true, max: 120 },
  { column: "address_line2", label: "works.address.line2", needed: false, max: 120 },
  { column: "postcode", label: "works.address.postcode", needed: true, max: 16 },
  { column: "town", label: "works.address.town", needed: true, max: 80 },
  { column: "phone", label: "works.address.phone", needed: false, max: 32 },
] as const satisfies readonly { column: string; label: MessageKey; needed: boolean; max: number }[];
/** The shape Adminium holds a phone column to. */
const PHONE = /^\+?\(?[0-9][0-9\s().-]{4,}$/;

export function AddressDialog({ orderId }: { orderId: Row["id"] }) {
  const t = useT();
  const data = useData();
  const { busy, run } = useRun();
  const id = useId();
  const order = byId(data.orders, orderId);
  const [typed, setTyped] = useState<Record<string, string>>(() => Object.fromEntries(ADDRESS_PARTS.map((p) => [p.column, text(order?.[p.column]) ?? ""])));
  const [tried, setTried] = useState(false);
  if (order === undefined) return null;
  const said = (column: string) => (typed[column] ?? "").trim();
  const wrong = (p: (typeof ADDRESS_PARTS)[number]): MessageKey | null =>
    p.needed && said(p.column) === "" ? "works.address.missing" : p.column === "phone" && said("phone") !== "" && !PHONE.test(said("phone")) ? "works.phone.bad" : null;
  const area = vanAreaOf(data, order);
  const outside = area !== undefined && said("postcode") !== "" && !vanGoesTo(area["postcodes"], said("postcode"));
  const save = () => {
    setTried(true);
    if (ADDRESS_PARTS.some((p) => wrong(p) !== null)) return;
    const values: Record<string, string | null> = {};
    for (const { column } of ADDRESS_PARTS) {
      if (said(column) !== (text(order[column]) ?? "")) values[column] = said(column) === "" ? null : said(column);
    }
    if (Object.keys(values).length === 0) return close();
    void run(async (door) => {
      await door.updateOrder(order, values);
      close();
      return t("works.address.saved");
    });
  };
  return (
    <Modal kind="sheet" labelledBy={`${id}-title`}>
      <div className="wk-sheet-head">
        <h2 className="wk-sheet-title" id={`${id}-title`}>
          {t("works.address.title", { ref: text(order["number"]) ?? "" })}
        </h2>
        <button type="button" className="wk-close" aria-label={t("works.close")} onClick={close}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="wk-sheet-body">
        <p className="wk-sheet-lede">{t("works.address.note")}</p>
        {ADDRESS_PARTS.map((p) => {
          const bad = tried ? wrong(p) : null;
          const field = `${id}-${p.column}`;
          return (
            <label key={p.column} className="wk-field" data-part={p.column}>
              <span className="wk-field-label">{t(p.label)}</span>
              <input
                className="wk-input"
                dir={p.column === "phone" ? "ltr" : "auto"}
                type={p.column === "phone" ? "tel" : "text"}
                autoComplete="off"
                maxLength={p.max}
                value={typed[p.column] ?? ""}
                aria-invalid={bad !== null}
                aria-describedby={bad === null ? undefined : `${field}-err`}
                onChange={(e) => setTyped({ ...typed, [p.column]: e.target.value })}
              />
              {bad !== null && (
                <span className="wk-error" id={`${field}-err`}>
                  {t(bad)}
                </span>
              )}
            </label>
          );
        })}
        {outside && <p className="wk-van-say">{t("works.van.outside")}</p>}
      </div>
      <div className="wk-sheet-foot">
        <button type="button" className="wk-btn wk-btn--primary wk-grow" disabled={busy} onClick={save}>
          {t("works.address.save")}
        </button>
        <button type="button" className="wk-btn" onClick={close}>
          {t("works.cancel")}
        </button>
      </div>
    </Modal>
  );
}

// ── the set-up ──────────────────────────────────────────────────────────────

const NEW_AREA: VanArea = { id: null, name: "", postcodes: "", price: "", maxKg: null, offered: true };
const PRICE = /^\d{1,7}(?:\.\d{1,2})?$/;
const KG = /^\d{1,5}(?:\.\d{1,3})?$/;
const figure = (raw: string): string => raw.trim().replace(",", ".");
/** A stored figure as a person types it: no noughts an engine adds. */
const plain = (value: unknown): string => String(num(value) ?? "");
const TAKES = { none: "works.van.takes.none", cash: "works.van.takes.cash", cash_card: "works.van.takes.cashCard" } as const satisfies Record<string, MessageKey>;

/** The van on the price list: where it goes, what it costs, the days it drives and what its driver takes. For the owner, once Deliveries is here (or was). */
export function VanPanel() {
  const t = useT();
  const { locale } = useI18n();
  const { door } = useEnv();
  const { busy, run } = useRun();
  const data = useData();
  const id = useId();
  const [adding, setAdding] = useState(false);
  const van = door.van();
  const facts = door.facts();
  const on = vanRuns(facts.addOns);
  if (van === null || !mayEditRates(door.who()) || (!on && data.vanAreas.length === 0)) return null;
  const week = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  const days = new Intl.ListFormat(locale, { type: "conjunction" }).format(week.flatMap((day, i) => (facts.vanDays.includes(day) ? [weekdayName(i, locale)] : [])));
  const takes = String(data.settings?.["driver_takes"] ?? "none");
  // What a driver brings is recorded as a payment, so payments come first; once chosen it can always be taken back.
  const pays = facts.payments?.on === true;
  return (
    <section className="wk-panel wk-van wk-van-setup" aria-labelledby={id} data-testid="van-setup">
      <h2 className="wk-price-title" id={id}>
        {t("works.van.title")}
      </h2>
      <p className="wk-van-say">{t(on ? "works.van.setUp" : "works.van.setUpOff")}</p>
      <p className="wk-van-say">
        {t("works.van.days", { days })} {t("works.van.daysWhere")}
      </p>
      {data.vanAreas.map((row) => (
        <VanAreaForm
          key={`${String(row.id)}-${String(row["price"])}-${String(row["active"])}`}
          area={{ id: row.id, name: text(row["name"]) ?? "", postcodes: text(row["postcodes"]) ?? "", price: Number(row["price"]).toFixed(2), maxKg: num(row["max_kg"]) === null ? null : plain(row["max_kg"]), offered: row["active"] !== false }}
          van={van}
          onSaved={() => undefined}
        />
      ))}
      {adding && <VanAreaForm area={{ ...NEW_AREA, name: t("works.van.newName") }} van={van} onSaved={() => setAdding(false)} />}
      {!adding && on && (
        <button type="button" className="wk-btn wk-van-link" onClick={() => setAdding(true)}>
          <Plus size={15} aria-hidden="true" />
          {t(data.vanAreas.length === 0 ? "works.van.add" : "works.van.addAnother")}
        </button>
      )}
      {data.settings !== null && data.vanAreas.length > 0 && (
        <label className="wk-field">
          <span className="wk-field-label">{t("works.van.takes")}</span>
          <select
            className="wk-input"
            value={takes in TAKES ? takes : "none"}
            disabled={busy || (!pays && takes === "none")}
            aria-describedby={`${id}-takes`}
            onChange={(e) => {
              const value = e.target.value;
              void run(async (d) => {
                await d.updateSettings(data.settings!, { driver_takes: value });
                return t("works.van.takes.saved");
              });
            }}
          >
            {Object.entries(TAKES).map(([value, word]) => (
              <option key={value} value={value} disabled={!pays && value !== "none"}>
                {t(word)}
              </option>
            ))}
          </select>
          <span className="wk-field-hint" id={`${id}-takes`}>
            {t(pays ? "works.van.takes.hint" : "works.van.takes.first")}
          </span>
        </label>
      )}
    </section>
  );
}

function VanAreaForm({ area, van, onSaved }: { area: VanArea; van: VanDoor; onSaved: () => void }) {
  const t = useT();
  const { door } = useEnv();
  const { busy, run } = useRun();
  const id = useId();
  const [name, setName] = useState(area.name);
  const [postcodes, setPostcodes] = useState(area.postcodes);
  const [price, setPrice] = useState(area.price);
  const [maxKg, setMaxKg] = useState(area.maxKg ?? "");
  const [offered, setOffered] = useState(area.offered);
  const [tried, setTried] = useState(false);
  const bad = { name: name.trim() === "", price: !PRICE.test(figure(price)), kg: maxKg.trim() !== "" && !(KG.test(figure(maxKg)) && Number(figure(maxKg)) > 0) };
  const save = () => {
    setTried(true);
    if (bad.name || bad.price || bad.kg) return;
    void run(async () => {
      await van.save({ id: area.id, name: name.trim(), postcodes, price: figure(price), maxKg: maxKg.trim() === "" ? null : figure(maxKg), offered });
      return t("works.van.saved");
    }).then((went) => {
      if (went) onSaved();
    });
  };
  const wrong = (key: "name" | "price" | "kg", words: MessageKey) =>
    tried && bad[key] ? (
      <span className="wk-error" id={`${id}-${key}`}>
        {t(words)}
      </span>
    ) : null;
  const described = (key: "name" | "price" | "kg") => (tried && bad[key] ? `${id}-${key}` : undefined);
  return (
    <div className="wk-van-area" role="group" aria-label={area.name}>
      <div className="wk-van-fields">
        <label className="wk-field wk-van-wide">
          <span className="wk-field-label">{t("works.van.field.name")}</span>
          <input className="wk-input" dir="auto" maxLength={80} value={name} aria-invalid={tried && bad.name} aria-describedby={described("name")} onChange={(e) => setName(e.target.value)} />
          {wrong("name", "works.address.missing")}
        </label>
        <label className="wk-field wk-van-wide">
          <span className="wk-field-label">{t("works.van.field.area")}</span>
          <input className="wk-input wk-mono" dir="auto" maxLength={400} value={postcodes} aria-describedby={`${id}-area`} onChange={(e) => setPostcodes(e.target.value)} />
          <span className="wk-field-hint" id={`${id}-area`}>
            {t("works.van.field.areaLine")}
          </span>
        </label>
        <label className="wk-field">
          <span className="wk-field-label">{t("works.van.field.price", { currency: door.facts().currency })}</span>
          <input className="wk-input wk-mono" dir="ltr" inputMode="decimal" value={price} aria-invalid={tried && bad.price} aria-describedby={described("price")} onChange={(e) => setPrice(e.target.value)} />
          {wrong("price", "works.van.badPrice")}
        </label>
        <label className="wk-field">
          <span className="wk-field-label">{t("works.van.field.maxKg")}</span>
          <input className="wk-input wk-mono" dir="ltr" inputMode="decimal" value={maxKg} aria-invalid={tried && bad.kg} aria-describedby={described("kg")} onChange={(e) => setMaxKg(e.target.value)} />
          {wrong("kg", "works.van.badKg")}
        </label>
      </div>
      <label className="wk-van-offer">
        <input type="checkbox" checked={offered} onChange={(e) => setOffered(e.target.checked)} />
        <span>{t("works.van.offer")}</span>
      </label>
      <button type="button" className="wk-btn wk-btn--primary wk-van-link" disabled={busy} onClick={save}>
        {t("works.van.save")}
      </button>
    </div>
  );
}
