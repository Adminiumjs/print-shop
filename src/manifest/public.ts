/**
 * What the customer side's pages may read and write, through three browser
 * keys.
 *
 * The `customer` key is the shop's: the rate card and the catalogue (the
 * products in the shop with their options, the materials, sizes, finishes,
 * breaks, packaging, delivery bands and the rules that say which finish is
 * not offered on what), the closures, the works' public settings; placing an
 * order with its jobs, their features and their artwork in one write, priced
 * by Adminium and checked against the total the customer saw; saving a quote;
 * asking for a sample pack. A customer who signs in with a link or code
 * e-mailed to them reads their own orders, jobs, artwork, proofs and saved
 * quotes, answers a proof (approve it, or ask for a change), renames a quote,
 * and answers a delivery quote (accept it, or collect instead).
 *
 * The `order` key opens one order by the code in its own link (the link its
 * confirmation e-mail carries, and the one the confirmation page is handed
 * once), with the same reads and answers. The `quote` key opens one saved
 * quote by its own link.
 *
 * The Customiser declares its own entries on the `customer` key (its
 * catalogue for this shop, a customer's design and its link), not here.
 *
 * What never leaves through these keys: anybody else's order, who in the works
 * did what, the works' notes, an order's link code and retry key, the stock.
 */
import { withdrawEntry } from "@adminiumjs/legal-kit/manifest";

import { NEW_THEME_COLUMNS } from "../shop/theme.ts";
import { NEWS_TICK } from "./people.ts";
import { BREAKDOWN, BREAKDOWN_DETAIL, JOB_BREAKDOWN } from "./tables.ts";

/** Where the works' own van is with an order, as its customer sees it. How it ended is told as a figure: a reason the works wrote for itself stays with the works. */
export const DELIVERY_SELECT = ["delivery_stage", "delivery_how", "delivered_at", "window_from", "window_to", "delivery_day", "again_on", "driver_brings"];

/** What a customer sees of an order: its progress, their details, what it costs. */
export const ORDER_SELECT = [
  "id",
  "number",
  "status",
  "name",
  "email",
  "address_line1",
  "address_line2",
  "town",
  "postcode",
  "delivery_method",
  "dhl_service",
  "item_count",
  "goods_total",
  "weight_kg",
  "delivery_band_id",
  "delivery",
  "delivery_to_quote",
  "delivery_quote",
  "delivery_quote_state",
  "subtotal",
  "tax_rate",
  // 1 when its prices include VAT (the tax line is the VAT inside the total), 0 when tax was added on top.
  "vat_in_prices",
  "tax",
  "total",
  // What it comes to with the works' delivery quote on it: the figure above "Accept and pay".
  "quote_tax",
  "quote_total",
  "placed_at",
  "ready_by",
  "ready_at",
  "collected_at",
  "dispatched_at",
  "tracking",
  "carrier",
  "cancelled_at",
  "link_expires",
  // What was paid and is still to pay, and whether it can be paid now: never a payment's own row.
  "paid_in",
  "paid",
  "paid_online",
  "due",
  "last_paid_at",
  "pay_open",
  // What its amounts are in, once that is settled.
  "currency",
  // Our own van: its day, how far the delivery is, and whether the driver is paid at the door.
  "by_van",
  "est_van_day",
  "van_day",
  "pays_driver",
  "driver_takes",
  ...DELIVERY_SELECT,
];

/** What placing an order answers: its figures, never the customer's own details back. */
export const PLACED_SELECT = ORDER_SELECT.filter((column) => !["name", "email", "address_line1", "address_line2", "town", "postcode", ...DELIVERY_SELECT].includes(column));

