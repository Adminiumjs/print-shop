/**
 * The works' e-mails, one template per outbox kind, in the eight languages the
 * app ships (the comp `Marlow Press Emails`).
 *
 * Each e-mail's words are a small record of sentences (`EmailWords`), and the
 * layout that holds them is written once below, so a translation is only the
 * words: nobody re-builds a block list per language, and no language can lose
 * a block the others have.
 *
 * `{{…}}` are the outbox's variables, filled by Adminium when it sends:
 * `order.*`, `quote.*` and `sample.*` through the message's links (and one
 * link further from a list's row, `row.material_option.name`); `row.*` inside a list of an
 * order's jobs, a quote's lines or an order's proofs; `practice.*` the works'
 * settings row by its own columns (`practice.address`, `practice.hours`);
 * `appName` the works' name; `manage_url` the order's page and `booking_url`
 * the saved quote's page on the customer side, each opened by the row's own
 * link code after `#`; `staff_url` the works' own side. Money, dates and
 * numbers are written in the reader's language by Adminium (`.money`,
 * `.number`, `.percent`, a date's long form); a choice by its label
 * (`.label`).
 *
 * A linked row's personal columns (an order's name, e-mail and address, a
 * sample pack's address) are never read: Adminium leaves them out of a
 * message, so a template that named one could never be sent. The customer is
 * the one the e-mail goes to; the address is theirs to know.
 *
 * Catalogue words (a product, a stock, a finish, a delivery band) print as
 * the works wrote them, in every language; the sentences and the labels
 * around them are translated.
 *
 * The code a customer signs in with is Adminium's own e-mail (in the eight
 * languages it ships); the saved design's e-mail is the Customiser's.
 */
import { EMAIL_TRANSLATIONS } from "./emails-i18n.ts";
import { legalIntro, legalParts, MUST_CARRY, receipt, VAT_EMAIL_WORDS, type ReceiptTemplate, type VatEmailWords } from "./emails-legal.ts";
import type { Tag } from "./labels.ts";
import { TO_WORKS, type Kind } from "./outbox.ts";
import { STAGES } from "./tables.ts";

/** One e-mail's own sentences. */
export interface Words {
  /** The template's name, as the E-mails page lists it. */
  name: string;
  subject: string;
  preheader: string;
  /** The small line above the heading. */
  eyebrow: string;
  heading: string;
  paras: string[];
  /** The main button, to the order's or the quote's own page. */
  button?: string;
}

/** The kinds whose template is not built from these words: the cancellation's receipt is legal-kit's (`receiptTemplate`). */
type OwnKind = Exclude<Kind, "withdrawal-receipt">;

/** One language's words for the works' own e-mails (the receipt's are legal-kit's). */
export type EmailWords = Record<OwnKind, Words> & {
  /** "This link is just for you — don't forward it." */
  own: string;
  /** "Or copy this link:", before the link written out. */
  copy: string;
  /** The rows of a job's price. */
  price: string;
  goods: string;
  /** "Tax", before its rate in brackets. */
  tax: string;
  total: string;
  totalWithDelivery: string;
  /** In place of a delivery's price while the works is still to price it. */
  deliveryToQuote: string;
  readyBy: string;
  /** Ready to collect: where, and when the works is open. */
  where: string;
  open: string;
  /** On its way: who carries it, its tracking number, its weight. */
  sentWith: string;
  ourCourier: string;
  tracking: string;
  trackIt: string;
  weight: string;
  /** "Saved", "Posted": a day a quote was saved or a pack posted. */
  saved: string;
  posted: string;
  /** "Proof", before a proof's name ("MP-4129/2 #1"). */
  proof: string;
  /** Proof ready's other two buttons. */
  approve: string;
  askChange: string;
  /** The works' copies: the button to the works' own side, and a change's wait. */
  openWorks: string;
  readyMoves: string;
  /** The footers: an order's, a quote's, a sample pack's, and the works' own copies. */
  footOrder: string;
  footQuote: string;
  footSample: string;
  footWorks: string;
  /**
   * Paying online, while the order can be paid and something is owed: the
   * button to the order's pay link and the line under it. Sent only with a
   * pay link (`pay_url`): with the works taking no payments online, or
   * nothing owed, an e-mail reads as it did.
   */
  payButton: string;
  payNote: string;
  /** Ready to collect, once nothing is owed: what was paid, and when (all of it online, or some by hand). */
  paid: string;
  paidOn: string;
  paidOnline: string;
  /** The works' own ways, beside the pay button: collected, or delivered with its invoice. */
  orCollect: string;
  orInvoice: string;
  /** Brought by the works' own van: the day, and paying its driver, beside the pay button and in place of the other ways. */
  vanDay: string;
  orDriver: string;
  payDriver: string;
  payDriverOnline: string;
  /** The review e-mails (plan 91): under the five stars, the button, the stop link and its note, the fallback line. */
  starsHint: string;
  reviewButton: string;
  reviewStop: string;
  reviewStopNote: string;
  /** Where no stop link could be made: a way to say no all the same (LEG-4). */
  reviewNoStop: string;
  /** Said only while the shop shows the works' reviews (`practice.reviews_shown`). */
  reviewPublic: string;
  /** Each star link's words, 1 to 5, its figure in them ("1 star", "2 stars"): each language's own plural. */
  stars: readonly [string, string, string, string, string];
  /** Why a review e-mail came, at its foot under the works' address (LEG-15). */
  footReview: string;
};

