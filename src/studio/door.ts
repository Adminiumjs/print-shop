/**
 * The works' door into Adminium: what the staff screens read and the writes
 * they make, whichever Adminium answers (the real one over the signed-in
 * person's session, or a test's stand-in). Screens never reach past it.
 *
 * Every figure the screens show is a stored column Adminium worked out: a
 * job's sheets, price, weight and ready-by, an order's totals and delivery,
 * the stock Inventory keeps. The door hands rows back as the API answers them
 * and never adds a figure of its own.
 */
import type { PreviewValues } from "@adminiumjs/skin-kit/preview";

import type { RvHold, RvReason } from "../reviews-module/index.ts";
import type { Id, Row } from "./wire.ts";
import type { PanelId } from "../manifest/panels.ts";

/** The app's tables, by the names the manifest gives them. */
export type Table =
  | "settings"
  | "products"
  | "options"
  | "materials"
  | "sizes"
  | "finishes"
  | "breaks"
  | "packaging"
  | "delivery_bands"
  | "delivery_countries"
  | "van_areas"
  | "machines"
  | "closures"
  | "customers"
  | "orders"
  | "jobs"
  | "job_features"
  | "artwork"
  | "proofs"
  | "spoils"
  | "payments"
  // "Cancel a contract", as typed, and the outbox its receipts go through (the owner's).
  | "withdrawals"
  | "messages";

/** The add-ons' tables the works reads, by add-on and table (`customiser:designs`; a carrier's `shipments`). */
export type AddOnTable = `${string}:${string}`;

export type Action = "read" | "create" | "update" | "delete";

/** The person signed in: their name, and what the app's roles let them do. */
export interface Person {
  name: string;
  /** The app's roles they hold, by the manifest's key (`owner`, `prepress`, `press`, `counter`). */
  roles: string[];
  /** Whether they may do this to the app's table; true when the server does not say. */
  can(table: Table, action: Action): boolean;
}

/** Everything the works' screens read, at one moment. */
export interface WorksData {
  settings: Row | null;
  products: Row[];
  options: Row[];
  materials: Row[];
  sizes: Row[];
  finishes: Row[];
  breaks: Row[];
  packaging: Row[];
  bands: Row[];
  /** Where the works' own van goes, and what it costs to each place. */
  vanAreas: Row[];
  machines: Row[];
  closures: Row[];
  orders: Row[];
  /** The customers who had their details removed, for whoever reads the customers (the owner). */
  removed?: Row[];
  jobs: Row[];
  artwork: Row[];
  proofs: Row[];
  spoils: Row[];
  /** The orders' payments, online and by hand; none for a role that does not read them. */
  payments: Row[];
  /** The Customiser's designs the jobs name, and their versions (newest first per design), and their made files. */
  designs: Row[];
  versions: Row[];
  files: Row[];
  /** What Inventory keeps of the materials, when it is on: the links from a material to its item, and the item's stock. */
  links: Row[];
  stock: Row[];
  /** What the delivery company booked, when one is on and the person may read it. */
  shipments: Row[];
  /** The public holidays Holiday calendars keeps, when it is on and the person may read them (the owner). */
  holidays: Row[];
  /** Every "Cancel a contract" sent, newest first; empty for a role that reads none. */
  withdrawals?: Row[];
  /** The receipts those sent, as the outbox keeps them: "Receipt not delivered" reads their state. */
  receipts?: Row[];
  /**
   * What this install's legal texts still need, as Adminium keeps them (0.3.86, `/api/v1/legal/apps/printing`, told only to
   * whoever may write them): absent where the works reads them from its own settings (the demo, an Adminium from
   * before, a read that failed).
   */
  legalNeeds?: LegalNeed[];
  /**
   * Plan 91: the works' reviews as Forms & surveys keeps them (waiting, published, hidden, newest first), and their
   * totals per product (`review_totals`); absent where Forms is not attached or this person reads neither.
   */
  reviews?: Row[];
  reviewTotals?: Row[];
  /**
   * Why each review waits, as Adminium kept it when the review was taken, by the review's id: what the check found
   * (codes only), whether it can never be published, the way reviews went out then, and whether it was held for what
   * the check found. A review taken before Adminium kept these has none. Absent where Adminium does not say.
   */
  reviewHolds?: ReadonlyMap<string, RvHold>;
  /** Whether this person may delete a review for good (the Super Admin and the Admin): what offers Delete. */
  mayDeleteReviews?: boolean;
}


