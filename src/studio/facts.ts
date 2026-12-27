/**
 * What the works' screens read off the rows: which job is where on the
 * floor, which is held back by its proof, what each job is, what its order
 * is, what the shelf holds of its stock. Every figure here is a count of rows
 * or a stored column; no price, total, weight, sheet count or date is worked
 * out in the browser.
 */
import type { WorksData } from "./door.ts";
import { addDays, isStudioDay, studioDaysBetween, type Closure, type Day } from "./time.ts";
import { dayOf, num, same, text, type Id, type Row } from "./wire.ts";
import { DELIVERIES } from "../manifest/van-key.ts";
import { driverBrings, isVan, partOf, stageOf, STAGES } from "../van.ts";

/** The floor's four columns, in order. */
export const FLOOR = ["prepress", "printing", "finishing", "ready"] as const;
export type FloorStage = (typeof FLOOR)[number];

/** Whether a job is still being made: in prepress, on the press or in finishing. */
export const isLive = (job: Row): boolean => job["stage"] === "prepress" || job["stage"] === "printing" || job["stage"] === "finishing";
/** Whether a job is on the board at all: being made, or ready to hand over. */
export const onBoard = (job: Row): boolean => isLive(job) || job["stage"] === "ready";

export const byId = (rows: readonly Row[], id: unknown): Row | undefined => (id === null || id === undefined ? undefined : rows.find((r) => same(r.id, id)));

export const orderOf = (data: WorksData, job: Row): Row | undefined => byId(data.orders, job["order_id"]);
export const productOf = (data: WorksData, job: Row): Row | undefined => byId(data.products, job["product_id"]);
export const materialOf = (data: WorksData, job: Row): Row | undefined => byId(data.materials, job["material_id"]);
export const sizeOf = (data: WorksData, job: Row): Row | undefined => byId(data.sizes, job["size_id"]);
export const optionOf = (data: WorksData, id: unknown): Row | undefined => byId(data.options, id);
export const packagingOf = (data: WorksData, job: Row): Row | undefined => byId(data.packaging, job["packaging_id"]);

/** An order's jobs, in their order. */
export const jobsOf = (data: WorksData, order: Row): Row[] => data.jobs.filter((j) => same(j["order_id"], order.id)).sort((a, b) => (num(a["position"]) ?? 0) - (num(b["position"]) ?? 0) || Number(a.id) - Number(b.id));

/** A job's proofs, first sent first. */
export const proofsOf = (data: WorksData, job: Row): Row[] => data.proofs.filter((p) => same(p["job_id"], job.id)).sort((a, b) => (num(a["version"]) ?? 0) - (num(b["version"]) ?? 0));

export const artworkOf = (data: WorksData, job: Row): Row[] => data.artwork.filter((a) => same(a["job_id"], job.id));
export const spoilsOf = (data: WorksData, job: Row): Row[] => data.spoils.filter((s) => same(s["job_id"], job.id));

/** Whether Adminium will let a job leave prepress: its latest proof is approved (`proof_ok`). */
export const proofOk = (job: Row): boolean => num(job["proof_ok"]) === 1 || job["proof_state"] === "approved";

/**
 * Why a job may not leave prepress, or null when it may: a proof sent and
 * waiting on the customer, or nothing approved yet.
 */
export function lockOf(job: Row): "waiting" | "unapproved" | null {
  if (job["stage"] !== "prepress" || proofOk(job)) return null;
  return job["proof_state"] === "sent" ? "waiting" : "unapproved";
}

/** A job's reference: its order's number, and its place on the order when the order holds more than one job. */
export function refOf(data: WorksData, job: Row): string {
  const order = orderOf(data, job);
  const number = text(order?.["number"]) ?? `#${String(job.id)}`;
  if (order === undefined) return number;
  const jobs = jobsOf(data, order);
  if (jobs.length < 2) return number;
  return `${number}/${String(jobs.findIndex((j) => same(j.id, job.id)) + 1)}`;
}

/** A job's finished size in millimetres: its preset's, or its own for large format. */
export function sizeMm(data: WorksData, job: Row): { w: number; h: number } | null {
  const size = sizeOf(data, job);
  const w = num(job["width_mm"]) ?? num(size?.["width_mm"]);
  const h = num(job["height_mm"]) ?? num(size?.["height_mm"]);
  return w === null || h === null ? null : { w, h };
}

/** The product family a job's tint and dot come from. */
export const familyOf = (data: WorksData, job: Row): string => text(productOf(data, job)?.["family"]) ?? "paper";

/** Whether a job is sheet work (imposed on press sheets) or large format off the roll. */
export const isSheetWork = (job: Row): boolean => job["product_kind"] !== "large";

/** The works' closures in effect, as days. */
export function closuresOf(data: WorksData): Closure[] {
  return data.closures
    .filter((c) => c["active"] !== false)
    .flatMap((c) => {
      const from = dayOf(c["from_date"]);
      const to = dayOf(c["to_date"]) ?? from;
      return from === null || to === null ? [] : [{ from, to }];
    });
}

