/**
 * What the shop's pages ask of Adminium, and the shapes it answers in.
 *
 * The pages never work a figure out: a price is a dry run's, a total the
 * row the order wrote, a ready-by the one Adminium stamped. Money stays the
 * decimal text the server sent ("87.55") until it is formatted.
 */
import type { CustomiserApi } from "../../vendor/customiser/index.js";
import type { VisitChoiceClient } from "@adminiumjs/skin-kit/visits";
import type { AfterPort } from "./after-port.ts";
import type { LegalAnswer } from "./legal-texts.ts";
import type { RvOpen, RvSent, RvSource, RvTaken } from "../reviews-module/index.ts";

export type Id = string | number;
export type Row = Record<string, unknown>;

/** How a product is printed: on press sheets in breaks, or by the square metre from a roll. */
export type ProductKind = "sheet" | "large";

export interface Product {
  id: Id;
  code: string;
  name: string;
  family: string;
  kind: ProductKind;
  line: string | null;
  /** The quantity its "from" price is for. */
  fromQty: number;
  /** A large-format product's size to start from, and the largest it is made. */
  defaultWidth: number | null;
  defaultHeight: number | null;
  maxWidth: number | null;
  maxHeight: number | null;
  icon: string | null;
  photo: string | null;
  /** The Customiser's base it is designed on: set, the page offers the Customiser's ways in. */
  baseId: Id | null;
}

export type OptionKind = "material" | "size" | "sides" | "lamination" | "spot_uv" | "corners" | "edges" | "canvas" | "feature";

/** One of a product's own options: a material, a size, its sides, a finish, or a priced feature. */
export interface Option {
  id: Id;
  productId: Id;
  kind: OptionKind;
  code: string;
  name: string;
  materialId: Id | null;
  sizeId: Id | null;
  sides: number | null;
  finishId: Id | null;
  /** A material: the stock is coated. A lamination or spot UV: it needs a coated surface. */
  coated: boolean;
  /** A feature's price, flat for the job. */
  price: string;
  featureCode: string | null;
  preselected: boolean;
}

export interface Material {
  id: Id;
  code: string;
  name: string;
  shortName: string | null;
  spec: string | null;
  kind: "sheet" | "roll";
  coated: boolean;
  gsm: number;
  /** A sheet stock's price a press sheet; a roll's a square metre. */
  rate: string;
  rollWidth: number | null;
}

export interface Size {
  id: Id;
  code: string;
  name: string;
  width: number;
  height: number;
  /** How many print on a press sheet; null for a size printed direct. */
  up: number | null;
  /** Printed direct (an envelope), not imposed on a press sheet. */
  direct: boolean;
}

export interface Finish {
  id: Id;
  code: string;
  name: string;
  group: string;
}

export interface Break {
  id: Id;
  minQty: number;
}

export type PackagingBasis = "included" | "unit" | "per_500";

export interface Packaging {
  id: Id;
  code: string;
  name: string;
  basis: PackagingBasis;
  price: string;
  productKind: ProductKind;
}

export interface Band {
  id: Id;
  code: string;
  name: string;
  tube: boolean;
  maxKg: string | null;
  price: string;
}

export type RuleTest = "uncoated" | "roll" | "no_lamination" | "over_gsm";

/** A finish not offered on something, in the words the configurator shows beside it. */
export interface Rule {
  id: Id;
  group: string;
  test: RuleTest;
  gsm: number | null;
  reason: string;
}

/** A country the works delivers to beyond its own, with its one delivery price. */
export interface DeliveryCountry {
  id: Id;
  /** Its two-letter code. */
  code: string;
  price: string;
}