/** One thing the install's legal texts still need: a text, the business named on them, or the earlier texts copied in. */
export type LegalNeed = "legalNotice" | "privacy" | "terms" | "withdrawal" | "identity" | "import";

/** The works' facts that are not rows: its zone, money, working week, clock and add-ons. */
export interface WorksFacts {
  /** The works' zone (its days and times are read in it). */
  zone: string;
  currency: string;
  /** The works' days, Monday first: `mon,tue,wed,thu,fri`. */
  workingDays: string[];
  /** The days the works' own van drives, as `workingDays`. */
  vanDays: string[];
  /** An order before this time of day starts that day: `14:00`. */
  cutoff: string;
  /** The add-ons attached to the app and switched on, by key. */
  addOns: string[];
  /**
   * The delivery company attached and on, when there is one: the add-on that
   * provides `shipping-carrier@1`, by its key and the name Adminium lists it
   * by. The works' screens never name one themselves.
   */
  carrier: { key: string; name: string } | null;
  /** Each add-on's settings it marks for a browser (never a secret), by key: what its fills are handed. */
  addOnSettings: Record<string, Record<string, unknown>>;
  /** The connection the app's tables are in: a record page's address names it. */
  connectionId: string | null;
  /**
   * Whether the works takes payments, and what this person may do with
   * them, as Adminium says it; null where it does not say (an Adminium older
   * than payments): then every screen reads as it did before.
   */
  payments: PaymentsFacts | null;
}

/** What Adminium says of the works' payments for the person signed in. */
export interface PaymentsFacts {
  /** Someone who manages payments switched the works on. */
  on: boolean;
  /** Customers can pay online right now (a service connected, the pay page reachable). */
  online: boolean;
  /** This person is rehearsing: a payment is a test one. */
  test: boolean;
  /** This person may give money back. */
  refund: boolean;
}

/** One online payment as Adminium's payment panel reads it: what may still be refunded of it, and its refunds. */
export interface PanelPayment {
  /** The online payment behind it: what its row's reference holds. */
  attemptId: string | null;
  refundable: string;
  /** Each refund; who asked for it and why, told to someone who may see payments or refund this one (null otherwise, and for one no person asked). */
  refunds: { id: string; amount: string; state: string; createdAt: number; by: string | null; reason: string | null; note: string | null }[];
}

/** What Adminium's payment panel says of an order: who may do what, and its online payments. */
export interface PaymentPanel {
  /** The order as a pay link names it. */
  payable: { kind: "profile" | "shape" | "document"; connectionId: string | null; tableName: string | null; rowKey: string };
  due: string;
  /** May make a pay link and record a payment: the order's update grant. */
  mayChange: boolean;
  /** May give an online payment back. */
  mayRefund: boolean;
  /** A payment begun on the pay page and not settled yet. */
  waiting: boolean;
  payments: PanelPayment[];
}

/** A payment taken over the counter, as the person types it: card on the works' terminal, or cash. */
export interface HandPayment {
  /** What is due, as Adminium said it: the counter takes it all. (What the van's driver brought may be less.) */
  amount: string;
  way: "card" | "cash";
  approvalCode: string | null;
  last4: string | null;
  /** The day it was paid, on the works' calendar. */
  paidOn: string;
  /** Made when the sheet opened: the same payment asked twice is recorded once. */
  key: string;
}

/** What the kit's refund part is drawn with: where the kit is, the session's write token, and the sender of its calls. */
export interface KitAccess {
  contract: number;
  entry: string;
  csrfToken: string;
  fetch: typeof fetch;
}

/**
 * The works' payments through Adminium, over the person's own session: an
 * order's state on the payment panel, its pay link, a payment taken by hand.
 * Each route asks the person's rights again.
 */
export interface PaymentDoor {
  /** Adminium's payment panel on an order; null when it has none for it. */
  state(order: Row): Promise<PaymentPanel | null>;
  /** The order's current pay link, made only when there is none: a customer's link is never retired. */
  link(order: Row): Promise<{ url: string; expiresAt: number }>;
  /** A payment taken by hand, written by Adminium into the order's payments as this person, never above what is due. */
  record(order: Row, payment: HandPayment): Promise<{ due: string; already: boolean }>;
  /** The kit, for its refund part; null where this Adminium serves none. */
  kit(): KitAccess | null;
}