/** A job's configuration, as the customer chose it and the rate card priced it. */
export const CONFIG_SELECT = [
  "product_id",
  "product_name",
  "product_kind",
  "qty",
  "material_option_id",
  "material_id",
  "size_option_id",
  "size_id",
  "width_mm",
  "height_mm",
  "sides_option_id",
  "sides",
  "lamination_option_id",
  "look",
  "spot_uv_option_id",
  "corners_option_id",
  "edges_option_id",
  "canvas_option_id",
  "packaging_id",
  "proof_by_post",
  "express",
  "price",
  "weight_kg",
  // How the rate card priced it: each line of the breakdown, and what its words are counted from.
  ...BREAKDOWN.filter((c) => c !== "price"),
  ...BREAKDOWN_DETAIL.filter((c) => c !== "weight_kg"),
];
/** What a customer chooses for a job: never its price, weight or anything Adminium works out. */
export const CONFIG_WRITABLE = [
  "product_id",
  "qty",
  "material_option_id",
  "size_option_id",
  "width_mm",
  "height_mm",
  "sides_option_id",
  "lamination_option_id",
  "look",
  "spot_uv_option_id",
  "corners_option_id",
  "edges_option_id",
  "canvas_option_id",
  "packaging_id",
  "proof_by_post",
  "express",
];

export const JOB_SELECT = [
  "id",
  "order_id",
  "position",
  // Its name ("MP-4129/1"): the customer's pages say which of an order's jobs a proof is of.
  "code",
  ...CONFIG_SELECT,
  // What the design's priced features add, a line of the job's breakdown.
  ...JOB_BREAKDOWN,
  "design_id",
  // The design's code: the customer's own pages open each design by it (Your designs).
  "design_code",
  "proof_state",
  "changes",
  "turnaround_days",
  "ready_by",
  "artwork_count",
  "warnings_accepted",
  "stage",
  "artwork_checked_at",
  "printing_at",
  "finishing_at",
  "ready_at",
  "handed_over_at",
];
export const FEATURE_SELECT = ["id", "job_id", "option_id", "feature", "feature_id", "name", "price"];
export const ARTWORK_SELECT = ["id", "job_id", "name", "file", "side", "checks", "accepted", "uploaded_at"];
export const PROOF_SELECT = ["id", "order_id", "job_id", "version", "kind", "file", "file_added_at", "recorded_at", "design_version_id", "note", "state", "change_note", "sent_at", "answered_at"];

export const QUOTE_SELECT = [
  "id",
  "number",
  "label",
  "name",
  "email",
  "delivery_method",
  "item_count",
  "goods_total",
  "weight_kg",
  "delivery_band_id",
  "delivery",
  "delivery_to_quote",
  "subtotal",
  "tax_rate",
  "vat_in_prices",
  "tax",
  "total",
  // What its amounts are in.
  "currency",
  "created_at",
  "link_expires",
];
export const QUOTE_LINE_SELECT = ["id", "quote_id", "position", ...CONFIG_SELECT, "design_id", "design_code"];

/** The customer's answer to a proof: approve it, or ask for a change in their own words, while it waits. */
const ANSWER = {
  writable: ["state", "change_note"],
  writableValues: { state: ["approved", "change_asked"] },
  writableWhen: { state: ["sent"] },
};

/** The customer's answer to the works' delivery quote: accept it, or collect from the works instead. */
const DELIVERY_ANSWER = {
  writable: ["delivery_quote_state", "delivery_method"],
  writableValues: { delivery_quote_state: ["accepted"], delivery_method: ["collect"] },
  writableWhen: { delivery_quote_state: ["sent"] },
};

/** A quote's own name, the one thing a customer changes on it. */
const RENAME = { writable: ["label"] };