/** The works and the rate card's single figures, as its settings row says them. */
export interface Works {
  name: string;
  /** The works' own country, as a two-letter code; null until the works says. */
  homeCountry: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  hours: string | null;
  about: string | null;
  taxRate: string | null;
  standardDays: number | null;
  expressDays: number | null;
  expressPercent: string | null;
  proofPostPrice: string | null;
  proofPostDays: number | null;
  /** The working days a change asked on a proof adds. */
  changeDays: number | null;
  /** How long a large-format job may be and still go rolled in a tube, in millimetres. */
  tubeMaxMm: number | null;
  /** The order and quote numbers' prefixes ("MP-", "MQ-"). */
  refPrefix: string | null;
  quotePrefix: string | null;
  artworkMaxMb: number;
  minDpi: number;
  takingOrders: boolean;
  /**
   * While on, the shop shows its EU consumer parts (the withdrawal button and page, the legal-guarantee
   * box, the made-to-design line). Adminium works it out from the owner's switch and the works' country (`eu_on`).
   */
  euOn?: boolean;
  /** The works' own legal texts, each null until it is written (the page then says so). */
  legalNotice?: string | null;
  terms?: string | null;
  privacy?: string | null;
  withdrawalInfo?: string | null;
  /** Whether the rate card's prices include VAT (`vat_in_prices`): the pages say "incl. VAT", never work a figure out. */
  vatIncluded?: boolean;
  /** Whether the checkout asks a business customer for its VAT ID, to print on the invoice. */
  asksVatId?: boolean;
  /** Plan 91: whether the works e-mails a review request after an order (`reviews_on`): the checkout's box shows with it. */
  reviewsOn?: boolean;
  /** Plan 91: whether the shop shows the works' reviews (`reviews_public`); off, no block, no reviews page. */
  reviewsPublic?: boolean;
  /** The works' own page on a review site, offered after every review (`review_link`). */
  reviewLink?: string | null;
  /** How a new review goes out (`reviews_publish`): what the review page promises; empty on a release that has none. */
  reviewsPublish?: string | null;
  /**
   * The works' own look (`brand.ts`), each null where the shop keeps its own: its logo's address, the line under its
   * name, its accent (#rrggbb, or anything typed: the hold ignores what is no colour) in light and dark.
   */
  logo?: string | null;
  tagline?: string | null;
  accent?: string | null;
  accentDark?: string | null;
  /** The built-in skin the works chose (`skins/`), as typed; anything the shop has none of is Press. */
  skin?: string | null;
  /** Whether the shop opens on its home page (`home.ts`); off, as an update leaves an install, it opens on the catalogue. */
  homePage?: boolean;
  /**
   * The look's columns of the settings row as they are (`theme.ts` `LOOK_COLUMNS`: the skin, the home page's switch,
   * the owner's theme over the skin), read through `theme.ts` by the shop and by a preview alike; an install a release
   * behind has none of them.
   */
  look?: Readonly<Record<string, unknown>>;
  /** What the van's driver takes at the door; absent (an older install): nothing. */
  driverTakes?: DriverTakes;
  /**
   * Adminium's legal texts for this install (0.3.86, `legal-texts.ts`): the version shown (null while none is
   * published, and the settings texts above are shown) and the business named on them. Absent before it is read.
   */
  legal?: { version: number | null; identity: LegalIdentity | null };
}

/** The business named on the legal texts: the owner's in Studio, else the works' settings, as Adminium answers it. */
export interface LegalIdentity {
  name: string;
  address: string | null;
  email: string | null;
  phone: string | null;
}

/** One area the works' own van goes to, with its one price for an order. */
export interface VanArea {
  id: Id;
  name: string;
  /** How its postcodes begin, as the works wrote them; null: everywhere at home. */
  postcodes: string | null;
  price: string;
  /** The heaviest order it takes, in kilograms; null: any. */
  maxKg: string | null;
}

/** What the van's driver takes at the door from a customer who chose to pay them. */
export type DriverTakes = "none" | "cash" | "cash_card";

export interface Catalogue {
  products: Product[];
  options: Option[];
  materials: Material[];
  sizes: Size[];
  finishes: Finish[];
  breaks: Break[];
  packaging: Packaging[];
  bands: Band[];
  rules: Rule[];
  /** The countries the owner listed beyond the works' own: none until they add one, and the checkout is then as it always was. */
  countries: DeliveryCountry[];
  /** Where the works' own van goes, cheapest first; none while Deliveries is not there to plan its rounds. */
  van: VanArea[];
  works: Works;
}

/** The server's zone and money, from its config. */
export interface ShopConfig {
  timezone: string;
  currency: string | null;
}

/** What a customer chose for one job, as the order's job row takes it. Never a price. */
export interface JobValues {
  product_id: Id;
  qty: number;
  material_option_id: Id;
  sides_option_id: Id;
  size_option_id?: Id;
  width_mm?: number;
  height_mm?: number;
  lamination_option_id?: Id;
  look?: string;
  spot_uv_option_id?: Id;
  corners_option_id?: Id;
  edges_option_id?: Id;
  canvas_option_id?: Id;
  packaging_id?: Id;
  proof_by_post: boolean;
  express: boolean;
  design_code?: string;
}

/** A file the customer sent for a job: the upload's id, and the checks they were shown. */
export interface ArtworkValues {
  name: string;
  file: string;
  side: "front" | "back" | "both";
  checks: StoredChecks;
  accepted: boolean;
}

