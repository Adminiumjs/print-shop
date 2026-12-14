/**
 * Plan 91 in the demo: Marlow Press's reviews as Forms & surveys would keep them, from customers of the sample whose
 * earlier orders (before the sample's own, none of which is handed over yet) were reviewed: four published and one
 * waiting. Each shows the name Forms cuts from the customer's "Name or business" (its first word and its last word's
 * initial: "Harbour B.", and "The G." for The Little Gallery, which the works reads before publishing). None is of
 * business cards or PVC banners, the products the visual run's existing states draw, so they stay as they were. The
 * one review link is Marsh Lane Dental's, for its compliment slips (`review-token.ts`).
 *
 * Demo world only: the install's sample data carries no review (LEG-14).
 *
 * DEMO BUILD ONLY — nothing in a real build imports it.
 */
import type { RvHold, RvOpen, RvPage, RvQuery, RvSent, RvSource, RvTaken, RvTotals } from "../reviews-module/index.ts";
import { modeOf, reviewOf } from "../reviews-module/index.ts";
import { shownNameOfFull } from "./shown-name.ts";
import { DEMO_REVIEW_ORDER, DEMO_REVIEW_TOKEN } from "./review-token.ts";
import type { Row } from "./sample.ts";

export { DEMO_REVIEW_ORDER, DEMO_REVIEW_TOKEN };

/** The demo's table of reviews, beside the app's own. */
export const DEMO_REVIEWS = "forms_reviews";

/** What each customer wrote, about which product, how many days before the demo's day, and the works' reply. */
const WRITTEN: { customer: string; product: string; daysAgo: number; stars: number; title: string | null; body: string | null; reply?: string; state?: "waiting"; hold?: Omit<RvHold, "id"> }[] = [
  { customer: "Harbour Bakery", product: "flyers", daysAgo: 23, stars: 5, title: "Bright and crisp", body: "The colours came out exactly as on screen, and they were ready a day early.", reply: "Thank you. Good luck with the opening week." },
  { customer: "Kestrel Joinery", product: "stickers", daysAgo: 19, stars: 4, title: null, body: "Good strong vinyl. The cut line on two of them was a little off centre." },
  { customer: "Fenwick & Sons", product: "letterheads", daysAgo: 16, stars: 5, title: "Lovely paper", body: "Heavy, smooth and our logo prints sharply. We will order the compliment slips to match." },
  { customer: "Ostara Flowers", product: "folded-cards", daysAgo: 12, stars: 3, title: "Nice cards, slow proof", body: "The cards are lovely, but the proof took two days longer than we hoped.", reply: "Sorry about the wait for the proof, and thank you for telling us." },
  { customer: "The Little Gallery", product: "canvas", daysAgo: 6, stars: 4, title: null, body: "Rich colours and tight corners. One frame had a small mark on the back.", state: "waiting" },
  // Taken while the works published at once and held what the check flagged: it found a phone number (the number is in
  // the range set aside for drama, which reaches no one).
  { customer: "Bramble Yoga", product: "posters", daysAgo: 3, stars: 5, title: "Great posters", body: "Bold colours, thick paper. Ring me on 07700 900123 if you print yoga mats too.", state: "waiting", hold: { reasons: ["phone"], private: null, mode: "hold", held: true } },
];

const DAY = 86_400_000;

/** The sample's reviews: one for each customer and product above, at ten in the morning of its day. */
export function demoReviews(tables: Record<string, Row[]>, now: number): Row[] {
  const products = new Map((tables["products"] ?? []).map((p) => [String(p["code"]), p]));
  const out: Row[] = [];
  for (const words of WRITTEN) {
    const product = products.get(words.product);
    const customer = (tables["customers"] ?? []).find((c) => c["name"] === words.customer);
    if (product === undefined || customer === undefined) continue;
    out.push({
      id: out.length + 1,
      state: words.state ?? "published",
      stars: words.stars,
      title: words.title,
      body: words.body,
      shown_name: shownNameOfFull(customer["name"]),
      submitted_at: new Date(now - words.daysAgo * DAY).toISOString(),
      about_table: "printing_products",
      about_key: String(product.id),
      about_name: String(product["name"] ?? ""),
      about_detail: null,
      // The job it was about was on an order before the sample's own.
      subject_key: null,
      reply: words.reply ?? null,
      hide_reason: null,
    });
  }
  return out;
}

/** The address as the page opened, before anything rewrote it. */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.search;

/**
 * Whether the demo's owner also runs the server (`?admin=on`), so may delete a review for good. Rosa holds the app's
 * owner role, which never may (only the Super Admin and the Admin do): off unless the demo is opened so.
 */
export const adminAsked = (search: string = OPENED_WITH): boolean => new URLSearchParams(search).get("admin") === "on";

/** Why the demo's waiting reviews wait, as Adminium would keep it, by the review's id: only the one the check held. */
export function demoHolds(rows: readonly Row[]): Map<string, RvHold> {
  const out = new Map<string, RvHold>();
  for (const row of rows) {
    const words = WRITTEN.find((w) => w.body === row["body"]);
    if (words?.hold !== undefined) out.set(String(row.id), { id: String(row.id), ...words.hold });
  }
  return out;
}