/** An order's jobs, features, artwork and proofs, read where the order is; a proof answered there too. */
function underOrder(key?: string) {
  const keyed = key === undefined ? {} : { key };
  return [
    { table: "jobs", ...keyed, methods: ["GET"], level: "verified", visibleWith: { table: "orders", via: "order_id" }, select: JOB_SELECT },
    { table: "job_features", ...keyed, methods: ["GET"], level: "verified", visibleWith: { table: "jobs", via: "job_id" }, select: FEATURE_SELECT },
    { table: "artwork", ...keyed, methods: ["GET"], level: "verified", visibleWith: { table: "jobs", via: "job_id" }, select: ARTWORK_SELECT, files: ["file"] },
    { table: "proofs", ...keyed, methods: ["GET", "PATCH"], level: "verified", visibleWith: { table: "orders", via: "order_id" }, select: PROOF_SELECT, files: ["file"], ...ANSWER },
  ];
}

/** A quote's lines, read where the quote is. */
function underQuote(key?: string) {
  const keyed = key === undefined ? {} : { key };
  return [{ table: "quote_lines", ...keyed, methods: ["GET"], level: "verified", visibleWith: { table: "saved_quotes", via: "quote_id" }, select: QUOTE_LINE_SELECT }];
}

/**
 * What a look at one of the works' products is counted under on the owner's Visitors tab ("Products: views", "Top:
 * Products"): a read of one product's row, by its page, and never a list. Nothing else the shop reads is a look at
 * something for sale: an order, a saved quote, a job or a customer's details never is.
 */
export const COUNTED_PRODUCTS = "Products";

export const PRODUCT_SELECT = [
  "id",
  "code",
  "name",
  "family",
  "kind",
  "line",
  "from_qty",
  "default_width_mm",
  "default_height_mm",
  "max_width_mm",
  "max_height_mm",
  "icon",
  "photo",
  "base_id",
  "position",
];
export const OPTION_SELECT = ["id", "product_id", "kind", "code", "name", "material_id", "size_id", "sides", "finish_id", "coated", "price", "feature_code", "feature_id", "preselected", "position"];

/** The legal texts the shop's pages draw, and whether its EU parts show (worked out by Adminium: `eu_on`). */
export const LEGAL_SELECT = ["eu_on", "legal_notice", "terms", "privacy", "withdrawal_info"];

export const SETTINGS_SELECT = [
  "id",
  "works_name",
  // A reference's prefixes: the lookup knows a quote's from an order's.
  "ref_prefix",
  "quote_prefix",
  "address",
  "phone",
  "email",
  "hours",
  "about",
  // The works' own look: its logo (a picture served with the row), tagline and accent pair.
  "logo",
  "tagline",
  "accent",
  "accent_dark",
  // The built-in skin it wears, and whether it opens on its home page.
  "skin",
  "home_page",
  // The owner's theme over the skin (`src/shop/theme.ts`): an install a release behind serves none of them, and the
  // shop reads a missing column as empty (V9).
  ...NEW_THEME_COLUMNS,
  "tax_rate",
  // Whether the checkout asks a business customer for its VAT ID.
  "ask_vat_id",
  // The works' own country: the checkout names it beside the countries listed.
  "home_country",
  "setup",
  "standard_days",
  "express_days",
  "express_percent",
  "proof_post_price",
  "proof_post_days",
  "change_days",
  "sheet_width_mm",
  "sheet_height_mm",
  "large_format_minimum",
  "tube_max_mm",
  "artwork_max_mb",
  "min_dpi",
  "taking_orders",
  "sample_packs",
  // What the driver of the works' own van takes at the door: the checkout offers paying there by it.
  "driver_takes",
  // Whether the rate card's prices include VAT: the shop says "incl. VAT" or "plus VAT" by it, never works it out.
  "vat_in_prices",
  // Plan 91: whether the works asks for reviews (the checkout's box and notice show with it), whether the shop shows
  // them, and the works' own page on a review site. An install a release behind serves none: the shop asks nothing then.
  "reviews_on",
  "reviews_public",
  "review_link",
  // How a new review goes out: what the review page promises ("goes on our site now", or "we read it first").
  "reviews_publish",
  ...LEGAL_SELECT,
];