/** "What we showed you": each check's level and words, in the language they were shown in. */
export interface StoredChecks {
  language: string;
  rows: { check: string; level: CheckLevel; text: string }[];
}

export type CheckLevel = "pos" | "warn" | "danger" | "info";

export interface JobNode {
  values: JobValues;
  children?: {
    job_features?: { values: { option_id: Id } }[];
    artwork?: { values: ArtworkValues }[];
  };
}

/** An order as the page sends it: the customer's values, and each job with its features and artwork. */
export interface OrderBody {
  values: Row;
  children: { jobs: JobNode[] };
}

/** What a dry run or a save answers: the order's figures, and each job's. */
export interface Figures {
  order: Row;
  jobs: Row[];
}

/** An order placed: its figures, and its own link. */
export interface Placed extends Figures {
  replayed: boolean;
  link: { token: string } | null;
}

/** A saved quote as the page sends it: the customer's values, and its lines (one job's values each). */
export interface QuoteBody {
  values: Row;
  children: { quote_lines: { values: JobValues }[] };
}

/** What a quote's dry run answers: the quote's figures, and each line's. */
export interface QuoteFigures {
  quote: Row;
  lines: Row[];
}

/** A quote saved: its figures, and its own link with a session on it already open. */
export interface SavedQuote extends QuoteFigures {
  replayed: boolean;
  link: { token: string; session: { token: string; expiresAt: number } } | null;
}

/** A file Adminium took for a job's artwork, until the order names it. */
export interface Uploaded {
  id: string;
  name: string;
  size: number;
  kind: string;
}

/** A refusal, as the pages read it. */
export interface Refused {
  code: string;
  status: number;
  /** The order's column, or a job's (with its place in the basket). */
  column: string | null;
  child: string | null;
  index: number | null;
  reason: string | null;
  /** On a changed price: the figures the save came to. */
  changed: Figures | null;
  /** The error as the client threw it, for the editor's own reading of a design's refusal. */
  raw: unknown;
}

/** One of the works' live Landing pages, as the list of them names it (Adminium 0.3.83, the Landing pages add-on). */
export interface PageEntry {
  address: string;
  title: string;
  language: string;
}

/**
 * A live Landing page as a server without sites serves it (and every Adminium before 0.3.96): the skin kit's version 1
 * served page document (`{ v: 1, title, description, language?, picture?, blocks }`), each picture's `file` its address
 * beside the shop and each link to another page that page's address. The kit checks it again before drawing.
 */
export interface ServedPageV1 {
  v: 1;
  title: string;
  description: string;
  /** The language the page is written in (a BCP 47 tag), and so its direction. */
  language?: string;
  picture?: unknown;
  blocks: unknown[];
}

/**
 * A live Landing page in the site page format (Adminium 0.3.96 with sites, kit 1.3): a one-page site document, its
 * words by language, each picture's `src` its address beside the shop and each link to another page that page's
 * address. The kit reads the rest, and checks it, before drawing.
 */
export interface ServedSitePage {
  v: 2;
  rev?: number;
  defaultLanguage: string;
  languages: string[];
  /** The one page. */
  pages: unknown[];
  words: Record<string, Record<string, string>>;
}

/** A live Landing page as the shop's own read serves it: the site format, or version 1 where the server still serves that. */
export type ServedPage = ServedPageV1 | ServedSitePage;

/** The works' Landing pages the shop may show; absent where Adminium serves none to this install. */
export interface ShopPages {
  /** The live pages, in Adminium's order. Never throws: no answer is none. */
  list(): Promise<PageEntry[]>;
  /** One live page, or null for any page that isn't (a draft, switched off, never made: one same answer). */
  page(address: string): Promise<ServedPage | null>;
}

/**
 * Which of the install's customer surfaces the shop is drawn on, as Adminium hands it in `surface-config.json`
 * (0.3.83): `main` is the shop's own and the default; another is one the owner added (a trade shop on its own
 * domain, a shop for invited customers).
 */
export interface ShopSurface {
  id: string;
  /** The owner's name for it; null for `main`, which is the app's own. */
  name: string | null;
  /** Who may open it: anyone, a customer who signs in, or the customers the works invited. */
  audience: "open" | "signed-in" | "group";
  /** False while the owner has it switched off: only the legal pages and "Cancel a contract" answer. */
  open: boolean;
  /** The domain its e-mail links name, or null where it has none. */
  primary: string | null;
}