export const EMAIL_EN: EmailWords = {
  own: "This link is just for you — don't forward it.",
  copy: "Or copy this link:",
  price: "Price (ex tax)",
  goods: "Goods (ex tax)",
  tax: "Tax",
  total: "Total",
  totalWithDelivery: "Total with delivery",
  deliveryToQuote: "Delivery: we'll e-mail a quote",
  readyBy: "Ready by",
  where: "Where",
  open: "Open",
  sentWith: "Sent with",
  ourCourier: "Our courier",
  tracking: "Tracking number",
  trackIt: "Track it",
  weight: "Weight",
  saved: "Saved",
  posted: "Posted",
  proof: "Proof",
  approve: "Approve",
  askChange: "Ask for a change",
  openWorks: "Open the works",
  readyMoves: "Ready by moves to",
  footOrder: "You're getting this e-mail because of your order {{order.number}}.",
  footQuote: "You're getting this e-mail because you saved the quote {{quote.number}}.",
  footSample: "You're getting this e-mail because you asked for a sample pack.",
  footWorks: "Sent to the works about {{order.number}}.",
  payButton: "Pay {{order.due.money}} online",
  payNote: "The button opens a pay link. You'll pay on the Stripe or PayPal page.",
  paid: "Paid",
  paidOn: "{{order.paid.money}} on {{order.last_paid_at.date}}",
  paidOnline: "{{order.paid.money}} online on {{order.last_paid_at.date}}",
  orCollect: "Or pay when you collect.",
  orInvoice: "Or pay by the invoice we send with your delivery.",
  vanDay: "We'll bring it",
  orDriver: "Or pay our driver when they bring it.",
  payDriver: "You pay our driver when they bring it.",
  payDriverOnline: "Nothing is charged now. Once you approve the proofs, you can pay online, or our driver when they bring it.",
  starsHint: "Tap a star to open the review page.",
  reviewButton: "Write a review",
  reviewStop: "Stop review requests",
  reviewStopNote: "One click. You don't need to sign in.",
  reviewNoStop: "Don't want these? Write to {{practice.email}} and we won't ask again.",
  reviewPublic: "We read every review first, and we show good and bad ones alike.",
  stars: ["1 star", "2 stars", "3 stars", "4 stars", "5 stars"],
  footReview: "You're getting this because you ordered from {{appName}}. We ask once, with one reminder.",
  "order-received": {
    name: "Order received",
    subject: "Thanks — we've got your order {{order.number}}",
    preheader: "Ready by {{order.ready_by}}.",
    eyebrow: "Order received",
    heading: "Thanks — we've got your order {{order.number}}.",
    paras: ["You pay when you collect, or by the invoice we send with your delivery."],
    button: "Follow your order",
  },
  "proof-ready": {
    name: "Proof ready",
    subject: "Your proof for {{order.number}} is ready",
    preheader: "Open it, then approve it or ask for a change.",
    eyebrow: "Proof",
    heading: "Your proof is ready",
    paras: ["We won't print anything until you say yes."],
    button: "Open the proof (PDF)",
  },
  "proof-approved": {
    name: "Proof approved",
    subject: "Thanks — we're printing {{order.number}}",
    preheader: "Ready by {{order.ready_by}}.",
    eyebrow: "Proof approved",
    heading: "Thanks — we're printing it.",
    paras: [],
    button: "Follow your order",
  },
  "order-ready": {
    name: "Ready to collect",
    subject: "{{order.number}} is ready to collect",
    preheader: "You pay {{order.due.money}} when you collect.",
    eyebrow: "Ready",
    heading: "Your order is ready to collect",
    paras: ["You pay {{order.owing.money}} when you collect, tax included."],
    button: "Follow your order",
  },
  "order-dispatched": {
    name: "On its way",
    subject: "{{order.number}} is on its way",
    preheader: "It left the works today.",
    eyebrow: "On its way",
    heading: "Your order is on its way",
    paras: ["The invoice comes with your delivery."],
    button: "Follow your order",
  },
  "order-new-number": {
    name: "New tracking number",
    subject: "{{order.number}} has a new tracking number",
    preheader: "Use this number to follow your parcel.",
    eyebrow: "New number",
    heading: "Your parcel has a new tracking number",
    paras: ["The old number no longer applies."],
    button: "Follow your order",
  },
  "quote-saved": {
    name: "Quote saved",
    subject: "Your quote {{quote.number}}",
    preheader: "Saved for when you're ready.",
    eyebrow: "Saved quote",
    heading: "Your quote {{quote.number}}",
    paras: ["Prices can change; we'll show you today's price when you order."],
    button: "Open your quote",
  },
  "sample-pack-sent": {
    name: "Sample pack sent",
    subject: "Your sample pack is on its way",
    preheader: "There's no charge.",
    eyebrow: "Sample pack",
    heading: "Your sample pack is on its way",
    paras: ["It should reach you in 2–3 working days. There's no charge."],
  },
  "delivery-quote": {
    name: "Delivery quote",
    subject: "Your delivery quote for {{order.number}}",
    preheader: "Accept it, or collect from the works instead.",
    eyebrow: "Delivery quote",
    heading: "Your delivery quote",
    paras: [
      "Your order weighs about {{order.weight_kg.number}}\u00a0kg. That's over our delivery bands, so we've priced the delivery for you: {{order.delivery_quote.money}}.",
      "Rather collect it? Collection from the works costs nothing.",
    ],
    button: "Accept the quote",
  },
  "order-received-online": {
    name: "Order received, paying online",
    subject: "Thanks — we've got your order {{order.number}}",
    preheader: "Ready by {{order.ready_by}}.",
    eyebrow: "Order received",
    heading: "Thanks — we've got your order {{order.number}}.",
    paras: [
      "Nothing is charged now. Once you approve the proofs, you can pay online or when you collect.",
      "Nothing is charged now. Once you approve the proofs, you can pay online or by the invoice we send with your delivery.",
    ],
    button: "Follow your order",
  },
  "proof-approved-online": {
    name: "Proof approved, paying online",
    subject: "Thanks — we're printing {{order.number}}",
    preheader: "Ready by {{order.ready_by}}.",
    eyebrow: "Proof approved",
    heading: "Thanks — we're printing it.",
    paras: [],
    button: "Follow your order",
  },
  "delivery-quote-accepted": {
    name: "Delivery quote accepted",
    subject: "Delivery quote accepted for {{order.number}}",
    preheader: "Total with delivery: {{order.total.money}}.",
    eyebrow: "Delivery quote",
    heading: "Thanks — your delivery quote is accepted.",
    paras: [],
    button: "Follow your order",
  },
  "change-asked": {
    name: "Change asked: works copy",
    subject: "Change asked on {{order.number}}",
    preheader: "A customer asked for a change on a proof.",
    eyebrow: "For the works · proof",
    heading: "Change asked on {{order.number}}",
    paras: [],
  },
  "review-request": {
    name: "Review request",
    subject: "What do you think of your {{line.product_name}}?",
    preheader: "Tap a star and tell us how it went.",
    eyebrow: "Your review",
    heading: "What do you think of your {{line.product_name}}?",
    paras: ["From your order {{order.number}}. Tell other customers what you think: it takes a minute."],
  },
  "review-reminder": {
    name: "Review reminder",
    subject: "One last question about your {{line.product_name}}",
    preheader: "Just this once more, then we won't ask about this order again.",
    eyebrow: "Your review",
    heading: "What do you think of your {{line.product_name}}?",
    paras: ["Just this once more, then we won't ask about this order again."],
  },
  "warnings-accepted": {
    name: "Warnings accepted: works copy",
    subject: "New order {{order.number}} — artwork warnings accepted",
    preheader: "Check the artwork before the proof.",
    eyebrow: "For the works · new order",
    heading: "New order {{order.number}} — artwork warnings accepted",
    paras: ["The customer ticked a warning on their artwork at checkout. Check it before you make the proof."],
  },
};

