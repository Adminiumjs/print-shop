/**
 * The works' door into the demo's Adminium: every row the screens read, and
 * each write made the way the real server makes it — a move refused when the
 * row has moved on since the screen read it or the table's states do not
 * allow it (a job held in prepress until its proof is approved, an order
 * ready only once no job of it is on the floor), a proof numbered per job,
 * a stamp (who put a job on the press, when) and every figure after it
 * worked out by the manifest's own rules.
 *
 * Signed in as Rosa Marlow, who owns the works, so every screen is open.
 *
 * DEMO BUILD ONLY — nothing in a real build imports it.
 */
import type { PreviewValues } from "@adminiumjs/skin-kit/preview";

import type { ActivityEntry, CatalogEntry, InstalledAddOn, Person, ProofFile, Table, WorksData, WorksDoor, WorksFacts } from "../studio/door.ts";
import { ApiError, type Id, type Row } from "../studio/wire.ts";
import { APP_SETTINGS, mayMove, WORKING_DAYS } from "./rules.ts";
import { adminAsked, DEMO_REVIEWS, demoHolds, demoTotals } from "./reviews.ts";
import { CARD_ADD_ONS, START_ADD_ONS, type DemoWorld } from "./world.ts";

const same = (a: unknown, b: unknown) => a !== null && a !== undefined && b !== null && b !== undefined && String(a) === String(b);
const copy = <T>(value: T): T => structuredClone(value);
const byNumber = (column: string) => (a: Row, b: Row) => Number(a[column] ?? 0) - Number(b[column] ?? 0) || Number(a.id) - Number(b.id);

/** The person the works is signed in as. */
export const DEMO_PERSON: Person = { name: "Rosa Marlow", roles: ["owner"], can: () => true };

/** The add-ons the demo has installed, by key, with the names Adminium lists them by. */
const INSTALLED: Record<string, string> = {
  customiser: "Customiser",
  "shipping-dhl": "DHL Shipping",
  inventory: "Inventory",
  invoices: "Invoices & Receipts",
  "holiday-calendars": "Holiday Calendars",
  forms: "Forms & surveys",
};

export class DemoWorks implements WorksDoor {
  private readonly world: DemoWorld;

  constructor(world: DemoWorld) {
    this.world = world;
  }

  /** No Adminium serves the Customiser's panels to the demo: the sheet says where they are drawn. */
  panels(): null {
    return null;
  }

  /** No payment service answers the demo's works: its screens read as a works that takes no payments online. */
  payments(): null {
    return null;
  }

  /** The demo has no Deliveries, so its works has no van to set up. */
  van(): null {
    return null;
  }

  who(): Person {
    return DEMO_PERSON;
  }

  facts(): WorksFacts {
    return {
      zone: this.world.zone,
      currency: this.world.currency,
      workingDays: [...WORKING_DAYS],
      vanDays: [...WORKING_DAYS],
      cutoff: APP_SETTINGS.cutoff,
      addOns: [...this.world.addOns],
      // A carrier's own screens come from its add-on's bundle, which the demo has none of: no carrier is drawn.
      carrier: null,
      addOnSettings: {},
      connectionId: null,
      payments: null,
    };
  }

  now(): number {
    return this.world.now;
  }

