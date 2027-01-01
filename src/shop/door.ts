/**
 * The shop's door into a real Adminium: the public API through the shop's
 * browser keys, one client each. The shop's own key (`customer`) reads the
 * rate card and the catalogue, takes the customer's artwork and places an
 * order; the `order` key opens the one order a placed order's link names;
 * the Customiser's link key holds a saved design.
 *
 * Every figure is Adminium's. A price is a dry run of the order (`quote`);
 * an order is saved once, carrying the total the customer was shown and a
 * retry key, and a save that would come to another total is refused with the
 * figures it came to. A retry of an order already made answers that order.
 */
import { DELIVERIES } from "../manifest/van-key.ts";
import { createPublicClient, newClientKey, pictureUrl, PublicApiError, type PublicClient, type PublicConfig } from "@adminiumjs/public-client";

import { customiserApi, REFS as CUSTOMISER_REFS, type ClientLike, type CustomiserApi } from "../../vendor/customiser/index.js";
import { AdminiumAfter, keyClient, type AfterPort } from "./after-port.ts";
import { legalAnswerOf, legalColumnOf, withLegal, type LegalAnswer } from "./legal-texts.ts";
import { ARTWORK_COLUMN, KEYS, REVIEW_REFS, shopRefs, type ShopRefs } from "./refs.ts";
import { reviewsSource, takenOf, type RvOpen, type RvSent, type RvSource } from "../reviews-module/index.ts";
import { listenForSurface } from "./listen.ts";
import { PAGE_ADDRESS } from "./route.ts";
import type { SkinId } from "./skins/looks.ts";
import { lookOf } from "./theme.ts";
import {
  ShopError,
  type PageEntry,
  type ServedPage,
  type ShopPages,
  type ShopSurface,
  type SurfaceGate,
  type Band,
  type Break,
  type Catalogue,
  type Figures,
  type Finish,
  type Id,
  type Material,
  type Option,
  type OptionKind,
  type OrderBody,
  type Packaging,
  type PackagingBasis,
  type Placed,
  type Product,
  type Refused,
  type Row,
  type Rule,
  type RuleTest,
  type SavedQuote,
  type ShopConfig,
  type QuoteBody,
  type QuoteFigures,
  type ShopPort,
  type ShopReviews,
  type Size,
  type Uploaded,
  type Works,
} from "./port.ts";

export interface ShopServed {
  baseUrl: string;
  publishableKey: string;
  tables?: Record<string, string>;
  publicKeys?: Record<string, string>;
  /** The app's own settings as Adminium serves them (its working days, its cut-off). */
  settings?: Record<string, unknown>;
  /**
   * The write token of someone who manages payments and is rehearsing on
   * this address: their writes are held to their own sign-in's rules.
   * Adminium hands it to that person alone; nobody else's client carries one.
   */
  rehearsalToken?: string;
  /** This install's own skin package, as the config's `skin` entry hands it; the kit checks it before anything is drawn (`skin/kit.tsx`). */
  skin?: unknown;
  /**
   * One of the shop's built-in skins, by id, as a preview or throwaway server names it in `surface-config.json` (plan
   * 86 K2): worn for this page load instead of the works' choice, stored nowhere. A skin package still draws over it.
   */
  look?: SkinId;
  /**
   * Where this install takes the legal texts version an order was placed under, by table (Adminium 0.3.86, the
   * config's `legal.legalVersion`); absent: the install takes none, so the shop sends none (`legal-texts.ts`).
   */
  legalVersion?: Record<string, string>;
  /** Where this install's live Landing pages are read (`_pages/`), while Adminium serves any to it (the config's `pages`). */
  pages?: { base: string; list: string };
  /** The customer surface the page is on, as the config names it (Adminium 0.3.83); absent: the one shop, open to all. */
  surface?: ShopSurface;
  /** The add-ons the app names, as the config says each is there or not. */
  addOns?: Record<string, { present?: boolean }>;
}