/** One installed add-on as Adminium lists it, narrowed to what the shelf reads. */
export interface InstalledAddOn {
  key: string;
  name: string;
  version: string;
  connectKind: "none" | "api-key" | "oauth2";
  connected: boolean;
  missing: boolean;
  /** Attached to this app, and switched on for it. */
  attached: boolean;
  enabled: boolean;
  /** The slots it fills. */
  slots: string[];
  /** The one address it may reach, when it reaches any. */
  networkAllow: string[];
  /** Its own pages in Adminium, and its panels on a record's page, by their refs. */
  pages: string[];
  panels: string[];
}

/** One add-on as Adminium's catalogue shows it: its line, its kinds, its tile. */
export interface CatalogEntry {
  key: string;
  name: string;
  state: "installed" | "staged" | "available" | "missing";
  tagline: string | null;
  categories: string[];
  monogram: string | null;
  connectKind: "none" | "api-key" | "oauth2";
}

/** One thing an add-on did, as Adminium's log says it. */
export interface ActivityEntry {
  id: string;
  /** Epoch ms. */
  at: number;
  addOn: string;
  action: string;
  by: string;
  /** The order reference it was about, when it was about one. */
  ref: string | null;
}

/** The proof file: a PDF picked in this browser, or a copy of one the Customiser made. */
export type ProofFile = { blob: Blob; filename: string } | { copyOf: string };

/** One of the Customiser's record panels, opened on a row of the app's: a job's design, a product's base. */
export interface PanelOpen {
  id: PanelId;
  table: "jobs" | "products";
  row: Id;
}

/** A list of one of an add-on's tables, as the data routes take it. */
export interface PanelList {
  where?: unknown;
  /** `column.dir,column.dir` */
  order?: string;
  select?: readonly string[];
  limit: number;
  offset: number;
}

/** What a file put into one of an add-on's file columns answers: the reference the row now holds, the file, the row saved. */
export interface PanelUploaded {
  ref: string;
  id: string;
  name: string;
  mime: string;
  size: number;
  removed: string[];
  row: Row;
}

/**
 * What a Customiser panel drawn on a works screen reads and writes through:
 * the add-on's own tables by their short names, as the person signed in, and
 * the panel's code as Adminium serves it to them for that row. A refusal is
 * the server's, with its code, its words and what it said beside.
 */
export interface PanelDoor {
  /** The panel's code (its default export), served for that row only to a role that holds the panel; refused (403) otherwise. */
  load(panel: PanelOpen): Promise<unknown>;
  list(addOn: string, table: string, query: PanelList): Promise<Row[]>;
  /** One row by its key; null when it is not there or out of reach. */
  get(addOn: string, table: string, key: Id): Promise<Row | null>;
  create(addOn: string, table: string, values: Record<string, unknown>): Promise<{ data: Row; postings?: unknown[] }>;
  update(addOn: string, table: string, key: Id, values: Record<string, unknown>): Promise<{ data: Row; postings?: unknown[] }>;
  remove(addOn: string, table: string, key: Id): Promise<void>;
  /** The bytes stored for a file column of the row `key`, then the row saved with them; a save refused throws the file away. */
  upload(addOn: string, table: string, column: string, key: Id, file: Blob, name: string): Promise<PanelUploaded>;
  /** What the person may do with one of the add-on's tables, as Adminium said it in the staff config; null when it did not say. */
  access(addOn: string, table: string): readonly Action[] | null;
}

/** One of the places the works' own van goes to, as its set-up keeps it. */
export interface VanArea {
  id: Id | null;
  name: string;
  /** Beginnings of postcodes, "37, BS3". Empty, everywhere at home. */
  postcodes: string;
  /** Exact decimals, as stored: the price, and the heaviest order it takes (null: any weight). */
  price: string;
  maxKg: string | null;
  offered: boolean;
}

/** Where the works' own van goes, for someone who keeps the rate card. */
export interface VanDoor {
  /** Writes one, or adds it when it has no id. */
  save(area: VanArea): Promise<void>;
}

/** The works' own skin package the shop wears: its name, and whether the server's admin chose it for every shop. */
export interface WornPackage {
  name: string;
  server: boolean;
}

export interface WorksDoor {
  who(): Person;
  /** The door the Customiser's panels draw through on these screens; null where no Adminium serves them (the demo). */
  panels(): PanelDoor | null;
  /** The works' payments through Adminium; null where none answers (an older Adminium, or the demo's stand-in). */
  payments(): PaymentDoor | null;
  /** Where the works' own van goes; null where no Adminium keeps it (the demo's stand-in). */
  van(): VanDoor | null;
  facts(): WorksFacts;
  /** The server's clock, as epoch ms. */
  now(): number;
  load(): Promise<WorksData>;