type Block = { block: string; id: string; data: Record<string, unknown>; showWhen?: { var: string } };

const text = (id: string, paras: string[]): Block => ({ block: "email.text", id, data: { paras } });
const facts = (id: string, lines: [string, string][], extra: Record<string, unknown> = {}): Block => ({
  block: "email.tax-breakdown",
  id,
  data: { lines: lines.map(([label, amount]) => ({ label, amount })), ...extra },
});
const button = (id: string, label: string, url: string, extra: Record<string, unknown> = {}): Block => ({ block: "email.button", id, data: { label, url, ...extra } });

/** The order's own page, opened by its link code. */
const ORDER_URL = "{{manage_url}}#{{order.link_token}}";
/** The saved quote's own page, opened by its link code. */
const QUOTE_URL = "{{booking_url}}#{{quote.link_token}}";

/**
 * A job as one line: how many of which product, its size and stock and
 * sides, its finish under them, its price at the far side. Catalogue names
 * print as the works wrote them; a preset size by its name, a large-format
 * job by its own width and height (`dims`), never both.
 */
const JOB_ROW = {
  title: "{{row.qty.number}} × {{row.product_name}}",
  meta: "{{row.size_option.name|}}{{row.dims|}} · {{row.material_option.name|}} · {{row.sides_option.name|}}",
  note: "{{row.lamination_option.name|}}{{row.edges_option.name|}}",
};

