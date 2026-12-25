/**
 * A stand-in for the works' door: it keeps the fixture's rows, writes each
 * change into them the way the server would store it (a stage, a status, a
 * new proof row, a spoilage added up on its job), judges a move as the
 * manifest's states do (the proof's gate, an order ready once no job is on
 * the floor), and records every call, in order, with what it was given. A
 * test can make the next call of a kind refuse, as Adminium would.
 *
 * Tests only; nothing that ships imports it.
 */
import type { ActivityEntry, CatalogEntry, HandPayment, InstalledAddOn, PanelDoor, PaymentDoor, PaymentPanel, Person, ProofFile, Table, VanArea, VanDoor, WorksData, WorksDoor, WorksFacts } from "../door.ts";
import { JOB_MOVES } from "../roles.ts";
import { ApiError, num, same, type Id, type Row } from "../wire.ts";
import { FACTS, fixture, person, WEDNESDAY } from "./fixture.ts";

export interface Call {
  method: string;
  args: Record<string, unknown>;
}

const ORDER_MOVES: Readonly<Record<string, readonly string[]>> = {
  placed: ["ready", "cancelled"],
  ready: ["collected", "dispatched", "placed"],
};

const TABLE_OF: Partial<Record<Table, keyof WorksData>> = {
  settings: "settings",
  materials: "materials",
  finishes: "finishes",
  packaging: "packaging",
  delivery_bands: "bands",
  van_areas: "vanAreas",
  breaks: "breaks",
  sizes: "sizes",
  options: "options",
};

export class FakeDoor implements WorksDoor {
  data: WorksData;
  calls: Call[] = [];
  installed: InstalledAddOn[];
  log: ActivityEntry[];
  shelf: CatalogEntry[];
  private readonly person: Person;
  private readonly works: WorksFacts;
  private refusals = new Map<string, ApiError>();
  private nextId = 9000;

  constructor(options: { roles?: string[]; data?: WorksData; facts?: Partial<WorksFacts>; installed?: InstalledAddOn[]; activity?: ActivityEntry[]; catalog?: CatalogEntry[] } = {}) {
    this.data = options.data ?? fixture();
    this.person = person(options.roles ?? ["owner"]);
    this.works = { ...FACTS, ...options.facts };
    this.installed = options.installed ?? [];
    this.log = options.activity ?? [];
    this.shelf = options.catalog ?? [];
  }

  /** The next call of `method` is refused with this. */
  refuse(method: string, error: ApiError): void {
    this.refusals.set(method, error);
  }

  private record(method: string, args: Record<string, unknown>): void {
    this.calls.push({ method, args });
    const refusal = this.refusals.get(method);
    if (refusal !== undefined) {
      this.refusals.delete(method);
      throw refusal;
    }
  }

  /** The calls of one kind, in order. */
  of(method: string): Record<string, unknown>[] {
    return this.calls.filter((c) => c.method === method).map((c) => c.args);
  }

  private update(list: Row[], id: Id, values: Record<string, unknown>): Row {
    const i = list.findIndex((r) => same(r.id, id));
    if (i < 0) throw new ApiError(404, "NOT_FOUND", "No such row.");
    list[i] = { ...list[i]!, ...values };
    return list[i]!;
  }

  who(): Person {
    return this.person;
  }
  facts(): WorksFacts {
    return this.works;
  }
  now(): number {
    return WEDNESDAY;
  }
  async load(): Promise<WorksData> {
    return structuredClone(this.data);
  }

  async moveJob(job: Row, to: string, values: Record<string, unknown> = {}): Promise<Row> {
    this.record("moveJob", { id: job.id, from: job["stage"], to, values });
    const now = this.data.jobs.find((j) => same(j.id, job.id))!;
    if (now["stage"] !== job["stage"]) throw new ApiError(409, "STATE_MOVE_REFUSED", "It moved.", { named: "stage" });
    if (!(JOB_MOVES[String(now["stage"])] ?? []).includes(to)) throw new ApiError(409, "STATE_MOVE_REFUSED", "Not a move.", { from: now["stage"], to, named: "stage" });
    if (now["stage"] === "prepress" && to === "printing" && num(now["proof_ok"]) !== 1) throw new ApiError(409, "STATE_MOVE_REFUSED", "Not approved.", { from: "prepress", to: "printing" });
    const onFloor = to === "prepress" || to === "printing" || to === "finishing" ? 1 : 0;
    return this.update(this.data.jobs, job.id, { stage: to, on_floor: onFloor, ...values });
  }

  async updateJob(job: Row, values: Record<string, unknown>): Promise<Row> {
    this.record("updateJob", { id: job.id, values });
    return this.update(this.data.jobs, job.id, values);
  }

