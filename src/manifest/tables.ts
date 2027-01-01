/**
 * The works' tables, as the manifest asks Adminium to make them.
 *
 * Three groups:
 *
 *   - **the rate card**, which anybody may read (it is a price list) and only
 *     the owner edits: `settings` (the works and the card's single figures:
 *     setup, tax, express, the printed proof, the working days a job takes),
 *     `materials`, `sizes`, `finishes`, `breaks`, `packaging`,
 *     `delivery_bands`; with the catalogue, `products`, the `options` each
 *     product offers (its materials, sizes, sides and finishes, and the
 *     Customiser's priced features) and the `option_rules` that say which
 *     finish is not offered on what;
 *   - **orders**: `customers`, `orders` (one basket, one delivery, one tax),
 *     their `jobs` (one a configured line), the features a job pays for, the
 *     customer's `artwork` and the works' `proofs`; `saved_quotes` and their
 *     `quote_lines`; `sample_requests`;
 *   - **the works**: `machines`, `closures`, and the outbox, `messages`.
 *
 * Every figure a customer or the works reads is decided here, by Adminium,
 * never by a page:
 *
 *   - a job's options are rows of its own product's (`linkable.same`), and a
 *     lamination only on a coated stock, a spot UV only on a lamination;
 *   - an order's number runs without gaps, `MP-4127` and on, a saved quote's
 *     its own, `MQ-2042` and on, each from the settings' first number and
 *     prefix;
 *   - a job's ready-by is so many working days after the order came in
 *     (`addWorkingDays`: the works' days and its two o'clock cut-off are
 *     settings, its closures a table): the standard days or the express
 *     days, the printed proof's post days, a working day for each change
 *     asked; counted again from the moment a change is asked or its proof
 *     approved;
 *   - an order's delivery is one band on the basket's weight, collection
 *     costs nothing, and over the top band the works quotes it by hand; its
 *     tax is the settings' rate on the goods and the delivery;
 *   - a job naming a design in the Customiser has the design checked inside
 *     the save (`check`) and snapshotted when the order is made (the `design`
 *     posting); nothing is printed before its proof is approved.
 *
 *   - a job's price and weight (and a saved quote's line's) are worked out
 *     from the rate card in the line itself (`pricing()`): sheets, the
 *     break, every finish by its basis, packing, the printed proof, express,
 *     never more than the next break; an order's goods add them up, and it
 *     goes in a tube only when all its large format rolls.
 *
 * Stock is the works' sheets and rolls, kept by Inventory. Sheets spoiled
 * on a run are a row each (`spoils`), added up on the job, and Inventory is
 * told of them when it keeps the stock.
 */
import { EU_COUNTRIES, euOnFormula } from "@adminiumjs/legal-kit";
import { withdrawalsTable } from "@adminiumjs/legal-kit/manifest";

import { l, type Labels } from "./labels.ts";
import { KIND_NAMES } from "./outbox.ts";
import { DESIGN_POSTING, CUSTOMISER, HOLIDAYS } from "./postings.ts";
import { HOW, STAGES as VAN } from "../van.ts";
import { CUTOFF, VAN_DAYS, WORKING_DAYS } from "./settings.ts";
import { DELIVERY_STATES, HEARD, VAN_ADDRESS, VAN_ON_JOBS, VAN_ON_ORDERS, VAN_RECEIPT } from "./van.ts";

type Tone = "pos" | "warn" | "danger" | "info" | "neutral" | "accent";

export interface Column {
  ref: string;
  type: "int" | "text" | "decimal" | "money" | "bool" | "enum" | "date" | "timestamptz" | "fk" | "json";
  role?: "pk" | "created_at";
  semantic?: "name" | "email" | "image" | "money";
  nullable?: true;
  enum?: string[];
  references?: string;
  default?: string | number | boolean;
  maxLength?: number;
  unique?: true;
  index?: true;
  scale?: number | "currency";
  /** A figure the app works with, left out of Adminium's pages until somebody asks for it. */
  hidden?: true;
  rules?: Record<string, unknown>;
  label?: Labels | Record<string, string>;
}

export interface Table {
  ref: string;
  label: Labels | Record<string, string>;
  labelPlural: Labels | Record<string, string>;
  keyField?: string;
  unique?: string[][];
  states?: Record<string, unknown>;
  postings?: Record<string, unknown>[];
  check?: Record<string, unknown>;
  keep?: { law: "tax" | "health" | "contract" | "safety" };
  /** Plan 91: what a review of a row is about, kept by an add-on (Forms & surveys). */
  review?: Record<string, unknown>;
  columns: Column[];
}

/**
 * Whether an order is asked for a review (`orders.review_ask`, plan 91): every condition, nested, since a formula has no
 * "not". Written after the update (`review_ask_from`), a customer's, with a job to ask about (`line_id`), the box at
 * checkout left unticked, handed over (collected or dispatched), and made through the shop or by staff who told the
 * buyer (`told_reviews`). 1 once handed over only, so the review word's `when` reads it alone.
 */
