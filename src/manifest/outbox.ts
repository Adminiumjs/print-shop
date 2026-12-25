/**
 * The works' e-mails: the `messages` table is the outbox, and every e-mail is
 * a row in it the dashboard lists.
 *
 * To the customer, every one a service mail (each is about their own order,
 * proof, quote or sample pack):
 *   order-received      the order is in: its jobs, what it costs, when it
 *                       will be ready, and the order's own link;
 *   proof-ready         a proof of a job is waiting: open it, then approve it
 *                       or ask for a change;
 *   proof-approved      the proof is approved, the job is on the press, and
 *                       the day it will be ready;
 *   order-ready         ready to collect at the works;
 *   order-dispatched    on its way: the carrier and tracking number the
 *                       works handed it over with;
 *   order-new-number    the parcel's new tracking number, when staff say so;
 *   quote-saved         the saved quote and its link;
 *   sample-pack-sent    the sample pack is in the post;
 *   delivery-quote      an order over the delivery bands: the price the works
 *                       set for its delivery, to accept or collect instead;
 *   review-request      plan 91: at 10 the day after the order was collected,
 *                       or seven days after it was dispatched (nobody knows
 *                       when a parcel arrives), "how was it?", about the
 *                       order's dearest job;
 *   review-reminder     four days after the request, only while that job has
 *                       no review. Both are sent for the `surveys` purpose:
 *                       each carries Adminium's stop link, and a "no" to it
 *                       stops them. Only for an order the works may ask
 *                       (`orders.review_ask`), while "Ask customers for a
 *                       review" is on and Forms & surveys keeps reviews.
 * While the works takes payments online (each producer's `payments`), three
 * say so instead of the words above, each with its own template:
 *   order-received-online    paying online is there once the proofs are
 *                            approved, beside the works' own way;
 *   proof-approved-online    the pay button once the order can be paid, and
 *                            the works' own way beside it;
 *   delivery-quote-accepted  the quote accepted and the pay button, sent only
 *                            when accepting made the order payable.
 * To whoever used "Cancel a contract", at the address they typed:
 *   withdrawal-receipt  the receipt: what they sent, as they typed it, and
 *                       when it was received.
 * To the works' own address (staff mail, no class):
 *   change-asked        a customer asked for a change on a proof;
 *   warnings-accepted   a new order whose customer accepted artwork warnings.
 *
 * The code a customer signs in with and the saved design's link are not here:
 * Adminium sends the first (in its own eight languages), the Customiser the
 * second. Every template is in `emails.ts`, in the app's eight languages.
 */

import { receiptProducer } from "@adminiumjs/legal-kit/manifest";

export const KINDS = [
  "order-received",
  "proof-ready",
  "proof-approved",
  "order-ready",
  "order-dispatched",
  "order-new-number",
  "quote-saved",
  "sample-pack-sent",
  "delivery-quote",
  "change-asked",
  "warnings-accepted",
  "order-received-online",
  "proof-approved-online",
  "delivery-quote-accepted",
  "review-request",
  "review-reminder",
  "withdrawal-receipt",
] as const;
export type Kind = (typeof KINDS)[number];

/** Mail to the works' own address: no class. */
export const TO_WORKS: ReadonlySet<Kind> = new Set(["change-asked", "warnings-accepted"]);

/** The outbox's kinds, as the E-mails page names them. */
export const KIND_NAMES: Record<Kind, string> = {
  "order-received": "Order received",
  "proof-ready": "Proof ready",
  "proof-approved": "Proof approved",
  "order-ready": "Ready to collect",
  "order-dispatched": "Dispatched",
  "order-new-number": "New tracking number",
  "quote-saved": "Quote saved",
  "sample-pack-sent": "Sample pack sent",
  "delivery-quote": "Delivery quote",
  "change-asked": "Change asked: works copy",
  "warnings-accepted": "Warnings accepted: works copy",
  "order-received-online": "Order received, paying online",
  "proof-approved-online": "Proof approved, paying online",
  "delivery-quote-accepted": "Delivery quote accepted",
  "review-request": "Review request",
  "review-reminder": "Review reminder",
  "withdrawal-receipt": "Cancellation received",
};