  async moveOrder(order: Row, to: string, values: Record<string, unknown> = {}): Promise<Row> {
    this.record("moveOrder", { id: order.id, from: order["status"], to, values });
    const now = this.data.orders.find((o) => same(o.id, order.id))!;
    if (now["status"] !== order["status"]) throw new ApiError(409, "STATE_MOVE_REFUSED", "It moved.", { named: "status" });
    if (!(ORDER_MOVES[String(now["status"])] ?? []).includes(to)) throw new ApiError(409, "STATE_MOVE_REFUSED", "Not a move.", { from: now["status"], to, named: "status" });
    const floor = this.data.jobs.filter((j) => same(j["order_id"], order.id) && num(j["on_floor"]) === 1).length;
    if (to === "ready" && floor > 0) throw new ApiError(409, "STATE_MOVE_REFUSED", "Jobs on the floor.", { from: now["status"], to: "ready" });
    return this.update(this.data.orders, order.id, { status: to, ...values });
  }

  async updateSettings(settings: Row, values: Record<string, unknown>): Promise<Row> {
    this.record("updateSettings", { id: settings.id, values });
    this.data.settings = { ...this.data.settings!, ...values };
    return { ...settings, ...values };
  }

  /** Plan 91: a review moved or answered, written into the fixture's reviews as Forms & surveys would store it. */
  async saveReview(review: Row, values: { state?: "published" | "hidden"; hide_reason?: string; reply?: string }): Promise<Row> {
    this.record("saveReview", { id: review.id, values });
    return this.update((this.data.reviews ??= []), review.id as Id, values);
  }

  /** A review deleted for good, gone from the fixture's reviews. */
  async deleteReview(review: Row, reason: string): Promise<void> {
    this.record("deleteReview", { id: review.id, reason });
    this.data.reviews = (this.data.reviews ?? []).filter((r) => !same(r.id, review.id));
  }

    async saveWithdrawal(withdrawal: Row, values: { order_id?: Id | null; checked?: boolean }): Promise<Row> {
    this.record("saveWithdrawal", { id: withdrawal.id, values });
    const row = (this.data.withdrawals ?? []).find((w) => same(w.id, withdrawal.id))!;
    Object.assign(row, values, values.checked === true ? { checked_at: "2026-08-06T16:41:00Z", checked_by: "Sam" } : {});
    return row;
  }

  /** The countries listed, by code. */
  prices: Record<string, string> = {};

  async countryPrices(): Promise<Readonly<Record<string, string>>> {
    return { ...this.prices };
  }

  async saveCountryPrice(country: string, amount: string): Promise<void> {
    this.record("saveCountryPrice", { country, amount });
    this.prices[country] = amount;
  }

  async removeCountryPrice(country: string): Promise<void> {
    this.record("removeCountryPrice", { country });
    delete this.prices[country];
  }

  async followCountries(listed: readonly string[]): Promise<void> {
    this.record("followCountries", { listed });
  }

  async updateOrder(order: Row, values: Record<string, unknown>): Promise<Row> {
    this.record("updateOrder", { id: order.id, values });
    // Adminium's figure: what the driver brought is counted once the works has said.
    return this.update(this.data.orders, order.id, "driver_counted_at" in values ? { ...values, driver_brings: 0 } : values);
  }

  async sendProof(input: { job: Row; kind: "email" | "post"; file: ProofFile; designVersionId: Id | null; note: string | null }): Promise<Row> {
    const file = "copyOf" in input.file ? { copyOf: input.file.copyOf } : { filename: input.file.filename, type: input.file.blob.type };
    this.record("sendProof", { jobId: input.job.id, kind: input.kind, file, designVersionId: input.designVersionId, note: input.note });
    this.nextId += 1;
    const version = this.data.proofs.filter((p) => same(p["job_id"], input.job.id)).length + 1;
    // Adminium sends the job's earlier proof still out again in the same write (`states.supersedes`).
    for (const p of this.data.proofs) if (same(p["job_id"], input.job.id) && (p["state"] === "sent" || p["state"] === "change_asked")) p["state"] = "superseded";
    const row: Row = { id: this.nextId, order_id: input.job["order_id"], job_id: input.job.id, version, kind: input.kind, file: "/api/v1/files/file_01J8Z6Q3M4N5P6R7S8T9V0W1ZZ/content", note: input.note, state: "sent", sent_at: new Date(WEDNESDAY).toISOString() };
    this.data.proofs.push(row);
    this.update(this.data.jobs, input.job.id, { proof_state: "sent", proof_ok: 0 });
    return row;
  }

  async addClosure(holiday: Row): Promise<Row> {
    this.record("addClosure", { holidayId: holiday.id });
    this.nextId += 1;
    const day = String(holiday["day"]).slice(0, 10);
    const row: Row = { id: this.nextId, holiday_id: holiday.id, from_date: day, to_date: day, reason: holiday["name"], active: true };
    this.data.closures.push(row);
    return row;
  }