export interface ShopDoorOptions {
  /** Test seam; `globalThis.fetch` otherwise. */
  fetch?: typeof fetch;
  /** Test seam: the human check, as the client takes it. */
  humanCheck?: boolean | { refs?: readonly string[]; claim?: boolean };
}

const PAGE = 200;
/** The child list an order's jobs come back under. */
const JOBS = "jobs";
/** The child list a saved quote's lines come back under. */
const QUOTE_LINES = "quote_lines";

const text = (value: unknown): string | null => (value === null || value === undefined || value === "" ? null : String(value));
const num = (value: unknown): number | null => (value === null || value === undefined || value === "" || Number.isNaN(Number(value)) ? null : Number(value));
/** A yes/no as every engine answers it (SQLite and MySQL may say 0 and 1). */
const yes = (value: unknown): boolean => value === true || value === 1 || value === "1" || value === "true";
const id = (value: unknown): Id | null => (value === null || value === undefined || value === "" ? null : (value as Id));
const byPosition = (a: Row, b: Row) => Number(a["position"] ?? 0) - Number(b["position"] ?? 0) || Number(a["id"]) - Number(b["id"]);

/** One entry of the pages list, or nothing for one that isn't. */
function pageEntry(value: unknown): PageEntry[] {
  if (value === null || typeof value !== "object") return [];
  const { address, title, language } = value as Record<string, unknown>;
  if (typeof address !== "string" || !PAGE_ADDRESS.test(address) || typeof title !== "string" || title.trim() === "") return [];
  return [{ address, title, language: typeof language === "string" ? language : "" }];
}

/**
 * A served page as the shop reads it, or null for anything else: a one-page
 * site document (the site format, asked for with `?v=2`), or the kit's version
 * 1 document, which a server without sites still sends. The kit checks the
 * rest before drawing.
 */
export function servedPage(value: unknown): ServedPage | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const doc = value as Record<string, unknown>;
  if (doc["v"] === 2) {
    const { defaultLanguage, languages, pages, words } = doc;
    if (typeof defaultLanguage !== "string" || !Array.isArray(languages) || !Array.isArray(pages) || pages.length !== 1) return null;
    if (words === null || typeof words !== "object" || Array.isArray(words)) return null;
    return doc as unknown as ServedPage;
  }
  if (doc["v"] !== 1 || typeof doc["title"] !== "string" || typeof doc["description"] !== "string" || !Array.isArray(doc["blocks"])) return null;
  if (doc["language"] !== undefined && typeof doc["language"] !== "string") return null;
  return doc as unknown as ServedPage;
}

/** The client's refusal as the pages read one. */
export function refusalOf(error: unknown): Refused | null {
  if (!(error instanceof PublicApiError)) return null;
  const params = error.params;
  const changed = error.priceChanged;
  return {
    code: error.code,
    status: error.status,
    column: typeof params["column"] === "string" ? params["column"] : null,
    child: typeof params["child"] === "string" ? params["child"] : null,
    index: typeof params["index"] === "number" ? params["index"] : null,
    reason: typeof params["reason"] === "string" ? params["reason"] : null,
    changed: changed === null ? null : { order: { total: changed.total }, jobs: (changed.lines[JOBS] ?? []).map((line) => line.data) },
    raw: error,
  };
}

async function answer<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    const refused = refusalOf(error);
    if (refused !== null) throw new ShopError(refused, (error as Error).message);
    throw error;
  }
}

function product(row: Row, photo: string | null): Product {
  return {
    id: row["id"] as Id,
    code: String(row["code"] ?? ""),
    name: String(row["name"] ?? ""),
    family: String(row["family"] ?? ""),
    kind: row["kind"] === "large" ? "large" : "sheet",
    line: text(row["line"]),
    fromQty: num(row["from_qty"]) ?? 1,
    defaultWidth: num(row["default_width_mm"]),
    defaultHeight: num(row["default_height_mm"]),
    maxWidth: num(row["max_width_mm"]),
    maxHeight: num(row["max_height_mm"]),
    icon: text(row["icon"]),
    photo,
    baseId: id(row["base_id"]),
  };
}