/** The order key: one order, by its own link. */
export const ORDER_KEY = "order";
/** The quote key: one saved quote, by its own link. */
export const QUOTE_KEY = "quote";

export const PUBLIC_KEYS = { [ORDER_KEY]: {}, [QUOTE_KEY]: {} };

/** A guest's create: a few a day from one address, a few an hour from one visitor. */
const PLAIN_ADDRESS = ["name", "town", { column: "address_line1", digits: 4, max: 120 }, { column: "address_line2", digits: 4, max: 120 }];

/**
 * "Cancel a contract", for anyone, signed in or not (§ 356a BGB; product research, not legal advice), as legal-kit
 * builds it (`withdrawEntry`): what was typed, stored as typed, `received_at` stamped by Adminium. NO LOOKUP: nothing
 * is read back but the reference and the time, so the answer is the same whether an order of that number exists or
 * not. Open on every customer surface, behind the human check, capped at 2 a day per address, 3 an hour per visitor
 * and 30 an hour for the works.
 */
const WITHDRAW = withdrawEntry();

export const PUBLIC_ACCESS = [
  // ── the customer who signs in with a link or code e-mailed to them ─────────
  {
    table: "customers",
    methods: ["GET"],
    select: ["name", "email"],
    claim: { verify: "email-link", email: "email" },
    humanCheck: true,
    // "Delete my details" also stops every link their orders were e-mailed with, takes back the newsletter, and empties
    // their copies the law does not keep, those on the van's stops among them (`people.ts`).
    forget: { columns: ["email", "name", "may_email"], stamp: "forgotten_at", links: true, copies: true },
  },
  { table: "orders", methods: ["GET", "PATCH"], level: "verified", claimedBy: { table: "customers", column: "customer_id" }, select: ORDER_SELECT, ...DELIVERY_ANSWER },
  ...underOrder(),
  { table: "saved_quotes", methods: ["GET", "PATCH"], level: "verified", claimedBy: { table: "customers", column: "customer_id" }, select: QUOTE_SELECT, ...RENAME },
  ...underQuote(),

  // ── the rate card, the catalogue and the calendar ────────────────────────────
  // A look at one product's page is counted for the Visitors tab (Adminium 0.3.98), under the name the works gives them.
  { table: "products", methods: ["GET"], select: PRODUCT_SELECT, filters: [{ column: "published", op: "eq", value: true }], pictures: ["photo"], counted: COUNTED_PRODUCTS },
  { table: "options", methods: ["GET"], select: OPTION_SELECT, filters: [{ column: "active", op: "eq", value: true }] },
  { table: "materials", methods: ["GET"], select: ["id", "code", "name", "short_name", "spec", "kind", "coated", "gsm", "rate", "roll_width_mm", "position"], filters: [{ column: "active", op: "eq", value: true }] },
  { table: "sizes", methods: ["GET"], select: ["id", "code", "name", "width_mm", "height_mm", "up", "up_upright", "up_rotated", "direct", "position"], filters: [{ column: "active", op: "eq", value: true }] },
  { table: "finishes", methods: ["GET"], select: ["id", "code", "name", "group", "basis", "price", "count", "position"], filters: [{ column: "active", op: "eq", value: true }] },
  { table: "breaks", methods: ["GET"], select: ["id", "min_qty", "multiplier"] },
  { table: "packaging", methods: ["GET"], select: ["id", "code", "name", "basis", "price", "product_kind", "position"], filters: [{ column: "active", op: "eq", value: true }] },
  { table: "delivery_bands", methods: ["GET"], select: ["id", "code", "name", "tube", "min_kg", "max_kg", "price", "position"] },
  { table: "delivery_countries", methods: ["GET"], select: ["id", "code", "price"], filters: [{ column: "active", op: "eq", value: true }] },
  // Where the works' own van goes, at what price: read with the rest of the rate card, so past a surface's door only.
  { table: "van_areas", methods: ["GET"], select: ["id", "name", "postcodes", "price", "max_kg", "position"], filters: [{ column: "active", op: "eq", value: true }] },
  { table: "option_rules", methods: ["GET"], select: ["id", "finish_group", "test", "gsm", "reason", "position"], filters: [{ column: "active", op: "eq", value: true }] },
  {
    table: "closures",
    methods: ["GET"],
    select: ["id", "from_date", "to_date", "reason"],
    filters: [
      { column: "active", op: "eq", value: true },
      { column: "to_date", op: "from-today" },
    ],
  },
  // On every customer surface (Adminium 0.3.83), a closed one too: they carry the legal texts and whether the EU parts
  // show, and the name the works' legal pages are drawn under.
  { table: "settings", methods: ["GET"], select: SETTINGS_SELECT, everySurface: true, pictures: ["logo"] },

  // ── placing an order ─────────────────────────────────────────────────────────
  {
    table: "orders",
    methods: ["POST"],
    humanCheck: true,
    level: "verified",
    select: PLACED_SELECT,
    // `legal_version`: the legal texts version the page showed (Adminium's `legalVersion`), sent only where the install's
    // own config says it takes one, so a build serving an install not yet updated sends none.
    // `no_review_request`: the box "Don't ask me to review this order" (plan 91, Q10), the customer's own for this order.
    writable: ["name", "email", "address_line1", "address_line2", "town", "postcode", "delivery_country_id", "phone", "vat_id", "language", "delivery_method", "van_area_id", "pay_driver", "client_key", "may_email", "legal_version", "no_review_request"],
    requires: ["name", "email", "delivery_method"],
    requireSetting: [{ table: "settings", column: "taking_orders" }],
    claimedBy: { table: "customers", column: "customer_id", optional: true },
    identity: { table: "customers", email: "email", link: "customer_id", fill: { name: "name", language: "language" } },
    consent: NEWS_TICK,
    shareLink: "link_token",
    anonymous: { perValue: { columns: ["email"], n: 10 }, perIpHour: 10, perKeyHour: 300, plainText: PLAIN_ADDRESS },
    children: {
      jobs: {
        via: "order_id",
        writable: [...CONFIG_WRITABLE, "design_code"],
        requires: ["product_id", "material_option_id", "sides_option_id"],
        select: JOB_SELECT.filter((c) => c !== "order_id"),
        position: "position",
        min: 1,
        max: 20,
        children: {
          job_features: { via: "job_id", writable: ["option_id"], select: FEATURE_SELECT.filter((c) => c !== "job_id"), max: 4 },
          artwork: {
            via: "job_id",
            writable: ["name", "file", "side", "checks", "accepted"],
            uploads: ["file"],
            requires: ["name", "file"],
            select: ARTWORK_SELECT.filter((c) => c !== "job_id"),
            max: 4,
          },
        },
      },
    },
    dryRun: true,
    expect: "total",
    clientKey: "client_key",
  },

  // ── saving a quote, and asking for a sample pack ─────────────────────────────
  {
    table: "saved_quotes",
    methods: ["POST"],
    humanCheck: true,
    level: "verified",
    select: QUOTE_SELECT.filter((c) => !["name", "email"].includes(c)),
    writable: ["label", "name", "email", "language", "delivery_method", "client_key"],
    requires: ["email", "delivery_method"],
    claimedBy: { table: "customers", column: "customer_id", optional: true },
    identity: { table: "customers", email: "email", link: "customer_id", fill: { name: "name", language: "language" } },
    shareLink: "link_token",
    anonymous: { perValue: { columns: ["email"], n: 10 }, perIpHour: 10, perKeyHour: 300, plainText: ["name", { column: "label", digits: 4, max: 80 }] },
    children: {
      quote_lines: {
        via: "quote_id",
        writable: [...CONFIG_WRITABLE, "design_code"],
        requires: ["product_id", "material_option_id", "sides_option_id"],
        select: QUOTE_LINE_SELECT.filter((c) => c !== "quote_id"),
        position: "position",
        min: 1,
        max: 20,
      },
    },
    dryRun: true,
    expect: "total",
    clientKey: "client_key",
  },
  {
    table: "sample_requests",
    methods: ["POST"],
    humanCheck: true,
    select: ["id", "status"],
    writable: ["name", "email", "address_line1", "address_line2", "town", "postcode", "language", "client_key"],
    requires: ["name", "email", "address_line1", "town", "postcode"],
    requireSetting: [{ table: "settings", column: "sample_packs" }],
    anonymous: { perValue: { columns: ["email"], n: 3 }, perIpHour: 3, perKeyHour: 60, plainText: PLAIN_ADDRESS },
    // The stocks ticked, each a link to a stock in use: one to twelve.
    children: { sample_stocks: { via: "request_id", writable: ["material_id"], requires: ["material_id"], select: ["id", "material_id"], min: 1, max: 12 } },
    clientKey: "client_key",
  },

  // ── "Cancel a contract" ──────────────────────────────────────────────────────
  WITHDRAW,

  // ── one order, by its own link ───────────────────────────────────────────────
  {
    table: "orders",
    key: ORDER_KEY,
    methods: ["GET", "PATCH"],
    select: ORDER_SELECT,
    claim: { by: "token", column: "link_token", expires: "link_expires", stopped: "link_stopped", own: true, address: "email" },
    ...DELIVERY_ANSWER,
  },
  ...underOrder(ORDER_KEY),

  // ── one saved quote, by its own link ─────────────────────────────────────────
  {
    table: "saved_quotes",
    key: QUOTE_KEY,
    methods: ["GET", "PATCH"],
    select: QUOTE_SELECT,
    claim: { by: "token", column: "link_token", expires: "link_expires", stopped: "link_stopped", own: true, address: "email" },
    ...RENAME,
  },
  ...underQuote(QUOTE_KEY),
];