/** An order's jobs, with their prices or without: a cancelled job is no longer listed, as the order's money leaves it out. */
const jobs = (priced: boolean): Block => ({
  block: "email.rows",
  id: "jobs",
  data: {
    from: { link: "order", table: "jobs", via: "order_id", orderBy: "position", where: { column: "stage", in: STAGES.filter((s) => s !== "cancelled") }, limit: 50 },
    row: priced ? { ...JOB_ROW, amount: "{{row.price.money}}" } : JOB_ROW,
  },
});

/** A saved quote's lines, priced. */
const QUOTE_LINES: Block = {
  block: "email.rows",
  id: "lines",
  data: {
    from: { link: "quote", table: "quote_lines", via: "quote_id", orderBy: "position", limit: 50 },
    row: { ...JOB_ROW, amount: "{{row.price.money}}" },
  },
};

/** A proof as one line, by the job it is of: the job's name ("MP-4129/2", which of the order's jobs), how many of what. */
const PROOF_ROW = { title: "{{row.job.code}} · {{row.job.qty}} × {{row.job.product_name}}", meta: "{{row.job.dims|}}" };

/** The proofs of an order in one state, by the job each is of. */
const proofs = (state: string, note?: string): Block => ({
  block: "email.rows",
  id: "proofs",
  data: {
    from: { link: "order", table: "proofs", via: "order_id", orderBy: "version", where: { column: "state", in: [state] }, limit: 20 },
    row: { ...PROOF_ROW, ...(note === undefined ? {} : { note }) },
  },
});

/** The proof the e-mail is about, by its name: its order's number, its job's place and its own number ("MP-4129/2 #1"). */
const thisProof = (w: EmailWords): Block => facts("proof", [[w.proof, "{{proof.title}}"]]);

/**
 * An order's money: the goods, ONE delivery line for the whole order (or
 * the collection), the tax at the order's own rate
 * and the total. While the works is still to price a delivery over the bands
 * the delivery line says so and the total is the goods and their tax.
 *
 * Its prices include VAT (`money_vat…`): a consumer in the EU is shown the
 * final price, so the goods and the delivery as typed, the total, and the
 * VAT inside it under the total, never added on top. Tax added on top
 * (`money_net…`, every order before 0.2.8): as before. Each mark says
 * `personal: false`, or a name holding "vat" reads as personal data and never
 * reaches a mail.
 */
