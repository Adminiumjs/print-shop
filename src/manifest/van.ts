/**
 * The works' own van: what an order hands to Deliveries (the add-on that puts orders on a round, gives the driver a
 * phone and the customer a page) and what it hears back.
 *
 * Deliveries is suggested, never needed: without it the shop offers no van, nothing here is posted and every column
 * below stays empty.
 *
 * An order goes whole: it is handed over when it is ready, which is when the last of its jobs is, so a job finished
 * earlier waits on the shelf for the others, and one whose proof nobody approved holds the van back as it holds the
 * press. Two postings are on the order itself: an answer goes only to the posting that made the stop, so `van` is
 * posted once and hears, and `van-address` is posted again whenever the address or the money to collect changes and
 * hears nothing. Their names sort in the order they are to run: the stop, its address, its jobs.
 *
 * The money: a driver is told an amount only for an order whose customer chose to pay at the door (`driver_amount`).
 * Deliveries shows it and records nothing: what the driver brings is counted at the works and recorded there as a
 * payment of the order, once.
 */
import { l } from "./labels.ts";
import { DELIVERIES, VAN_POSTING } from "./van-key.ts";

export { DELIVERIES };
/** The first release that says which of its rows hold a customer, so removing one reaches their stops (`people.ts`). */
export const DELIVERIES_RANGE = "^1.0.59";
export const VAN_FEATURE = "own-van";

export const VAN_SUGGESTION = { key: DELIVERIES, range: DELIVERIES_RANGE, reason: l("Bring orders to customers yourself: rounds for the works, a phone for the driver, a page for the customer.") };
export const VAN_FEATURE_ENTRY = { id: VAN_FEATURE, label: l("Our own van"), requires: [DELIVERIES] };

/** An order's columns only Deliveries' answers fill, by what each hears. Nobody types one. */
export const HEARS = {
  delivery_state: "state",
  delivery_stage: "stage",
  delivered_at: "ended_at",
  delivery_note: "outcome",
  window_from: "window_from",
  window_to: "window_to",
  delivery_day: "run_day",
  again_on: "again_on",
} as const;
export const VAN_RECEIPT = "van_receipt";
export const HEARD = [...Object.keys(HEARS), VAN_RECEIPT];

/** Where a stop is, as Deliveries says it. */
export const DELIVERY_STATES: Record<string, string> = {
  waiting: "Not on a round yet",
  planned: "On a round",
  on_way: "On its way",
  in_doubt: "Being checked",
  delivered: "Delivered",
  failed: "Not delivered",
  withdrawn: "Taken back",
  cancelled: "Cancelled",
};

/** The parts of an order's address that may be corrected on the way, each followed by the stop. */
export const VAN_ADDRESS = ["name", "address_line1", "address_line2", "postcode", "town", "phone"];
/** What the driver is told to collect, beside the address: in the same posting, for each time says all of it. */
export const DRIVER_AMOUNT = "driver_amount";

const into = (action: string) => ({ addOn: DELIVERIES, ledger: "stops", action });
/** Given back when a job of it goes back to the floor (a run spoiled, a reprint). An order is never cancelled once it is ready. */
const backOnTheFloor = { on: { to: ["placed"], from: ["ready"] } };
/**
 * A stop is made when the order is ready, and only then: one the van handed over although it was back on the floor is
 * moved on to dispatched, and that is no second stop.
 */
const whenReady = { post: { on: { to: ["ready"] } }, reverse: backOnTheFloor };
const vanOnly = { only: { column: "by_van", eq: 1 } };

/** What an order posts. */
export const VAN_ON_ORDERS = [
  { id: VAN_POSTING, needs: VAN_FEATURE, into: into("stop"), ...vanOnly, ...whenReady, map: { reference: "number", language: "language" }, receipt: VAN_RECEIPT, hears: HEARS },
  {
    id: "van-address",
    needs: VAN_FEATURE,
    into: into("address"),
    ...vanOnly,
    // Once it is on its way too: an address may still be put right after a try that failed.
    post: { on: { to: ["ready", "dispatched"] } },
    reverse: backOnTheFloor,
    onChange: "repost",
    map: { name: "name", line1: "address_line1", line2: "address_line2", postcode: "postcode", town: "town", country: "country", phone: "phone", email: "email", wanted_day: "van_day", amount_open: DRIVER_AMOUNT },
  },
];
/**
 * What an order's job posts: one parcel to hand over, by how many of what it is, and its name as the works labels it
 * ("MP-4129/1"); a cancelled one left out. A job of an order that has no stop writes nothing.
 */
export const VAN_ON_JOBS = [{ id: "van-line", needs: VAN_FEATURE, via: "order_id", into: into("line"), ...whenReady, unlessSet: "cancelled_at", map: { name: "parcel_name", quantity: { value: 1 }, note: "code" } }];