/** `next`: the next day the works prints on, when that is not tomorrow (Monday, seen on a Friday). */
export type DueTone = "ready" | "overdue" | "today" | "tomorrow" | "next" | "later" | "none";

/** Where a job's ready-by stands against today, in the works' days. */
export function dueOf(job: Row, today: Day, workingDays: readonly string[], closures: readonly Closure[]): { tone: DueTone; day: Day | null } {
  const due = dayOf(job["ready_by"]);
  if (!isLive(job)) return { tone: "ready", day: due };
  if (due === null) return { tone: "none", day: null };
  if (due < today) return { tone: "overdue", day: due };
  const days = studioDaysBetween(today, due, workingDays, closures);
  if (days === 0) return { tone: "today", day: due };
  // The next working day is "tomorrow" only when it is the next day on the calendar.
  if (days === 1) return { tone: due === addDays(today, 1) ? "tomorrow" : "next", day: due };
  return { tone: "later", day: due };
}

/** Whether today is one the works prints on. */
export const isWorkingDay = (day: Day, workingDays: readonly string[], closures: readonly Closure[]): boolean => isStudioDay(day, workingDays, closures);

/** The four figures over the board: counts of jobs and the press sheets they hold, every one a stored column. */
export function floorFigures(data: WorksData, today: Day): { dueToday: number; sheets: number; waiting: number; overdue: number } {
  const live = data.jobs.filter(isLive);
  return {
    dueToday: live.filter((j) => dayOf(j["ready_by"]) === today).length,
    sheets: data.jobs.filter((j) => j["stage"] === "printing").reduce((n, j) => n + (num(j["sheets"]) ?? 0), 0),
    waiting: data.jobs.filter((j) => j["stage"] === "prepress" && !proofOk(j)).length,
    overdue: live.filter((j) => {
      const due = dayOf(j["ready_by"]);
      return due !== null && due < today;
    }).length,
  };
}

/** What a stored artwork row's checks said, as the customer was shown them. */
export function checksOf(artwork: Row): { level: string; text: string }[] {
  let value: unknown = artwork["checks"];
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return [];
    }
  }
  const rows = value !== null && typeof value === "object" && Array.isArray((value as { rows?: unknown }).rows) ? (value as { rows: unknown[] }).rows : [];
  return rows.flatMap((r) => {
    const row = r as Record<string, unknown>;
    return typeof row["text"] === "string" ? [{ level: String(row["level"] ?? "info"), text: row["text"] }] : [];
  });
}

/** The newest version of a job's design: what its proof and its print files are drawn from. */
export function versionOf(data: WorksData, job: Row): Row | undefined {
  return data.versions.filter((v) => same(v["design_id"], job["design_id"])).sort((a, b) => (num(b["version"]) ?? 0) - (num(a["version"]) ?? 0))[0];
}

/** The id of a stored file, from the value its column holds (`…/api/v1/files/<id>/content`, or the id itself). */
export function fileIdOf(ref: unknown): string | null {
  const value = text(ref);
  if (value === null) return null;
  const m = /(file_[0-9A-HJKMNP-TV-Z]{26})/.exec(value);
  return m === null ? null : m[1]!;
}

/** Where a stored file is read from, at this origin: its content route, whatever spelling its column keeps. */
export function fileSrc(ref: unknown): string | null {
  const id = fileIdOf(ref);
  if (id !== null) return `/api/v1/files/${id}/content`;
  return text(ref);
}

/** The stock Inventory keeps of a material: one row a place, when the material is linked to an item. */
export function stockOf(data: WorksData, material: Row): Row[] {
  const link = data.links.find((l) => String(l["source_row"]) === String(material.id) && l["item_id"] !== null && l["item_id"] !== undefined);
  if (link === undefined) return [];
  return data.stock.filter((s) => same(s["item_id"], link["item_id"]));
}

/** Whether every job of an order is ready and none of it has gone: it goes out in one. */
export function allReady(data: WorksData, order: Row): boolean {
  const jobs = jobsOf(data, order).filter((j) => j["stage"] !== "cancelled");
  return jobs.length > 0 && jobs.every((j) => j["stage"] === "ready");
}

/** A delivery order of the board that is ready to go and has not gone: what "Book a collection" is for. Never one the works' own van takes. */
export function readyToGo(data: WorksData, order: Row, addOns: readonly string[]): boolean {
  if (order["delivery_method"] !== "deliver" || order["status"] === "dispatched" || order["status"] === "collected" || order["status"] === "cancelled") return false;
  return !goesWithVan(order, addOns) && allReady(data, order);
}

/** The orders ready to go out with a carrier, oldest first. */
export const dispatchQueue = (data: WorksData, addOns: readonly string[]): Row[] => data.orders.filter((o) => readyToGo(data, o, addOns));

// ── the works' own van ──────────────────────────────────────────────────────