function orderMoney(w: AllWords): Block[] {
  return moneyOf("order", w);
}

/** The four money tables of an order or a saved quote: tax on top or VAT inside, the delivery priced or still to quote. */
function moneyOf(of: "order" | "quote", w: AllWords): Block[] {
  const tax = `${w.tax} ({{${of}.tax_rate.percent}})`;
  const vat = `${w.vatIncluded} ({{${of}.tax_rate.percent}})`;
  const delivery: [string, string] = [`{{${of}.delivery_method.label}}`, `{{${of}.delivery_priced.money}}`];
  const toQuote: [string, string] = [w.deliveryToQuote, ""];
  return [
    facts("money", [[w.price, `{{${of}.goods_total.money}}`], delivery, [tax, `{{${of}.tax.money}}`], [w.total, `{{${of}.total.money}}`]], { onlyWith: `${of}.money_net` }),
    facts("money-to-quote", [[w.price, `{{${of}.goods_total.money}}`], toQuote, [tax, `{{${of}.tax.money}}`], [w.total, `{{${of}.total.money}}`]], { onlyWith: `${of}.money_net_to_quote` }),
    facts("money-vat", [[w.goodsGross, `{{${of}.goods_total.money}}`], delivery, [w.total, `{{${of}.total.money}}`], [vat, `{{${of}.tax.money}}`]], { onlyWith: `${of}.money_vat` }),
    facts("money-vat-to-quote", [[w.goodsGross, `{{${of}.goods_total.money}}`], toQuote, [w.total, `{{${of}.total.money}}`], [vat, `{{${of}.tax.money}}`]], { onlyWith: `${of}.money_vat_to_quote` }),
  ];
}

/**
 * An order with the works' delivery quote on it (`amount` its delivery, `total` its total): tax on top, or VAT inside.
 * Such an order is over every band, so its delivery stays "to quote" (`money_…_to_quote`) once the quote is in.
 */
function quotedMoney(w: AllWords, amount: string, taxAmount: string, total: string): Block[] {
  return [
    facts(
      "money",
      [
        [w.goods, "{{order.goods_total.money}}"],
        ["{{order.delivery_method.label}}", amount],
        [`${w.tax} ({{order.tax_rate.percent}})`, taxAmount],
        [w.totalWithDelivery, total],
      ],
      { onlyWith: "order.money_net_to_quote" },
    ),
    facts(
      "money-vat",
      [
        [w.goodsGross, "{{order.goods_total.money}}"],
        ["{{order.delivery_method.label}}", amount],
        [w.totalWithDelivery, total],
        [`${w.vatIncluded} ({{order.tax_rate.percent}})`, taxAmount],
      ],
      { onlyWith: "order.money_vat_to_quote" },
    ),
  ];
}

/** The e-mails that confirm a contract: each says to keep it, and ends with the works' texts. */
export const CONFIRMS: ReadonlySet<Kind> = new Set(["order-received", "order-received-online", "delivery-quote-accepted"]);

/**
 * The order's pay link, while it can be paid online: a button that opens it,
 * and the line under it saying where they will pay. Both are left out when
 * Adminium has no pay link for the order (the works takes no payments
 * online, its proofs or delivery price are still open, or nothing is owed).
 */
const pay = (w: EmailWords): Block[] => [button("pay", w.payButton, "{{pay_url}}", { onlyWith: "pay_url" }), { block: "email.text", id: "pay-note", data: { paras: [w.payNote], onlyWith: "pay_url" } }];

/** The works' own way beside the pay button, while the order can be paid: collected, or delivered with its invoice. */
const ways = (w: EmailWords): Block[] => [
  { block: "email.text", id: "or-collect", data: { paras: [w.orCollect], onlyWith: "order.pay_collect" } },
  { block: "email.text", id: "or-invoice", data: { paras: [w.orInvoice], onlyWith: "order.pay_invoice" } },
  { block: "email.text", id: "or-driver", data: { paras: [w.orDriver], onlyWith: "order.pay_door" } },
];