/** The job the demo's review link is for, its order and customer, and its product. */
function linkedJob(tables: Record<string, Row[]>): { job: Row; order: Row; customer: Row | undefined; product: Row | undefined } | null {
  const order = (tables["orders"] ?? []).find((o) => o["number"] === DEMO_REVIEW_ORDER);
  const job = order === undefined ? undefined : (tables["jobs"] ?? []).find((j) => String(j["order_id"]) === String(order.id));
  if (order === undefined || job === undefined) return null;
  return {
    job,
    order,
    customer: (tables["customers"] ?? []).find((c) => String(c.id) === String(order["customer_id"])),
    product: (tables["products"] ?? []).find((p) => String(p.id) === String(job["product_id"])),
  };
}

/** What the demo's review link says before the form shows; null for any other token. */
export function demoReadLink(tables: Record<string, Row[]>, token: string): RvOpen | null {
  const found = token === DEMO_REVIEW_TOKEN ? linkedJob(tables) : null;
  if (found === null) return null;
  const reviewedAt = typeof found.job["reviewed_at"] === "string" ? found.job["reviewed_at"] : null;
  return { open: reviewedAt === null, reviewedAt, shownName: shownNameOfFull(found.customer?.["name"] ?? found.order["name"]), about: String(found.product?.["name"] ?? found.job["product_name"] ?? ""), detail: null };
}

/**
 * The review sent through the demo's link, and the job stamped, once: published at once or waiting, as the works'
 * settings say how new reviews go out (the demo has no filter, so "hold flagged ones" holds none). Null for a link
 * that takes no review.
 */
export function demoTakeLink(tables: Record<string, Row[]>, token: string, review: RvSent, now: string): RvTaken | null {
  const open = demoReadLink(tables, token);
  const found = linkedJob(tables);
  if (open === null || !open.open || found === null) return null;
  const settings = (tables["settings"] ?? [])[0];
  const state = settings?.["reviews_public"] !== false && modeOf(settings?.["reviews_publish"]) !== "check" ? "published" : "waiting";
  const rows = (tables[DEMO_REVIEWS] ??= []);
  rows.push({
    id: Math.max(0, ...rows.map((r) => Number(r.id))) + 1,
    state,
    stars: review.stars,
    title: review.title,
    body: review.body,
    shown_name: open.shownName,
    submitted_at: now,
    about_table: "printing_products",
    about_key: String(found.job["product_id"]),
    about_name: open.about,
    about_detail: null,
    subject_key: found.job.id,
    reply: null,
    hide_reason: null,
  });
  found.job["reviewed_at"] = now;
  return { state };
}

/** A review as Forms keeps it (the demo's rows, or a test's). */
type Kept = Record<string, unknown>;

const published = <T extends Kept>(rows: readonly T[]): T[] => rows.filter((r) => r["state"] === "published");

function totalsOf(rows: readonly Kept[]): RvTotals | null {
  if (rows.length === 0) return null;
  const bars = [5, 4, 3, 2, 1].map((n) => rows.filter((r) => Number(r["stars"]) === n).length) as unknown as RvTotals["bars"];
  return { count: rows.length, sum: rows.reduce((s, r) => s + Number(r["stars"]), 0), bars };
}

/** Forms' totals rows: the app's (no key) and each product's, of the published reviews. */
export function demoTotals(rows: readonly Row[]): Row[] {
  const shown = published(rows);
  const keys = [...new Set(shown.map((r) => String(r["about_key"])))];
  const row = (id: number, key: string, of: readonly Kept[]): Row => {
    const t = totalsOf(of)!;
    return { id, about_table: key === "" ? "" : "printing_products", about_key: key, count: t.count, sum: t.sum, c5: t.bars[0], c4: t.bars[1], c3: t.bars[2], c2: t.bars[3], c1: t.bars[4] };
  };
  return shown.length === 0 ? [] : [row(1, "", shown), ...keys.map((key, i) => row(i + 2, key, shown.filter((r) => String(r["about_key"]) === key)))];
}

const newestFirst = (a: Kept, b: Kept) => String(b["submitted_at"]).localeCompare(String(a["submitted_at"])) || Number(b.id) - Number(a.id);

/** The shop's reads of the published reviews, as the reviews module asks them of Forms. */
export function demoReviewSource(rows: () => readonly Kept[]): RvSource {
  return {
    async totals(about) {
      const shown = published(rows());
      return totalsOf(about === null ? shown : shown.filter((r) => String(r["about_key"]) === about));
    },
    async things() {
      const out = new Map<string, RvTotals>();
      const shown = published(rows());
      for (const key of new Set(shown.map((r) => String(r["about_key"])))) out.set(key, totalsOf(shown.filter((r) => String(r["about_key"]) === key))!);
      return out;
    },
    async page(query: RvQuery): Promise<RvPage> {
      const match = published(rows())
        .filter((r) => (query.about === null || String(r["about_key"]) === query.about) && (query.stars === null || Number(r["stars"]) === query.stars))
        .sort(newestFirst);
      // Past the offsets, by cursor: here a cursor is where the page after it starts ("" the newest).
      const by = query.after !== undefined && query.after !== null;
      const from = (by && query.after !== "" ? Number(query.after) : 0) + query.offset;
      const to = from + query.limit;
      return { list: match.slice(from, to).map(reviewOf), count: from === 0 ? { rows: match.length, atLeast: false } : null, next: by && to < match.length ? String(to) : null };
    },
  };
}