  async load(): Promise<WorksData> {
    const w = this.world;
    const jobs = [...w.all("jobs")].sort((a, b) => Number(a["order_id"]) - Number(b["order_id"]) || Number(a["position"] ?? 0) - Number(b["position"] ?? 0));
    const named = new Set(jobs.map((j) => String(j["design_id"] ?? "")).filter((id) => id !== ""));
    const versions = w.all("design_versions").filter((v) => named.has(String(v["design_id"]))).sort((a, b) => Number(b["version"]) - Number(a["version"]));
    const versionIds = new Set(versions.map((v) => String(v.id)));
    return copy({
      settings: w.settings(),
      products: [...w.all("products")].sort(byNumber("position")),
      options: [...w.all("options")].sort(byNumber("position")),
      materials: [...w.all("materials")].sort(byNumber("position")),
      sizes: [...w.all("sizes")].sort(byNumber("position")),
      finishes: [...w.all("finishes")].sort(byNumber("position")),
      breaks: [...w.all("breaks")].sort(byNumber("min_qty")),
      packaging: [...w.all("packaging")].sort(byNumber("position")),
      vanAreas: [],
      bands: [...w.all("delivery_bands")].sort(byNumber("position")),
      machines: [...w.all("machines")].sort(byNumber("position")),
      closures: w.all("closures"),
      orders: [...w.all("orders")].sort(byNumber("id")),
      jobs,
      artwork: [...w.all("artwork")].sort((a, b) => Number(a["job_id"]) - Number(b["job_id"]) || a.id - b.id),
      proofs: [...w.all("proofs")].sort((a, b) => Number(a["job_id"]) - Number(b["job_id"]) || Number(a["version"]) - Number(b["version"])),
      spoils: w.all("spoils"),
      payments: w.all("payments"),
      designs: w.all("designs").filter((d) => named.has(String(d.id))),
      versions,
      files: w.all("version_files").filter((f) => versionIds.has(String(f["version_id"]))),
      links: [],
      stock: [],
      shipments: [],
      holidays: w.addOns.has("holiday-calendars") ? w.all("holidays") : [],
      // The cancellations a visitor sent through the demo shop, newest first.
      withdrawals: [...w.all("withdrawals")].sort((a, b) => Number(b.id) - Number(a.id)),
      receipts: [],
      // Plan 91: Forms' reviews, newest first, and their totals, while Forms is on.
      // Why the held one waits; Delete only while the demo's owner also runs the server (`?admin=on`).
      ...(w.addOns.has("forms")
        ? {
            reviews: [...w.all(DEMO_REVIEWS)].sort((a, b) => String(b["submitted_at"]).localeCompare(String(a["submitted_at"]))),
            reviewTotals: demoTotals(w.all(DEMO_REVIEWS)),
            reviewHolds: demoHolds(w.all(DEMO_REVIEWS)),
            mayDeleteReviews: adminAsked(),
          }
        : {}),
    });
  }

  /** A row moved along its table's states, from the state the screen saw. */
  private move(table: string, column: string, row: Row, to: string, values: Record<string, unknown>): Row {
    const w = this.world;
    const now = w.get(table, row.id);
    if (now === undefined) throw new ApiError(404, "NOT_FOUND", "No such row.");
    if (!same(now[column], row[column])) throw new ApiError(409, "STATE_MOVE_REFUSED", "It moved on since.", { named: column });
    if (!mayMove(table, now, to, DEMO_PERSON.roles)) throw new ApiError(409, "STATE_MOVE_REFUSED", "Not a move this row may make now.", { from: now[column], to, named: column });
    return copy(w.write(() => w.update(table, row.id, { ...values, [column]: to }), DEMO_PERSON.name));
  }

  private change(table: string, id: Id, values: Record<string, unknown>): Row {
    const w = this.world;
    if (w.get(table, id) === undefined) throw new ApiError(404, "NOT_FOUND", "No such row.");
    return copy(w.write(() => w.update(table, id, values), DEMO_PERSON.name));
  }

  async moveJob(job: Row, to: string, values: Record<string, unknown> = {}): Promise<Row> {
    return this.move("jobs", "stage", job, to, values);
  }

  async updateJob(job: Row, values: Record<string, unknown>): Promise<Row> {
    return this.change("jobs", job.id, values);
  }

  async moveOrder(order: Row, to: string, values: Record<string, unknown> = {}): Promise<Row> {
    return this.move("orders", "status", order, to, values);
  }

  async updateSettings(settings: Row, values: Record<string, unknown>): Promise<Row> {
    return this.change("settings", settings.id, values);
  }

  /** A review deleted for good, as Adminium would: it leaves the totals, and there is no undo. */
  async deleteReview(review: Row): Promise<void> {
    if (this.world.get(DEMO_REVIEWS, review.id) === undefined) throw new ApiError(404, "NOT_FOUND", "No such review.");
    this.world.remove(DEMO_REVIEWS, review.id);
    this.world.changed();
  }