/** The day an order is to be ready, and the day the works' own van brings it, for one that goes with it. */
const days = (w: EmailWords): Block[] => [facts("ready", [[w.readyBy, "{{order.ready_by}}"]]), facts("van-day", [[w.vanDay, "{{order.est_van_day}}"]], { onlyWith: "order.van_order" })];

/** An e-mail's own words on paying, for everyone but a customer who pays the driver, and theirs. */
const paying = (paras: string[], driver: string): Block[] => [
  { block: "email.text", id: "body", data: { paras, onlyWithout: "order.pays_driver" } },
  { block: "email.text", id: "body-driver", data: { paras: [driver], onlyWith: "order.pays_driver" } },
];

/** The review e-mails (plan 91). */
export const REVIEW_MAILS: ReadonlySet<Kind> = new Set(["review-request", "review-reminder"]);

/**
 * A review e-mail's asks: five stars, each opening the review page with it chosen (nothing is saved until the customer
 * sends it: mail scanners follow links), the write button, the "good and bad alike" line while the shop shows reviews,
 * and the way to say no: Adminium's stop link where it could make one, else the works' address (LEG-4).
 */
const reviewAsk = (w: EmailWords): Block[] => [
  { block: "email.social", id: "stars", data: { links: [1, 2, 3, 4, 5].map((n) => ({ label: `${"★".repeat(n)} ${w.stars[n - 1]!}`, url: `{{reviewLink}}&star=${String(n)}` })) } },
  text("hint", [w.starsHint]),
  button("write", w.reviewButton, "{{reviewLink}}"),
  { block: "email.text", id: "public", data: { paras: [w.reviewPublic], onlyWith: "practice.reviews_shown" } },
  { block: "email.social", id: "stop", data: { links: [{ label: w.reviewStop, url: "{{stopLink}}" }], onlyWith: "stopLink" } },
  { block: "email.text", id: "stop-note", data: { paras: [w.reviewStopNote], onlyWith: "stopLink" } },
  { block: "email.text", id: "no-stop", data: { paras: [w.reviewNoStop], onlyWithout: "stopLink" } },
];

/** The private-link lines under a button: whose link it is, and the link written out. */
const ownLink = (w: EmailWords, url: string): Block => text("own", [w.own, `${w.copy} ${url}`]);