const option = (row: Row): Option => ({
  id: row["id"] as Id,
  productId: row["product_id"] as Id,
  kind: String(row["kind"]) as OptionKind,
  code: String(row["code"] ?? ""),
  name: String(row["name"] ?? ""),
  materialId: id(row["material_id"]),
  sizeId: id(row["size_id"]),
  sides: num(row["sides"]),
  finishId: id(row["finish_id"]),
  coated: yes(row["coated"]),
  price: String(row["price"] ?? "0"),
  featureCode: text(row["feature_code"]),
  preselected: yes(row["preselected"]),
});

const material = (row: Row): Material => ({
  id: row["id"] as Id,
  code: String(row["code"] ?? ""),
  name: String(row["name"] ?? ""),
  shortName: text(row["short_name"]),
  spec: text(row["spec"]),
  kind: row["kind"] === "roll" ? "roll" : "sheet",
  coated: yes(row["coated"]),
  gsm: num(row["gsm"]) ?? 0,
  rate: String(row["rate"] ?? "0"),
  rollWidth: num(row["roll_width_mm"]),
});

const size = (row: Row): Size => ({
  id: row["id"] as Id,
  code: String(row["code"] ?? ""),
  name: String(row["name"] ?? ""),
  width: num(row["width_mm"]) ?? 0,
  height: num(row["height_mm"]) ?? 0,
  up: num(row["up"]),
  direct: yes(row["direct"]),
});
const finish = (row: Row): Finish => ({ id: row["id"] as Id, code: String(row["code"] ?? ""), name: String(row["name"] ?? ""), group: String(row["group"] ?? "") });
const breakRow = (row: Row): Break => ({ id: row["id"] as Id, minQty: num(row["min_qty"]) ?? 1 });
const packaging = (row: Row): Packaging => ({
  id: row["id"] as Id,
  code: String(row["code"] ?? ""),
  name: String(row["name"] ?? ""),
  basis: String(row["basis"] ?? "included") as PackagingBasis,
  price: String(row["price"] ?? "0"),
  productKind: row["product_kind"] === "large" ? "large" : "sheet",
});
const band = (row: Row): Band => ({ id: row["id"] as Id, code: String(row["code"] ?? ""), name: String(row["name"] ?? ""), tube: yes(row["tube"]), maxKg: text(row["max_kg"]), price: String(row["price"] ?? "0") });
const rule = (row: Row): Rule => ({ id: row["id"] as Id, group: String(row["finish_group"] ?? ""), test: String(row["test"]) as RuleTest, gsm: num(row["gsm"]), reason: String(row["reason"] ?? "") });

function works(row: Row, logo: (row: Row) => string | null = () => null): Works {
  return {
    name: String(row["works_name"] ?? ""),
    homeCountry: text(row["home_country"]),
    address: text(row["address"]),
    phone: text(row["phone"]),
    email: text(row["email"]),
    hours: text(row["hours"]),
    about: text(row["about"]),
    taxRate: text(row["tax_rate"]),
    standardDays: num(row["standard_days"]),
    expressDays: num(row["express_days"]),
    expressPercent: text(row["express_percent"]),
    proofPostPrice: text(row["proof_post_price"]),
    proofPostDays: num(row["proof_post_days"]),
    changeDays: num(row["change_days"]),
    tubeMaxMm: num(row["tube_max_mm"]),
    refPrefix: text(row["ref_prefix"]),
    quotePrefix: text(row["quote_prefix"]),
    artworkMaxMb: num(row["artwork_max_mb"]) ?? 100,
    minDpi: num(row["min_dpi"]) ?? 150,
    takingOrders: row["taking_orders"] === undefined ? true : yes(row["taking_orders"]),
    // Whether the EU parts show (Adminium works it out from the switch and the country), the legal texts,
    // and whether the rate card's prices include VAT. An install from before serves none of them: all off, as it was.
    euOn: yes(row["eu_on"]),
    legalNotice: text(row["legal_notice"]),
    terms: text(row["terms"]),
    privacy: text(row["privacy"]),
    withdrawalInfo: text(row["withdrawal_info"]),
    vatIncluded: num(row["vat_in_prices"]) === 1,
    asksVatId: yes(row["ask_vat_id"]),
    // Plan 91. A row a release behind has neither switch: no review request is sent, and no review is shown.
    reviewsOn: yes(row["reviews_on"]),
    reviewsPublic: row["reviews_public"] === undefined || row["reviews_public"] === null ? true : yes(row["reviews_public"]),
    reviewLink: text(row["review_link"]),
    reviewsPublish: text(row["reviews_publish"]),
    // The works' own look; an install from before serves none of them: the shop's own, as it was.
    logo: row["logo"] === null || row["logo"] === undefined || row["logo"] === "" ? null : logo(row),
    tagline: text(row["tagline"]),
    accent: text(row["accent"]),
    accentDark: text(row["accent_dark"]),
    skin: text(row["skin"]),
    // An install from before serves no such column: the catalogue at the shop's address, as it was.
    homePage: yes(row["home_page"]),
    // The look's columns as they are: the skin, the home page and the owner's theme, read through `theme.ts`.
    look: lookOf(row),
    ...(row["driver_takes"] === "cash" || row["driver_takes"] === "cash_card" ? { driverTakes: row["driver_takes"] } : {}),
  };
}