/**
 * The ref Adminium gives each entry above, in order, as the customer side's
 * pages call it: the table's installed name (`printing_` and its ref), with
 * `_claimed` for an entry that opens a row by a claim, `_verified` for one
 * that reads at the verified level through a claim or a parent, and `_2` for
 * the second of the same. This is Adminium's naming (`publicEntryRefs`),
 * written out once so the pages need not work it out; the drift test holds it
 * to the entries.
 */
export const PUBLIC_REFS = {
  signIn: "printing_customers_claimed",
  myOrders: "printing_orders_verified",
  myJobs: "printing_jobs_verified",
  myFeatures: "printing_job_features_verified",
  myArtwork: "printing_artwork_verified",
  myProofs: "printing_proofs_verified",
  myQuotes: "printing_saved_quotes_verified",
  myQuoteLines: "printing_quote_lines_verified",
  products: "printing_products",
  options: "printing_options",
  materials: "printing_materials",
  sizes: "printing_sizes",
  finishes: "printing_finishes",
  breaks: "printing_breaks",
  packaging: "printing_packaging",
  deliveryBands: "printing_delivery_bands",
  deliveryCountries: "printing_delivery_countries",
  vanAreas: "printing_van_areas",
  optionRules: "printing_option_rules",
  closures: "printing_closures",
  settings: "printing_settings",
  placeOrder: "printing_orders_verified_2",
  saveQuote: "printing_saved_quotes_verified_2",
  samplePack: "printing_sample_requests",
  withdraw: "printing_withdrawals",
  orderByLink: "printing_orders_claimed",
  linkJobs: "printing_jobs_verified_2",
  linkFeatures: "printing_job_features_verified_2",
  linkArtwork: "printing_artwork_verified_2",
  linkProofs: "printing_proofs_verified_2",
  quoteByLink: "printing_saved_quotes_claimed",
  quoteLinkLines: "printing_quote_lines_verified_2",
} as const;