/** Deliveries is attached and switched on: only then does anything go with the van. */
export const vanRuns = (addOns: readonly string[]): boolean => addOns.includes(DELIVERIES);
/** An order the works' own van takes. Without Deliveries, or once it was taken off its round there, it goes the way every other does. */
export const goesWithVan = (order: Row, addOns: readonly string[]): boolean => isVan(order) && vanRuns(addOns) && stageOf(order) !== STAGES.stopped;
/** Whether an order waits, ready, for its van: its cards say the van's day. */
export const waitsForVan = (order: Row | undefined, addOns: readonly string[]): order is Row => order !== undefined && order["status"] === "ready" && goesWithVan(order, addOns);
/** A job that left with the van while Adminium has not moved it on yet (it does within minutes): no longer on the floor. */
export const leftWithVan = (order: Row | undefined): boolean => order !== undefined && isVan(order) && order["status"] === "dispatched";
/** Taken back to the floor, but the van had handed it over already: its customer has it. */
export const handedAnyway = (order: Row): boolean => isVan(order) && order["status"] === "placed" && stageOf(order) === STAGES.delivered;
/** The area the order's price at the checkout came from. */
export const vanAreaOf = (data: WorksData, order: Row): Row | undefined => byId(data.vanAreas, order["van_area_id"]);

/** Ready for the van and not on it yet, the van's next day first, and how many are on it already. */
export function vanRun(data: WorksData, addOns: readonly string[]): { rows: Row[]; onBoard: number } {
  const all = data.orders.filter((o) => waitsForVan(o, addOns));
  const dayFor = (o: Row) => String(dayOf(o["delivery_day"]) ?? dayOf(o["van_day"]) ?? "9");
  const rows = all.filter((o) => (stageOf(o) ?? STAGES.waiting) <= STAGES.waiting).sort((a, b) => dayFor(a).localeCompare(dayFor(b)) || Number(a.id) - Number(b.id));
  return { rows, onBoard: all.length - rows.length };
}

/** How long a delivery that did not work out, or only in part, is named on Today. */
const DECIDE_DAYS = 30;

/**
 * What the van leaves to the works: a delivery that failed with no new day set, or one that was handed over only in
 * part, each until its money went back or a month went by; and an order handed over after it was taken back.
 */
export function vanToDecide(data: WorksData, now: number): Row[] {
  return data.orders.filter((o) => {
    if (handedAnyway(o)) return true;
    if (!isVan(o) || !["ready", "dispatched"].includes(String(o["status"]))) return false;
    const part = handedInPart(o) !== null;
    if (!part && (stageOf(o) !== STAGES.failed || text(o["again_on"]) !== null)) return false;
    const [taken, refunded] = [num(o["paid_in"]) ?? 0, num(o["refunded"]) ?? 0];
    if ((taken > 0 && refunded >= taken) || (part && refunded > 0)) return false;
    const ended = Date.parse(text(o["delivered_at"]) ?? "");
    return Number.isNaN(ended) || now - ended <= DECIDE_DAYS * 86_400_000;
  });
}

/** What the driver took at the doors, and nobody at the works has counted yet. */
export const driverToCount = (data: WorksData): Row[] => data.orders.filter(driverBrings);

/** When the customer of an order with a stop had their details removed; null while they have not. Known to whoever reads the customers (the owner). */
function removedAt(data: WorksData, order: Row): number | null {
  if (num(order["van_receipt"]) === null) return null;
  const at = Date.parse(text((data.removed ?? []).find((c) => same(c.id, order["customer_id"]))?.["forgotten_at"]) ?? "");
  return Number.isNaN(at) ? null : at;
}
const madeAfter = (order: Row, at: number): boolean => Date.parse(text(order["last_made_at"]) ?? "") > at;

/**
 * Whether an order's stop names nobody any more: its customer had their details removed after the last job was ready, so
 * Deliveries emptied the stop, while the order keeps the address the law asks for.
 */
export function stopNamesNobody(data: WorksData, order: Row): boolean {
  const at = removedAt(data, order);
  return at !== null && !madeAfter(order, at);
}

/**
 * Whether an order's stop still names somebody who had their details removed: the order was ready only after that, so
 * its stop was made with the address the order keeps. Said once the van is done with it, when nobody needs it there.
 */
export function removedStillInVan(data: WorksData, order: Row): boolean {
  const at = removedAt(data, order);
  if (at === null || !madeAfter(order, at)) return false;
  const stage = stageOf(order);
  return stage === STAGES.delivered || stage === STAGES.stopped || (stage === STAGES.failed && text(order["again_on"]) === null);
}

/** The orders the owner is reminded of on Today: such a stop, for a month after the removal or the delivery. */
export const removedLately = (data: WorksData, now: number): Row[] =>
  data.orders.filter((o) => removedStillInVan(data, o) && now - Math.max(removedAt(data, o)!, Date.parse(text(o["delivered_at"]) ?? "") || 0) <= DECIDE_DAYS * 86_400_000);

/** How much of an order the van handed over, when it was not all of it: "3/6" is three of six. */
export const handedInPart = (order: Row): { some: string; all: string } | null => (stageOf(order) === STAGES.delivered ? partOf(order["delivery_note"]) : null);

/** A job of an order, by its key. */
export const jobById = (data: WorksData, id: Id | null): Row | undefined => byId(data.jobs, id);
