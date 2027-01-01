/**
 * The Print Shop section in the dashboard: its pages, their forms and the
 * groups they sit in.
 *
 * The works' own screens (Today's board, the job ticket, the price list) are
 * the app's staff side, on their own address; these pages are the records
 * behind them: orders and their jobs, proofs and artwork, saved quotes and
 * sample packs, the rate card, the works' machines and closures, the
 * customers, the e-mails and the settings.
 *
 * Forms are v2 documents. A value Adminium works out (a total, a number, a
 * stamp) shows in a form and cannot be typed over.
 */
import { l, titles } from "./labels.ts";
import { FINISH_LINES } from "./tables.ts";

export const NAV_GROUPS = [
  { key: "orders", label: l("Orders"), order: 1 },
  { key: "rates", label: l("Rate card"), order: 2 },
  { key: "works", label: l("Works"), order: 3 },
  { key: "people", label: l("People"), order: 4 },
  { key: "manage", label: l("Manage"), order: 5 },
];

type Field = Record<string, unknown>;

/**
 * What staff read out to the buyer before they tick "Told about the review e-mail" (LEG-6): the shop's notice line.
 * Each language's own (a form's help may be one per language from Adminium 0.4.0-rc.5), each kept to the 200 letters
 * a help line takes; the works' Reviews screen shows it too, with the works' own address in it.
 */
export const TOLD_REVIEWS_SAY =
  "Read it out: “After this we'll e-mail you to ask for a review, with one reminder. You can say no at any time, at no cost: use the link in that e-mail or write to us.” Tick only once you have said it.";
const f = (column: string, more: Field = {}): Field => ({ column, ...more });
const title = (column: string): Field => ({ column, control: "title", span: 2 });
const wide = (column: string, control = "textarea"): Field => ({ column, control, span: 2 });
const toggle = (column: string): Field => ({ column, control: "toggle-row" });
const ref = (column: string): Field => ({ column, control: "reference" });
const money = (column: string): Field => ({ column, control: "currency" });
const number = (column: string): Field => ({ column, control: "number" });
const when = (column: string): Field => ({ column, control: "datetime" });
const rows = (relation: string, columns: Field[]): Field => ({ relation, control: "child-rows", span: 2, columns });
const form = (...sections: Field[][]) => ({
  form: { v: 2, sections: sections.map((fields, i) => ({ id: `s${String(i + 1)}`, fields })) },
});

/** A job's or a quote line's configuration, in its form. */
const CONFIG_FIELDS: Field[] = [
  ref("product_id"),
  f("qty", { control: "stepper" }),
  ref("material_option_id"),
  ref("size_option_id"),
  number("width_mm"),
  number("height_mm"),
  ref("sides_option_id"),
  ref("lamination_option_id"),
  f("look", { control: "segmented" }),
  ref("spot_uv_option_id"),
  ref("corners_option_id"),
  ref("edges_option_id"),
  ref("canvas_option_id"),
  ref("packaging_id"),
  toggle("proof_by_post"),
  toggle("express"),
];

/**
 * How the rate card priced a job, in its form: each amount of the breakdown
 * and its price, then what they were counted from. Adminium's, never typed.
 */
const PRICE_SECTIONS: Field[][] = [
  [money("setup"), money("print_charge"), money("material_charge"), ...FINISH_LINES.map(({ group }) => money(`${group}_charge`)), money("minimum_charge"), money("features_charge"), money("packaging_charge"), money("proof_charge"), money("express_charge"), money("cap_charge"), money("price")],
  [number("up"), number("sheets"), money("print_rate"), number("sheet_rate"), money("material_rate"), number("multiplier"), number("next_qty"), money("next_work"), number("area_each"), number("area_total"), number("perimeter_m"), number("weight_kg"), number("rolls")],
];

/** An order's or a quote's money, in its form. */
const MONEY_FIELDS: Field[] = [
  f("delivery_method", { control: "segmented" }),
  number("weight_kg"),
  number("tube"),
  ref("delivery_band_id"),
  money("delivery"),
  money("goods_total"),
  money("subtotal"),
  number("tax_rate"),
  money("tax"),
  money("total"),
];

/** A records page whose list opens on these columns, in this order (1 to 8 of its table's), beside its form. */
const listed = (columns: string[], config: Record<string, unknown>) => ({ ...config, columns });

interface PageSpec {
  ref: string;
  title: string;
  group: string;
  icon: string;
  order: number;
  table: string;
  config: Record<string, unknown>;
}

