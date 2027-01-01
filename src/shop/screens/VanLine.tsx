/**
 * One card on the order's page: where the works' own van is with it. Before the order is ready it says who brings it;
 * from then on, what Deliveries last said of its stop. What is to pay at the door is said for a customer who chose to
 * pay the driver. The delivery's own page is in the e-mail Deliveries sent.
 */
import { CalendarDays, Check, Navigation, Truck, Undo2, X } from "lucide-react";
import type { ReactNode } from "react";

import { useI18n } from "../../i18n/index.tsx";
import { deviceNow } from "../../studio/clock.ts";
import { HOW, howOf, paysDriver, roundDay, STAGES, stageOf, vanDay, vanState, type VanState } from "../../van.ts";
import { currencyOf, dayShort, money, timeIn } from "../format.ts";
import { rich } from "../parts.tsx";
import type { Row } from "../port.ts";
import { useShop } from "../store.ts";
import { dayIn } from "./Order.tsx";

const PLAIN_DAY = /^\d{4}-\d{2}-\d{2}$/;
const Mono = ({ children }: { children: ReactNode }) => <span className="mp-mono">{children}</span>;

export function VanLine({ order }: { order: Row }) {
  const { t, locale } = useI18n();
  const zone = useShop((s) => s.config.timezone);
  const currency = currencyOf(order, useShop((s) => s.config.currency));
  const now = dayIn(new Date(deviceNow()), zone);
  const day = (value: unknown) => {
    if (value === null || value === undefined || value === "") return "";
    const at = String(value);
    return dayShort(PLAIN_DAY.test(at) ? at : dayIn(new Date(at), zone), locale);
  };
  const time = (value: unknown) => timeIn(value, zone, locale);

  const from = time(order["window_from"]);
  const to = time(order["window_to"]);
  const window = from === "" || to === "" ? "" : `${from}–${to}`;
  const dayOf = roundDay(order, now);
  const when = [day(dayOf), window].filter(Boolean).join(", ");
  const comes =
    dayOf === null ? null : dayOf === now ? (window === "" ? t("van.today") : rich(t, "van.todayAt", { window: <Mono>{window}</Mono> })) : rich(t, "van.setFor", { when: <Mono>{when}</Mono> });
  const how = howOf(order);
  const likely = vanDay(order);
  // After a try that failed: the day the van comes again, while it is still to come.
  const again = order["again_on"] === null || order["again_on"] === undefined || String(order["again_on"]).slice(0, 10) < now ? null : order["again_on"];

  // Marked dispatched by hand with nothing (or a stop taken back) heard: it is with its customer, and nobody noted how.
  const byHand = order["status"] === "dispatched" && [null, STAGES.stopped].includes(stageOf(order) as never);
  const state: VanState | "made" | "hand" = byHand ? "hand" : (vanState(order, now) ?? "made");
  let icon: ReactNode;
  let head: ReactNode;
  let sub: ReactNode = null;
  switch (state) {
    case "made":
      icon = <Truck size={17} />;
      head = t("van.label");
      sub = likely === null || likely < now ? t("van.brings") : rich(t, "van.brings.likely", { day: <Mono>{day(likely)}</Mono> });
      break;
    case "waits":
      icon = <CalendarDays size={17} />;
      head = t("van.waits");
      // The likely day goes by with the round that did not happen: said only while it is still to come.
      sub = likely === null || likely < now ? t("van.waits.sub") : rich(t, "van.waits.likely", { day: <Mono>{day(likely)}</Mono> });
      break;
    case "set":
      icon = <CalendarDays size={17} />;
      head = t("van.set");
      sub = <Mono>{when}</Mono>;
      break;
    case "van":
      icon = <Truck size={17} />;
      head = t("van.onVan");
      sub = comes;
      break;
    case "way":
      icon = <Navigation size={17} />;
      head = t("van.onWay");
      sub = comes;
      break;
    case "delivered":
      icon = <Check size={17} />;
      head = rich(t, "van.delivered", { time: <Mono>{[day(order["delivered_at"]), time(order["delivered_at"])].filter(Boolean).join(", ")}</Mono> });
      sub =
        how === HOW.part
          ? t("van.part")
          : how === HOW.neighbour
            ? t("van.neighbour")
            : how === HOW.left
              ? t("van.left")
              : how === HOW.counter
                ? t("van.counter")
                : how === HOW.door
                  ? t("van.door")
                  : null;
      break;
    case "hand":
      icon = <Check size={17} />;
      head = rich(t, "van.handed", { day: <Mono>{day(order["dispatched_at"])}</Mono> });
      break;
    case "failed":
      icon = <X size={17} />;
      head = how === HOW.nobody ? rich(t, "van.missed", { time: <Mono>{time(order["delivered_at"])}</Mono> }) : t("van.failed");
      sub = again === null ? t("van.failed.sub") : rich(t, "van.again", { day: <Mono>{day(again)}</Mono> });
      break;
    default:
      icon = <Undo2 size={17} />;
      head = t("van.stopped");
      sub = t("van.stopped.sub");
  }
  // To pay when the driver comes: what is open then, a payment made meanwhile taken off.
  const toPay = paysDriver(order) && !["delivered", "hand", "stopped"].includes(state) && (state !== "failed" || again !== null) && Number(order["due"] ?? 0) > 0;
  return (
    <section aria-label={t("van.label")} className="mp-card" data-testid="van-line">
      <h2 className="mp-card-title">{t("van.label")}</h2>
      <div className="ma-dispatch ma-van">
        <span className="ma-dispatch-icon" aria-hidden="true">
          {icon}
        </span>
        <span className="ma-van-lines">
          {state !== "made" && <strong>{head}</strong>}
          {sub !== null && <span>{sub}</span>}
          {toPay && <span>{rich(t, order["driver_takes"] === "cash_card" ? "van.pay.haveCashCard" : "van.pay.haveCash", { amount: <Mono>{money(order["due"], currency, locale)}</Mono> })}</span>}
          {["set", "van", "way"].includes(state) && order["email"] != null && order["email"] !== "" && <span className="ma-faint">{t("van.inMail")}</span>}
        </span>
      </div>
    </section>
  );
}