  /** A job along the floor; `from` is the stage the screen saw, so a job moved on since is refused. */
  moveJob(job: Row, to: string, values?: Record<string, unknown>): Promise<Row>;
  /** A job's own columns that are not its stage (the artwork looked over, a note). */
  updateJob(job: Row, values: Record<string, unknown>): Promise<Row>;
  /** An order along its states, from the one the screen saw. */
  moveOrder(order: Row, to: string, values?: Record<string, unknown>): Promise<Row>;
  /** An order's own columns that are not its state (a delivery quote sent, an address put right). */
  updateOrder(order: Row, values: Record<string, unknown>): Promise<Row>;
  /** The works' one settings row. */
  updateSettings(settings: Row, values: Record<string, unknown>): Promise<Row>;
  /**
   * Plan 91: a review moved or answered, as Forms & surveys keeps it: published, hidden with one of its reasons, or a
   * reply. The owner's grant writes nothing else of it. Absent where nothing keeps reviews.
   */
  saveReview?(review: Row, values: { state?: "published" | "hidden"; hide_reason?: string; reply?: string }): Promise<Row>;
  /**
   * A review deleted for good, with one of the reasons a review is hidden for: it leaves the shop and its product's
   * totals, its job is never reviewed again, and there is no undo. Only for whoever may (`mayDeleteReviews`).
   */
  deleteReview?(review: Row, reason: RvReason): Promise<void>;
  /** A cancellation linked to an order, or checked. What the customer typed is never written. */
  saveWithdrawal(withdrawal: Row, values: { order_id?: Id | null; checked?: boolean }): Promise<Row>;
  /** A proof of a job: its PDF stored first, then the row that sends it (Adminium numbers it, sends the job's earlier one still out again, and e-mails it). */
  sendProof(input: { job: Row; kind: "email" | "post"; file: ProofFile; designVersionId: Id | null; note: string | null }): Promise<Row>;
  /** Sheets spoiled on a job's run: a row of their own, which Inventory is told of when it keeps the stock. */
  spoil(input: { job: Row; sheets: number; note: string | null }): Promise<Row>;
  /** A row of the rate card, changed. */
  saveRate(table: Table, row: Row, values: Record<string, unknown>): Promise<Row>;
  /** The delivery price of each country the owner listed, as exact decimal text. */
  countryPrices(): Promise<Readonly<Record<string, string>>>;
  /** A country's delivery price, added or changed. */
  saveCountryPrice(country: string, amount: string): Promise<void>;
  /** A country no longer offered: its row stays for the orders it priced. */
  removeCountryPrice(country: string): Promise<void>;
  /** What is on sale put in step with the countries Adminium has listed. A row is never deleted. */
  followCountries(listed: readonly string[]): Promise<void>;
  /** A public holiday of Holiday calendars added as one of the works' closures: its day and its name, linked to it. */
  addClosure(holiday: Row): Promise<Row>;

  /** The add-ons installed, as Adminium lists them for this app. */
  addOns(): Promise<InstalledAddOn[]>;
  /** An installed add-on switched on or off for this app (only who manages add-ons may). */
  setAddOn(key: string, enabled: boolean): Promise<void>;
  /** Adminium's catalogue of add-ons; empty for someone who may not manage add-ons, or offline. */
  catalog(): Promise<CatalogEntry[]>;
  /** What the add-ons did, newest first; empty for someone who may not read Adminium's log. */
  activity(): Promise<ActivityEntry[]>;
  /** The person's Adminium session ended. Absent where nobody signed in (the demo): no sign-out is drawn. */
  signOut?(): Promise<void>;
  /** The shop beside these screens (`/apps/printing[/<slug>]/customer/`), where the Skin pane's Preview opens; null where it can't be told. */
  customerAddress?(): string | null;
  /**
   * The works' own skin package the shop wears, read as a shopper's page reads it (`surface-config.json`): its name,
   * and whether the server's admin chose it for every shop (the entry's `set: "server"`); null for none.
   */
  skinPackage?(): Promise<WornPackage | null>;
  /**
   * Whether this person may open Studio's Skins, where a package is chosen: Adminium's bootstrap names
   * `manifests.manage` among their system actions. Discovery only; false where it can't be read.
   */
  mayOpenStudioSkins?(): Promise<boolean>;
  /** The demo only: its own shop shows the unsaved skin, in the page, with "Make it live" saving it here. */
  previewHere?(values: PreviewValues, makeLive: () => Promise<boolean>): void;
}