const REVIEW_ASK = {
  if: [
    { isNull: "review_ask_from" },
    0,
    {
      if: [
        { isNull: "customer_id" },
        0,
        {
          if: [
            { isNull: "line_id" },
            0,
            {
              if: [
                { eq: ["no_review_request", true] },
                0,
                // Handed over: what the review e-mails hear, and what the review word's `when` reads (one path, so it is here).
                {
                  if: [
                    {
                      and: [
                        { or: [{ eq: ["status", "collected"] }, { eq: ["status", "dispatched"] }] },
                        { or: [{ eq: ["channel", "online"] }, { eq: ["told_reviews", true] }] },
                        // One the works' own van brings, once it was delivered.
                        { or: [{ isNull: "van_tells" }, { eq: ["delivery_stage", VAN.delivered] }] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

/** The record of a sale and its money, kept for the tax years whoever asks to be forgotten. */
const KEPT_FOR_TAX = { law: "tax" } as const;

// ── column makers ───────────────────────────────────────────────────────────

const id: Column = { ref: "id", type: "int", role: "pk" };
const opt = { nullable: true } as const;

function text(ref: string, maxLength: number, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "text", maxLength, label: l(label), ...more };
}
function int(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "int", label: l(label), ...more };
}
function bool(ref: string, label: string, value: boolean): Column {
  return { ref, type: "bool", default: value, label: l(label) };
}
function fk(ref: string, references: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "fk", references, label: l(label), ...more };
}
function date(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "date", label: l(label), ...more };
}
function at(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "timestamptz", label: l(label), ...more };
}
function num(ref: string, scale: number, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "decimal", scale, label: l(label), ...more };
}
/** A price somebody types: the works', in the connection's currency. */
function price(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "decimal", scale: "currency", label: l(label), ...more };
}
/** Money Adminium works out: empty until it has what it needs. */
function money(ref: string, label: string, rules: Record<string, unknown>): Column {
  return { ref, type: "decimal", scale: "currency", nullable: true, label: l(label), rules };
}
/** A whole number or decimal Adminium works out. */
function figure(ref: string, type: "int" | "decimal", label: string, rules: Record<string, unknown>, scale?: number): Column {
  return { ref, type, nullable: true, label: l(label), rules, ...(scale === undefined ? {} : { scale }) };
}
/** An enum, each value labelled, with tones where a list shows it as a chip. */
function choice(
  ref: string,
  label: string,
  values: Record<string, string>,
  more: Partial<Column> & { tones?: Record<string, Tone> } = {},
): Column {
  const { tones, rules, ...rest } = more;
  return {
    ref,
    type: "enum",
    enum: Object.keys(values),
    label: l(label),
    ...rest,
    rules: {
      ...rules,
      enumLabels: {
        labels: Object.fromEntries(Object.entries(values).map(([value, word]) => [value, l(word)])),
        ...(tones === undefined ? {} : { tones }),
      },
    },
  };
}
/** A row of the Customiser's, by its key. No database link: the add-on keeps its own tables. */
function link(ref: string, table: string, label: string, rules: Record<string, unknown> = {}): Column {
  return { ref, type: "int", nullable: true, label: l(label), rules: { addOnLink: { addOn: CUSTOMISER, table }, ...rules } };
}
/** A picture somebody uploads for the row, shown on the customer side where an entry says so. */
function picture(ref: string, label: string): Column {
  return { ref, type: "text", maxLength: 64, nullable: true, semantic: "image", label: l(label), rules: { file: { accept: ["png", "jpeg", "webp"], maxBytes: 5242880 } } };
}
const stamp = (set: unknown, on: unknown) => ({ stamp: { set, on } });
/** A stamp that never moves its date earlier: the later of what the row holds and what it works out. */
const notEarlier = (rule: { stamp: Record<string, unknown> }) => ({ stamp: { ...rule.stamp, notEarlier: true } });
const onCreate = "create";
const onState = (column: string, ...values: string[]) => ({ column, values });
const setting = (column: string) => ({ table: "settings", column });
/**
 * The day after a date: the van drives after the day a job is ready, never on it. Counted as a working day of a week of
 * seven: working-day stamps are worked out in turn, each from the one before it, and after every other stamp.
 */
const dayAfter = (from: string) => ({ addWorkingDays: { from, days: 1, weekdays: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] } });
/** The van's first day from a date on: one of its own days, the works' closures left out. */
const vanDays = (from: string, cutoff?: string) => ({ addWorkingDays: { from, days: 0, weekdays: VAN_DAYS, ...(cutoff === undefined ? {} : { cutoff }), closures: { table: "closures", from: "from_date", to: "to_date", active: "active" } } });
const fromSetting = (column: string) => ({ default: { from: setting(column) } });

// ── the words the tables share ──────────────────────────────────────────────

/** The eight languages an order or a request may be written in, by their own names. */
export const LANGUAGES: Record<string, string> = {
  "en-US": "English",
  "de-DE": "Deutsch",
  "fr-FR": "Français",
  "da-DK": "Dansk",
  "cs-CZ": "Čeština",
  "ar-EG": "العربية",
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
};

/** A language column: the emails read their language from it. */
function language(ref: string): Column {
  return {
    ref,
    type: "text",
    maxLength: 16,
    nullable: true,
    label: l("Language"),
    rules: { options: { values: Object.entries(LANGUAGES).map(([value, label]) => ({ value, label })) } },
  };
}

/** A product's family, as the products page groups and tints it. */
export const FAMILIES: Record<string, string> = {
  card: "Cards",
  paper: "Paper",
  mail: "Envelopes",
  sticker: "Stickers",
  image: "Posters and prints",
  banner: "Banners",
};

/** How a product is printed: on press sheets in breaks, or by the square metre from a roll. */
export const PRODUCT_KINDS: Record<string, string> = { sheet: "Sheet work", large: "Large format" };

/** A stock's kind: SRA3 press sheets, or a roll for large format. */
export const MATERIAL_KINDS: Record<string, string> = { sheet: "Sheet", roll: "Roll" };

/** The groups of finishes: a job takes at most one of each. */
export const FINISH_GROUPS: Record<string, string> = {
  lamination: "Lamination",
  spot_uv: "Spot UV",
  corners: "Round corners",
  edges: "Banner edges",
  canvas: "Canvas finish",
};

/** How a finish is charged. */
export const FINISH_BASES: Record<string, string> = {
  sheet: "A press sheet",
  per_250: "Every 250 pieces",
  metre: "A metre of edge",
  piece: "A piece",
  m2: "A square metre",
  none: "No charge",
};

/**
 * The kinds of a product's own options. A material, a size, the sides and a
 * finish of each group are the configurator's choices; a feature is one of the
 * Customiser's priced features (printing the back of a ready-made design),
 * named by its code.
 */
export const OPTION_KINDS: Record<string, string> = {
  material: "Material",
  size: "Size",
  sides: "Sides",
  lamination: "Lamination",
  spot_uv: "Spot UV",
  corners: "Round corners",
  edges: "Banner edges",
  canvas: "Canvas finish",
  feature: "Customising feature",
};

/** What makes a finish not offered: the rule's test, read with the finish's group. */
export const RULE_TESTS: Record<string, string> = {
  uncoated: "On an uncoated stock",
  roll: "On a roll",
  no_lamination: "Without a lamination",
  over_gsm: "On a stock heavier than",
};

/** How a packaging is charged. */
export const PACKAGING_BASES: Record<string, string> = { included: "Included", unit: "A piece", per_500: "Every 500 pieces" };

/** The two looks of a lamination, at the same price. */
export const LOOKS: Record<string, string> = { gloss: "Gloss", matt: "Matt" };

/** How an order reaches its customer. */
export const DELIVERY_METHODS: Record<string, string> = { deliver: "Delivery", collect: "Collection from the works" };

/** What the driver of the works' own van takes at the door, for an order whose customer chose to pay there. */
export const DRIVER_TAKES: Record<string, string> = { none: "No money", cash: "Cash", cash_card: "Cash or card" };

/** Where a job is on the works' floor. */
export const STAGES = ["prepress", "printing", "finishing", "ready", "collected", "dispatched", "cancelled"] as const;
const STAGE_LABELS: Record<(typeof STAGES)[number], string> = {
  prepress: "Prepress",
  printing: "Printing",
  finishing: "Finishing",
  ready: "Ready",
  collected: "Collected",
  dispatched: "Dispatched",
  cancelled: "Cancelled",
};

const ORDER_STATUSES: Record<string, string> = {
  placed: "Placed",
  ready: "Ready",
  collected: "Collected",
  dispatched: "Dispatched",
  cancelled: "Cancelled",
};

/** A proof's answer. A proof sent again supersedes the one before it. */
export const PROOF_STATES = ["sent", "approved", "change_asked", "superseded"] as const;
const PROOF_STATE_LABELS: Record<(typeof PROOF_STATES)[number], string> = {
  sent: "Waiting",
  approved: "Approved",
  change_asked: "Change asked",
  superseded: "Sent again",
};

/** Where a delivery the works prices by hand stands. */
const DELIVERY_QUOTE_STATES: Record<string, string> = { to_quote: "To quote", sent: "Quote sent", accepted: "Accepted" };
/** A change the delivery quote takes only while the customer has never accepted it (`delivery_quote_accepted_at` is its stamp). */
const UNTIL_ACCEPTED = { while: { column: "delivery_quote_accepted_at", isNull: true } };

/**
 * How an order was paid: online through the payment service the works
 * connected, at the counter by card on the works' own terminal or in cash,
 * or by the invoice sent with a delivery (a bank transfer, a cheque). The
 * ways by hand are Adminium's own words for a payment recorded by a person.
 */
export const PAYMENT_METHODS: Record<string, string> = {
  online: "Online",
  card: "Card on the terminal",
  cash: "Cash",
  "bank-transfer": "Bank transfer",
  cheque: "Cheque",
  other: "Other",
};

// ── formulas ────────────────────────────────────────────────────────────────

const yes = (column: string) => ({ eq: [column, true] });
/** The working days a job's own work takes: express or standard. */
const WORK_DAYS = { if: [yes("express"), { coalesce: ["express_days", 1] }, { coalesce: ["standard_days", 3] }] };
/**
 * The days a job waits on its proof, until it is approved: the post days when
 * the proof goes by post (the customer ordered it, or the works posts one),
 * and a working day for each change asked. Once approved, the work is counted
 * from the approval; the day the customer was told stands (`notEarlier`).
 */
const PROOF_WAIT_DAYS = {
  if: [
    { eq: ["proof_state", "approved"] },
    0,
    {
      add: [
        { if: [{ or: [yes("proof_by_post"), { gt: ["posted_proofs", 0] }] }, { coalesce: ["proof_post_days", 2] }, 0] },
        { mul: [{ coalesce: ["changes", 0] }, { coalesce: ["change_days", 1] }] },
      ],
    },
  ],
};
/**
 * Whether the customer asked a change of a proof: it was answered, and not
 * with a yes. Still 1 once the next proof sends it again, and once an erase
 * empties the words they asked in: the answer's time is kept.
 */
const CHANGE_ASKED = {
  // Unanswered, it counts only while a change is asked of it (one brought in without its answer's time); answered, unless with a yes.
  if: [{ isNull: "answered_at" }, { if: [{ eq: ["state", "change_asked"] }, 1, 0] }, { if: [{ eq: ["state", "approved"] }, 0, 1] }],
};
/** Whether a job is still on the works' floor. */
const ON_FLOOR = { if: [{ or: [{ eq: ["stage", "prepress"] }, { eq: ["stage", "printing"] }, { eq: ["stage", "finishing"] }] }, 1, 0] };
/** When a job is dated: as it comes in, as its proof is approved, and as the days it takes change. */
const DATED = ["create", { column: "proof_state", values: ["approved"] }, { columns: ["turnaround_days"] }];
/** Whether a job may go to press: only once its latest proof is approved. */
const PROOF_OK = { if: [{ eq: ["proof_state", "approved"] }, 1, 0] };

/**
 * Brought by the works' own van: a delivery at home whose postcode is in one of the van's areas. An order collected
 * after all, or going abroad, is never the van's, whatever area it still names.
 */
const BY_VAN = { if: [{ isNull: "van_area_id" }, 0, { if: [{ and: [{ eq: ["delivery_method", "deliver"] }, { isNull: "delivery_country_id" }] }, 1, 0] }] };
const WITH_VAN = { eq: ["by_van", 1] };
/**
 * An order's delivery: nothing to collect; the van's own price, whatever the order weighs; the works' quote once the
 * customer accepts it; else the price of the country it goes to, when the owner listed one; else the band's price. Over
 * every band it is still quoted by hand.
 */
const DELIVERY = {
  if: [
    { eq: ["delivery_method", "collect"] },
    0,
    {
      if: [
        WITH_VAN,
        { coalesce: ["van_price", 0] },
        { if: [{ eq: ["delivery_quote_state", "accepted"] }, { coalesce: ["delivery_quote", 0] }, { coalesce: ["country_price", { coalesce: ["band_price", 0] }] }] },
      ],
    },
  ],
};
/** Delivered to a country the owner listed: the carrier needs the customer's phone number. */
const GOES_ABROAD = { if: [{ isNull: "delivery_country_id" }, 0, { if: [{ eq: ["delivery_method", "deliver"] }, 1, 0] }] };
/** A saved quote's delivery: nothing to collect, else the band's price. */
const QUOTE_DELIVERY = { if: [{ eq: ["delivery_method", "collect"] }, 0, { coalesce: ["band_price", 0] }] };
/** Delivered, and over every band: the works prices the delivery by hand. */
const DELIVERY_TO_QUOTE = { if: [{ and: [{ eq: ["delivery_method", "deliver"] }, { isNull: "delivery_band_id" }] }, 1, 0] };
/** The same of an order: the van's price holds at any weight, so there is nothing to price by hand. */
const ORDER_TO_QUOTE = { if: [WITH_VAN, 0, DELIVERY_TO_QUOTE] };
/** The delivery as priced: empty (a sum over nothing) while it is still to quote. */
const DELIVERY_PRICED = { if: [{ eq: ["delivery_to_quote", 1] }, { div: [0, 0] }, "delivery"] };
/** An order with the works' delivery quote on it, before the customer accepts it: its tax and total. */
const QUOTED_SUBTOTAL = { add: ["goods_total", "delivery_quote"] };
/**
 * What is still to pay on an order: its total, less every payment taken for
 * it; never below nothing. Money given back is not owed again: a refund is
 * the works' own call (flyers trimmed short), and the order stays settled.
 */
const DUE = { max: [0, { sub: [{ coalesce: ["total", 0] }, { coalesce: ["paid_in", 0] }] }] };
/** The same, empty once nothing is owed: what an e-mail prints only while something is. */
const OWING = { if: [{ gt: ["due", 0] }, "due", { div: [0, 0] }] };
/** A delivery the works prices by hand that the customer has not accepted yet: the order's total leaves it out until then. */
const QUOTE_OPEN = { if: [{ eq: ["delivery_quote_state", "accepted"] }, 0, { coalesce: ["delivery_to_quote", 0] }] };
/**
 * Whether the customer may pay now: every job's proof approved (a cancelled
 * job left out) and no delivery price still to agree, so the total is the
 * one they will pay. Whether anything is left to pay is the balance's to say.
 */
const INVOICE_READY = { if: [{ and: [{ neq: ["status", "cancelled"] }, { gt: ["item_count", 0] }, { eq: ["quote_open", 0] }, { gte: [{ coalesce: ["priced_lines", 0] }, "item_count"] }] }, 1, 0] };
const PAY_OPEN = { if: [{ and: [{ gt: ["item_count", 0] }, { gte: [{ coalesce: ["proofs_approved", 0] }, "item_count"] }, { eq: ["quote_open", 0] }] }, 1, 0] };

/**
 * What the e-mails say of paying, each a mark that is empty unless it holds
 * (a block is sent only while its mark is filled): the order is collected
 * from the works; it may be paid now and is collected, or delivered; nothing
 * is owed and all of it came online, or some came by hand.
 */
const NONE = { div: [0, 0] };
const mark = (when: unknown) => ({ if: [when, 1, NONE] });
const COLLECTS = mark({ eq: ["delivery_method", "collect"] });
const PAYABLE_NOW = [{ eq: ["pay_open", 1] }, { gt: [{ coalesce: ["due", 0] }, 0] }];
/**
 * What the order's amounts are in, kept when the works changes its currency: what it was paid in, else what it was
 * placed in. One still to be paid names none, so its page, its e-mails and the payment page all ask for the works'
 * currency of today; so does an unpaid order from before these columns.
 */
const ITS_CURRENCY = {
  // (Joined of nothing, a text is empty: a formula has no empty text of its own.)
  if: [{ isNull: "paid_currency" }, { if: [{ and: PAYABLE_NOW }, { join: ["paid_currency", "paid_currency"] }, "placed_currency"] }, "paid_currency"],
};
/** The country a parcel goes to as its invoice prints it: by its name, else by its code (one listed before it had a name). */
const ABROAD_LABEL = { if: [{ isNull: "abroad_name" }, { join: ["abroad_code", " "] }, "abroad_name"] };
const PAY_COLLECT = mark({ and: [{ eq: ["delivery_method", "collect"] }, ...PAYABLE_NOW] });
/** Its customer pays the driver at the door: they said so at the checkout (or staff did for them), and the works lets its driver take money. */
const PAYS_DRIVER = [WITH_VAN, { eq: ["pay_driver", true] }, { or: [{ eq: ["driver_takes", "cash"] }, { eq: ["driver_takes", "cash_card"] }] }];
const PAY_INVOICE = mark({ and: [{ eq: ["delivery_method", "deliver"] }, { isNull: "pays_driver" }, ...PAYABLE_NOW] });
const PAY_DRIVER = mark({ and: [{ eq: ["pays_driver", 1] }, ...PAYABLE_NOW] });
const SETTLED = [{ lte: [{ coalesce: ["due", 0] }, 0] }, { gt: [{ coalesce: ["paid_in", 0] }, 0] }];
const PAID_ONLINE_ALL = mark({ and: [...SETTLED, { gte: [{ coalesce: ["paid_online", 0] }, { coalesce: ["paid", 0] }] }] });
const PAID_BY_HAND = mark({ and: [...SETTLED, { lt: [{ coalesce: ["paid_online", 0] }, { coalesce: ["paid", 0] }] }] });

// ── our own van ─────────────────────────────────────────────────────────────

const stageIs = (...stages: number[]) => (stages.length === 1 ? { eq: ["delivery_stage", stages[0]!] } : { or: stages.map((stage) => ({ eq: ["delivery_stage", stage] })) });
/** The ends a customer's page tells apart: 1 for the first. One that was delivered in any other word came in part ("3/6"). */
export const DELIVERY_HOWS = ["door", "neighbour", "left", "counter", "nobody_there"] as const;
const IN_PART = { if: [stageIs(VAN.delivered), { if: [{ isNull: "delivery_note" }, NONE, HOW.part] }, NONE] };
const DELIVERY_HOW = DELIVERY_HOWS.reduceRight<unknown>((rest, how, i) => ({ if: [{ eq: ["delivery_note", how] }, i + 1, rest] }), IN_PART);
/** Its stop was made and stands (one that was taken out says 0): Deliveries writes to the customer. */
const VAN_TELLS = { if: [WITH_VAN, { if: [{ isNull: VAN_RECEIPT }, NONE, { if: [stageIs(VAN.stopped), NONE, 1] }] }, NONE] };
/** Until it has left; and one with the van, while the driver is not at its door: before, and after a failed try. */
const ADDRESS_OPEN = {
  if: [
    { or: [{ eq: ["status", "cancelled"] }, { eq: ["status", "collected"] }] },
    0,
    {
      if: [
        { eq: ["status", "dispatched"] },
        { if: [{ and: [WITH_VAN, stageIs(VAN.waiting, VAN.onVan, VAN.failed)] }, 1, 0] },
        { if: [{ and: [{ eq: ["status", "ready"] }, WITH_VAN, stageIs(VAN.onWay, VAN.delivered)] }, 0, 1] },
      ],
    },
  ],
};
/** A part of an order's address: changed only while `address_open` says so, by any writer. */
const whileOpen = { changes: [{ while: { column: "address_open", in: [1] } }] };
/**
 * What the driver is to collect at the door: what is still owed, of an order whose customer pays the driver, from when
 * it is ready; 0 for every other (one paid online already, one paid by the invoice, one collected). Never empty: the
 * rule that tells the driver writes it into an amount, and a database takes no empty text for one.
 */
const DRIVER_DUE = { if: [{ and: [{ eq: ["pays_driver", 1] }, { or: [{ eq: ["status", "ready"] }, { eq: ["status", "dispatched"] }] }, { gt: [{ coalesce: ["due", 0] }, 0] }] }, "due", 0] };
/**
 * The same in hundredths, and counted from the payments themselves: what a payment changes is told only of a figure
 * that reads a total of its own row.
 */
const OWED = { sub: [{ coalesce: ["total", 0] }, { coalesce: ["paid_in", 0] }] };
const DRIVER_MARK = { if: [{ and: [{ eq: ["pays_driver", 1] }, { or: [{ eq: ["status", "ready"] }, { eq: ["status", "dispatched"] }] }, { gt: [OWED, 0] }] }, { round: [{ mul: [OWED, 100] }, 0] }, 0] };
/** Handed over with money to collect, and the works has not counted what the driver brought: 1 until it has. */
const DRIVER_BRINGS = { if: [{ and: [{ eq: ["pays_driver", 1] }, stageIs(VAN.delivered), { isNull: "driver_counted_at" }, { gt: [{ coalesce: ["driver_amount", 0] }, 0] }, { gt: [{ coalesce: ["due", 0] }, 0] }] }, 1, 0] };

/** The lines' prices added up, while every line has one; empty while one has none. */
const GOODS = { if: [{ lt: [{ coalesce: ["priced_lines", 0] }, { coalesce: ["item_count", 0] }] }, { div: [0, 0] }, { coalesce: ["goods_sum", 0] }] };
const SUBTOTAL = { add: ["goods_total", { coalesce: ["delivery", 0] }] };
/** Whether the order's prices include VAT: as the settings said when it was made (`vat_in_prices`). */
const INCLUDED = { eq: ["vat_in_prices", 1] };
/** Its delivery is over every band, for the works to price by hand. */
const TO_QUOTE = { eq: ["delivery_to_quote", 1] };
/**
 * The tax on an amount, rounded to the penny: with prices that include VAT, the VAT inside it (amount × rate ÷ (100 +
 * rate)); otherwise the settings' rate added on top (amount × rate ÷ 100), as every order before 0.2.8 was priced.
 */
const taxOn = (amount: unknown) => ({
  round: [{ if: [INCLUDED, { div: [{ mul: [amount, { coalesce: ["tax_rate", 0] }] }, { add: [100, { coalesce: ["tax_rate", 0] }] }] }, { div: [{ mul: [amount, { coalesce: ["tax_rate", 0] }] }, 100] }] }, 2],
});
/** What the customer pays for an amount: the amount itself where it includes VAT, the amount and its tax otherwise. */
const totalOf = (amount: unknown, tax: unknown) => ({ if: [INCLUDED, amount, { add: [amount, { coalesce: [tax, 0] }] }] });
/** Tax on the goods and the delivery, at the settings' rate, rounded to the penny. */
const TAX = taxOn("subtotal");
const TOTAL = totalOf("subtotal", "tax");
/** An order's delivery without the VAT inside it: what its jobs leave of the amount before tax. */
const DELIVERY_NET = { if: [INCLUDED, { if: [{ gt: [{ coalesce: ["delivery", 0] }, 0] }, { sub: ["net_subtotal", { coalesce: ["goods_net", 0] }] }, 0] }, { coalesce: ["delivery", 0] }] };
const INVOICE_TAX = { sub: ["total", { add: [{ coalesce: ["goods_net", 0] }, { coalesce: ["delivery_net", 0] }] }] };
/** A job's price without the VAT inside it, as its order was priced. */
const NET_PRICE = { if: [{ eq: ["order_vat", 1] }, { sub: ["price", { round: [{ div: [{ mul: ["price", { coalesce: ["order_tax_rate", 0] }] }, { add: [100, { coalesce: ["order_tax_rate", 0] }] }] }, 2] }] }, "price"] };
/** An order with the works' delivery quote on it: its tax, as the order's own. */
const QUOTED_TAX = taxOn(QUOTED_SUBTOTAL);

// ── a job's configuration, shared by a job and a saved quote's line ─────────

/** An option of the line's own product, of one kind. */
function option(ref: string, kind: string, label: string, same: Record<string, unknown>[] = [], more: Record<string, unknown> = {}): Column {
  return fk(ref, "options", label, {
    ...opt,
    rules: { linkable: { where: [{ column: "kind", eq: kind }, { column: "active", eq: true }], same: [{ column: "product_id", as: "product_id" }, ...same] }, ...more },
  });
}
/** Asked for while the line's product is printed one way: a sheet job's preset size, a large-format job's own width and height. */
const neededFor = (kind: "sheet" | "large") => ({ requiredWhen: { column: "product_kind", in: [kind] } });
const always = (via: string, from: string) => ({ copy: { via, from, mode: "always" } });

/**
 * What the customer chose: the product, how many, and its options, each a row
 * of that product's own. A lamination names a coated surface and goes only on
 * a stock whose option says it is coated; a spot UV goes only on a lamination.
 * A sheet job names its preset size and a large-format job gives its own
 * width and height: a line without them has nothing to be priced by, so it is
 * refused rather than taken at a price that leaves the run out.
 *
 * The line's price and weight follow, worked out from the rate card (`pricing()`).
 */
function configuration(features: boolean): Column[] {
  return [
    fk("product_id", "products", "Product", { rules: { linkable: { where: [{ column: "published", eq: true }] } } }),
    text("product_name", 80, "Product name", { ...opt, rules: always("product_id", "name") }),
    choice("product_kind", "Printed as", PRODUCT_KINDS, { ...opt, rules: always("product_id", "kind") }),
    int("qty", "Quantity", { default: 1, rules: { validation: { min: 1, max: 100000 } } }),
    option("material_option_id", "material", "Material"),
    fk("material_id", "materials", "Stock", { ...opt, rules: always("material_option_id", "material_id") }),
    option("size_option_id", "size", "Size", [], neededFor("sheet")),
    fk("size_id", "sizes", "Preset size", { ...opt, rules: always("size_option_id", "size_id") }),
    // A large-format job's own size; a sheet job's is its preset's.
    int("width_mm", "Width (mm)", { ...opt, rules: { validation: { min: 50, max: 5000 }, ...neededFor("large") } }),
    int("height_mm", "Height (mm)", { ...opt, rules: { validation: { min: 50, max: 5000 }, ...neededFor("large") } }),
    // A large-format job's size as one text ("3000 × 1000 mm"), for its e-mails; empty for a preset size.
    text("dims", 24, "Size as made", { ...opt, rules: { formula: { join: ["width_mm", " \u00d7 ", "height_mm", "\u00a0mm"] } } }),
    option("sides_option_id", "sides", "Sides"),
    figure("sides", "int", "Printed sides", always("sides_option_id", "sides")),
    option("lamination_option_id", "lamination", "Lamination", [{ column: "coated", as: "material_option_id.coated" }]),
    choice("look", "Look", LOOKS, opt),
    option("spot_uv_option_id", "spot_uv", "Spot UV", [{ column: "coated", as: "lamination_option_id.coated" }]),
    option("corners_option_id", "corners", "Round corners"),
    option("edges_option_id", "edges", "Banner edges"),
    option("canvas_option_id", "canvas", "Canvas finish"),
    fk("packaging_id", "packaging", "Packaging", {
      ...opt,
      rules: { linkable: { where: [{ column: "active", eq: true }], same: [{ column: "product_kind", as: "product_id.kind" }] } },
    }),
    bool("proof_by_post", "Printed proof by post", false),
    bool("express", "Express", false),
    ...pricing(features),
  ];
}

// ── a line's price, worked out from the rate card ───────────────────────────

const isSheet = { eq: ["product_kind", "sheet"] };
const isLarge = { eq: ["product_kind", "large"] };
const zero = (value: unknown) => ({ coalesce: [value, 0] });
const cents = (expr: unknown) => ({ round: [expr, 2] });
/**
 * One finished piece's net weight in grams, without the packing: its paper by
 * area and weight, and a canvas's frame. Rounded down, so a line's pieces never
 * add up to more than the parcel they are in.
 */
const PIECE_GRAMS = {
  floor: [
    {
      if: [
        isSheet,
        { div: [{ mul: ["piece_mm2", "gsm"] }, 1000000] },
        { add: [{ div: [{ mul: ["width_mm", "height_mm", "gsm"] }, 1000000] }, { if: [{ eq: ["framed", true] }, zero("frame_grams"), 0] }] },
      ],
    },
    4,
  ],
};
/** Rounded up: a run of 250 pieces at 24 a sheet takes 11 sheets. */
const ceilOf = (a: unknown, b: unknown) => ({ ceil: [{ div: [a, b] }, 0] });

/** The line's figures a finish is charged by, at a quantity: its sheets, its pieces, its edges and its area. */
interface Units {
  sheets: unknown;
  qty: unknown;
  metres: unknown;
  area: unknown;
}
/**
 * How many of a finish's basis a line takes: its press sheets, every 250
 * pieces begun, its metres of edge, its pieces, its square metres; nothing
 * for a finish that costs nothing.
 */
function unitsOf(basis: string, u: Units): unknown {
  return {
    if: [
      { eq: [basis, "sheet"] },
      u.sheets,
      { if: [{ eq: [basis, "per_250"] }, ceilOf(u.qty, 250), { if: [{ eq: [basis, "metre"] }, u.metres, { if: [{ eq: [basis, "piece"] }, u.qty, { if: [{ eq: [basis, "m2"] }, u.area, 0] }] }] }] },
    ],
  };
}
/** A sheet finish's units at the next break: its sheets, every 250 begun, its pieces. */
const nextUnitsOf = (basis: string) => ({
  if: [{ eq: [basis, "sheet"] }, "next_sheets", { if: [{ eq: [basis, "per_250"] }, ceilOf("next_qty", 250), { if: [{ eq: [basis, "piece"] }, "next_qty", 0] }] }],
});
/** A packaging's units at a quantity: every piece, every 500 begun, or none (included). */
const packUnits = (qty: unknown) => ({ if: [{ eq: ["packaging_basis", "unit"] }, qty, { if: [{ eq: ["packaging_basis", "per_500"] }, ceilOf(qty, 500), 0] }] });

/** The finish groups a line may take one of each of, and the option column that names it. */
export const FINISH_LINES = [
  { group: "lamination", option: "lamination_option_id", label: "Lamination" },
  { group: "spot_uv", option: "spot_uv_option_id", label: "Spot UV" },
  { group: "corners", option: "corners_option_id", label: "Round corners" },
  { group: "edges", option: "edges_option_id", label: "Banner edges" },
  { group: "canvas", option: "canvas_option_id", label: "Canvas finish" },
] as const;
/** The finishes a sheet line takes: what the next break's price counts again. */
const SHEET_FINISHES = ["lamination", "spot_uv", "corners"] as const;

const NOW_UNITS: Units = { sheets: "sheets", qty: "qty", metres: { mul: ["perimeter_m", "qty"] }, area: "area_total" };

/** The work before express: setup, the run, its finishing, the design's priced features, its packing and a printed proof. */
const beforeExpress = (features: boolean) => ({
  add: [zero("setup"), zero("print_charge"), "material_charge", "finishing", ...(features ? [zero("features_charge")] : []), zero("packaging_charge"), "proof_charge"],
});
/** Express adds its percentage of the work, rounded to the penny. */
const expressOn = (work: unknown) => ({ if: [yes("express"), cents({ div: [{ mul: [work, zero("express_percent")] }, 100] }), 0] });
/** The next break's work, priced as the line would be at its quantity: setup, run, finishes, the features (one price a job), packing and proof, then express. */
const nextBeforeExpress = (features: boolean) => ({ add: [zero("setup"), "next_run", "next_extras", ...(features ? [zero("features_charge")] : []), "proof_charge"] });

/**
 * What a configured line costs, ex tax and without its delivery, and what it
 * weighs, each figure Adminium's and each shown on the quote's breakdown. The
 * rate card is read into the line as it stood when the line was written
 * (the settings' single figures, the stock's rate, the size's up-count, the
 * finishes' prices), so a rate changed later never re-prices a job already
 * taken.
 *
 * A sheet job is imposed on press sheets: `up` pieces a sheet (the size's own
 * count), `sheets` the quantity over it rounded up. Its print and its stock are
 * per sheet at the quantity break's multiplier; a roll stock on a sheet
 * product (vinyl stickers) is charged for the printed area of each sheet, not
 * for a square metre a sheet. Its finishes are by their basis; its packing by
 * the piece or the box. A large-format job is its own size: its stock by the
 * square metre, its edges by the metre or the piece, a canvas frame by the
 * square metre, and never less than the large-format minimum on that work.
 * A job's priced features (the Customiser's, printing a design's back) are
 * each one price for the job, added up from the rows it pays for. A printed
 * proof by post and express (a percentage of all the work) go on top. A
 * sheet line never costs more than the next break's quantity would: 999
 * flyers cost what 1000 do (`cap_charge` takes the difference off).
 *
 * The weight is the finished pieces' paper and the packing (a sheet job), or
 * the printed area, the frames and the tube or box (large format); whether
 * the line rolls into a tube (`rolls`) is large format that is not on a frame
 * and is no longer than the tube takes. The order sums both.
 */
function pricing(features: boolean): Column[] {
  const finishColumns = FINISH_LINES.flatMap(({ group, option: via, label }) => [
    money(`${group}_price`, `${label} price`, always(via, "unit_price")),
    choice(`${group}_basis`, `${label} charged by`, FINISH_BASES, { ...opt, rules: always(via, "finish_basis") }),
  ]);
  const finishCharges = FINISH_LINES.map(({ group, label }) => money(`${group}_charge`, label, { formula: cents({ mul: [`${group}_price`, unitsOf(`${group}_basis`, NOW_UNITS)] }) }));
  return [
    // The rate card's single figures, as they stood when the line was written.
    money("setup", "Setup", fromSetting("setup")),
    money("print_one", "Printing a sheet, one side", fromSetting("print_single")),
    money("print_two", "Printing a sheet, both sides", fromSetting("print_double")),
    figure("sheet_mm2", "int", "Press sheet area (mm²)", fromSetting("sheet_mm2")),
    money("proof_price", "Printed proof price", fromSetting("proof_post_price")),
    figure("express_percent", "decimal", "Express (+%)", fromSetting("express_percent"), 2),
    money("lf_minimum", "Large-format minimum", fromSetting("large_format_minimum")),
    figure("sheet_packing_kg", "decimal", "Packing, sheet work (kg)", fromSetting("sheet_packing_kg"), 2),
    figure("roll_packing_kg", "decimal", "Packing, large format (kg)", fromSetting("roll_packing_kg"), 2),
    figure("frame_grams", "int", "A frame weighs (g)", fromSetting("frame_grams")),
    figure("tube_max_mm", "int", "A tube takes up to (mm)", fromSetting("tube_max_mm")),
    // The stock, the size and the quantity break.
    money("material_rate", "Stock rate", always("material_id", "rate")),
    choice("material_kind", "Stock kind", MATERIAL_KINDS, { ...opt, rules: always("material_id", "kind") }),
    figure("gsm", "int", "Stock weight (gsm)", always("material_id", "gsm")),
    figure("up", "int", "Up on a sheet", always("size_id", "up")),
    figure("piece_mm2", "int", "A piece's area (mm²)", always("size_id", "area_mm2")),
    fk("break_id", "breaks", "Quantity break", { ...opt, rules: { band: { table: "breaks", min: "min_qty", value: "qty" } } }),
    figure("multiplier", "decimal", "Break multiplier", always("break_id", "multiplier"), 4),
    fk("next_break_id", "breaks", "Next break", { ...opt, rules: always("break_id", "next_id") }),
    figure("next_qty", "int", "Next break from", always("next_break_id", "min_qty")),
    figure("next_multiplier", "decimal", "Next break multiplier", always("next_break_id", "multiplier"), 4),
    ...finishColumns,
    money("packaging_price", "Packaging price", always("packaging_id", "price")),
    choice("packaging_basis", "Packaging charged by", PACKAGING_BASES, { ...opt, rules: always("packaging_id", "basis") }),
    { ref: "framed", type: "bool", nullable: true, label: l("On a frame"), rules: always("canvas_option_id", "framed") },
    // The run.
    money("print_rate", "Printing a sheet", { formula: { if: [{ eq: ["sides", 2] }, "print_two", "print_one"] } }),
    figure("sheets", "int", "Press sheets", { formula: ceilOf("qty", "up") }),
    // A sheet of a roll stock is charged for the area it prints.
    figure("sheet_rate", "decimal", "Stock a sheet", { formula: { if: [{ eq: ["material_kind", "roll"] }, { div: [{ mul: ["material_rate", "sheet_mm2"] }, 1000000] }, "material_rate"] } }, 4),
    // A piece's area, to the hundredth, as the quote shows it; the run's area is worked out whole and rounded once.
    figure("area_each", "decimal", "Area each (m²)", { formula: cents({ div: [{ mul: ["width_mm", "height_mm"] }, 1000000] }) }, 2),
    figure("area_total", "decimal", "Area (m²)", { formula: cents({ div: [{ mul: ["width_mm", "height_mm", "qty"] }, 1000000] }) }, 2),
    figure("perimeter_m", "decimal", "Edge each (m)", { formula: cents({ div: [{ mul: [2, { add: ["width_mm", "height_mm"] }] }, 1000] }) }, 2),
    money("print_charge", "Print", { formula: cents({ mul: ["sheets", "print_rate", { coalesce: ["multiplier", 1] }] }) }),
    money("material_charge", "Material", {
      formula: { if: [isSheet, cents({ mul: ["sheets", "sheet_rate", { coalesce: ["multiplier", 1] }] }), cents({ mul: ["area_total", "material_rate"] })] },
    }),
    // Its finishing, and the large-format minimum on the work of the roll.
    ...finishCharges,
    money("minimum_charge", "Large-format minimum", {
      formula: { if: [isLarge, { max: [0, { sub: ["lf_minimum", { add: [zero("material_charge"), zero("edges_charge"), zero("canvas_charge")] }] }] }, 0] },
    }),
    money("finishing", "Finishing", { formula: { add: [...FINISH_LINES.map(({ group }) => zero(`${group}_charge`)), "minimum_charge"] } }),
    // The design's priced features: a job pays for each a row of its own (`job_features`); a saved quote's line takes none.
    ...(features ? [money("features_charge", "Design extras", { rollup: { from: "job_features", via: "job_id", sum: "price" } })] : []),
    money("packaging_charge", "Packaging", { formula: cents({ mul: ["packaging_price", packUnits("qty")] }) }),
    money("proof_charge", "Printed proof", { formula: { if: [yes("proof_by_post"), zero("proof_price"), 0] } }),
    money("before_express", "Work before express", { formula: beforeExpress(features) }),
    money("express_charge", "Express", { formula: expressOn("before_express") }),
    money("work", "Work", { formula: { add: ["before_express", "express_charge"] } }),
    // The next break's price, worked out as the line's own: a line never costs more.
    figure("next_sheets", "int", "Sheets at the next break", { formula: ceilOf("next_qty", "up") }),
    money("next_run", "Run at the next break", {
      formula: { add: [cents({ mul: ["next_sheets", "print_rate", "next_multiplier"] }), cents({ mul: ["next_sheets", "sheet_rate", "next_multiplier"] })] },
    }),
    money("next_extras", "Finishing and packing at the next break", {
      formula: { add: [...SHEET_FINISHES.map((group) => zero({ mul: [`${group}_price`, nextUnitsOf(`${group}_basis`)] })), zero({ mul: ["packaging_price", packUnits("next_qty")] })] },
    }),
    money("next_work", "Work at the next break", { formula: { add: [nextBeforeExpress(features), expressOn(nextBeforeExpress(features))] } }),
    money("cap_charge", "Capped at the next break", { formula: { if: [{ and: [isSheet, { lt: ["next_work", "work"] }] }, { sub: ["next_work", "work"] }, 0] } }),
    money("price", "Price (ex tax)", { formula: { add: ["work", "cap_charge"] } }),
    // The price a piece, ex tax: what the quantity chips and the quote panel say "each" by.
    money("each", "Price a piece (ex tax)", { formula: cents({ div: ["price", "qty"] }) }),
    // What it weighs, and how it travels.
    figure("weight_kg", "decimal", "Weight (kg)", {
      formula: {
        if: [
          isSheet,
          cents({ add: [{ div: [{ mul: ["qty", "piece_mm2", "gsm"] }, 1000000000] }, zero("sheet_packing_kg")] }),
          cents({ add: [{ div: [{ add: [{ mul: ["area_total", "gsm"] }, { if: [{ eq: ["framed", true] }, { mul: ["qty", zero("frame_grams")] }, 0] }] }, 1000] }, zero("roll_packing_kg")] }),
        ],
      },
    }, 2),
    figure("rolls", "int", "Rolls into a tube", {
      formula: { if: [isLarge, { if: [{ eq: ["framed", true] }, 0, { if: [{ lte: [{ max: ["width_mm", "height_mm"] }, "tube_max_mm"] }, 1, 0] }] }, 0] },
    }),
    figure("flat", "int", "Large format, not rolled", { formula: { if: [isLarge, { sub: [1, "rolls"] }, 0] } }),
    // Whether the line has a price: its order's goods count it, so a line with none never drops out of them unseen.
    figure("priced", "int", "Has a price", { formula: { if: [{ isNull: "price" }, 0, 1] } }),
  ];
}

/**
 * The money columns an order and a saved quote share: goods, one delivery,
 * tax, total. The goods are the lines' prices added up only while every line
 * has one: a line Adminium could not price leaves the goods, the tax and the
 * total empty, never a smaller sum that leaves it out. A line stamped in
 * `unlessSet` (an order's cancelled job) counts for none of them: not its
 * price, its weight, its parcel, nor (on an order) its ready-by.
 */
function basketMoney(lines: string, via: string, delivery: Record<string, unknown>, unlessSet?: string, toQuote: Record<string, unknown> = DELIVERY_TO_QUOTE): Column[] {
  const total = (rule: Record<string, unknown>) => ({ rollup: { from: lines, via, ...rule, ...(unlessSet === undefined ? {} : { unlessSet }) } });
  return [
    choice("delivery_method", "Getting it", DELIVERY_METHODS, { default: "collect" }),
    figure("item_count", "int", "Jobs", total({ count: true })),
    money("goods_sum", "Lines' prices added up", total({ sum: "price" })),
    figure("priced_lines", "int", "Lines with a price", total({ sum: "priced" })),
    money("goods_total", "Goods", { formula: GOODS }),
    figure("weight_kg", "decimal", "Weight (kg)", total({ sum: "weight_kg" }), 2),
    // Rolled in a tube when it holds large format and every large-format line rolls; else one box by weight.
    figure("rolled_lines", "int", "Lines that roll", total({ sum: "rolls" })),
    figure("flat_lines", "int", "Large format that doesn't roll", total({ sum: "flat" })),
    figure("tube", "int", "In a tube", { formula: { if: [{ and: [{ gt: [zero("rolled_lines"), 0] }, { lte: [zero("flat_lines"), 0] }] }, 1, 0] } }),
    fk("delivery_band_id", "delivery_bands", "Delivery band", {
      ...opt,
      rules: { band: { table: "delivery_bands", min: "min_kg", max: "max_kg", value: "weight_kg", scope: [{ column: "tube", equals: "tube" }], over: "empty" } },
    }),
    money("band_price", "Band price", always("delivery_band_id", "price")),
    money("delivery", "Delivery", { formula: delivery }),
    figure("delivery_to_quote", "int", "Delivery to quote", { formula: toQuote }),
    // The delivery as a priced figure, empty while the works is still to price it: what an e-mail prints.
    money("delivery_priced", "Delivery as priced", { formula: DELIVERY_PRICED }),
    money("subtotal", "Subtotal", { formula: SUBTOTAL }),
    figure("tax_rate", "decimal", "Tax rate (%)", fromSetting("tax_rate"), 2),
    // 1 when its prices include VAT, as the settings said when it was made; 0 when tax is added on top. Every order and
    // quote from before 0.2.8 is 0 (the update writes the literal default into them), so its figures never move.
    { ref: "vat_in_prices", type: "int", nullable: true, default: 0, label: l("Prices include VAT"), rules: { personal: false, validation: { min: 0, max: 1 }, ...fromSetting("vat_in_prices") } },
    money("tax", "Tax", { formula: TAX }),
    money("total", "Total", { formula: TOTAL }),
    // The e-mails' marks on how its money is shown, each empty unless it holds: tax on top or VAT inside its prices,
    // with its delivery priced or still to quote by the works.
    // Each reads `eq` only, so an empty `vat_in_prices` or `delivery_to_quote` reads as tax on top and a priced delivery,
    // as the tax does: one table always prints.
    // Not personal: Adminium reads a name holding "vat" as a VAT number, a person's, and keeps it out of every mail.
    figure("money_net", "int", "Shown with tax on top", { personal: false, formula: { if: [INCLUDED, NONE, { if: [TO_QUOTE, NONE, 1] }] } }),
    figure("money_net_to_quote", "int", "Shown with tax on top, delivery to quote", { personal: false, formula: { if: [INCLUDED, NONE, { if: [TO_QUOTE, 1, NONE] }] } }),
    figure("money_vat", "int", "Shown with VAT inside", { personal: false, formula: { if: [INCLUDED, { if: [TO_QUOTE, NONE, 1] }, NONE] } }),
    figure("money_vat_to_quote", "int", "Shown with VAT inside, delivery to quote", { personal: false, formula: { if: [INCLUDED, { if: [TO_QUOTE, 1, NONE] }, NONE] } }),
    // What an invoice prints above its tax: the amount before tax, whether the prices include VAT or not.
    money("net_subtotal", "Subtotal before tax", { formula: { if: [INCLUDED, { sub: ["subtotal", { coalesce: ["tax", 0] }] }, "subtotal"] } }),
  ];
}

/**
 * With Inventory keeping the stock (the feature `stock`), sheets a run spoils
 * are taken off Inventory's shelf in the same save: the material is the row
 * Inventory links to its item. A delivery and a count are Inventory's own, on
 * its own pages.
 */
const SPOIL_POSTINGS = [
  {
    id: "spoiled",
    into: { addOn: "inventory", ledger: "stock", action: "use" },
    needs: "stock",
    post: { on: { create: true } },
    map: { what: "material_id", quantity: "qty", kind: { value: "written_off" } },
  },
];

// ── the legal duties of a shop that sells to consumers ──────────────────
// As Maker Shop keeps them. Product research, not legal advice. The texts are the works' own: the app writes no legal
// prose, and an empty text is a placeholder its owner fills. Every job is printed to the customer's own artwork or
// design (the basket takes no job without one), so no order carries a right of withdrawal (§ 312g(2) no. 1 BGB); the
// shop still shows "Cancel a contract" while its EU parts are on, as the law lets it: a stock item
// added later would carry the right, and the button misleads no one meanwhile.

/** The EU's member states (ISO 3166-1 alpha-2), legal-kit's: a works whose country is one of them sells to EU consumers unless it says not. */
export { EU_COUNTRIES };

/**
 * The settings' legal columns. "Sells to consumers in the EU" is the owner's yes or no; left empty it follows the
 * works' country (`home_country`), and `eu_on` is what everything reads: 1 while the EU parts show (the withdrawal
 * button and page, the legal-guarantee box, the made-to-design line, the withdrawal parts of the order e-mails),
 * empty while they do not. Worked out by Adminium on every write of the row, never typed. The texts carry no length:
 * long texts (MySQL `MEDIUMTEXT`).
 */
const LEGAL_SETTINGS: Column[] = [
  { ref: "sells_eu", type: "bool", nullable: true, label: l("Sells to consumers in the EU") },
  // Legal-kit's rule: the owner said yes, or said nothing and the works' country is in the EU or not set yet (a works
  // that has not said where it is gets the EU parts, and Today asks for the country).
  { ref: "eu_on", type: "int", nullable: true, label: l("EU consumer parts shown"), rules: { personal: false, formula: euOnFormula({ switch: "sells_eu", country: "home_country" }) } },
  { ref: "legal_notice", type: "text", nullable: true, label: l("Legal notice") },
  { ref: "terms", type: "text", nullable: true, label: l("Terms of sale") },
  { ref: "privacy", type: "text", nullable: true, label: l("Privacy") },
  { ref: "withdrawal_info", type: "text", nullable: true, label: l("Withdrawal information") },
];

/**
 * Whether the prices typed on the rate card include VAT (product research, not legal advice). The
 * owner's answer is `tax_mode`: "included" (the typed price is final, the VAT inside it shown on the order) or
 * "added" (tax added on top at the settings' rate, as every works before 0.2.8). Left empty, a works set up before
 * 0.2.8 keeps adding tax on top (its row has no `set_up_at`: the update leaves its maths as they were, and Today asks
 * the owner), and one set up since includes VAT while its EU parts show. `vat_in_prices` is what an order takes when
 * it is made: 1 or 0, worked out by Adminium.
 */
const VAT_SETTINGS: Column[] = [
  // The checkout asks a business customer for its VAT ID, to print on the invoice.
  // (Not personal: Adminium reads a name holding "vat" as a person's VAT number.)
  { ...bool("ask_vat_id", "Ask for a VAT ID at checkout", false), rules: { personal: false } },
  choice("tax_mode", "Prices and VAT", { included: "Prices include VAT", added: "Tax added on top" }, opt),
  at("set_up_at", "Set up", { ...opt, rules: stamp("now", onCreate) }),
  // While Today converts the rate card to prices with VAT: each price's key, what it was and what it becomes, so a
  // conversion stopped half way is finished from here and never converts a price twice. Empty once done.
  { ref: "vat_convert", type: "json", nullable: true, label: l("Price conversion in progress"), rules: { personal: false } },
  {
    ref: "vat_in_prices",
    type: "int",
    nullable: true,
    label: l("Prices include VAT"),
    rules: {
      personal: false,
      formula: { if: [{ eq: ["tax_mode", "included"] }, 1, { if: [{ eq: ["tax_mode", "added"] }, 0, { if: [{ isNull: "set_up_at" }, 0, { if: [{ isNull: "eu_on" }, 0, 1] }] }] }] },
    },
  },
];

/**
 * "Cancel a contract" (§ 356a BGB, in force since 19 June 2026), as legal-kit builds it (`withdrawalsTable`): what the
 * customer typed, as typed, and when Adminium received it. NO LOOKUP of the order: every declaration gets the same
 * answer and the same receipt, and the works links it to an order and marks it checked. The order row is never
 * written from here. At most 8 digits in the order number and 6 in "which items", so a receipt sent to any address
 * never quotes a phone number.
 */
const WITHDRAWALS = withdrawalsTable() as unknown as Table;

/** Every face a skin may offer, by the theme layer's id (`src/shop/skins/looks.ts`): which a skin allows is the shop's to check. */
const FACE_CHOICES: Record<string, string> = {
  manrope: "Manrope",
  system: "The device's own",
  serif: "Serif",
  rounded: "Rounded",
  bricolage: "Bricolage Grotesque",
  "dm-sans": "DM Sans",
  fraunces: "Fraunces",
  "libre-franklin": "Libre Franklin",
  "zilla-slab": "Zilla Slab",
  "plex-sans": "IBM Plex Sans",
};

/**
 * The owner's theme over the chosen skin (the works' Skin pane; `src/shop/theme.ts` reads them), each empty until set,
 * so the skin decides and nothing a shopper sees changes on an update. The colours are `#rrggbb`, a light value and an
 * optional dark one, each held to AA by the shop against the worn skin's own text before it is drawn; a value that is
 * no colour is no colour. The faces come from the worn skin's own list only, never a heading-only face as text; the
 * corners are square, soft or round. The home page's three sections in the owner's order, a hidden one marked with a
 * `-` (`hero,-kinds,benefits`). The announcement: one line of plain words above the header on every page, shown while
 * written unless switched off, with an optional link (one of the shop's pages by name, `delivery`, or an `https:` or
 * `mailto:` address, checked before it is drawn) and the link's words. The footer's own contact lines, one a line, and
 * its links to the works' pages elsewhere, one a line (`Instagram https://…`, `https:` only).
 */
const THEME_SETTINGS: Column[] = [
  text("accent_2", 7, "Second accent", opt),
  text("accent_2_dark", 7, "Second accent, dark theme", opt),
  text("page_bg", 7, "Page background", opt),
  text("page_bg_dark", 7, "Page background, dark theme", opt),
  text("surface_bg", 7, "Surface colour", opt),
  text("surface_bg_dark", 7, "Surface colour, dark theme", opt),
  choice("heading_face", "Heading face", FACE_CHOICES, opt),
  choice("text_face", "Text face", FACE_CHOICES, opt),
  choice("shape", "Corners", { square: "Square", soft: "Slightly rounded", round: "Round" }, opt),
  text("home_sections", 60, "Home page sections", opt),
  { ref: "announcement_on", type: "bool", nullable: true, label: l("Announcement shown") },
  text("announcement_text", 160, "Announcement", { ...opt, rules: { personal: false } }),
  text("announcement_link", 300, "Announcement link", { ...opt, rules: { personal: false } }),
  text("announcement_link_label", 40, "Announcement link label", { ...opt, rules: { personal: false } }),
  text("footer_contact", 400, "Footer contact lines", { ...opt, rules: { personal: false } }),
  text("footer_links", 1000, "Footer links", { ...opt, rules: { personal: false } }),
];

// ── the tables ──────────────────────────────────────────────────────────────

export const TABLES: Table[] = [
  // ── the rate card ────────────────────────────────────────────────────────
  {
    ref: "settings",
    label: l("Works settings"),
    labelPlural: l("Works settings"),
    keyField: "works_name",
    columns: [
      id,
      text("works_name", 80, "Works name"),
      // A business's own address, phone and e-mail, shown on its pages: not a person's.
      text("address", 160, "Address", { ...opt, rules: { personal: false } }),
      text("phone", 32, "Phone", { ...opt, rules: { personal: false, validation: { format: "phone" } } }),
      text("email", 254, "Works e-mail", { ...opt, rules: { personal: false, validation: { format: "email" } } }),
      text("hours", 80, "Opening hours", opt),
      // The country the works delivers inside, as a two-letter code: what a new order's country starts as. Never guessed.
      text("home_country", 2, "Works' country", { ...opt, rules: { personal: false, normalize: "code" } }),
      text("about", 400, "About the works", opt),
      // The works' own look on the shop (`src/shop/brand.ts`): its logo, the line under its name, its accent in each
      // theme. Each empty keeps the shop's own; an accent is held to AA whatever is typed, a non-colour is ignored.
      picture("logo", "Logo"),
      text("tagline", 60, "Tagline", opt),
      text("accent", 7, "Accent colour", opt),
      text("accent_dark", 7, "Accent colour, dark theme", opt),
      // The built-in skin the shop wears (`src/shop/skins/`): Press, the shop's own, when empty.
      choice("skin", "Skin", { press: "Press", poster: "Poster", editorial: "Editorial", letterpress: "Letterpress" }, opt),
      // The shop opens on a home page (the hero, the kinds, the reasons) with the catalogue at `/products`; off, as an
      // update leaves an install, the shop's address is the catalogue, as it always was (`src/shop/home.ts`).
      bool("home_page", "Home page", false),
      // The owner's theme over the skin, set on the works' Skin pane (`src/shop/theme.ts`): empty, the skin's own.
      ...THEME_SETTINGS,
      // The order and quote numbers: their prefixes and the first number of each series.
      text("ref_prefix", 8, "Order number prefix", { default: "MP-" }),
      int("first_order_number", "First order number", { default: 1001, rules: { validation: { min: 1 } } }),
      text("quote_prefix", 8, "Quote number prefix", { default: "MQ-" }),
      int("first_quote_number", "First quote number", { default: 1001, rules: { validation: { min: 1 } } }),
      num("tax_rate", 2, "Tax rate (%)", { default: 20, rules: { validation: { min: 0, max: 50 } } }),
      // The rate card's single figures.
      price("setup", "Setup, per job", { default: 0, rules: { validation: { min: 0 } } }),
      // Printing a press sheet, by its sides.
      price("print_single", "Printing a press sheet, one side", { default: 0, rules: { validation: { min: 0 } } }),
      price("print_double", "Printing a press sheet, both sides", { default: 0, rules: { validation: { min: 0 } } }),
      int("standard_days", "Standard turnaround (working days)", { default: 3, rules: { validation: { min: 0, max: 60 } } }),
      int("express_days", "Express turnaround (working days)", { default: 1, rules: { validation: { min: 0, max: 60 } } }),
      num("express_percent", 2, "Express (+%)", { default: 35, rules: { validation: { min: 0, max: 200 } } }),
      price("proof_post_price", "Printed proof by post", { default: 0, rules: { validation: { min: 0 } } }),
      int("proof_post_days", "Printed proof adds (working days)", { default: 2, rules: { validation: { min: 0, max: 30 } } }),
      int("change_days", "A change asked adds (working days)", { default: 1, rules: { validation: { min: 0, max: 30 } } }),
      // The press sheet every sheet job is imposed on (SRA3), and the large-format work's least charge.
      int("sheet_width_mm", "Press sheet width (mm)", { default: 320, rules: { validation: { min: 50, max: 2000 } } }),
      int("sheet_height_mm", "Press sheet height (mm)", { default: 450, rules: { validation: { min: 50, max: 2000 } } }),
      // What a sheet prints, for a roll stock run on the sheet press.
      figure("sheet_mm2", "int", "Press sheet area (mm²)", { formula: { mul: ["sheet_width_mm", "sheet_height_mm"] } }),
      price("large_format_minimum", "Large-format minimum charge", { default: 0, rules: { validation: { min: 0 } } }),
      // A large-format job rolls into a tube up to this length; a longer one goes by weight.
      int("tube_max_mm", "Rolled in a tube up to (mm)", { default: 1500, rules: { validation: { min: 100, max: 5000 } } }),
      // What the packing adds to a parcel: a sheet job's, a large-format job's, a stretched canvas's frame.
      num("sheet_packing_kg", 2, "Packing, sheet work (kg)", { default: 0.2, rules: { validation: { min: 0, max: 50 } } }),
      num("roll_packing_kg", 2, "Packing, large format (kg)", { default: 0.3, rules: { validation: { min: 0, max: 50 } } }),
      int("frame_grams", "A canvas frame weighs (g)", { default: 900, rules: { validation: { min: 0, max: 20000 } } }),
      // The artwork the customer sends: the largest file, and the resolution the checks ask for.
      int("artwork_max_mb", "Artwork files up to (MB)", { default: 100, rules: { validation: { min: 1, max: 100 } } }),
      int("min_dpi", "Least resolution (dpi)", { default: 150, rules: { validation: { min: 72, max: 1200 } } }),
      bool("taking_orders", "Taking orders", true),
      bool("sample_packs", "Sending sample packs", true),
      // Whether the driver of the works' own van takes money at the door, and how: the checkout offers it only then.
      choice("driver_takes", "The driver takes", DRIVER_TAKES, { default: "none" }),
      // ── reviews (plan 91) ──
      // Off until the owner turns it on, on a new install and an updated one alike: the settings row is the owner's own
      // (the works' name, which nobody may invent), so no seed can turn it on for a new install. Nor can a seed row leave
      // the sample's rate card in place: the sample fills only the settings it finds empty, and a seeded row holds every
      // price's default (the Reviews screen asks instead).
      bool("reviews_on", "Ask customers for a review", false),
      // How a new review goes out, read by Adminium when it is taken: each checked first (every install starts here, an
      // updated one never publishing what it promised to read), published at once with the ones the check flags held,
      // or published at once. A change applies to reviews sent after it: a review already waiting stays waiting.
      choice("reviews_publish", "How new reviews go out", { check: "Check each first", hold: "Publish at once, hold flagged ones", open: "Publish at once, no filter" }, { default: "check" }),
      // The Reviews screen's one-time note offering "publish at once, hold flagged ones": shown until the owner answers it.
      bool("reviews_publish_noted", "Answered the note on how reviews go out", false),
      // The shop's pages show the works' published reviews.
      bool("reviews_public", "Show reviews on the shop", true),
      // When the switch was last turned on: a review taken before it was taken while the shop showed none, and is not
      // offered for publishing. Empty: on since the install.
      at("reviews_public_since", "Reviews shown since", { ...opt, rules: { personal: false, ...stamp("now", { column: "reviews_public", values: [true] }) } }),
      // The works' own page on a review site, offered to everyone who sent a review, whatever their stars.
      text("review_link", 400, "Review us elsewhere (link)", { ...opt, rules: { personal: false, validation: { format: "url" } } }),
      // The review e-mails' mark: 1 while the works asks for reviews and the shop shows them ("We show good and bad
      // alike"), empty otherwise (a block is sent only with a value, and a yes/no reads as one either way). Adminium works
      // it out when the row is written, and turning asking on is the save every works that sends these e-mails has made.
      figure("reviews_shown", "int", "Reviews shown on the shop", { personal: false, formula: { if: [{ and: [{ eq: ["reviews_on", true] }, { eq: ["reviews_public", true] }] }, 1, NONE] } }),
      ...LEGAL_SETTINGS,
      ...VAT_SETTINGS,
    ],
  },
  {
    ref: "materials",
    label: l("Material"),
    labelPlural: l("Materials"),
    keyField: "name",
    columns: [
      id,
      text("code", 32, "Code", { unique: true }),
      text("name", 80, "Name"),
      text("short_name", 40, "Short name", opt),
      text("spec", 80, "Spec", opt),
      choice("kind", "Kind", MATERIAL_KINDS),
      bool("coated", "Coated", false),
      int("gsm", "Weight (gsm)", { rules: { validation: { min: 1, max: 2000 } } }),
      // A sheet stock's price a press sheet; a roll's a square metre.
      price("rate", "Rate", { rules: { validation: { min: 0 } } }),
      int("roll_width_mm", "Roll width (mm)", { ...opt, rules: { validation: { min: 100, max: 5000 } } }),
      bool("active", "In use", true),
      int("position", "Position", opt),
    ],
  },
  {
    // The preset sheet sizes, with how many print on one press sheet.
    ref: "sizes",
    label: l("Size"),
    labelPlural: l("Sizes"),
    keyField: "name",
    columns: [
      id,
      text("code", 32, "Code", { unique: true }),
      text("name", 80, "Name"),
      int("width_mm", "Width (mm)", { rules: { validation: { min: 1, max: 2000 } } }),
      int("height_mm", "Height (mm)", { rules: { validation: { min: 1, max: 2000 } } }),
      // Up on a press sheet: the best of upright and turned, and each, for the ticket's imposition line.
      int("up", "Up on a sheet", { rules: { validation: { min: 1, max: 200 } } }),
      int("up_upright", "Up, upright", { ...opt, rules: { validation: { min: 0, max: 200 } } }),
      int("up_rotated", "Up, turned", { ...opt, rules: { validation: { min: 0, max: 200 } } }),
      // A piece's area, for its weight.
      figure("area_mm2", "int", "Area (mm²)", { formula: { mul: ["width_mm", "height_mm"] } }),
      // Printed straight onto the piece (an envelope), not cut from a sheet.
      bool("direct", "Printed direct", false),
      bool("active", "In use", true),
      int("position", "Position", opt),
    ],
  },
  {
    ref: "finishes",
    label: l("Finish"),
    labelPlural: l("Finishes"),
    keyField: "name",
    columns: [
      id,
      text("code", 32, "Code", { unique: true }),
      text("name", 80, "Name"),
      choice("group", "Group", FINISH_GROUPS),
      choice("basis", "Charged by", FINISH_BASES),
      price("price", "Price", { default: 0, rules: { validation: { min: 0 } } }),
      // How many of the basis a piece takes: a banner has two pole pockets.
      int("count", "A piece takes", { default: 1, rules: { validation: { min: 1, max: 20 } } }),
      bool("active", "Offered", true),
      int("position", "Position", opt),
    ],
  },
  {
    // The quantity breaks: a sheet job's print and material at a multiplier from a quantity on.
    ref: "breaks",
    label: l("Quantity break"),
    labelPlural: l("Quantity breaks"),
    keyField: "min_qty",
    columns: [
      id,
      int("min_qty", "From (quantity)", { unique: true, rules: { validation: { min: 1, max: 1000000 } } }),
      num("multiplier", 4, "Multiplier", { rules: { validation: { min: 0, max: 1 } } }),
      // The break above it: a line never costs more than that break's quantity would.
      fk("next_id", "breaks", "Next break up", opt),
    ],
  },
  {
    ref: "packaging",
    label: l("Packaging"),
    labelPlural: l("Packaging"),
    keyField: "name",
    columns: [
      id,
      text("code", 32, "Code", { unique: true }),
      text("name", 80, "Name"),
      choice("basis", "Charged by", PACKAGING_BASES),
      price("price", "Price", { default: 0, rules: { validation: { min: 0 } } }),
      // Which work it packs: sheet work is packed; large format goes rolled or boxed as it is.
      choice("product_kind", "Packs", PRODUCT_KINDS, { default: "sheet" }),
      bool("active", "Offered", true),
      int("position", "Position", opt),
    ],
  },
  {
    // One delivery for the whole order, by its weight; the tube for rolled large format.
    ref: "delivery_bands",
    label: l("Delivery band"),
    labelPlural: l("Delivery bands"),
    keyField: "name",
    unique: [["tube", "min_kg"]],
    columns: [
      id,
      text("code", 32, "Code", { unique: true }),
      text("name", 80, "Name"),
      int("tube", "Rolled in a tube", { default: 0, rules: { validation: { min: 0, max: 1 } } }),
      num("min_kg", 2, "From (kg)", { default: 0, rules: { validation: { min: 0 } } }),
      num("max_kg", 2, "Up to (kg)", { ...opt, rules: { validation: { min: 0 } } }),
      price("price", "Price", { rules: { validation: { min: 0 } } }),
      int("position", "Position", opt),
    ],
  },
  {
    // A country the works delivers to beyond its own, with its one delivery price. Taken off the list, a row stays for the
    // orders it priced and is no longer offered.
    ref: "delivery_countries",
    label: l("Delivery country"),
    labelPlural: l("Delivery countries"),
    keyField: "code",
    columns: [
      id,
      text("code", 2, "Country code", { unique: true, rules: { personal: false } }),
      // What an invoice calls it. The works' screen writes it with the price, in the language the works reads.
      text("name", 60, "Name on invoices", { ...opt, rules: { personal: false } }),
      price("price", "Delivery price", { rules: { validation: { min: 0.01 } } }),
      bool("active", "Offered", true),
    ],
  },
  {
    // Where the works' own van goes and what it costs there, by postcode, whatever the order weighs. Offered at the
    // checkout while Deliveries is there to plan the rounds. One taken off stays for the orders it priced.
    ref: "van_areas",
    label: l("Van area"),
    labelPlural: l("Van areas"),
    keyField: "name",
    columns: [
      id,
      text("name", 80, "Name", { rules: { personal: false } }),
      // Beginnings of postcodes, "37, BS3". Empty, it goes everywhere at home.
      text("postcodes", 400, "Postcodes the van goes to", { ...opt, rules: { personal: false } }),
      price("price", "Price", { rules: { validation: { min: 0 } } }),
      // The heaviest order the shop offers the van for. Empty: any weight.
      num("max_kg", 2, "Up to (kg)", { ...opt, rules: { validation: { min: 0.01 } } }),
      bool("active", "Offered", true),
      int("position", "Position", opt),
    ],
  },
  {
    ref: "products",
    label: l("Product"),
    labelPlural: l("Products"),
    keyField: "name",
    columns: [
      id,
      text("code", 32, "Code", { unique: true }),
      text("name", 80, "Name"),
      choice("family", "Family", FAMILIES),
      choice("kind", "Printed as", PRODUCT_KINDS),
      text("line", 160, "What it is", opt),
      // The quantity its "from" price is for.
      int("from_qty", "Priced from (quantity)", { default: 1, rules: { validation: { min: 1, max: 100000 } } }),
      // A large-format product's size to start from, and the largest it is made.
      int("default_width_mm", "Starting width (mm)", { ...opt, rules: { validation: { min: 50, max: 5000 } } }),
      int("default_height_mm", "Starting height (mm)", { ...opt, rules: { validation: { min: 50, max: 5000 } } }),
      int("max_width_mm", "Largest width (mm)", { ...opt, rules: { validation: { min: 50, max: 5000 } } }),
      int("max_height_mm", "Largest height (mm)", { ...opt, rules: { validation: { min: 50, max: 5000 } } }),
      text("icon", 32, "Icon", opt),
      picture("photo", "Photo"),
      // The Customiser's base this product is designed on: set, the product page offers "Choose a design" and "Start from blank".
      link("base_id", "bases", "Customiser base"),
      bool("published", "In the shop", true),
      int("position", "Position", opt),
    ],
  },
  {
    // One table for every option of a product: its materials, sizes, sides, finishes, and the Customiser's priced features.
    ref: "options",
    label: l("Option"),
    labelPlural: l("Options"),
    keyField: "name",
    unique: [["product_id", "kind", "code"]],
    columns: [
      id,
      fk("product_id", "products", "Product"),
      choice("kind", "Kind", OPTION_KINDS),
      text("code", 32, "Code", { rules: { normalize: "trim" } }),
      text("name", 80, "Name"),
      fk("material_id", "materials", "Stock", { ...opt, rules: { requiredWhen: { column: "kind", in: ["material"] } } }),
      fk("size_id", "sizes", "Preset size", { ...opt, rules: { requiredWhen: { column: "kind", in: ["size"] } } }),
      int("sides", "Printed sides", { ...opt, rules: { validation: { min: 1, max: 2 }, requiredWhen: { column: "kind", in: ["sides"] } } }),
      fk("finish_id", "finishes", "Finish", { ...opt, rules: { requiredWhen: { column: "kind", in: ["lamination", "spot_uv", "corners", "edges", "canvas"] } } }),
      // A material: the stock is coated. A lamination or a spot UV: it needs a coated surface under it.
      bool("coated", "Coated surface", false),
      // A canvas finish on a frame: it can't be rolled into a tube, and the frame adds weight.
      bool("framed", "On a frame", false),
      // A finish's price and basis, kept in step with the finish; its price a piece takes (two pole pockets).
      money("finish_price", "Finish price", { copy: { via: "finish_id", from: "price", mode: "always", follow: true } }),
      choice("finish_basis", "Finish charged by", FINISH_BASES, { ...opt, rules: { copy: { via: "finish_id", from: "basis", mode: "always", follow: true } } }),
      figure("finish_count", "int", "A piece takes", { copy: { via: "finish_id", from: "count", mode: "always", follow: true } }),
      money("unit_price", "Finish price a piece", { formula: { mul: ["finish_price", { coalesce: ["finish_count", 1] }] } }),
      // A feature: its price, flat for the job, and the Customiser's feature it pays for, by its code.
      price("price", "Price", { default: 0, rules: { validation: { min: 0 } } }),
      text("feature_code", 40, "Feature code", { ...opt, rules: { requiredWhen: { column: "kind", in: ["feature"] } } }),
      link("feature_id", "features", "Customiser feature"),
      // The choice the configurator starts on, of its kind.
      bool("preselected", "Chosen first", false),
      bool("active", "Offered", true),
      int("position", "Position", opt),
    ],
  },
  {
    // Which finish is not offered on what, in the words the configurator shows beside it.
    ref: "option_rules",
    label: l("Option rule"),
    labelPlural: l("Option rules"),
    keyField: "reason",
    columns: [
      id,
      choice("finish_group", "Finish", FINISH_GROUPS),
      choice("test", "Not offered", RULE_TESTS),
      int("gsm", "Heavier than (gsm)", { ...opt, rules: { validation: { min: 1, max: 2000 }, requiredWhen: { column: "test", in: ["over_gsm"] } } }),
      text("reason", 200, "Reason shown"),
      bool("active", "In effect", true),
      int("position", "Position", opt),
    ],
  },

  // ── the works ────────────────────────────────────────────────────────────
  {
    ref: "machines",
    label: l("Machine"),
    labelPlural: l("Machines"),
    keyField: "name",
    columns: [
      id,
      text("code", 32, "Code", { unique: true }),
      text("name", 80, "Name"),
      choice("kind", "Kind", { press: "Sheet press", wide: "Wide format", finishing: "Finishing" }),
      text("detail", 120, "Detail", opt),
      bool("active", "In use", true),
      int("position", "Position", opt),
    ],
  },
  {
    ref: "closures",
    label: l("Closure"),
    labelPlural: l("Closures"),
    keyField: "reason",
    columns: [
      id,
      // The public holiday from Holiday calendars this closure was added for ("Add as a closure" on the works'
      // price list writes its day and name in; they stay the works' to change).
      { ref: "holiday_id", type: "int", nullable: true, label: l("Public holiday"), rules: { addOnLink: { addOn: HOLIDAYS, table: "holidays" } } },
      date("from_date", "From"),
      date("to_date", "To"),
      text("reason", 120, "Reason", opt),
      // Switched off, a closure is kept but no longer closes the works.
      bool("active", "In effect", true),
    ],
  },

  // ── customers and orders ─────────────────────────────────────────────────
  {
    ref: "customers",
    label: l("Customer"),
    labelPlural: l("Customers"),
    keyField: "email",
    columns: [
      id,
      text("email", 254, "E-mail", { ...opt, unique: true, semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      text("name", 80, "Name or business", opt),
      language("language"),
      // "News from the print works": kept in step with Adminium's consent log, set by the tick at checkout.
      bool("may_email", "News from the print works", false),
      at("forgotten_at", "Details deleted", opt),
      at("created_at", "First order", { ...opt, rules: stamp("now", onCreate) }),
    ],
  },
  {
    ref: "orders",
    keep: KEPT_FOR_TAX,
    label: l("Order"),
    labelPlural: l("Orders"),
    keyField: "number",
    states: {
      column: "status",
      initial: "placed",
      moves: {
        // Ready once none of its jobs is still on the floor.
        // On to dispatched from the floor only where the van had handed it over all the same: it was taken back too late.
        placed: [{ to: "ready", requires: { where: [{ column: "jobs_on_floor", eq: 0 }] } }, "cancelled", { to: "dispatched", requires: { where: [{ column: "in_person", eq: 1 }] } }],
        ready: ["collected", "dispatched", "placed"],
      },
      // The address is held by a guard of its own (`address_open`): one that left with the works' van may still be put right.
      lock: {
        when: ["collected", "dispatched", "cancelled"],
        except: ["link_stopped", "tracking", "carrier", "label_tracking", "label_carrier", "number_told_at", "vat_id", ...HEARD, ...VAN_ADDRESS, "driver_amount", "driver_counted_at"],
      },
    },
    postings: VAN_ON_ORDERS,
    columns: [
      id,
      int("number_seq", "Number (running)", { ...opt, rules: { sequence: { gapless: true, startSetting: setting("first_order_number") } } }),
      text("number", 16, "Number", { ...opt, unique: true, rules: { format: { from: "number_seq", prefixSetting: setting("ref_prefix") } } }),
      // The number as a typed code is read: what the order lookup finds it by.
      text("number_code", 16, "Number as typed", { ...opt, unique: true, rules: { formula: { join: ["number", " "] }, normalize: "code" } }),
      choice("status", "Status", ORDER_STATUSES, {
        default: "placed",
        tones: { placed: "info", ready: "accent", collected: "pos", dispatched: "pos", cancelled: "danger" },
      }),
      // Who it is for: the customer's own details, kept with the order. An address only for a delivery.
      text("name", 80, "Name or business", { semantic: "name", rules: whileOpen }),
      text("email", 254, "E-mail", { semantic: "email", rules: { validation: { format: "email" } } }),
      text("address_line1", 120, "Address", { ...opt, rules: { requiredWhen: { column: "delivery_method", in: ["deliver"] }, ...whileOpen } }),
      text("address_line2", 120, "Address, second line", { ...opt, rules: whileOpen }),
      text("town", 80, "Town", { ...opt, rules: { requiredWhen: { column: "delivery_method", in: ["deliver"] }, ...whileOpen } }),
      text("postcode", 16, "Postcode", { ...opt, rules: { requiredWhen: { column: "delivery_method", in: ["deliver"] }, ...whileOpen } }),
      // A two-letter code, from the works' own country when the order is made; an older order has none until the works says.
      // A country the customer chose from the works' list gives the code; otherwise it is the works' own.
      text("country", 2, "Country", { ...opt, rules: { copy: { via: "delivery_country_id", from: "code", mode: "default" }, default: { from: setting("home_country") } } }),
      // The country the customer chose, of those the works delivers to beyond its own, and its price as it stood that day.
      fk("delivery_country_id", "delivery_countries", "Delivering to", { ...opt, rules: { linkable: { where: [{ column: "active", eq: true }] } } }),
      money("country_price", "Delivery price to that country", always("delivery_country_id", "price")),
      figure("abroad", "int", "Going abroad", { formula: GOES_ABROAD }),
      // The address as its invoice prints it, on two lines (the country only abroad).
      // Each line is joined by itself: a join leaves out the text on both sides of an empty column.
      text("abroad_code", 2, "Code of that country", { ...opt, rules: { personal: false, ...always("delivery_country_id", "code") } }),
      text("abroad_name", 60, "Name of that country", { ...opt, rules: { personal: false, ...always("delivery_country_id", "name") } }),
      { ...text("abroad_label", 60, "That country on the invoice", { ...opt, rules: { personal: false, formula: ABROAD_LABEL } }), hidden: true },
      text("street_line", 242, "Street on the invoice", { ...opt, rules: { personal: true, formula: { join: ["address_line1", ", ", "address_line2"] } } }),
      text("town_line", 160, "Town on the invoice", { ...opt, rules: { personal: true, formula: { join: ["postcode", " ", "town", ", ", "abroad_label"] } } }),
      text("bill_address", 404, "Address on the invoice", { ...opt, rules: { personal: true, formula: { join: ["street_line", "\n", "town_line"] } } }),
      // A business customer's own VAT ID, for the invoice: asked at checkout only where the works switched that on, never
      // checked, and it changes no tax.
      text("vat_id", 20, "Customer's VAT ID", { ...opt, rules: { personal: true, normalize: "code" } }),
      // For the carrier, on a parcel leaving the country, or, if they like, for the driver of the works' own van: asked at
      // checkout and never shown on the customer's public pages.
      text("phone", 32, "Phone", { ...opt, rules: { personal: true, validation: { format: "phone" }, requiredWhen: { column: "abroad", in: [1] }, ...whileOpen } }),
      // The area of the works' own van it was priced by; the works may change that only while the order is on the floor.
      fk("van_area_id", "van_areas", "Our own van, area", { ...opt, rules: { linkable: { where: [{ column: "active", eq: true }] }, changes: [{ while: { column: "status", in: ["placed"] } }] } }),
      money("van_price", "Our own van's price", always("van_area_id", "price")),
      figure("by_van", "int", "Our own van", { personal: false, formula: BY_VAN }),
      language("language"),
      fk("customer_id", "customers", "Customer", opt),
      ...basketMoney("jobs", "order_id", DELIVERY, "cancelled_at", ORDER_TO_QUOTE),
      // What its invoice prints: its jobs, its delivery and its tax, which come to the total to the penny whether its prices
      // include VAT or not. Where they do, each job's price is rounded by itself: the delivery takes the penny that leaves,
      // or the tax of an order without one.
      money("goods_net", "Goods before tax", { rollup: { from: "jobs", via: "order_id", sum: "net_price", unlessSet: "cancelled_at" } }),
      money("delivery_net", "Delivery before tax", { formula: DELIVERY_NET }),
      money("invoice_tax", "Tax on the invoice", { formula: INVOICE_TAX }),
      // 1 once it can have an invoice: not cancelled, every job priced, and no delivery price still to agree.
      figure("invoice_ready", "int", "Can have an invoice", { formula: INVOICE_READY }),
      // The DHL service the counter books the parcel with, when DHL is on: the works' choice, never the customer's.
      text("dhl_service", 32, "DHL service", opt),
      // Over the delivery bands: the works types the delivery's price and sends it; the customer accepts it.
      // Once accepted it is the price agreed: nobody, the owner included, changes the amount or takes the quote back.
      price("delivery_quote", "Delivery quote", { ...opt, rules: { validation: { min: 0 }, changes: [UNTIL_ACCEPTED] } }),
      choice("delivery_quote_state", "Delivery quote", DELIVERY_QUOTE_STATES, {
        ...opt,
        tones: { to_quote: "warn", sent: "info", accepted: "pos" },
        rules: { changes: [{ to: ["to_quote", "sent"], ...UNTIL_ACCEPTED }] },
      }),
      // What the order comes to with the works' quote on it, as the quote's e-mail and page show it.
      money("quote_tax", "Tax with the delivery quote", { formula: QUOTED_TAX }),
      money("quote_total", "Total with the delivery quote", { formula: totalOf(QUOTED_SUBTOTAL, "quote_tax") }),
      // What came in for it, by its payments: taken, kept once refunds went back (online, and in all), given back; still
      // to pay; the latest payment.
      money("paid_in", "Taken", { rollup: { from: "payments", via: "order_id", sum: "amount" } }),
      money("paid", "Paid", { rollup: { from: "payments", via: "order_id", sum: "net_amount" } }),
      money("paid_online", "Paid online", { rollup: { from: "payments", via: "order_id", sum: "net_amount", where: { column: "method", eq: "online" } } }),
      money("refunded", "Refunded", { rollup: { from: "payments", via: "order_id", sum: "refunded" } }),
      money("due", "To pay", { formula: DUE }),
      money("owing", "Still owed", { formula: OWING }),
      // What its amounts are in, also after the works has changed its currency: e-mails and papers read it on the row.
      { ...text("placed_currency", 3, "Currency when it was placed", { ...opt, rules: { personal: false, default: { from: "connection.currency" } } }), hidden: true },
      { ...text("paid_currency", 3, "Currency it was paid in", { ...opt, rules: { personal: false, rollup: { from: "payments", via: "order_id", latest: { of: "currency", by: "paid_at" } } } }), hidden: true },
      text("currency", 3, "Currency", { ...opt, rules: { personal: false, formula: ITS_CURRENCY } }),
      at("last_paid_at", "Last paid", { ...opt, rules: { rollup: { from: "payments", via: "order_id", latest: { of: "paid_at", by: "paid_at" } } } }),
      // How many of its jobs have their proof approved (a cancelled job left out), and whether a delivery price is still to agree.
      figure("proofs_approved", "int", "Proofs approved", { rollup: { from: "jobs", via: "order_id", sum: "proof_ok", unlessSet: "cancelled_at" } }),
      figure("quote_open", "int", "Delivery price to agree", { formula: QUOTE_OPEN }),
      figure("pay_open", "int", "Can be paid now", { formula: PAY_OPEN }),
      // The e-mails' marks on paying: each empty unless it holds.
      figure("collects", "int", "Collected from the works", { formula: COLLECTS }),
      figure("pay_collect", "int", "Can be paid now, collected", { formula: PAY_COLLECT }),
      figure("pay_invoice", "int", "Can be paid now, delivered", { formula: PAY_INVOICE }),
      figure("pay_door", "int", "Can be paid now, to the driver", { formula: PAY_DRIVER }),
      figure("paid_all_online", "int", "Paid, all of it online", { formula: PAID_ONLINE_ALL }),
      figure("paid_by_hand", "int", "Paid, some of it by hand", { formula: PAID_BY_HAND }),
      at("delivery_quote_sent_at", "Delivery quote sent", { ...opt, rules: stamp("now", onState("delivery_quote_state", "sent")) }),
      at("delivery_quote_accepted_at", "Delivery quote accepted", { ...opt, rules: stamp("now", onState("delivery_quote_state", "accepted")) }),
      // Artwork warnings the customer accepted at checkout, on all its jobs.
      figure("warnings_accepted", "int", "Warnings accepted", { rollup: { from: "jobs", via: "order_id", sum: "warnings_accepted" } }),
      figure("has_warnings", "int", "Has accepted warnings", { formula: { if: [{ gt: ["warnings_accepted", 0] }, 1, 0] } }),
      at("placed_at", "Placed", { ...opt, rules: stamp("now", onCreate) }),
      // How many of its jobs are still in prepress, on the press or in finishing.
      figure("jobs_on_floor", "int", "Jobs still on the floor", { rollup: { from: "jobs", via: "order_id", sum: "on_floor" } }),
      // The day the last of its jobs is ready: its latest job's, a cancelled job's left out.
      date("ready_by", "Ready by", { ...opt, rules: { rollup: { from: "jobs", via: "order_id", latest: { of: "ready_by", by: "ready_by" }, unlessSet: "cancelled_at" } } }),
      at("ready_at", "Ready", { ...opt, rules: stamp("now", onState("status", "ready")) }),
      at("collected_at", "Collected", { ...opt, rules: stamp("now", onState("status", "collected")) }),
      at("dispatched_at", "Dispatched", { ...opt, rules: stamp("now", onState("status", "dispatched")) }),
      text("handed_over_by", 80, "Handed over by", { ...opt, rules: stamp("user-name", onState("status", "collected", "dispatched")) }),
      // What the customer was told, written when the order is handed over: their page and e-mails read these two.
      text("tracking", 64, "Tracking number", opt),
      text("carrier", 80, "Carrier", opt),
      // What a bought label says, written by Adminium: the works' own until the order is handed over.
      text("label_tracking", 64, "Label's tracking number", opt),
      text("label_carrier", 80, "Label's carrier", opt),
      // Staff told the customer of a parcel's new number: stamping it sends the short e-mail.
      at("number_told_at", "Told of a new number", opt),
      at("cancelled_at", "Cancelled", { ...opt, rules: stamp("now", onState("status", "cancelled")) }),
      text("cancel_reason", 160, "Why it was cancelled", opt),
      // The order's own link, e-mailed to the customer: no staff screen reads or copies it.
      text("link_token", 16, "Link code", { ...opt, rules: { code: { length: 16, hiddenFromStaff: true } } }),
      // The link works for a year after the order.
      at("link_expires", "Link works until", { ...opt, rules: stamp({ moment: { column: "placed_at", plus: { days: 365 } } }, { columns: ["placed_at"] }) }),
      bool("link_stopped", "Link stopped", false),
      // The customer's retry key: a retried order lands on the same row.
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
      // The tick the customer gave at checkout: theirs, written by nobody else.
      bool("may_email", "News from the print works", false),
      // The legal texts the order was placed under (Adminium's `legalVersion`): the version the shop's page showed, kept
      // as Adminium's id of it and written once; when the customer accepted it, stamped by Adminium; and whether no
      // version was sent (a page from before), so the newest was taken. Its e-mails print that version's texts.
      { ref: "legal_version", type: "text", maxLength: 30, nullable: true, label: l("Legal texts version"), rules: { legalVersion: { acceptedAt: "terms_accepted_at", assumed: "legal_assumed" } } },
      at("terms_accepted_at", "Terms accepted", opt),
      { ref: "legal_assumed", type: "bool", nullable: true, label: l("Legal texts version assumed") },
      // ── the review request (plan 91) ──
      // Where it was made: through the shop's own pages, or by staff (the dashboard). Adminium's, never typed. Empty on
      // an order from before, which is never asked.
      choice("channel", "Ordered through", { online: "Online", desk: "By staff" }, { ...opt, rules: { personal: false, stamp: { set: { byOrigin: { public: "online", staff: "desk" } }, on: onCreate, strict: true } } }),
      // Set when it is written, so an order from before the update (empty) is never asked for a review.
      at("review_ask_from", "Review request possible from", { ...opt, rules: { personal: false, stamp: { set: "now", on: onCreate, strict: true } } }),
      // An order made by staff is asked only when they told the buyer about the review e-mail (said when it is made).
      bool("told_reviews", "Told about the review e-mail", false),
      // The checkout's box, "Don't ask me to review this order": the customer's own, for this order only (Q10).
      bool("no_review_request", "No review request", false),
      // Whether the customer was signed in when they ordered: what lets the order's own link take a review (MOD-7). No
      // word of Adminium 0.3.99 fills it, so it stays empty: an order's own link never reviews, and a review comes from
      // the review e-mail's link or the customer's signed-in account only.
      { ref: "customer_proved", type: "bool", nullable: true, label: l("Signed in when ordering") },
      // The job a review request is about: the dearest of the order (by its price ex tax), a cancelled job left out.
      { ref: "line_id", type: "int", nullable: true, label: l("Job a review is asked for"), rules: { personal: false, rollup: { from: "jobs", via: "order_id", latest: { of: "id", by: "price" }, unlessSet: "cancelled_at" } } },
      // 1 when the order may be asked for a review: written after the update, a customer's, with a job, not refused,
      // handed over, and made online or by staff who told the buyer. What both review e-mails wait on.
      { ref: "review_ask", type: "int", nullable: true, label: l("Asked for a review"), rules: { personal: false, formula: REVIEW_ASK } },
      // ── our own van ──
      // The van's day, the works' closures left out: its first after the day the last job is to be ready (each job works
      // out its own with its ready-by) and, once the order is ready, its first after that.
      date("est_van_day", "Van's day, if made in time", { ...opt, rules: { rollup: { from: "jobs", via: "order_id", latest: { of: "est_van_day", by: "est_van_day" }, unlessSet: "cancelled_at" } } }),
      // Counted from its last job and not written with the order's own move: Deliveries is told this day, and a save that
      // changes what it is told is refused while Deliveries is switched off, when an order must still be made ready.
      // (Nothing is before midnight, so "before 00:00" is never today: the van's next day after that one.)
      at("last_made_at", "Last job ready", { ...opt, rules: { rollup: { from: "jobs", via: "order_id", latest: { of: "ready_at", by: "ready_at" }, unlessSet: "cancelled_at" } } }),
      date("van_day", "Van's day", { ...opt, rules: stamp(vanDays("last_made_at", "00:00"), { columns: ["last_made_at"] }) }),
      // What Deliveries says of its stop, and the receipt of the posting that made it: Adminium's to write.
      { ref: VAN_RECEIPT, type: "int", nullable: true, label: l("Handed to Deliveries"), rules: { personal: false } },
      choice("delivery_state", "Delivery by our own van", DELIVERY_STATES, { ...opt, rules: { personal: false }, tones: { waiting: "neutral", planned: "info", on_way: "accent", in_doubt: "warn", delivered: "pos", failed: "danger", withdrawn: "neutral", cancelled: "neutral" } }),
      int("delivery_stage", "How far the delivery is", { ...opt, rules: { personal: false } }),
      at("delivered_at", "Delivery ended", { ...opt, rules: { personal: false } }),
      // `door`, `neighbour`, `left`, `counter`, how much of it ("3/6"), a reason's code, or the works' own words for a reason of its own.
      text("delivery_note", 120, "How the delivery ended", { ...opt, rules: { personal: false } }),
      at("window_from", "Delivery from", { ...opt, rules: { personal: false } }),
      at("window_to", "Delivery until", { ...opt, rules: { personal: false } }),
      date("delivery_day", "Day of the round", { ...opt, rules: { personal: false } }),
      date("again_on", "Comes again on", { ...opt, rules: { personal: false } }),
      // The same end as a figure, for the customer's page: a reason the works wrote for itself stays with the works.
      figure("delivery_how", "int", "How the delivery ended (figure)", { personal: false, formula: DELIVERY_HOW }),
      // For its e-mails, which name the van's day of an order the works brings itself. (Empty otherwise: a block of an
      // e-mail asks one thing, there or not there.)
      figure("van_order", "int", "Goes with our own van", { personal: false, formula: mark(WITH_VAN) }),
      // 1 while Deliveries has the order and tells the customer: the works' own "on its way" e-mail then stays unsent.
      figure("van_tells", "int", "Deliveries tells the customer", { personal: false, formula: VAN_TELLS }),
      // 1 while the address may be corrected, and once the van has handed the order over: what the guard on the address
      // and the move above read.
      figure("address_open", "int", "Address may be corrected", { personal: false, formula: ADDRESS_OPEN }),
      figure("in_person", "int", "Handed over by the van", { personal: false, formula: { if: [{ and: [WITH_VAN, stageIs(VAN.delivered)] }, 1, 0] } }),
      // When the van set off with it: its jobs are dispatched from then on (`jobs.states.timed`).
      at("van_left_at", "Left with our own van", { ...opt, rules: { personal: false } }),
      // ── money at the door ──
      // Whether its customer pays the driver, and what the driver took money in when the order was made: only such an
      // order tells the driver an amount. Nobody else is ever asked at the door, a customer paying by the invoice least.
      bool("pay_driver", "Pays the driver", false),
      choice("driver_takes", "The driver takes", DRIVER_TAKES, { ...opt, rules: fromSetting("driver_takes") }),
      figure("pays_driver", "int", "Pays at the door", { formula: mark({ and: PAYS_DRIVER }) }),
      figure("pays_invoice", "int", "Pays by the invoice, delivered", { formula: mark({ and: [{ eq: ["delivery_method", "deliver"] }, { isNull: "pays_driver" }] }) }),
      money("driver_due", "To pay at the door", { formula: DRIVER_DUE }),
      // Announced, so a payment that comes in on the way changes what the driver asks for (the automation `van-driver-amount`).
      figure("driver_mark", "int", "To pay at the door, in hundredths", { announce: true, formula: DRIVER_MARK }),
      // What Deliveries was told, written by that automation and by nothing else: as it stood when the order was handed over.
      { ref: "driver_amount", type: "decimal", scale: "currency", nullable: true, label: l("Driver told to collect") },
      // When the works counted what the driver brought, whatever it was: an order is asked about once.
      at("driver_counted_at", "Driver's money counted", { ...opt, rules: { personal: false } }),
      figure("driver_brings", "int", "Driver's money to count", { formula: DRIVER_BRINGS }),
    ],
  },
  {
    // One configured line of an order: what is printed, its options, its ready-by and where it is on the floor.
    ref: "jobs",
    keep: KEPT_FOR_TAX,
    label: l("Job"),
    labelPlural: l("Jobs"),
    // Named by its order and its place in it ("MP-4129/1"), so two jobs of one order never read the same.
    keyField: "code",
    states: {
      column: "stage",
      initial: "prepress",
      moves: {
        // Nothing goes to press before its proof is approved.
        prepress: [{ to: "printing", requires: { where: [{ column: "proof_ok", eq: 1 }] } }, "cancelled"],
        printing: ["finishing", "ready", { to: "prepress", roles: ["owner"] }],
        finishing: ["ready", { to: "printing", roles: ["owner"] }],
        ready: ["collected", "dispatched", { to: "finishing", roles: ["owner"] }],
      },
      // An order the works' own van set off with is dispatched by Adminium, and its jobs after it.
      timed: [{ from: "ready", to: "dispatched", at: { column: "van_left_at" } }],
    },
    check: { by: { addOn: CUSTOMISER }, design: "design_id", paid: { table: "job_features", via: "job_id", feature: "feature" } },
    postings: [DESIGN_POSTING, ...VAN_ON_JOBS],
    // Plan 91: a handed-over job may be reviewed once, by its customer, kept by Forms & surveys, about its product. Only
    // an order the works may ask (`review_ask`, which holds the hand-over too), so an order from before the update is never
    // reviewed. Many buyers are businesses: the name shown is cut from the customer's "Name or business" ("Acme G."), and
    // staff see it on the Reviews screen, which says how new reviews go out.
    review: {
      by: { addOn: "forms" },
      needs: "reviews",
      about: { link: "product_id", name: "product_name" },
      when: { path: ["order_id", "review_ask"], in: [1] },
      person: ["order_id", "customer_id"],
      // A guest's order typed in somebody's address proves nothing: its own link reviews only a proved order (MOD-7).
      proved: ["order_id", "customer_proved"],
      shownName: { full: "name" },
      stamp: "reviewed_at",
      // How a review goes out, from the works' settings: checked first, published at once with flagged ones held, or
      // published at once; and the shop's switch, which holds the public read and every Publish (Adminium 0.4.0-rc.5).
      publish: { mode: { table: "settings", column: "reviews_publish" }, site: { table: "settings", column: "reviews_public" } },
    },
    columns: [
      id,
      fk("order_id", "orders", "Order", { index: true }),
      // Its order's MP- number, never typed: what the Jobs list names a job's order by (the link reads the customer's name).
      // "No.": a heading short enough for the list's narrow first column, beside the order's own "Order".
      text("order_number", 16, "No.", { ...opt, rules: always("order_id", "number") }),
      // Its place in the order (1, 2, …): the shop sends it; a job added on the dashboard or brought in without one is given the next.
      int("position", "Position", { ...opt, rules: { sequence: { gapless: true, scope: "order_id", sample: true } } }),
      // Its order's MP- number and its place, never typed: what the dashboard names a job by wherever it is linked or
      // picked ("MP-4129/1", the order's first job), as its proofs are named after it ("MP-4129/1 #2").
      text("code", 24, "Job", { ...opt, rules: { formula: { join: ["order_number", "/", "position"] } } }),
      ...configuration(true),
      // One piece's net weight, for a customs form: the line's own `weight_kg` is the whole run with its packing.
      figure("piece_grams", "decimal", "Net weight a piece (g)", { formula: PIECE_GRAMS }, 4),
      // A design in the Customiser, found by its code: the customer's browser sends the code, Adminium fills the link.
      text("design_code", 40, "Design code", opt),
      link("design_id", "designs", "Design", { lookup: { from: "design_code", table: { addOn: CUSTOMISER, table: "designs" }, column: "code" } }),
      // How long the work takes, as the rate card said when the job came in.
      figure("standard_days", "int", "Standard days", fromSetting("standard_days")),
      figure("express_days", "int", "Express days", fromSetting("express_days")),
      figure("proof_post_days", "int", "Proof post days", fromSetting("proof_post_days")),
      figure("change_days", "int", "Days a change adds", fromSetting("change_days")),
      // Its proofs: the latest one's answer, the changes asked, and the proofs the works posted.
      choice("proof_state", "Proof", PROOF_STATE_LABELS, { ...opt, rules: { rollup: { from: "proofs", via: "job_id", latest: { of: "state", by: "version" } } } }),
      // Every change asked of its proofs, those sent again since included: each keeps its day on the ready-by.
      figure("changes", "int", "Changes asked", { rollup: { from: "proofs", via: "job_id", sum: "asked_change" } }),
      figure("posted_proofs", "int", "Proofs by post", { rollup: { from: "proofs", via: "job_id", count: true, where: { column: "kind", eq: "post" } } }),
      figure("proof_ok", "int", "Ready for press", { formula: PROOF_OK }),
      figure("turnaround_days", "int", "Working days to ready", { formula: { add: [WORK_DAYS, PROOF_WAIT_DAYS] } }),
      // Counted from the order coming in, and again from the moment a change is asked or the proof approved: never
      // earlier than the day it said already (an approval days after a change keeps the day the customer was told; days
      // taken back on the dashboard leave the day as it is).
      date("ready_by", "Ready by", {
        ...opt,
        rules: notEarlier(stamp(
          {
            addWorkingDays: {
              from: "now",
              days: "turnaround_days",
              weekdays: WORKING_DAYS,
              cutoff: CUTOFF,
              closures: { table: "closures", from: "from_date", to: "to_date", active: "active" },
            },
          },
          DATED,
        )),
      }),
      // The first day of the works' own van after that; the order takes its last job's (`orders.est_van_day`).
      date("van_after", "Van's day counted from", { ...opt, rules: stamp(dayAfter("ready_by"), DATED) }),
      date("est_van_day", "Van's day, if made in time", { ...opt, rules: stamp(vanDays("van_after"), DATED) }),
      // Its artwork: how many files, and the warnings the customer accepted on them.
      figure("artwork_count", "int", "Artwork files", { rollup: { from: "artwork", via: "job_id", count: true } }),
      figure("warnings_accepted", "int", "Warnings accepted", { rollup: { from: "artwork", via: "job_id", count: true, where: { column: "accepted", eq: true } } }),
      choice("stage", "Stage", STAGE_LABELS, {
        default: "prepress",
        tones: { prepress: "info", printing: "warn", finishing: "accent", ready: "pos", collected: "neutral", dispatched: "neutral", cancelled: "danger" },
      }),
      // Prepress has looked the files over: the customer's stage strip says "Artwork checked".
      bool("artwork_checked", "Artwork checked", false),
      at("artwork_checked_at", "Artwork checked", { ...opt, rules: stamp("now", { column: "artwork_checked", values: [true] }) }),
      at("printing_at", "On the press", { ...opt, rules: stamp("now", onState("stage", "printing")) }),
      at("finishing_at", "Into finishing", { ...opt, rules: stamp("now", onState("stage", "finishing")) }),
      at("ready_at", "Ready", { ...opt, rules: stamp("now", onState("stage", "ready")) }),
      text("printed_by", 80, "Printed by", { ...opt, rules: stamp("user-name", onState("stage", "printing")) }),
      at("handed_over_at", "Handed over", { ...opt, rules: stamp("now", onState("stage", "collected", "dispatched")) }),
      // Cancelled: its order no longer charges for it, weighs it or waits on it, and its invoice leaves it out.
      at("cancelled_at", "Cancelled", { ...opt, rules: stamp("now", onState("stage", "cancelled")) }),
      // Still on the floor: in prepress, on the press or in finishing. Its order is ready once none is.
      figure("on_floor", "int", "On the floor", { formula: ON_FLOOR }),
      // What its runs spoiled, added up: sheets for sheet work, metres of the roll for large format.
      figure("spoiled_sheets", "decimal", "Spoiled", { rollup: { from: "spoils", via: "job_id", sum: "qty" } }, 2),
      text("works_note", 280, "Works note", opt),
      // Stamped by Adminium when its review is taken: a job is reviewed once (plan 91).
      at("reviewed_at", "Reviewed", { ...opt, rules: { personal: false } }),
      // What the driver of the works' own van hands over for it: "500 × Business cards".
      text("parcel_name", 110, "Parcel", { ...opt, rules: { personal: false, formula: { join: ["qty", " \u00d7 ", "product_name"] } } }),
      // Its price on the order's invoice, which prints the tax under the lines.
      figure("order_vat", "int", "Its order's prices include VAT", { personal: false, copy: { via: "order_id", from: "vat_in_prices", mode: "always", follow: true } }),
      figure("order_tax_rate", "decimal", "Its order's tax rate (%)", { copy: { via: "order_id", from: "tax_rate", mode: "always", follow: true } }, 2),
      money("net_price", "Price before tax", { formula: NET_PRICE }),
      // What its price is in: an e-mail prints it by the job's own row. (The order's own `currency` waits on its jobs, so a
      // job cannot follow it: the day's it was placed.)
      { ...text("currency", 3, "Currency", { ...opt, rules: { personal: false, ...always("order_id", "placed_currency") } }), hidden: true },
      // When its order left with the van: the job is dispatched then.
      at("van_left_at", "Left with our own van", { ...opt, rules: { personal: false, copy: { via: "order_id", from: "van_left_at", mode: "always", follow: true } } }),
    ],
  },
  {
    // The Customiser's priced features a job pays for: one a row, each named by its option.
    ref: "job_features",
    keep: KEPT_FOR_TAX,
    label: l("Feature on a job"),
    labelPlural: l("Features on jobs"),
    keyField: "feature",
    unique: [["job_id", "option_id"]],
    columns: [
      id,
      fk("job_id", "jobs", "Job"),
      fk("option_id", "options", "Option", {
        rules: { linkable: { where: [{ column: "kind", eq: "feature" }, { column: "active", eq: true }], same: [{ column: "product_id", as: "job_id.product_id" }] } },
      }),
      text("feature", 40, "Feature", { ...opt, rules: always("option_id", "feature_code") }),
      // The Customiser's feature itself, for the works' screens: a link into an add-on is a person's to name, never a copy.
      link("feature_id", "features", "Customiser feature"),
      text("name", 80, "Name", { ...opt, rules: always("option_id", "name") }),
      money("price", "Price", always("option_id", "price")),
    ],
  },
  {
    // A file the customer sent for a job, with the checks their browser showed them and whether they accepted its warnings.
    ref: "artwork",
    label: l("Artwork"),
    labelPlural: l("Artwork"),
    keyField: "name",
    columns: [
      id,
      fk("job_id", "jobs", "Job", { index: true }),
      // Whose it is, never typed: the job's order, and that order's customer, so erasing them takes the file.
      fk("order_id", "orders", "Order", { ...opt, rules: always("job_id", "order_id") }),
      fk("customer_id", "customers", "Customer", { ...opt, rules: always("order_id", "customer_id") }),
      text("name", 160, "File name"),
      text("file", 64, "File", {
        ...opt,
        rules: { file: { accept: ["pdf", "jpeg", "tiff"], maxBytes: 104857600, upload: { kinds: ["pdf", "jpg", "tiff"], maxBytes: 104857600 } } },
      }),
      choice("side", "Side", { front: "Front", back: "Back", both: "Both sides" }, opt),
      // What the checks said, as shown: each row's level and words. Advice: a person checks every file.
      { ref: "checks", type: "json", nullable: true, label: l("Checks shown") },
      bool("accepted", "Warnings accepted", false),
      at("uploaded_at", "Sent", { ...opt, rules: stamp("now", onCreate) }),
    ],
  },
  {
    // A proof of a job: a PDF the works sends, numbered per job. The customer approves it or asks for a change.
    ref: "proofs",
    label: l("Proof"),
    labelPlural: l("Proofs"),
    keyField: "title",
    states: {
      column: "state",
      initial: "sent",
      moves: {
        sent: ["approved", "change_asked", "superseded"],
        change_asked: ["superseded"],
      },
      // A proof is made with its PDF: the one it sends again stays the customer's to answer until there is a new one to open.
      // The works' screens always send one; a proof added on the dashboard without it is refused. An import and the sample
      // bring in history, which Adminium never holds to this.
      create: { requires: { where: [{ column: "file", isNull: false }] } },
      // A proof sent again: the job's earlier proof still out (waiting, or with a change asked) is sent again, in the same write, whoever makes it.
      supersedes: { by: "job_id", from: ["sent", "change_asked"], to: "superseded" },
    },
    columns: [
      id,
      fk("job_id", "jobs", "Job", { index: true }),
      // The job's order, never typed: a proof cannot name one order and another's job.
      fk("order_id", "orders", "Order", { ...opt, rules: always("job_id", "order_id") }),
      // The order's customer, never typed: the PDF sent them shows their design, so erasing them takes it.
      fk("customer_id", "customers", "Customer", { ...opt, rules: always("order_id", "customer_id") }),
      int("version", "Proof", { ...opt, rules: { sequence: { gapless: true, scope: "job_id", sample: true } } }),
      // Its order's MP- number and its job's place in the order, never typed: with its own number, what a proof is called
      // wherever it is linked or opened ("MP-4129/1 #2", the second proof of the order's first job).
      text("order_number", 16, "No.", { ...opt, rules: { copy: { via: "order_id", from: "number", mode: "always", follow: true } } }),
      int("job_position", "Position", { ...opt, rules: { copy: { via: "job_id", from: "position", mode: "always", follow: true } } }),
      text("title", 40, "Proof name", { ...opt, rules: { formula: { join: ["order_number", "/", "job_position", " #", "version"] } } }),
      // By e-mail, or printed and posted: the order's choice, or the works' own at its cost.
      choice("kind", "Sent", { email: "By e-mail", post: "Printed, by post" }, { default: "email" }),
      text("file", 64, "Proof PDF", { ...opt, rules: { file: { accept: ["pdf"], maxBytes: 104857600 } } }),
      // When it was given its PDF: a proof added on the dashboard with none (before 0.2.4) never had one, which the customer's page tells
      // from a PDF erased with their data, and which is never e-mailed (`outbox.ts`).
      at("file_added_at", "PDF added", { ...opt, rules: stamp("now", { column: "file", filled: true }) }),
      // Stamped on every proof made from 0.2.3. An update adds both columns empty on the proofs already there, which all
      // came from the works' screens with their PDF: a proof with neither stamp had one (its PDF erased, when it is gone).
      at("recorded_at", "Recorded", { ...opt, rules: stamp("now", onCreate) }),
      // The language its order was placed in: its e-mail is written in it.
      { ...language("language"), rules: always("order_id", "language") },
      // The Customiser's version of the design this proof shows, when the job has one.
      link("design_version_id", "design_versions", "Design version"),
      text("note", 280, "Note to the customer", opt),
      choice("state", "Answer", PROOF_STATE_LABELS, { default: "sent", tones: { sent: "info", approved: "pos", change_asked: "warn", superseded: "neutral" } }),
      // What the customer asked to change, in their words.
      text("change_note", 400, "What to change", opt),
      at("sent_at", "Sent", { ...opt, rules: stamp("now", onCreate) }),
      text("sent_by", 80, "Sent by", { ...opt, rules: stamp("user-name", onCreate) }),
      at("answered_at", "Answered", { ...opt, rules: stamp("now", onState("state", "approved", "change_asked")) }),
      // 1 once the customer asked a change of it, whatever became of it since: what the job counts its change days from.
      // Never named after a state ("change_asked"): Adminium 0.3.52 cannot add such a column on Postgres or MySQL.
      figure("asked_change", "int", "Change asked", { formula: CHANGE_ASKED }),
    ],
  },
  {
    // Sheets a job's run spoiled (metres of the roll for large format): one row each time the press says so.
    ref: "spoils",
    label: l("Spoilage"),
    labelPlural: l("Spoilage"),
    keyField: "qty",
    postings: SPOIL_POSTINGS,
    columns: [
      id,
      fk("job_id", "jobs", "Job", { index: true }),
      fk("order_id", "orders", "Order", { ...opt, rules: always("job_id", "order_id") }),
      // The stock the job runs on: what Inventory takes the spoiled sheets off.
      fk("material_id", "materials", "Stock", { ...opt, rules: always("job_id", "material_id") }),
      num("qty", 2, "Spoiled", { rules: { validation: { min: 0.01, max: 5000 } } }),
      text("note", 200, "Note", opt),
      at("spoiled_at", "Recorded", { ...opt, rules: stamp("now", onCreate) }),
      text("spoiled_by", 80, "Recorded by", { ...opt, rules: stamp("user-name", onCreate) }),
    ],
  },
  {
    // Money taken for an order. Online, Adminium writes the row once the payment service confirms it (its reference,
    // the service, the moment), and only a refund changes it after: Adminium writes what went back. A payment taken by
    // hand (at the counter: card on the works' own terminal with the approval code and the card's last four from its
    // slip, or cash) is written by Adminium too, as the person who took it, never for more than is due.
    ref: "payments",
    keep: KEPT_FOR_TAX,
    label: l("Payment"),
    labelPlural: l("Payments"),
    keyField: "method",
    columns: [
      id,
      fk("order_id", "orders", "Order", { index: true }),
      price("amount", "Amount", { rules: { validation: { min: 0.01 } } }),
      choice("method", "Way paid", PAYMENT_METHODS, { tones: { online: "info", card: "neutral", cash: "neutral", "bank-transfer": "neutral", cheque: "neutral", other: "neutral" } }),
      at("paid_at", "Paid", opt),
      // The online payment's own reference: Adminium writes it once, nobody else ever does.
      text("payment_ref", 64, "Payment reference", { ...opt, unique: true }),
      text("provider", 40, "Payment service", opt),
      text("currency", 3, "Currency", opt),
      // What was given back of it, online: Adminium writes the total refunded.
      price("refunded", "Refunded", { default: 0 }),
      money("net_amount", "Kept", { formula: { sub: ["amount", { coalesce: ["refunded", 0] }] } }),
      text("approval_code", 12, "Approval code", { ...opt, rules: { validation: { minLength: 1, maxLength: 12 } } }),
      text("card_last4", 4, "Card's last four digits", { ...opt, rules: { validation: { minLength: 4, maxLength: 4 } } }),
      text("note", 200, "Note", opt),
      text("taken_by", 80, "Recorded by", { ...opt, rules: stamp("user-name", onCreate) }),
    ],
  },
  {
    // A quote the customer saved: its own MQ- number, the same rate card and the same totals as an order.
    ref: "saved_quotes",
    label: l("Saved quote"),
    labelPlural: l("Saved quotes"),
    keyField: "number",
    columns: [
      id,
      int("number_seq", "Number (running)", { ...opt, rules: { sequence: { gapless: true, startSetting: setting("first_quote_number") } } }),
      text("number", 16, "Number", { ...opt, unique: true, rules: { format: { from: "number_seq", prefixSetting: setting("quote_prefix") } } }),
      // The customer's own name for it; they may rename it.
      text("label", 80, "Name", opt),
      text("name", 80, "Name or business", { ...opt, semantic: "name" }),
      text("email", 254, "E-mail", { semantic: "email", rules: { validation: { format: "email" } } }),
      language("language"),
      fk("customer_id", "customers", "Customer", opt),
      ...basketMoney("quote_lines", "quote_id", QUOTE_DELIVERY),
      // What its amounts are in: the works' currency the day it was saved.
      text("currency", 3, "Currency", { ...opt, rules: { personal: false, default: { from: "connection.currency" } } }),
      at("created_at", "Saved", { ...opt, rules: stamp("now", onCreate) }),
      // The quote's own link, e-mailed to the customer.
      text("link_token", 16, "Link code", { ...opt, rules: { code: { length: 16, hiddenFromStaff: true } } }),
      at("link_expires", "Link works until", { ...opt, rules: stamp({ moment: { column: "created_at", plus: { days: 365 } } }, { columns: ["created_at"] }) }),
      bool("link_stopped", "Link stopped", false),
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
    ],
  },
  {
    ref: "quote_lines",
    label: l("Quote line"),
    labelPlural: l("Quote lines"),
    keyField: "product_name",
    columns: [
      id,
      fk("quote_id", "saved_quotes", "Quote", { index: true }),
      int("position", "Position", opt),
      ...configuration(false),
      { ...text("currency", 3, "Currency", { ...opt, rules: { personal: false, copy: { via: "quote_id", from: "currency", mode: "always", follow: true } } }), hidden: true },
      // A design the customer made for it, kept so the quote orders again with it: found by its code, as a job's is.
      text("design_code", 40, "Design code", opt),
      link("design_id", "designs", "Design", { lookup: { from: "design_code", table: { addOn: CUSTOMISER, table: "designs" }, column: "code" } }),
    ],
  },
  {
    // A free pack of the works' papers and finishes: one to an address.
    ref: "sample_requests",
    label: l("Sample pack"),
    labelPlural: l("Sample packs"),
    keyField: "name",
    states: { column: "status", initial: "new", moves: { new: ["posted"] } },
    columns: [
      id,
      choice("status", "Status", { new: "To post", posted: "Posted" }, { default: "new", tones: { new: "info", posted: "pos" } }),
      text("name", 80, "Name or business", { semantic: "name" }),
      text("email", 254, "E-mail", { semantic: "email", rules: { validation: { format: "email" } } }),
      text("address_line1", 120, "Address", { rules: { normalize: "trim" } }),
      text("address_line2", 120, "Address, second line", opt),
      text("town", 80, "Town"),
      text("postcode", 16, "Postcode", { rules: { normalize: "code" } }),
      // The address as one code, upper case without spaces: a second pack to it is refused.
      text("address_key", 160, "Address as a code", { ...opt, unique: true, rules: { formula: { join: ["postcode", "address_line1"] }, normalize: "code" } }),
      language("language"),
      at("created_at", "Asked", { ...opt, rules: stamp("now", onCreate) }),
      at("posted_at", "Posted", { ...opt, rules: stamp("now", onState("status", "posted")) }),
      text("posted_by", 80, "Posted by", { ...opt, rules: stamp("user-name", onState("status", "posted")) }),
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
    ],
  },
  {
    // A stock the customer ticked to see in their sample pack: one a row.
    ref: "sample_stocks",
    label: l("Stock in a sample pack"),
    labelPlural: l("Stocks in sample packs"),
    keyField: "material_id",
    unique: [["request_id", "material_id"]],
    columns: [
      id,
      fk("request_id", "sample_requests", "Sample pack"),
      fk("material_id", "materials", "Stock", { rules: { linkable: { where: [{ column: "active", eq: true }] } } }),
    ],
  },
  WITHDRAWALS,
  {
    ref: "messages",
    label: l("E-mail"),
    labelPlural: l("E-mails"),
    keyField: "kind",
    columns: [
      id,
      choice("kind", "Kind", KIND_NAMES),
      // `held`: a cancellation's receipt past the day's cap (legal-kit's `dailyCap`), kept until staff let it go.
      choice("status", "Status", { queued: "Going out", sent: "Sent", failed: "Not sent", skipped: "Skipped", held: "Held: today's limit reached" }, {
        default: "queued",
        tones: { queued: "info", sent: "pos", failed: "danger", skipped: "neutral", held: "warn" },
      }),
      text("to_address", 254, "Sent to", { ...opt, semantic: "email" }),
      text("language", 16, "Language", opt),
      fk("order_id", "orders", "Order", opt),
      // The job a review request is about: what its link reviews (copied from the order's own `line_id`, plan 91).
      fk("line_id", "jobs", "Job", opt),
      fk("proof_id", "proofs", "Proof", opt),
      fk("quote_id", "saved_quotes", "Quote", opt),
      fk("sample_id", "sample_requests", "Sample pack", opt),
      fk("customer_id", "customers", "Customer", opt),
      // A cancellation's receipt, to the address the customer typed.
      fk("withdrawal_id", "withdrawals", "Cancellation", opt),
      at("due", "Due", opt),
      at("created_at", "Created", { ...opt, rules: stamp("now", onCreate) }),
      at("sent_at", "Sent", opt),
      text("error", 500, "What went wrong", opt),
      text("repeat_key", 64, "Resend key", opt),
      choice("skip_reason", "Why it was skipped", {
        overtaken: "A later e-mail took its place",
        paid: "Paid",
        void: "Void",
        "no-longer-needed": "No longer needed",
        "by-hand": "Skipped by hand",
      }, opt),
    ],
  },
];

export const TABLE_REFS = TABLES.map((t) => t.ref);

/** The figures a line, an order and a quote are priced by: each Adminium's, never typed. */
export const PRICED = [
  "jobs.price",
  "jobs.weight_kg",
  "quote_lines.price",
  "quote_lines.weight_kg",
  "orders.tube",
  "saved_quotes.tube",
] as const;

/**
 * A line's quote, as its breakdown shows it: each amount ex tax, in the order
 * the quote panel lists them, and the line's price at the bottom. An empty
 * amount is a line the job does not take.
 */
export const BREAKDOWN = [
  "setup",
  "print_charge",
  "material_charge",
  ...FINISH_LINES.map(({ group }) => `${group}_charge` as const),
  "minimum_charge",
  "packaging_charge",
  "proof_charge",
  "express_charge",
  "cap_charge",
  "price",
] as const;

/** A job's breakdown line a saved quote's line has not: the design's priced features. */
export const JOB_BREAKDOWN = ["features_charge"] as const;

/** What the breakdown's words are counted from: sheets, up, the rates and the break. */
export const BREAKDOWN_DETAIL = [
  "each",
  "up",
  "sheets",
  "print_rate",
  "sheet_rate",
  "material_rate",
  "multiplier",
  "next_qty",
  "area_each",
  "area_total",
  "perimeter_m",
  ...FINISH_LINES.map(({ group }) => `${group}_price` as const),
  "packaging_price",
  "express_percent",
  "weight_kg",
  "rolls",
] as const;