const works = { setting: { table: "settings", column: "email" } };

/** The review request's reminder: four days after the request, as Bookings (plan 91). */
export const REVIEW_REMINDER_DAYS = 4;
/** The request: the day after an order was collected; seven days after it was dispatched, since nobody
 * knows when it arrives; the day after the works' own van delivered it. */
export const REVIEW_AFTER_DAYS = { collected: 1, dispatched: 7, delivered: 1 } as const;

/**
 * Both review e-mails hear the order's move to collected (dated from the collection) or dispatched (dated from the
 * dispatch), only for an order the works may ask (`review_ask`), and only while the switch is on and Forms keeps
 * reviews. The reminder overtakes a request still waiting; one due after the job was reviewed is skipped as reviewed.
 * An order handed over is never moved back, so nothing undoes the move. One the works' own van brings is heard when it
 * is delivered, and asked about only from then on.
 */
const reviewMail = (kind: "review-request" | "review-reminder", move: "collected" | "dispatched" | "delivered") => ({
  kind,
  link: "order_id",
  gate: { feature: "reviews", setting: { table: "settings", column: "reviews_on" } },
  onChange: { table: "orders", column: move === "delivered" ? "delivery_state" : "status", to: move, where: { column: "review_ask", eq: 1 } },
  due: { date: `${move}_at`, days: REVIEW_AFTER_DAYS[move] + (kind === "review-request" ? 0 : REVIEW_REMINDER_DAYS), at: "10:00" },
  supersede: "review",
  dropWhen: [{ column: "review_ask", eq: 0, reason: "no-longer-needed" }],
});

/** The two review e-mails: a "no" to the `surveys` purpose stops them, and each prints its job's review link. */
export const REVIEW_KINDS = ["review-request", "review-reminder"] as const satisfies readonly Kind[];