function body(kind: OwnKind, w: AllWords, tag: Tag): Block[] {
  const own = w[kind];
  const head: Block[] = [
    { block: "email.legal", id: "eyebrow", data: { text: own.eyebrow } },
    { block: "email.heading", id: "heading", data: { text: own.heading } },
    // While the EU parts are on: this e-mail confirms the contract, so keep it (legal-kit's line).
    ...(CONFIRMS.has(kind) ? [legalIntro(tag)] : []),
  ];
  const paras = own.paras.length === 0 ? [] : [text("body", own.paras)];
  const follow = (label: string) => [button("follow", label, ORDER_URL), ownLink(w, ORDER_URL)];
  switch (kind) {
    case "order-received":
      return [...head, jobs(true), ...orderMoney(w), ...days(w), ...paying(own.paras, w.payDriver), ...follow(own.button!)];
    case "proof-ready":
      return [
        ...head,
        // Which proof, and so which job, this one is; then the order's proofs waiting, each by its job (a second job may have none yet).
        thisProof(w),
        proofs("sent"),
        button("open", own.button!, ORDER_URL),
        button("approve", w.approve, ORDER_URL),
        button("change", w.askChange, ORDER_URL),
        ...paras,
        ownLink(w, ORDER_URL),
      ];
    case "proof-approved":
      // The jobs approved so far, never one still waiting on its proof.
      return [...head, ...days(w), proofs("approved"), ...follow(own.button!)];
    case "proof-approved-online":
      // The same, and once the approval makes the order payable, the pay button and the works' own way beside it.
      return [...head, ...days(w), proofs("approved"), ...pay(w), ...ways(w), ...follow(own.button!)];
    case "order-received-online":
      return [
        ...head,
        jobs(true),
        ...orderMoney(w),
        ...days(w),
        { block: "email.text", id: "body", data: { paras: [own.paras[0]!], onlyWith: "order.collects" } },
        { block: "email.text", id: "body-delivered", data: { paras: [own.paras[1]!], onlyWith: "order.pays_invoice" } },
        { block: "email.text", id: "body-driver", data: { paras: [w.payDriverOnline], onlyWith: "order.pays_driver" } },
        ...follow(own.button!),
      ];
    case "delivery-quote-accepted":
      return [
        ...head,
        jobs(true),
        ...quotedMoney(w, "{{order.delivery_quote.money}}", "{{order.tax.money}}", "{{order.total.money}}"),
        ...pay(w),
        ...ways(w),
        ...follow(own.button!),
      ];
    case "order-ready":
      // What they pay when they collect while something is owed; what was paid once nothing is.
      return [
        ...head,
        jobs(false),
        facts("where", [[w.where, "{{practice.address}}"], [w.open, "{{practice.hours}}"]]),
        { block: "email.text", id: "body", data: { paras: own.paras, onlyWith: "order.owing" } },
        facts("paid-online", [[w.paid, w.paidOnline]], { onlyWith: "order.paid_all_online" }),
        facts("paid", [[w.paid, w.paidOn]], { onlyWith: "order.paid_by_hand" }),
        ...pay(w),
        ...follow(own.button!),
      ];
    case "order-dispatched":
      return [
        ...head,
        jobs(false),
        facts("carrier", [[w.sentWith, "{{order.carrier}}"]], { onlyWith: "order.carrier" }),
        facts("tracking", [[w.tracking, "{{order.tracking}}"]], { onlyWith: "order.tracking" }),
        facts(
          "courier",
          [
            [w.sentWith, w.ourCourier],
            [w.weight, "{{order.weight_kg.number}}\u00a0kg"],
          ],
          { onlyWithout: "order.tracking" },
        ),
        ...paying(own.paras, w.payDriver),
        // Delivered with its invoice, and payable online until it is paid.
        ...pay(w),
        ...follow(own.button!),
      ];
    case "order-new-number":
      return [
        ...head,
        facts("carrier", [[w.sentWith, "{{order.carrier}}"]], { onlyWith: "order.carrier" }),
        facts("tracking", [[w.tracking, "{{order.tracking}}"]]),
        ...paras,
        ...follow(own.button!),
      ];
    case "quote-saved":
      return [
        ...head,
        facts("saved", [[w.saved, "{{quote.created_at.date}}"]]),
        QUOTE_LINES,
        ...moneyOf("quote", w),
        ...paras,
        button("open", own.button!, QUOTE_URL),
        ownLink(w, QUOTE_URL),
      ];
    case "sample-pack-sent":
      return [...head, ...paras, facts("posted", [[w.posted, "{{sample.posted_at.date}}"]])];
    case "delivery-quote":
      return [
        ...head,
        text("body", [own.paras[0]!]),
        jobs(true),
        ...quotedMoney(w, "{{order.delivery_quote.money}}", "{{order.quote_tax.money}}", "{{order.quote_total.money}}"),
        button("follow", own.button!, ORDER_URL),
        text("own", [own.paras[1]!, w.own, `${w.copy} ${ORDER_URL}`]),
      ];
    case "change-asked":
      return [
        ...head,
        // The proof the change is asked of; then the order's proofs with a change asked, each by its job, in the customer's words.
        thisProof(w),
        proofs("change_asked", "“{{row.change_note|}}”"),
        facts("ready", [[w.readyMoves, "{{order.ready_by}}"]]),
        button("works", w.openWorks, "{{staff_url}}", { onlyWith: "staff_url" }),
      ];
    case "review-request":
    case "review-reminder":
      return [...head, ...paras, ...reviewAsk(w)];
    case "warnings-accepted":
      return [...head, ...paras, jobs(false), facts("ready", [[w.readyBy, "{{order.ready_by}}"]]), button("works", w.openWorks, "{{staff_url}}", { onlyWith: "staff_url" })];
  }
}

/** The body, and below an e-mail that confirms a contract, the legal texts of the version the order was placed under. */
function blocksOf(kind: OwnKind, w: AllWords, tag: Tag): Block[] {
  return CONFIRMS.has(kind) ? [...body(kind, w, tag), ...legalParts(tag)] : body(kind, w, tag);
}