  /** Plan 91: a review published, hidden with a reason, or answered, as Forms would keep it. */
  async saveReview(review: Row, values: { state?: "published" | "hidden"; hide_reason?: string; reply?: string }): Promise<Row> {
    const saved = this.world.update(DEMO_REVIEWS, review.id, values);
    this.world.changed();
    return copy(saved);
  }

  /**
   * The Skin pane's Preview, in the demo: no second tab and no handshake, the demo's own shop drawn in the page with
   * the unsaved values over its rows, read through the same checks (`shop/preview.tsx`). "Make it live" there saves
   * them as the pane's button does; "Close preview" goes back to the pane.
   */
  previewHere(values: PreviewValues, makeLive: () => Promise<boolean>): void {
    this.onPreview?.(values, makeLive);
  }

  /** Who draws the demo's preview (`boot.tsx`): the card's persona and the shop live in the page, not here. */
  onPreview: ((values: PreviewValues, makeLive: () => Promise<boolean>) => void) | null = null;

  async saveWithdrawal(withdrawal: Row, values: { order_id?: Id | null; checked?: boolean }): Promise<Row> {
    return this.change("withdrawals", withdrawal.id as Id, values);
  }

  /** The demo sells at home: no country is ever listed, and these screens are not reached from it. */
  countryPrices(): Promise<Readonly<Record<string, string>>> {
    return Promise.resolve({});
  }
  saveCountryPrice(): Promise<void> {
    return Promise.resolve();
  }
  removeCountryPrice(): Promise<void> {
    return Promise.resolve();
  }
  followCountries(): Promise<void> {
    return Promise.resolve();
  }

  async updateOrder(order: Row, values: Record<string, unknown>): Promise<Row> {
    return this.change("orders", order.id, values);
  }

  async sendProof(input: { job: Row; kind: "email" | "post"; file: ProofFile; designVersionId: Id | null; note: string | null }): Promise<Row> {
    const w = this.world;
    let file: string;
    if ("copyOf" in input.file) file = input.file.copyOf;
    else {
      file = `/api/v1/files/${w.code("file_", 30)}/content`;
      w.files.set(file, input.file.blob);
    }
    return copy(
      w.write(
        () => w.insert("proofs", { job_id: input.job.id, kind: input.kind, file, design_version_id: input.designVersionId, note: input.note, state: "sent" }),
        DEMO_PERSON.name,
      ),
    );
  }

  async spoil(input: { job: Row; sheets: number; note: string | null }): Promise<Row> {
    const w = this.world;
    return copy(w.write(() => w.insert("spoils", { job_id: input.job.id, qty: String(input.sheets), note: input.note }), DEMO_PERSON.name));
  }

  async saveRate(table: Table, row: Row, values: Record<string, unknown>): Promise<Row> {
    return this.change(table === "delivery_bands" ? "delivery_bands" : table, row.id, values);
  }

  async addClosure(holiday: Row): Promise<Row> {
    const w = this.world;
    const day = String(holiday["day"] ?? "").slice(0, 10);
    return copy(w.write(() => w.insert("closures", { holiday_id: holiday.id, from_date: day, to_date: day, reason: holiday["name"] ?? null, active: true }), DEMO_PERSON.name));
  }

  async addOns(): Promise<InstalledAddOn[]> {
    const keys = [...START_ADD_ONS, ...CARD_ADD_ONS].filter((k, i, all) => all.indexOf(k) === i);
    return keys.map((key) => ({
      key,
      name: INSTALLED[key] ?? key,
      version: "1.0.26",
      connectKind: "none",
      connected: true,
      missing: false,
      attached: true,
      enabled: this.world.addOns.has(key),
      slots: [],
      networkAllow: [],
      pages: [],
      panels: [],
    }));
  }

  async setAddOn(key: string, enabled: boolean): Promise<void> {
    this.world.setAddOn(key, enabled);
  }

  async catalog(): Promise<CatalogEntry[]> {
    return [];
  }

  async activity(): Promise<ActivityEntry[]> {
    return [];
  }
}