const SPECS: PageSpec[] = [
  // ── orders ─────────────────────────────────────────────────────────────────
  {
    ref: "printing-orders",
    title: "Orders",
    group: "orders",
    icon: "receipt",
    order: 1,
    table: "orders",
    config: form(
      [title("number"), f("status", { control: "segmented" }), when("placed_at"), f("ready_by", { control: "date" })],
      [f("name"), f("email", { control: "email" }), f("address_line1"), f("address_line2"), f("town"), f("postcode"), f("country"), f("phone", { control: "phone" }), f("vat_id"), f("language")],
      [
        rows("jobs", [
          { column: "product_id", control: "reference", width: "2fr" },
          { column: "qty", width: "90px" },
          { column: "stage", width: "110px" },
          { column: "ready_by", width: "120px" },
          { column: "price", control: "currency", width: "110px" },
        ]),
      ],
      MONEY_FIELDS,
      [
        rows("payments", [
          { column: "paid_at", control: "datetime", width: "1.4fr" },
          { column: "method", width: "1fr" },
          { column: "amount", control: "currency", width: "110px" },
          { column: "refunded", control: "currency", width: "110px" },
        ]),
      ],
      [money("paid"), money("due"), when("last_paid_at")],
      [f("dhl_service"), money("delivery_quote"), f("delivery_quote_state", { control: "segmented" }), when("delivery_quote_sent_at"), when("delivery_quote_accepted_at")],
      [when("ready_at"), when("collected_at"), when("dispatched_at"), f("handed_over_by"), f("carrier"), f("tracking"), f("label_carrier"), f("label_tracking"), when("cancelled_at"), wide("cancel_reason", "text")],
      // The works' own van, and what Deliveries last said of it: shown for an order that goes with it.
      [
        ref("van_area_id"),
        toggle("by_van"),
        ...[toggle("pay_driver"), f("van_day", { control: "date" }), f("delivery_state", { control: "segmented" }), f("delivery_day", { control: "date" }), when("window_from"), when("window_to"), when("delivered_at"), f("delivery_note"), f("again_on", { control: "date" }), money("driver_amount"), when("driver_counted_at")].map((field) => ({ ...field, showWhen: { field: "by_van", in: [1] } })),
      ],
      [ref("customer_id"), number("warnings_accepted"), when("link_expires"), toggle("link_stopped")],
      // Plan 91: how it was made, and its review request. An order made here is asked only when staff tell the buyer,
      // and the sentence to read out sits under the tick (LEG-6). The tick is said when the order is made, never after.
      [f("channel", { control: "segmented" }), { ...toggle("told_reviews"), help: l(TOLD_REVIEWS_SAY) }, toggle("no_review_request"), when("review_ask_from"), ref("line_id"), number("review_ask")],
    ),
  },
  {
    ref: "printing-jobs",
    title: "Jobs",
    group: "orders",
    icon: "clipboard-list",
    order: 2,
    table: "jobs",
    // The list opens on what the floor works from: the job's name (its order's number and its place), its customer, the product and its quantity, where it is, its proof, the day it is due.
    config: listed(["code", "order_id", "product_name", "qty", "stage", "proof_state", "ready_by"], form(
      [title("product_name"), ref("order_id"), f("stage", { control: "segmented" }), f("ready_by", { control: "date" })],
      CONFIG_FIELDS,
      ...PRICE_SECTIONS,
      [f("design_code")],
      [f("proof_state", { control: "segmented" }), number("changes"), number("turnaround_days"), toggle("artwork_checked"), number("artwork_count"), number("warnings_accepted")],
      [when("printing_at"), f("printed_by"), when("finishing_at"), when("ready_at"), when("handed_over_at"), number("spoiled_sheets"), wide("works_note", "text")],
      // Plan 91: stamped by Adminium when its review is taken, never typed.
      [when("reviewed_at")],
    )),
  },
  {
    ref: "printing-proofs",
    title: "Proofs",
    group: "orders",
    icon: "file-check",
    order: 3,
    table: "proofs",
    config: form(
      // A job is picked by its name (its order's number and its place), its product under it, among the chosen order's jobs only.
      [ref("order_id"), { ...ref("job_id"), reference: { name: "code", detail: ["product_name"], scope: { field: "order_id", column: "order_id" } } }, number("version"), f("state", { control: "segmented" })],
      // A proof is made with its PDF (`states.create`): the form asks for it.
      [f("kind", { control: "segmented" }), f("file", { required: true }), wide("note", "text"), wide("change_note", "text")],
      [when("sent_at"), f("sent_by"), when("answered_at")],
    ),
  },
  {
    ref: "printing-artwork",
    title: "Artwork",
    group: "orders",
    icon: "file-image",
    order: 4,
    table: "artwork",
    config: form([ref("job_id"), title("name"), f("file"), f("side", { control: "segmented" }), toggle("accepted"), when("uploaded_at")]),
  },
  {
    ref: "printing-quotes",
    title: "Saved quotes",
    group: "orders",
    icon: "bookmark",
    order: 5,
    table: "saved_quotes",
    config: form(
      [title("number"), f("label"), when("created_at")],
      [f("name"), f("email", { control: "email" }), f("language"), ref("customer_id")],
      [
        rows("quote_lines", [
          { column: "product_id", control: "reference", width: "2fr" },
          { column: "qty", width: "90px" },
          { column: "price", control: "currency", width: "110px" },
        ]),
      ],
      MONEY_FIELDS,
      [when("link_expires"), toggle("link_stopped")],
    ),
  },
  {
    ref: "printing-samples",
    title: "Sample packs",
    group: "orders",
    icon: "package-open",
    order: 6,
    table: "sample_requests",
    config: form(
      [title("name"), f("status", { control: "segmented" }), when("created_at")],
      [f("email", { control: "email" }), f("address_line1"), f("address_line2"), f("town"), f("postcode"), f("language")],
      [when("posted_at"), f("posted_by")],
    ),
  },
  // "Cancel a contract", as typed and received; the works' Today links each to an order and checks it.
  {
    ref: "printing-withdrawals",
    title: "Cancellations",
    group: "orders",
    icon: "file-x",
    order: 7,
    table: "withdrawals",
    config: form(
      [title("number"), when("received_at"), f("name"), f("email", { control: "email" }), f("order_ref"), f("scope", { control: "segmented" }), wide("which", "text"), f("language")],
      [ref("order_id"), toggle("checked"), when("checked_at"), f("checked_by"), wide("staff_note")],
    ),
  },

  // ── the rate card ───────────────────────────────────────────────────────────
  {
    ref: "printing-products",
    title: "Products",
    group: "rates",
    icon: "package",
    order: 1,
    table: "products",
    config: form(
      [title("name"), f("code"), f("family", { control: "select" }), f("kind", { control: "segmented" }), wide("line", "text"), f("from_qty", { control: "number" })],
      [number("default_width_mm"), number("default_height_mm"), number("max_width_mm"), number("max_height_mm")],
      [f("photo", { control: "image" }), f("icon")],
      [toggle("published"), f("position", { control: "stepper" })],
    ),
  },
  {
    ref: "printing-options",
    title: "Options",
    group: "rates",
    icon: "list-checks",
    order: 2,
    table: "options",
    config: form(
      [title("name"), ref("product_id"), f("kind", { control: "select" }), f("code")],
      [ref("material_id"), ref("size_id"), number("sides"), ref("finish_id"), toggle("coated"), toggle("framed")],
      [money("finish_price"), f("finish_basis"), number("finish_count"), money("unit_price")],
      [money("price"), f("feature_code")],
      [toggle("preselected"), toggle("active"), f("position", { control: "stepper" })],
    ),
  },
  {
    ref: "printing-materials",
    title: "Materials",
    group: "rates",
    icon: "layers",
    order: 3,
    table: "materials",
    config: form(
      [title("name"), f("code"), f("short_name"), f("spec"), f("kind", { control: "segmented" }), toggle("coated"), number("gsm")],
      [money("rate"), number("roll_width_mm"), toggle("active"), f("position", { control: "stepper" })],
    ),
  },
  {
    ref: "printing-sizes",
    title: "Sizes",
    group: "rates",
    icon: "ruler",
    order: 4,
    table: "sizes",
    config: form([title("name"), f("code"), number("width_mm"), number("height_mm"), number("up"), number("up_upright"), number("up_rotated"), number("area_mm2"), toggle("direct"), toggle("active"), f("position", { control: "stepper" })]),
  },
  {
    ref: "printing-finishes",
    title: "Finishes",
    group: "rates",
    icon: "sparkles",
    order: 5,
    table: "finishes",
    config: form([title("name"), f("code"), f("group", { control: "select" }), f("basis", { control: "select" }), money("price"), number("count"), toggle("active"), f("position", { control: "stepper" })]),
  },
  {
    ref: "printing-breaks",
    title: "Quantity breaks",
    group: "rates",
    icon: "chart-no-axes-column-decreasing",
    order: 6,
    table: "breaks",
    config: form([number("min_qty"), number("multiplier"), ref("next_id")]),
  },
  {
    ref: "printing-packaging",
    title: "Packaging",
    group: "rates",
    icon: "box",
    order: 7,
    table: "packaging",
    config: form([title("name"), f("code"), f("basis", { control: "select" }), money("price"), f("product_kind", { control: "segmented" }), toggle("active"), f("position", { control: "stepper" })]),
  },
  {
    ref: "printing-delivery",
    title: "Delivery bands",
    group: "rates",
    icon: "truck",
    order: 8,
    table: "delivery_bands",
    config: form([title("name"), f("code"), number("tube"), number("min_kg"), number("max_kg"), money("price"), f("position", { control: "stepper" })]),
  },
  {
    ref: "printing-van-areas",
    title: "Van areas",
    group: "rates",
    icon: "map-pin",
    order: 9,
    table: "van_areas",
    config: form([title("name"), wide("postcodes", "text"), money("price"), number("max_kg"), toggle("active"), f("position", { control: "stepper" })]),
  },
  {
    ref: "printing-rules",
    title: "Option rules",
    group: "rates",
    icon: "ban",
    order: 10,
    table: "option_rules",
    config: form([f("finish_group", { control: "select" }), f("test", { control: "select" }), number("gsm"), wide("reason", "text"), toggle("active"), f("position", { control: "stepper" })]),
  },

  // ── the works ───────────────────────────────────────────────────────────────
  {
    ref: "printing-machines",
    title: "Machines",
    group: "works",
    icon: "printer",
    order: 1,
    table: "machines",
    config: form([title("name"), f("code"), f("kind", { control: "segmented" }), f("detail"), toggle("active"), f("position", { control: "stepper" })]),
  },
  {
    ref: "printing-closures",
    title: "Closures",
    group: "works",
    icon: "calendar-x",
    order: 2,
    table: "closures",
    config: form([f("from_date", { control: "date" }), f("to_date", { control: "date" }), wide("reason", "text"), toggle("active")]),
  },

  // ── people ───────────────────────────────────────────────────────────────────
  {
    ref: "printing-customers",
    title: "Customers",
    group: "people",
    icon: "contact",
    order: 1,
    table: "customers",
    config: form([title("name"), f("email", { control: "email" }), f("language"), toggle("may_email"), when("created_at"), when("forgotten_at")]),
  },

  // ── the e-mails and the settings ────────────────────────────────────────────
  {
    ref: "printing-messages",
    title: "E-mails",
    group: "manage",
    icon: "message-square",
    order: 1,
    table: "messages",
    config: form([
      f("kind", { control: "select" }),
      f("status", { control: "select" }),
      f("to_address", { control: "email" }),
      f("language"),
      ref("order_id"),
      ref("proof_id"),
      ref("quote_id"),
      ref("sample_id"),
      ref("customer_id"),
      ref("withdrawal_id"),
      when("due"),
      when("sent_at"),
      f("skip_reason", { control: "select" }),
      wide("error", "text"),
    ]),
  },
  {
    ref: "printing-settings",
    title: "Settings",
    group: "manage",
    icon: "settings",
    order: 2,
    table: "settings",
    config: form(
      [title("works_name"), f("phone", { control: "phone" }), f("email", { control: "email" }), wide("address", "text"), f("hours"), wide("about")],
      // The works' own look on the shop: empty keeps the shop's own.
      [f("logo", { control: "image" }), f("tagline"), f("accent", { control: "mono" }), f("accent_dark", { control: "mono" }), f("skin"), toggle("home_page")],
      [f("ref_prefix"), number("first_order_number"), f("quote_prefix"), number("first_quote_number"), number("tax_rate"), toggle("taking_orders"), toggle("sample_packs")],
      [money("setup"), money("print_single"), money("print_double"), number("standard_days"), number("express_days"), number("express_percent"), money("proof_post_price"), number("proof_post_days"), number("change_days")],
      [number("sheet_width_mm"), number("sheet_height_mm"), number("sheet_mm2"), money("large_format_minimum"), number("tube_max_mm"), number("sheet_packing_kg"), number("roll_packing_kg"), number("frame_grams")],
      [number("artwork_max_mb"), number("min_dpi")],
      // Plan 91: asking for reviews, showing them on the shop, and the works' page on a review site.
      [toggle("reviews_on"), toggle("reviews_public"), f("reviews_publish", { control: "select" }), when("reviews_public_since"), f("review_link")],
      // The EU switch (empty: the works' country) and whether the rate card's prices include VAT (empty: as the works was
      // set up; Today asks). The legal texts are written in Studio › Legal texts (Adminium keeps them per install).
      [f("home_country"), toggle("sells_eu"), f("tax_mode", { control: "select" }), number("vat_in_prices")],
    ),
  },
];

/** A page as the manifest carries it. */
const pageOf = (spec: PageSpec) => ({
  ref: spec.ref,
  template: "page-crud",
  title: { key: `mft.${spec.ref.replaceAll("-", ".")}`, fallback: spec.title },
  titles: titles(spec.title),
  nav: { group: spec.group, icon: spec.icon, order: spec.order },
  bindings: { rows: spec.table },
  config: spec.config,
});

export function pages(): unknown[] {
  return SPECS.map(pageOf);
}

/** Every page's ref, in order (the owner's role grants them by name). */
export const PAGE_REFS = SPECS.map((spec) => spec.ref);