/** The catalogue's rows, as the public entries answer them. */
export interface CatalogueRows {
  products: Row[];
  options: Row[];
  materials: Row[];
  sizes: Row[];
  finishes: Row[];
  breaks: Row[];
  packaging: Row[];
  bands: Row[];
  rules: Row[];
  settings: Row[];
  /** The countries listed beyond the works' own. */
  countries?: Row[];
  /** Where the works' own van goes: read only while Deliveries is there to plan its rounds. */
  vanAreas?: Row[];
}

/** The catalogue the pages read, from its rows: the same reading whoever answers them. */
export function catalogueFrom(rows: CatalogueRows, photo: (row: Row) => string | null, logo?: (row: Row) => string | null): Catalogue {
  return {
    products: rows.products.map((row) => product(row, photo(row))),
    options: rows.options.map(option),
    materials: rows.materials.map(material),
    sizes: rows.sizes.map(size),
    finishes: rows.finishes.map(finish),
    breaks: rows.breaks.map(breakRow).sort((a, b) => a.minQty - b.minQty),
    packaging: rows.packaging.map(packaging),
    bands: rows.bands.map(band),
    rules: rows.rules.map(rule),
    countries: (rows.countries ?? []).map((row) => ({ id: row["id"] as Id, code: String(row["code"] ?? ""), price: String(row["price"] ?? "") })).filter((c) => /^[A-Z]{2}$/.test(c.code) && c.price !== ""),
    van: (rows.vanAreas ?? [])
      .map((row) => ({ id: row["id"] as Id, name: String(row["name"] ?? ""), postcodes: text(row["postcodes"]), price: String(row["price"] ?? "0"), maxKg: text(row["max_kg"]) }))
      .sort((a, b) => Number(a.price) - Number(b.price)),
    works: works(rows.settings[0] ?? {}, logo),
  };
}

/** The order and each job, out of a client's answer. */
const figuresOf = (made: { data: Row; children: Record<string, { data: Row }[]> }): Figures => ({ order: made.data, jobs: (made.children[JOBS] ?? []).map((job) => job.data) });

export class AdminiumShop implements ShopPort {
  private readonly served: ShopServed;
  private readonly refs: ShopRefs;
  private readonly fetchImpl: typeof fetch;
  readonly client: PublicClient;
  /** The order key's client: the session a placed order's link opens is held here. */
  readonly orderClient: PublicClient | null;
  private config$: Promise<PublicConfig> | null = null;
  private api: CustomiserApi | null = null;
  private afterPort: AfterPort | null = null;
  /** Who is told of a refusal for the surface's own reason. */
  private refused: ((gate: SurfaceGate) => void) | null = null;
  private reviews$: ShopReviews | null = null;