/**
 * Why Adminium keeps the shop from this visitor, as its public API refuses (`SURFACE_SIGN_IN_REQUIRED`,
 * `SURFACE_NOT_MEMBER`, `SURFACE_CLOSED`): they must sign in, they signed in with an address the works has not
 * invited, or the surface is switched off.
 */
export type SurfaceGate = "sign-in" | "not-member" | "closed";

export interface ShopPort {
  config(): Promise<ShopConfig>;
  catalogue(): Promise<Catalogue>;
  /** A dry run of the order: every figure the save would write, nothing kept. */
  quote(body: OrderBody): Promise<Figures>;
  /**
   * The order, saved once, at the total the customer was shown, with the legal texts version the page showed (null:
   * none was). The door sends the version only where the install takes one.
   */
  place(body: OrderBody, clientKey: string, expectTotal: string, legalVersion?: number | null): Promise<Placed>;
  /** One artwork file, taken for a job of the order about to be placed. */
  upload(file: Blob, name: string, signal?: AbortSignal): Promise<Uploaded>;
  /** The Customiser's calls, through the shop's own clients. */
  customiser(): CustomiserApi;
  /** A dry run of a saved quote: every figure its save would write, nothing kept. */
  priceQuote(body: QuoteBody): Promise<QuoteFigures>;
  /** A quote saved once, at the total the customer was shown, with its own link. */
  saveQuote(body: QuoteBody, clientKey: string, expectTotal: string): Promise<SavedQuote>;
  /** The pages after an order: the sign-in, an order's own link, proofs, quotes, sample packs. */
  after(): AfterPort;
  /** The app's own settings, as Adminium serves them (its working days, its cut-off). */
  settings(): Readonly<Record<string, unknown>>;
  /**
   * The works' settings row alone: what the legal band and its pages read where the catalogue cannot be (a customer
   * surface closed to this visitor keeps the legal texts open, Adminium 0.3.83). Absent from a door that cannot say.
   */
  works?(): Promise<Works>;
  /**
   * Adminium's legal texts for this install read again (a new version was published while the customer ordered):
   * what `withLegal` puts in the works' place. Absent: a door with no legal texts kept by Adminium.
   */
  legalTexts?(fresh?: boolean): Promise<LegalAnswer | null>;
  /** The works' Landing pages; null (or absent) where Adminium serves none to this install. */
  pages?(): ShopPages | null;
  /** The customer surface the shop is drawn on; null (or absent) where Adminium names none (before 0.3.83, a build of its own). */
  surface?(): ShopSurface | null;
  /** Told whenever Adminium refuses a request for the surface's own reason; null stops telling. */
  onSurfaceRefused?(listener: ((gate: SurfaceGate) => void) | null): void;
  /**
   * The customer is shown one of the shop's screens, by the name the manifest's customer `routes` give it, for the
   * owner's Visitors tab (Adminium 0.3.98). Adminium decides whether it is counted; nothing waits for it, nothing
   * throws. Absent (the demo): nothing is sent.
   */
  seen?(screen: string): void;
  /**
   * The customer opened a product's page: its one row is read, which is what Adminium counts as a look at it (a list
   * never is). Its answer is not needed; nothing throws. Absent (the demo): nothing is read.
   */
  looked?(productId: Id): void;
  /**
   * The client the visit banner asks and answers (`VisitBanner`, Adminium 0.3.98): what this browser said and is
   * asked here, in the server's words. The same one on every call. Null or absent (the demo): no banner is drawn.
   */
  visits?(): VisitChoiceClient | null;
  /**
   * Plan 91: the works' reviews, kept by Forms & surveys: the published ones as the reviews module reads them, and a
   * review mail's link (`/review#<token>`), read and sent. Null or absent (the demo without them): none.
   */
  reviews?(): ShopReviews | null;
}

/** The works' reviews, through the shop's own key (plan 91). */
export interface ShopReviews {
  /** The published reviews and their totals: the product block and the full page. One per door. */
  source(): RvSource;
  /** What a review mail's link is for; a thrown `ShopError` for one that no longer works. */
  readLink(token: string): Promise<RvOpen>;
  /** The review sent through that link; a thrown `ShopError` for a refusal (taken already, out of date). */
  sendLink(token: string, review: RvSent): Promise<RvTaken>;
}

/** A refusal is a thrown `ShopError`; anything else is a failure to reach Adminium. */
export class ShopError extends Error {
  readonly refused: Refused;
  constructor(refused: Refused, message: string) {
    super(message);
    this.name = "ShopError";
    this.refused = refused;
  }
}

export const isShopError = (error: unknown): error is ShopError => error instanceof ShopError;