/** The works' name and where to find it, then why this e-mail came. */
function footer(kind: OwnKind, w: AllWords): string {
  const why = TO_WORKS.has(kind) ? w.footWorks : kind === "quote-saved" ? w.footQuote : kind === "sample-pack-sent" ? w.footSample : REVIEW_MAILS.has(kind) ? w.footReview : w.footOrder;
  return `${WHERE}\n${why}`;
}

/**
 * The works' name and where to find it, at the foot of every e-mail: the business as Adminium keeps it for this install
 * (the owner's in Studio, else the works' settings), and the works' opening hours.
 */
const WHERE = "{{appName}} · {{legal.business.address|}}\n{{legal.business.phone|}} · {{legal.business.email|}}\n{{practice.hours}}";

function layout(kind: OwnKind, w: AllWords, tag: Tag) {
  const own = w[kind];
  return { subject: own.subject, preheader: own.preheader, blocks: blocksOf(kind, w, tag), footer: footer(kind, w) };
}

/** "Cancel a contract"'s receipt: legal-kit's template, with the works' name and where to find it at its foot. */
const receiptOf = (): ReceiptTemplate => receipt(Object.fromEntries(Object.keys(VAT_EMAIL_WORDS).map((tag) => [tag, WHERE])) as Record<Tag, string>);

/** Every e-mail's words in one language: the e-mails' own and the VAT rows' (`emails-legal.ts`). */
export type AllWords = EmailWords & VatEmailWords;

/** Every language's words: English here, the others in `emails-i18n.ts`, and the VAT rows' in `emails-legal.ts`. */
export function emailWords(): Record<Tag, AllWords> {
  const own: Record<Tag, EmailWords> = { "en-US": EMAIL_EN, ...EMAIL_TRANSLATIONS };
  return Object.fromEntries(Object.entries(own).map(([tag, w]) => [tag, { ...w, ...VAT_EMAIL_WORDS[tag as Tag] }])) as Record<Tag, AllWords>;
}

/** Every variable a template reads, `row.*` inside its lists included, and those with a backup (`{{x|}}`) marked. */
export function variablesOf(template: unknown): { name: string; backup: boolean }[] {
  const text = JSON.stringify(template);
  return [...text.matchAll(/\{\{([A-Za-z_.]+)(\|[^}]*)?\}\}/g)].map((m) => ({ name: m[1]!, backup: m[2] !== undefined }));
}

/** The links Adminium makes for a mail as it sends it (plan 91): `{{reviewLink}}` and `{{stopLink}}`. */
export const ENGINE_LINKS: ReadonlySet<string> = new Set(["reviewLink", "stopLink"]);

/** The variables each template reads, for the template editor's list: a block shown only with a value reads it too (`showWhen`). */
function varsOf(kind: OwnKind): string[] {
  const template = layout(kind, emailWords()["en-US"], "en-US");
  const found = new Set(variablesOf(template).map((v) => v.name));
  for (const [, name] of JSON.stringify(template).matchAll(/"showWhen":\{"var":"([A-Za-z_.]+)"\}/g)) found.add(name!);
  // The review link and the stop link are Adminium's own, made at the send: never a variable to list.
  return [...found].filter((name) => !name.startsWith("row.") && !ENGINE_LINKS.has(name)).sort();
}

/** One kind's template in one language, as the manifest carries it. */
export function templateOf(kind: Kind, tag: Tag) {
  if (kind === "withdrawal-receipt") return receiptOf().locales[tag]!;
  return layout(kind, emailWords()[tag], tag);
}

/**
 * The manifest's `emailTemplates`: one per kind, in every language the words are in. The e-mails that confirm a
 * contract must keep their legal blocks (`mustCarry`): an owner's edited copy that drops one gets the works' own back.
 */
export function emailTemplates(kinds: readonly Kind[]): unknown[] {
  const words = emailWords();
  return kinds.map((kind) => {
    if (kind === "withdrawal-receipt") return receiptOf();
    return {
      key: `printing-${kind}`,
      name: Object.fromEntries(Object.entries(words).map(([tag, w]) => [tag, w[kind].name])),
      vars: varsOf(kind),
      ...(CONFIRMS.has(kind) ? { mustCarry: MUST_CARRY } : {}),
      locales: Object.fromEntries(Object.entries(words).map(([tag, w]) => [tag, layout(kind, w, tag as Tag)])),
    };
  });
}