  constructor(served: ShopServed, options: ShopDoorOptions = {}) {
    this.served = served;
    this.refs = shopRefs(served.tables);
    // Every answer, through every key, is listened to for what it says of the surface before the client reads it.
    this.fetchImpl = listenForSurface(options.fetch, (gate) => this.refused?.(gate));
    const make = (publishableKey: string, humanCheck: ShopDoorOptions["humanCheck"]) =>
      createPublicClient({
        baseUrl: served.baseUrl,
        publishableKey,
        fetch: this.fetchImpl,
        ...(humanCheck === undefined ? {} : { humanCheck }),
        ...(served.rehearsalToken === undefined ? {} : { csrfToken: served.rehearsalToken }),
      });
    // Placing an order, saving a quote, asking for samples, saving a design and "Cancel a contract" all ask the human check:
    // solved before they are sent.
    const client = make(served.publishableKey, options.humanCheck ?? { refs: [this.refs.placeOrder, this.refs.saveQuote, this.refs.samplePack, CUSTOMISER_REFS.designs, this.refs.withdraw] });
    if (client === null) throw new Error("The shop's key could not be used.");
    this.client = client;
    const orderKey = served.publicKeys?.[KEYS.order];
    // Its answers ask no human check; starting a payment always solves one first (`payments.start`), so it is not switched off.
    this.orderClient = orderKey === undefined ? null : make(orderKey, options.humanCheck === false ? false : { refs: [] });
  }