  async spoil(input: { job: Row; sheets: number; note: string | null }): Promise<Row> {
    this.record("spoil", { jobId: input.job.id, qty: input.sheets, note: input.note });
    this.nextId += 1;
    const row: Row = { id: this.nextId, job_id: input.job.id, order_id: input.job["order_id"], material_id: input.job["material_id"], qty: String(input.sheets), spoiled_at: new Date(WEDNESDAY).toISOString() };
    this.data.spoils.push(row);
    const total = this.data.spoils.filter((s) => same(s["job_id"], input.job.id)).reduce((n, s) => n + (num(s["qty"]) ?? 0), 0);
    this.update(this.data.jobs, input.job.id, { spoiled_sheets: String(total) });
    return row;
  }

  async saveRate(table: Table, row: Row, values: Record<string, unknown>): Promise<Row> {
    this.record("saveRate", { table, id: row.id, values });
    const key = TABLE_OF[table];
    if (key === "settings") {
      this.data.settings = { ...this.data.settings!, ...values };
      return this.data.settings;
    }
    if (key === undefined) throw new ApiError(404, "NOT_FOUND", "No such table.");
    return this.update(this.data[key] as Row[], row.id, values);
  }

  async addOns(): Promise<InstalledAddOn[]> {
    this.record("addOns", {});
    return structuredClone(this.installed);
  }

  async setAddOn(key: string, enabled: boolean): Promise<void> {
    this.record("setAddOn", { key, enabled });
    this.installed = this.installed.map((a) => (a.key === key ? { ...a, enabled, attached: true } : a));
  }

  async catalog(): Promise<CatalogEntry[]> {
    this.record("catalog", {});
    return structuredClone(this.shelf);
  }

  /**
   * Adminium's payments, as a test sets them: the panel's answer for an order
   * (`panel`), the pay link it hands out, and each payment taken by hand
   * written into the rows as Adminium would (the order then owes what is
   * left). None until a test sets `paying` (an Adminium older than payments).
   */
  paying: { panel: (order: Row) => PaymentPanel | null; link: string; kit: boolean } | null = null;
  van(): VanDoor {
    return {
      save: async (area: VanArea) => {
        this.record("saveVanArea", { ...area });
        this.nextId += 1;
        const row = { id: area.id ?? this.nextId, name: area.name, postcodes: area.postcodes, price: area.price, max_kg: area.maxKg, active: area.offered };
        this.data = { ...this.data, vanAreas: area.id === null ? [...this.data.vanAreas, row] : this.data.vanAreas.map((one) => (same(one.id, area.id!) ? row : one)) };
      },
    };
  }

  payments(): PaymentDoor | null {
    const paying = this.paying;
    if (paying === null) return null;
    return {
      state: async (order: Row) => {
        this.record("paymentState", { id: order.id });
        return paying.panel(order);
      },
      link: async (order: Row) => {
        this.record("payLink", { id: order.id });
        return { url: paying.link, expiresAt: WEDNESDAY + 30 * 86_400_000 };
      },
      record: async (order: Row, payment: HandPayment) => {
        this.record("recordPayment", { id: order.id, ...payment });
        const now = this.data.orders.find((o) => same(o.id, order.id))!;
        const due = (num(now["due"]) ?? 0) - Number(payment.amount);
        if (due < -0.001) throw new ApiError(422, "VALIDATION_FAILED", "More than is due.", { reason: "BALANCE_EXCEEDED" });
        this.nextId += 1;
        this.data.payments.push({ id: this.nextId, order_id: order.id, amount: payment.amount, method: payment.way, paid_at: new Date(WEDNESDAY).toISOString(), payment_ref: `hand_${payment.key}`, approval_code: payment.approvalCode, card_last4: payment.last4, refunded: "0", net_amount: payment.amount, taken_by: this.person.name });
        const paid = (num(now["paid"]) ?? 0) + Number(payment.amount);
        this.update(this.data.orders, order.id, { paid: paid.toFixed(2), due: Math.max(0, due).toFixed(2), last_paid_at: new Date(WEDNESDAY).toISOString() });
        return { due: Math.max(0, due).toFixed(2), already: false };
      },
      kit: () => (paying.kit ? { contract: 1, entry: "/kit/entry.js", csrfToken: "tok", fetch: globalThis.fetch } : null),
    };
  }

  /** The Customiser's panels' door a test hands in; none by default, as in the demo. */
  panelDoor: PanelDoor | null = null;
  panels(): PanelDoor | null {
    return this.panelDoor;
  }

  async signOut(): Promise<void> {
    this.record("signOut", {});
  }

  async activity(): Promise<ActivityEntry[]> {
    this.record("activity", {});
    return structuredClone(this.log);
  }
}