export const OUTBOX = {
  table: "messages",
  columns: {
    kind: "kind",
    status: "status",
    to: "to_address",
    language: "language",
    due: "due",
    sentAt: "sent_at",
    error: "error",
    skipReason: "skip_reason",
    repeatKey: "repeat_key",
  },
  links: { order: "order_id", line: "line_id", proof: "proof_id", quote: "quote_id", sample: "sample_id", customer: "customer_id", withdrawal: "withdrawal_id" },
  recipient: {
    via: "customer_id",
    table: "customers",
    email: "email",
    name: "name",
    // Written in the language the order was placed in, whatever the customer's own row says.
    language: { column: "language" },
    fallback: { via: "order_id", email: "email", name: "name", language: "language" },
  },
  settings: { table: "settings", name: "works_name", phone: "phone" },
  // An order's own link opens its page on the customer side, a saved quote's its own; each code rides the fragment.
  // (`booking_url` is the outbox's second page: here, a saved quote's.)
  pages: { manage: "/order", booking: "/quote" },
  kinds: Object.fromEntries(KINDS.map((kind) => [kind, `printing-${kind}`])),
  classes: Object.fromEntries(KINDS.filter((kind) => !TO_WORKS.has(kind)).map((kind) => [kind, "service"])),
  // The review e-mails are the only ones a customer may refuse (plan 91): Adminium's stop link in each.
  purposes: Object.fromEntries(REVIEW_KINDS.map((kind) => [kind, "surveys"])),
  // Each prints `{{reviewLink}}`: a link that reviews its one job and nothing else, opening the shop's `/review`.
  reviewLinks: { kinds: [...REVIEW_KINDS], link: "line", page: "/review" },
  producers: [
    // The order is in: while the works takes payments online, the e-mail says paying online is there once the proofs
    // are approved; while it does not, it says what it always said.
    { kind: "order-received", link: "order_id", onCreate: { table: "orders" }, payments: "off" },
    { kind: "order-received-online", link: "order_id", onCreate: { table: "orders" }, payments: "on" },
    // About the proof itself, so each proof of an order is its own e-mail (a fresh one after a change asked too); the
    // order and its customer are found through it. Only a proof with its PDF: one added on the dashboard with none before
    // 0.2.4 (a proof is now made with it) has nothing to open, and is e-mailed once it is given its PDF.
    { kind: "proof-ready", link: "proof_id", onCreate: { table: "proofs", where: { column: "file", isNull: false } } },
    { kind: "proof-ready", link: "proof_id", onChange: { table: "proofs", columns: ["file"], changed: true, where: { column: "file", isNull: false } } },
    // Each proof approved (`repeat`: an order's second job approved is told the customer too), about its order: while the
    // works takes payments online, with the pay button once the order can be paid and the works' own way beside it.
    { kind: "proof-approved", link: "order_id", onChange: { table: "proofs", via: "order_id", column: "state", to: "approved" }, repeat: true, payments: "off" },
    { kind: "proof-approved-online", link: "order_id", onChange: { table: "proofs", via: "order_id", column: "state", to: "approved" }, repeat: true, payments: "on" },
    { kind: "order-ready", link: "order_id", onChange: { table: "orders", column: "status", to: "ready", where: { column: "delivery_method", eq: "collect" } } },
    // Not one the works' own van has: Deliveries tells its customer (`orders.van_tells`), so nobody is told twice.
    { kind: "order-dispatched", link: "order_id", onChange: { table: "orders", column: "status", to: "dispatched", where: { column: "van_tells", isNull: true } } },
    // Sent only when staff press "Tell the customer": a carrier's new number never mails anyone by itself.
    { kind: "order-new-number", link: "order_id", onChange: { table: "orders", columns: ["number_told_at"], changed: true, where: { column: "number_told_at", isNull: false } }, repeat: true },
    { kind: "quote-saved", link: "quote_id", onCreate: { table: "saved_quotes" }, recipient: { column: "email", name: "name", language: "language" } },
    { kind: "sample-pack-sent", link: "sample_id", onChange: { table: "sample_requests", column: "status", to: "posted" }, recipient: { column: "email", name: "name", language: "language" } },
    { kind: "delivery-quote", link: "order_id", onChange: { table: "orders", column: "delivery_quote_state", to: "sent" } },
    // The delivery quote accepted and the order payable by it: only while the works takes payments online, with the pay
    // button. With payments off accepting sends nothing, as it always did.
    { kind: "delivery-quote-accepted", link: "order_id", onChange: { table: "orders", column: "delivery_quote_state", to: "accepted", where: { column: "pay_open", eq: 1 } }, payments: "on" },
    // Plan 91: "How was it?", the day after it was collected or a week after it was dispatched, and one reminder.
    reviewMail("review-request", "collected"),
    reviewMail("review-reminder", "collected"),
    reviewMail("review-request", "dispatched"),
    reviewMail("review-reminder", "dispatched"),
    // One the works' own van brought, the day after it was delivered. (Delivered before the order was dispatched, the
    // move to dispatched sends them, as above: `review_ask` is 1 for one of the two.)
    reviewMail("review-request", "delivered"),
    reviewMail("review-reminder", "delivered"),
    // Each change asked, about its own proof: a second change on the next proof is told the works too.
    { kind: "change-asked", link: "proof_id", onChange: { table: "proofs", column: "state", to: "change_asked" }, recipient: works },
    { kind: "warnings-accepted", link: "order_id", onCreate: { table: "orders", where: { column: "has_warnings", eq: 1 } }, recipient: works },
    // "Cancel a contract" was sent. The receipt goes at once to the address typed, whatever was typed: the same e-mail
    // whether an order of that number exists or not.
    // Legal-kit's producer: at most 50 a day for the works; one past it is kept, held, until staff let it go (the
    // customer is answered the same).
    receiptProducer(),
  ],
};