  /**
   * A request sent as it is, through the shop's own key: the reviews module's reads (a counted list's rows, which the
   * client loses) and the review link's two routes, which the client has no call for. Refusals come back as the
   * client's errors, and every answer is listened to for the surface as the clients' are.
   */
  private async raw<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      authorization: `Bearer ${this.served.publishableKey}`,
      ...(init.body === undefined ? {} : { "content-type": "application/json" }),
      ...(init.method !== undefined && init.method !== "GET" && this.served.rehearsalToken !== undefined ? { "x-adminium-csrf": this.served.rehearsalToken } : {}),
    };
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.served.baseUrl}${path}`, { ...init, headers });
    } catch (cause) {
      throw new PublicApiError("PUBLIC_NETWORK_UNAVAILABLE" as never, 0, `could not reach ${this.served.baseUrl}: ${String(cause)}`, undefined, {});
    }
    const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string; params?: Row; details?: Row } } | null;
    if (!res.ok) {
      const err = body?.error ?? {};
      throw new PublicApiError((err.code ?? "PUBLIC_QUERY_REFUSED") as never, res.status, err.message ?? "refused", undefined, err.params ?? err.details ?? {});
    }
    return body as T;
  }

  /** Plan 91: the works' reviews, kept by Forms & surveys, about the products (`products`, the review word's `about`). */
  reviews(): ShopReviews {
    if (this.reviews$ !== null) return this.reviews$;
    const source: RvSource = reviewsSource((path) => this.raw(path), REVIEW_REFS, "products");
    this.reviews$ = {
      source: () => source,
      readLink: (token: string) => answer(async () => (await this.raw<{ data: RvOpen }>("/api/v1/public/review-link", { method: "POST", body: JSON.stringify({ token }) })).data),
      sendLink: (token: string, review: RvSent) =>
        answer(async () =>
          // What Adminium did with it: on the shop now, or waiting to be checked (never why).
          takenOf(
            await this.raw("/api/v1/public/review-link/take", {
              method: "POST",
              body: JSON.stringify({ token, stars: review.stars, ...(review.title === null ? {} : { title: review.title }), body: review.body }),
            }),
          ),
        ),
    };
    return this.reviews$;
  }

  private clientConfig(): Promise<PublicConfig> {
    this.config$ ??= this.client.config().catch((error: unknown) => {
      this.config$ = null;
      throw error;
    });
    return this.config$;
  }

  private async list(ref: string): Promise<Row[]> {
    const rows: Row[] = [];
    for (let offset = 0; offset < 50 * PAGE; offset += PAGE) {
      const page = await this.client.list<Row>(ref, { limit: PAGE, offset });
      rows.push(...page.data);
      if (page.data.length < PAGE) break;
    }
    return rows.sort(byPosition);
  }

  config(): Promise<ShopConfig> {
    return answer(async () => {
      const config = await this.clientConfig();
      return { timezone: config.timezone, currency: config.currency };
    });
  }

  catalogue(): Promise<Catalogue> {
    return answer(async () => {
      const legal = this.legalTexts();
      const r = this.refs;
      const [products, options, materials, sizes, finishes, breaks, packs, bands, rules, settings] = await Promise.all(
        [r.products, r.options, r.materials, r.sizes, r.finishes, r.breaks, r.packaging, r.deliveryBands, r.optionRules, r.settings].map((ref) => this.list(ref)),
      );
      // Unreadable, the works delivers at home as it always did: a shop never fails to open over its list of countries.
      const countries = await this.list(r.deliveryCountries).catch((): Row[] => []);
      // The works' own van is offered only where Deliveries plans its rounds.
      const vanAreas = this.served.addOns?.[DELIVERIES]?.present === true ? await this.list(r.vanAreas).catch((): Row[] => []) : [];
      const config = await this.clientConfig();
      const photo = (row: Row) => pictureUrl(this.served.baseUrl, config, r.products, String(row["id"]), "photo", row["photo"]);
      const logo = (row: Row) => pictureUrl(this.served.baseUrl, config, r.settings, String(row["id"]), "logo", row["logo"]);
      const catalogue = catalogueFrom({ products: products!, options: options!, materials: materials!, sizes: sizes!, finishes: finishes!, breaks: breaks!, packaging: packs!, bands: bands!, rules: rules!, settings: settings!, countries, vanAreas }, photo, logo);
      return { ...catalogue, works: withLegal(catalogue.works, await legal) };
    });
  }

  /**
   * Adminium's legal texts for this install (the public client's `legal()`, open on every surface, never cached): the
   * newest published version, its texts and the business. Null where Adminium keeps none for the works (a read refused
   * or that failed): the shop then shows its own settings texts. Read once a page; `fresh` reads again.
   */
  legalTexts(fresh = false): Promise<LegalAnswer | null> {
    if (fresh || this.legal$ === null) this.legal$ = this.client.legal().then((data) => legalAnswerOf({ data }), () => null);
    return this.legal$;
  }
  private legal$: Promise<LegalAnswer | null> | null = null;

  works(): Promise<Works> {
    return answer(async () => {
      const legal = this.legalTexts();
      const row = (await this.list(this.refs.settings))[0] ?? {};
      const config = await this.clientConfig();
      return withLegal(works(row, (r) => pictureUrl(this.served.baseUrl, config, this.refs.settings, String(r["id"]), "logo", r["logo"])), await legal);
    });
  }

  quote(body: OrderBody): Promise<Figures> {
    return answer(async () => figuresOf(await this.client.quote<Row>(this.refs.placeOrder, { values: body.values, children: body.children as never })));
  }

  place(body: OrderBody, clientKey: string, expectTotal: string, legalVersion: number | null = null): Promise<Placed> {
    return answer(async () => {
      // The legal texts version the page showed, only where this install takes one (`config().legal.legalVersion`).
      const column = legalVersion === null ? null : legalColumnOf(await this.clientConfig(), this.refs.placeOrder, this.served.legalVersion ?? null);
      const made = await this.client.createTree<Row>(this.refs.placeOrder, {
        values: { ...body.values, client_key: clientKey, ...(column === null ? {} : { [column]: String(legalVersion) }) },
        children: body.children as never,
        expect: { total: expectTotal },
      });
      // The order's own link, a session on it already open: the order's page needs no claim.
      if (made.link !== null && this.orderClient !== null && made.link.session !== null && made.link.expiresAt !== null) {
        this.orderClient.adoptSession({ token: made.link.session, expiresAt: made.link.expiresAt, level: "verified" });
      }
      return { ...figuresOf(made), replayed: made.replayed, link: made.link === null ? null : { token: made.link.token } };
    });
  }

  priceQuote(body: QuoteBody): Promise<QuoteFigures> {
    return answer(async () => {
      const made = await this.client.quote<Row>(this.refs.saveQuote, { values: body.values, children: body.children as never });
      return { quote: made.data, lines: (made.children[QUOTE_LINES] ?? []).map((line) => line.data) };
    });
  }

  saveQuote(body: QuoteBody, clientKey: string, expectTotal: string): Promise<SavedQuote> {
    return answer(async () => {
      const made = await this.client.createTree<Row>(this.refs.saveQuote, { values: { ...body.values, client_key: clientKey }, children: body.children as never, expect: { total: expectTotal } });
      const link = made.link !== null && made.link.session !== null && made.link.expiresAt !== null ? { token: made.link.token, session: { token: made.link.session, expiresAt: made.link.expiresAt } } : null;
      return { quote: made.data, lines: (made.children[QUOTE_LINES] ?? []).map((line) => line.data), replayed: made.replayed, link };
    });
  }

  after(): AfterPort {
    if (this.afterPort !== null) return this.afterPort;
    const quoteKey = this.served.publicKeys?.[KEYS.quote];
    this.afterPort = new AdminiumAfter(
      {
        client: this.client,
        orderClient: this.orderClient,
        quoteClient: quoteKey === undefined ? null : (session) => keyClient(this.served.baseUrl, quoteKey, this.fetchImpl, session),
      },
      this.served.tables,
    );
    return this.afterPort;
  }

  /**
   * The works' live Landing pages, read beside the shop (`_pages/`) as plain data with the shop's own cookies only. A
   * page is asked for in the site format (`?v=2`); a server without sites reads that as nothing and sends version 1.
   */
  pages(): ShopPages | null {
    const where = this.served.pages;
    if (where === undefined) return null;
    const get = (url: string) => this.fetchImpl(url, { credentials: "same-origin", cache: "no-store" });
    return {
      list: async () => {
        try {
          const res = await get(where.list);
          if (!res.ok) return [];
          const doc = (await res.json()) as { pages?: unknown };
          return Array.isArray(doc.pages) ? doc.pages.flatMap(pageEntry) : [];
        } catch {
          return [];
        }
      },
      page: async (address) => {
        if (!PAGE_ADDRESS.test(address)) return null;
        try {
          const res = await get(`${where.base}${encodeURIComponent(address)}?v=2`);
          if (!res.ok) return null;
          return servedPage(await res.json());
        } catch {
          return null;
        }
      },
    };
  }

  surface(): ShopSurface | null {
    return this.served.surface ?? null;
  }

  onSurfaceRefused(listener: ((gate: SurfaceGate) => void) | null): void {
    this.refused = listener;
  }

  seen(screen: string): void {
    this.client.pageSeen(screen);
  }

  visits(): PublicClient {
    return this.client;
  }

  looked(productId: Id): void {
    // The product's one row, read by its key: Adminium counts that as a look at it. What it answers is not needed.
    void this.client.get(this.refs.products, String(productId)).catch(() => undefined);
  }

  /** The app's own settings, as Adminium served them with the keys. */
  settings(): Readonly<Record<string, unknown>> {
    return this.served.settings ?? {};
  }

  upload(file: Blob, name: string, signal?: AbortSignal): Promise<Uploaded> {
    return answer(() => this.client.upload(this.refs.placeOrder, ARTWORK_COLUMN, file, name, signal));
  }

  customiser(): CustomiserApi {
    if (this.api !== null) return this.api;
    const linkKey = this.served.publicKeys?.[KEYS.design];
    this.api = customiserApi({
      shop: this.client as unknown as ClientLike,
      link: () => {
        const made = createPublicClient({ baseUrl: this.served.baseUrl, publishableKey: linkKey ?? this.served.publishableKey, fetch: this.fetchImpl });
        if (made === null) throw new Error("The design's own key could not be used.");
        return made as unknown as ClientLike;
      },
      baseUrl: this.served.baseUrl,
    });
    return this.api;
  }
}

/** A retry key for one basket, kept until its order is made. */
export const freshClientKey = (): string => newClientKey();
