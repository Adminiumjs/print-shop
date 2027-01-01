/**
 * The shop's state: what is on screen, the job being set up, the basket and
 * its artwork, the checkout's form, and Adminium's answers to them.
 *
 * Nothing here works out money or a date. The products' "from" prices are
 * one dry run of an order holding one job for each product; a product's page
 * is priced by one dry run holding one job for each quantity break (the
 * chips) and one of the job as it stands (the quote panel, whose delivery and
 * tax are the order's); the basket's figures are a dry run of the whole
 * order; the confirmation shows the row the order wrote. Placing sends the
 * total the customer was shown: a save that would come to another one is
 * refused and nothing is kept, and the page shows the new figures before the
 * next press.
 *
 * The basket lives for the tab (its own storage), with each job's artwork
 * (the uploads Adminium is keeping for the order, and what their checks
 * said) and the design sessions the Customiser handed it.
 */
import { create } from "zustand";

import type { MessageKey, TFunction } from "../i18n/index.tsx";

import { heldDesign, type DesignForBasket, type HeldDesign, type SavedDesign } from "../../vendor/customiser/index.js";
import { browserKey, KEYS } from "../browser-keys.ts";
import { checkFile, isArtworkName, needsAcceptance, type CheckRow } from "./checks.ts";
import { firstChoice, jobValues, optionById, optionsOf, settle, sidesOf, sizeProblems, stepsOf, trimOf, type Choice, type FinishKind } from "./config.ts";
import { freshClientKey } from "./door.ts";
import { withLegal } from "./legal-texts.ts";
import { loadOffer } from "./pay.ts";
import type { Elsewhere, OWN_VIEWS } from "./route.ts";
import { isShopError, type PageEntry, type ShopSurface, type SurfaceGate, type ArtworkValues, type Catalogue, type DeliveryCountry, type Figures, type Id, type JobNode, type OrderBody, type Placed, type Product, type Refused, type Row, type ShopConfig, type ShopPort, type StoredChecks, type Uploaded, type VanArea, type Works } from "./port.ts";
import { vanGoesTo } from "../van.ts";

export type ShopView = (typeof OWN_VIEWS)[number] | Elsewhere;

/** What the page draws: the screen the address names, or the customer surface's gate in its place (`drawnView`). */
export type DrawnView = ShopView | "gate";

/**
 * The screens a gated shop still draws: the legal pages and "Cancel a contract" on every surface, a closed one too;
 * and where the visitor may yet sign in, the sign-in link's own page (`/c#…`, where Adminium's sign-in mail lands).
 */
export const OPEN_PAST_GATE: Readonly<Record<SurfaceGate, readonly ShopView[]>> = {
  closed: ["legalNotice", "terms", "privacy", "withdrawalInfo", "withdraw"],
  "sign-in": ["legalNotice", "terms", "privacy", "withdrawalInfo", "withdraw", "signIn"],
  "not-member": ["legalNotice", "terms", "privacy", "withdrawalInfo", "withdraw", "signIn"],
};

export type Delivery = "deliver" | "collect";

/** A file on the artwork screen: being sent, refused, or in with its checks. */
export interface ArtFile {
  id: string;
  name: string;
  size: number;
  status: "uploading" | "refused" | "in";
  refusal: ShopMessage | null;
  /** The checks, once read; null while they are being read. */
  rows: CheckRow[] | null;
  /** The customer said they are happy with its warnings. */
  accepted: boolean;
  /** What Adminium took, for the order to name. */
  upload: Uploaded | null;
}

/** A job in the basket: what the customer chose, never a price. */
export interface BasketLine {
  id: string;
  productId: Id;
  choice: Choice;
  /** The Customiser's design the job is printed from: its code, and the session that may change it. */
  design: SavedDesign | null;
  /** The priced features the design uses, as the product's own option rows. */
  features: Id[];
  /** The customer's own files for it, each in and checked. */
  artwork: ArtFile[];
}

export interface Details {
  name: string;
  email: string;
  line1: string;
  line2: string;
  town: string;
  postcode: string;
  /** For the carrier, on a parcel going abroad; the works' own van may be given one for its driver. */
  phone: string;
  news: boolean;
  /** A business customer's VAT ID, typed only where the works asks for one. */
  vatId?: string;
  /** Plan 91: "Don't ask me to review this order", the customer's own, shown while the works asks for reviews. */
  noReview?: boolean;
}

export type Field = "name" | "email" | "line1" | "town" | "postcode" | "phone";
export const FIELDS: readonly Field[] = ["name", "email", "line1", "town", "postcode", "phone"];

export type ShopMessage =
  | "shop.checkout.err.name"
  | "shop.checkout.err.email"
  | "shop.checkout.err.emailShape"
  | "shop.checkout.err.line1"
  | "shop.checkout.err.town"
  | "shop.checkout.err.postcode"
  | "shop.checkout.err.outside"
  | "shop.checkout.err.phone"
  | "shop.checkout.err.phoneShape"
  | "shop.checkout.err.refused"
  | "shop.artwork.refused.kind"
  | "shop.artwork.refused.big"
  | "shop.artwork.refused.cap"
  | "shop.artwork.refused.found"
  | "shop.artwork.refused.failed";

/** A field's error: a message key of the shop's, said beside the field. */
export type FieldErrors = Partial<Record<Field, ShopMessage>>;

export interface Quoted {
  /** What was asked: a later answer to an older question is dropped. */
  key: string;
  state: "busy" | "ok" | "failed";
  figures: Figures | null;
  /** A refusal the dry run gave, for the page to say where. */
  refused?: Refused | null;
}

/** One job whose price moved since the customer saw it: before and after, as Adminium said them. */
export interface PriceMove {
  lineId: string;
  was: string;
}

export interface Confirmed {
  order: Row;
  jobs: Row[];
  token: string | null;
}

export interface Toast {
  id: number;
  tone: "ok" | "info" | "warn";
  key: MessageKey;
  params?: Record<string, string | number>;
}

export interface ShopState {
  port: ShopPort | null;
  /** The customer surface the shop is drawn on, as Adminium names it; null where it names none (one shop, open to all). */
  surface: ShopSurface | null;
  /** Why Adminium keeps the shop from this visitor, while it does: the gate is drawn in place of the screen. */
  gate: SurfaceGate | null;
  /** The works' live Landing pages, in Adminium's order: none where Adminium serves none to this install. */
  landingPages: PageEntry[];
  config: ShopConfig;
  catalogue: Catalogue | null;
  /** The works' settings alone, read where the catalogue could not be: the legal band and its pages stay open. */
  legal: Works | null;
  loading: "loading" | "ok" | "failed";
  view: ShopView;
  productCode: string | null;
  choice: Choice | null;
  /** The products page's "from" prices: one job a product. */
  fromQuote: Quoted | null;
  /** The quantity chips: one job a break. */
  stepsQuote: Quoted | null;
  /** The quote panel: the job as it stands, as its own order. */
  jobQuote: Quoted | null;
  /** The priced features the design in the editor uses, by feature code. */
  used: string[];
  /** The basket line the configurator or the editor is changing, when it opened from one. */
  editing: string | null;
  /** A saved design opened in the editor from Your designs, not from a basket line. */
  opening: SavedDesign | null;
  basket: BasketLine[];
  /** The basket line the artwork screen sends files for, and the files on it. */
  artLine: string | null;
  artFiles: ArtFile[];
  basketQuote: Quoted | null;
  delivery: Delivery;
  /** The country listed beyond the works' own that the customer chose, by its code; null is the works' own. */
  destination: string | null;
  /** The works' own van brings it: a delivery at home, while Deliveries is there to plan the van's rounds. */
  van: boolean;
  /** The customer pays the van's driver, where the works lets them. */
  payDriver: boolean;
  /** The order as the van would bring it, while another way is chosen: its likely day is shown beside the choice. */
  vanQuote: Quoted | null;
  /** The van was chosen and does not take this order any more: said once, until the customer chooses again. */
  vanGone: boolean;
  details: Details;
  tried: boolean;
  refusedFields: FieldErrors;
  refusedLine: { index: number; reason: string | null; raw: unknown } | null;
  failure: "unreachable" | "closed" | "refused" | null;
  /** A country taken off the works' list while it was chosen: said once, until the customer chooses again. */
  countryGone: string | null;
  checking: boolean;
  /** The total the basket showed, which the save is held to. */
  shownTotal: string | null;
  priceMoves: PriceMove[] | null;
  /**
   * The works published new legal texts while the customer ordered (Adminium refused the version the page showed,
   * `LEGAL_VERSION_MOVED`): nothing was ordered, the texts were read again, and the basket says so until the customer
   * presses again.
   */
  termsMoved: boolean;
  clientKey: string;
  confirmed: Confirmed | null;
  toasts: Toast[];
  /** Designs saved for later on this device, for "Your designs". */
  held: HeldDesign[];
}


function tab(): Storage | null {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null;
  }
}

function readSlot<T>(slot: string, fallback: T): T {
  try {
    const raw = tab()?.getItem(slot) ?? null;
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function writeSlot(slot: string, value: unknown): void {
  try {
    tab()?.setItem(slot, JSON.stringify(value));
  } catch {
    // storage refused (full, blocked): the basket lasts until the page goes
  }
}

const NO_DETAILS: Details = { name: "", email: "", line1: "", line2: "", town: "", postcode: "", phone: "", news: false };

function initial(): Omit<ShopState, "port"> {
  const kept = readSlot<{ lines: BasketLine[]; clientKey: string | null; delivery: Delivery | null; destination?: string | null; van?: boolean; payDriver?: boolean }>(browserKey(KEYS.basket), { lines: [], clientKey: null, delivery: null });
  return {
    surface: null,
    gate: null,
    landingPages: [],
    config: { timezone: "UTC", currency: null },
    catalogue: null,
    legal: null,
    loading: "loading",
    view: "home",
    productCode: null,
    choice: null,
    fromQuote: null,
    stepsQuote: null,
    jobQuote: null,
    used: [],
    editing: null,
    opening: null,
    basket: Array.isArray(kept.lines) ? kept.lines : [],
    artLine: null,
    artFiles: [],
    basketQuote: null,
    delivery: kept.delivery === "collect" ? "collect" : "deliver",
    destination: typeof kept.destination === "string" ? kept.destination : null,
    van: kept.van === true && kept.delivery !== "collect",
    payDriver: kept.payDriver === true,
    vanQuote: null,
    vanGone: false,
    details: NO_DETAILS,
    tried: false,
    refusedFields: {},
    refusedLine: null,
    failure: null,
    countryGone: null,
    checking: false,
    shownTotal: null,
    priceMoves: null,
    termsMoved: false,
    clientKey: typeof kept.clientKey === "string" && kept.clientKey !== "" ? kept.clientKey : freshClientKey(),
    confirmed: null,
    toasts: [],
    held: readSlot<HeldDesign[]>(browserKey(KEYS.designs), []),
  };
}

export const useShop = create<ShopState>(() => ({ port: null, ...initial() }));

const get = () => useShop.getState();
const set = (patch: Partial<ShopState>) => useShop.setState(patch);

function keepBasket(): void {
  const s = get();
  writeSlot(browserKey(KEYS.basket), { lines: s.basket, clientKey: s.clientKey, delivery: s.delivery, destination: s.destination, van: s.van, payDriver: s.payDriver });
}

const uploads = new Map<string, AbortController>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

/** For tests: back to a fresh page, with this port. */
export function resetShop(port: ShopPort | null): void {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  delete pendingProduct.job;
  delete pendingProduct.steps;
  for (const controller of uploads.values()) controller.abort();
  uploads.clear();
  useShop.setState({ port, ...initial(), basket: [], held: [], delivery: "deliver", destination: null, van: false, payDriver: false, clientKey: freshClientKey() }, true);
}

// ── reading the catalogue ─────────────────────────────────────────────────

const same = (a: Id | null | undefined, b: Id | null | undefined) => a !== null && a !== undefined && b !== null && b !== undefined && String(a) === String(b);

export function productOf(code: string | null): Product | null {
  return get().catalogue?.products.find((p) => p.code === code) ?? null;
}

export function productById(id: Id): Product | null {
  return get().catalogue?.products.find((p) => same(p.id, id)) ?? null;
}

function language(): string {
  return typeof document === "undefined" ? "en-US" : (document.documentElement.getAttribute("lang") ?? "en-US");
}

/** Adminium refused a request for the surface's own reason: the gate, in place of the screen. A closed surface stays closed. */
export function surfaceRefused(gate: SurfaceGate): void {
  if (get().gate === "closed") return;
  set({ gate });
}

/**
 * The screen the page draws: the one the address names, or the gate while the visitor may not see it. A gated shop
 * that could read nothing at all (Adminium closed it with no key to read by) has no legal texts either: the gate alone.
 */
export function drawnView(s: Pick<ShopState, "view" | "gate" | "catalogue" | "legal">): DrawnView {
  if (s.gate === null) return s.view;
  return (s.catalogue !== null || s.legal !== null) && OPEN_PAST_GATE[s.gate].includes(s.view) ? s.view : "gate";
}

/** What every surface keeps open, read for a gated shop: the works' settings and its legal texts, so the legal band and its pages draw beside the gate. */
async function loadEssentials(port: ShopPort): Promise<void> {
  try {
    const legal = await port.works?.();
    if (legal !== undefined) set({ legal });
  } catch {
    // nothing to show: the gate alone
  }
  set({ loading: "ok" });
}

/** The shop read again from the start, its gate lifted: after the visitor signed in. */
export async function reopenShop(): Promise<void> {
  set({ gate: null });
  await loadShop();
}

export async function loadShop(): Promise<void> {
  const port = get().port;
  if (port === null) return;
  // Every refusal for the surface's own reason, wherever it comes from, draws the gate.
  port.onSurfaceRefused?.(surfaceRefused);
  const surface = port.surface?.() ?? null;
  set({ loading: "loading", surface });
  // Switched off by the owner: nothing but what every surface keeps open is asked for.
  if (surface !== null && !surface.open) {
    set({ gate: "closed" });
    await loadEssentials(port);
    return;
  }
  try {
    const [config, catalogue] = await Promise.all([port.config(), port.catalogue()]);
    // A country chosen on an earlier visit and no longer listed is not kept: the checkout says where it now goes.
    const chosen = get().destination;
    const stillListed = chosen === null || catalogue.countries.some((c) => c.code === chosen);
    // Nor is the van, once the works no longer offers it.
    const vanGone = get().van && catalogue.van.length === 0;
    set({ config, catalogue, loading: "ok", ...(stillListed ? {} : { destination: null, countryGone: chosen }), ...(vanGone ? { van: false, vanGone } : {}) });
    // Whether the works takes payments online now: asked once, and the pages read as before until it says so.
    void loadOffer(port.after());
    const view = get().view;
    if (view === "product" || view === "design" || view === "blank") openProduct(get().productCode, view, get().editing);
    if (view === "artwork" && lineOf(get().artLine) === null) goView("basket");
    requoteFrom();
    requoteBasket();
  } catch {
    // Refused for the surface's own reason (sign in, not invited, closed): the gate, beside what stays open.
    if (get().gate !== null) {
      await loadEssentials(port);
      return;
    }
    set({ loading: "failed" });
    // A surface closed to this visitor still serves the legal texts (Adminium 0.3.83): the band and its pages open.
    try {
      const legal = await port.works?.();
      if (legal !== undefined) set({ legal });
    } catch {
      // nothing to show: the band links the pages, each says it is not written
    }
  }
}

/** The works' live Landing pages, read again whenever asked (at the start, and when the tab is shown again). */
export async function loadPages(): Promise<void> {
  const pages = get().port?.pages?.() ?? null;
  set({ landingPages: pages === null ? [] : await pages.list() });
}

/**
 * The works' legal texts read again from Adminium (a new version was published while the customer ordered): the
 * catalogue's works and the settings-only works take them, as the band, its pages and the next order read them.
 */
export async function rereadLegal(): Promise<void> {
  const answer = await get().port?.legalTexts?.(true).catch(() => null);
  if (answer === undefined || answer === null) return;
  const s = get();
  set({
    ...(s.catalogue === null ? {} : { catalogue: { ...s.catalogue, works: withLegal(s.catalogue.works, answer) } }),
    ...(s.legal === null ? {} : { legal: withLegal(s.legal, answer) }),
  });
}

/** The works as the legal band and its pages read it: the catalogue's, or the settings alone where only they were read. */
export const worksOf = (s: Pick<ShopState, "catalogue" | "legal">): Works | null => s.catalogue?.works ?? s.legal;

// ── moving about ──────────────────────────────────────────────────────────

let onNavigate: ((view: ShopView, code: string | null) => void) | null = null;
/** The address bar's half: told of every move, so the address follows the screen. */
export function onShopNavigate(listener: ((view: ShopView, code: string | null) => void) | null): void {
  onNavigate = listener;
}

const withProduct = (view: ShopView) => view === "product" || view === "design" || view === "blank";

export function goView(view: ShopView, code: string | null = null): void {
  set({ view, productCode: code ?? (withProduct(view) ? get().productCode : null) });
  onNavigate?.(view, get().productCode);
  if (view === "products" || view === "home") requoteFrom();
  if (view === "basket") requoteBasket();
  if (view !== "basket") set({ priceMoves: null, termsMoved: false });
}

/** A product's page (or its design), with the works' first choices, or the basket line it opened from. */
export function openProduct(code: string | null, view: "product" | "design" | "blank" = "product", editing: string | null = null): void {
  const s = get();
  const product = productOf(code);
  const line = editing === null ? null : lineOf(editing);
  const editingId = line === null ? null : editing;
  // Moving between the page and its design, for the same job, keeps what was chosen.
  const keep = s.choice !== null && s.productCode === code && withProduct(s.view) && s.editing === editingId;
  set({ view, productCode: code, editing: editingId });
  onNavigate?.(view, code);
  if (product === null || s.catalogue === null) return;
  if (!keep) {
    const catalogue = s.catalogue;
    const used = line === null ? [] : line.features.map((id) => optionById(catalogue, id)?.featureCode).filter((c): c is string => typeof c === "string");
    set({ choice: line === null ? firstChoice(catalogue, product) : { ...line.choice }, used: used.sort(), jobQuote: null, stepsQuote: null });
  }
  requoteProduct();
}

/** Change the job's choices: the rules settle it (a finish no longer offered comes off, and is said), then it is priced again. */
export function choose(patch: Partial<Choice>): void {
  const s = get();
  const product = productOf(s.productCode);
  if (product === null || s.catalogue === null || s.choice === null) return;
  const { choice, dropped } = settle(s.catalogue, product, { ...s.choice, ...patch });
  set({ choice });
  const material = optionById(s.catalogue, choice.materialId);
  for (const kind of dropped) toast(`shop.toast.tookOff.${kind}` as MessageKey, { material: material?.name ?? "" }, "warn");
  requoteProduct();
}

/** A finish of a kind on or off: the same chip again takes it off. */
export function toggleFinish(kind: FinishKind, id: Id | null): void {
  const field = ({ lamination: "laminationId", spot_uv: "spotUvId", corners: "cornersId", edges: "edgesId", canvas: "canvasId" } as const)[kind];
  const current = get().choice?.[field] ?? null;
  // Edges and a canvas always have one: choosing it again keeps it.
  if (kind === "edges" || kind === "canvas") return choose({ [field]: id });
  choose({ [field]: id !== null && same(current, id) ? null : id, ...(kind === "lamination" && (id === null || same(current, id)) ? { spotUvId: null } : {}) });
}

/** The priced features the editor's design uses, by code: the job pays for each. */
export function setUsedFeatures(codes: readonly string[]): void {
  const sorted = [...codes].sort();
  if (sorted.join(",") === get().used.join(",")) return;
  set({ used: sorted });
  requoteProduct();
}

function featureOptions(productId: Id, codes: readonly string[]): Id[] {
  const catalogue = get().catalogue;
  if (catalogue === null) return [];
  const features = optionsOf(catalogue, productId, "feature");
  return codes.map((code) => features.find((f) => f.featureCode === code)?.id).filter((one): one is Id => one !== undefined);
}

// ── the bodies sent to Adminium ───────────────────────────────────────────

function jobNode(line: Pick<BasketLine, "productId" | "choice" | "design" | "features"> & { artwork?: ArtFile[] }, qty?: number, withArtwork = false): JobNode {
  const catalogue = get().catalogue!;
  const product = productById(line.productId)!;
  const values = { ...jobValues(catalogue, product, line.choice, qty), ...(line.design?.code ? { design_code: line.design.code } : {}) };
  const features = line.features.map((option_id) => ({ values: { option_id } }));
  const artwork = withArtwork ? artworkRows(line.artwork ?? [], sidesOf(catalogue, line.choice)) : [];
  const children = { ...(features.length === 0 ? {} : { job_features: features }), ...(artwork.length === 0 ? {} : { artwork }) };
  return Object.keys(children).length === 0 ? { values } : { values, children };
}

/** Which side a file prints: the only side, both of a two-page file, else front then back. */
function sideOf(sides: 1 | 2, count: number, index: number): ArtworkValues["side"] {
  if (sides === 1) return "front";
  if (count === 1) return "both";
  return index === 0 ? "front" : "back";
}

let shownT: TFunction | null = null;
/** The page's own words, for the checks a file is stored with: told by the screens. */
export function tellWords(t: TFunction): void {
  shownT = t;
}

/** What the customer's checks said, in the words they were shown. */
export function storedChecks(rows: readonly CheckRow[]): StoredChecks {
  return { language: language(), rows: rows.map((r) => ({ check: r.check, level: r.level, text: shownT === null ? r.key : shownT(r.key, r.params, r.count) })) };
}

function artworkRows(files: readonly ArtFile[], sides: 1 | 2): { values: ArtworkValues }[] {
  const kept = files.filter((f) => f.status === "in" && f.upload !== null);
  return kept.map((f, i) => ({
    values: { name: f.name, file: f.upload!.id, side: sideOf(sides, kept.length, i), checks: storedChecks(f.rows ?? []), accepted: f.accepted },
  }));
}

/** The order as it would be sent: the customer's values, then each job with its features (and, to place it, its artwork). */
export function orderBody(values: Row, lines: readonly BasketLine[], withArtwork = false): OrderBody {
  return { values, children: { jobs: lines.map((line) => jobNode(line, undefined, withArtwork)) } };
}

/** The listed country this order goes to; null for the works' own, and for an order collected. */
export function abroadCountry(s: Pick<ShopState, "catalogue" | "delivery" | "destination">): DeliveryCountry | null {
  if (s.delivery !== "deliver" || s.destination === null) return null;
  return s.catalogue?.countries.find((c) => c.code === s.destination) ?? null;
}

/**
 * A number for pricing only. Adminium asks for a phone on an order going
 * abroad, a dry run saves nothing, and the customer has not been asked yet.
 * Placing the order sends what they typed, and is refused without it.
 */
const PRICING_PHONE = "+0 00000";

/** What the order says of where it goes: the listed country's row, which Adminium prices it by, and nothing for the works' own. */
function destinationValues(s: Pick<ShopState, "catalogue" | "delivery" | "destination">): Row {
  const country = abroadCountry(s);
  return country === null ? {} : { delivery_country_id: country.id };
}

/** The same, for a dry run. */
const pricedDestination = (s: Pick<ShopState, "catalogue" | "delivery" | "destination">): Row => {
  const values = destinationValues(s);
  return Object.keys(values).length === 0 ? values : { ...values, phone: PRICING_PHONE };
};

const cheapest = (areas: readonly VanArea[]): VanArea | null => areas[0] ?? null;

/** Where the works' own van could bring this basket: a delivery at home, by the areas that take its weight. Cheapest first; none is no van to offer. */
export function vanAreas(s: Pick<ShopState, "catalogue" | "destination" | "basketQuote"> = get()): VanArea[] {
  if (s.catalogue === null || s.catalogue.countries.some((c) => c.code === s.destination)) return [];
  const kg = Number(s.basketQuote?.figures?.order["weight_kg"] ?? 0);
  return s.catalogue.van.filter((area) => area.maxKg === null || kg <= Number(area.maxKg));
}

type VanChoice = Pick<ShopState, "catalogue" | "destination" | "basketQuote" | "details">;

/** The area the van comes to the customer's postcode by, the cheapest that reaches it; before one is typed, the cheapest of all. Null: it does not come there. */
export function vanArea(s: VanChoice = get()): VanArea | null {
  const areas = vanAreas(s);
  const postcode = s.details.postcode.trim();
  return cheapest(postcode === "" ? areas : areas.filter((area) => vanGoesTo(area.postcodes, postcode)));
}

/** Whether the van is chosen, and comes to the postcode typed; null while another way is. */
export function chosenVan(s: VanChoice & Pick<ShopState, "van" | "delivery"> = get()): "comes" | "outside" | null {
  if (!s.van || s.delivery !== "deliver" || vanAreas(s).length === 0) return null;
  return vanArea(s) === null ? "outside" : "comes";
}

/** The area an order with the van is priced by; one it does not reach is refused at its postcode before it is placed. */
const vanValues = (s: VanChoice): Row => {
  const area = vanArea(s) ?? cheapest(vanAreas(s));
  return area === null ? {} : { van_area_id: area.id };
};

/** Whether the customer may pay the van's driver, and chose to. */
export const paysAtDoor = (s: VanChoice & Pick<ShopState, "van" | "delivery" | "payDriver"> = get()): boolean => s.payDriver && chosenVan(s) !== null && (s.catalogue?.works.driverTakes ?? "none") !== "none";

/** The customer's own values, only those typed, trimmed; an address only for a delivery, a phone only for one going abroad or with the van. */
export function detailValues(details: Details, delivery: Delivery, phone = false): Row {
  const out: Row = {};
  const put = (column: string, value: string) => {
    if (value.trim() !== "") out[column] = value.trim();
  };
  put("name", details.name);
  put("email", details.email);
  if (delivery === "deliver") {
    put("address_line1", details.line1);
    put("address_line2", details.line2);
    put("town", details.town);
    put("postcode", details.postcode);
    if (phone) put("phone", details.phone);
  }
  // Sent only when typed: an install that doesn't ask for one is sent none.
  put("vat_id", details.vatId ?? "");
  out["may_email"] = details.news;
  // Plan 91 (Q10): sent only when ticked, so an order is as it was for everyone else.
  if (details.noReview === true) out["no_review_request"] = true;
  return out;
}

// ── the dry runs ──────────────────────────────────────────────────────────

async function runQuote(body: OrderBody, key: string, put: (q: Quoted) => void, current: () => string | undefined): Promise<void> {
  const port = get().port;
  if (port === null) return;
  try {
    const figures = await port.quote(body);
    if (current() === key) put({ key, state: "ok", figures, refused: null });
  } catch (error) {
    if (current() === key) put({ key, state: "failed", figures: null, refused: isShopError(error) ? error.refused : null });
  }
}

/** Ask once a burst of changes has settled; a newer question replaces an older one. */
function debounce(name: string, ms: number, run: () => void): void {
  const before = timers.get(name);
  if (before !== undefined) clearTimeout(before);
  timers.set(
    name,
    setTimeout(() => {
      timers.delete(name);
      run();
    }, ms),
  );
}

const DEBOUNCE_MS = 250;

/** The products' "from" prices: one dry run, one job for each product at its "from" quantity, collected. */
export function requoteFrom(): void {
  const s = get();
  if (s.port === null || s.catalogue === null || s.catalogue.products.length === 0) return;
  const catalogue = s.catalogue;
  const jobs = catalogue.products.map((product) => ({ values: jobValues(catalogue, product, fromChoice(catalogue, product), product.kind === "sheet" ? product.fromQty : 1) }));
  const body: OrderBody = { values: { delivery_method: "collect", language: language() }, children: { jobs } };
  const key = JSON.stringify(body);
  if (s.fromQuote?.key === key && s.fromQuote.state !== "failed") return;
  set({ fromQuote: { key, state: "busy", figures: s.fromQuote?.figures ?? null } });
  void runQuote(body, key, (quoted) => set({ fromQuote: quoted }), () => get().fromQuote?.key);
}

/** A product's "from" job: its cheapest stock, its first size, one side, nothing finished. */
export function fromChoice(catalogue: Catalogue, product: Product): Choice {
  const start = firstChoice(catalogue, product);
  const stocks = optionsOf(catalogue, product.id, "material");
  const rate = (optionId: Id) => Number(catalogue.materials.find((m) => same(m.id, stocks.find((o) => same(o.id, optionId))?.materialId))?.rate ?? Infinity);
  const cheapest = [...stocks].sort((a, b) => rate(a.id) - rate(b.id))[0]?.id ?? start.materialId;
  const single = optionsOf(catalogue, product.id, "sides").find((o) => o.sides === 1)?.id ?? start.sidesId;
  return { ...start, materialId: cheapest, sidesId: single };
}

/** The "from" figures of one product: its job in the products' dry run. */
export function fromFigures(product: Product): Row | null {
  const s = get();
  const at = s.catalogue?.products.findIndex((p) => same(p.id, product.id)) ?? -1;
  return at === -1 ? null : (s.fromQuote?.figures?.jobs[at] ?? null);
}

/** The job being set up, as a line: its choices, the design of the line it was opened from, the features the design uses. */
function currentLine(): Pick<BasketLine, "productId" | "choice" | "design" | "features"> | null {
  const s = get();
  const product = productOf(s.productCode);
  if (product === null || s.choice === null) return null;
  const editing = s.editing === null ? null : lineOf(s.editing);
  return { productId: product.id, choice: s.choice, design: s.view === "product" ? (editing?.design ?? null) : null, features: featureOptions(product.id, s.used) };
}

/** The product page's questions waiting for the changes to settle. */
const pendingProduct: { job?: [OrderBody, string]; steps?: [OrderBody, string] } = {};

/**
 * Price the product's page: the quantity chips (one dry run, one job for
 * each break) and the quote panel (the job as it stands, as its own order,
 * so its delivery band and tax are the order's). Both once the changes
 * settle; the chips only when something other than the quantity moved.
 */
export function requoteProduct(): void {
  const s = get();
  const product = productOf(s.productCode);
  const line = currentLine();
  if (product === null || line === null || s.port === null || s.catalogue === null) return;
  const catalogue = s.catalogue;
  if (sizeProblems(catalogue, product, line.choice).length > 0) {
    set({ jobQuote: null });
    return;
  }
  const values = { delivery_method: s.delivery, ...pricedDestination(s), language: language() };
  const jobBody: OrderBody = { values, children: { jobs: [jobNode(line)] } };
  const jobKey = JSON.stringify(jobBody);
  const steps = stepsOf(catalogue, product);
  const stepsBody: OrderBody | null = steps.length === 0 ? null : { values: { delivery_method: "collect", language: language() }, children: { jobs: steps.map((qty) => jobNode(line, qty)) } };
  const stepsKey = stepsBody === null ? null : JSON.stringify(stepsBody);
  const askJob = s.jobQuote?.key !== jobKey || s.jobQuote.state === "failed";
  const askSteps = stepsKey !== null && (s.stepsQuote?.key !== stepsKey || s.stepsQuote.state === "failed");
  if (!askJob && !askSteps) return;
  if (askJob) set({ jobQuote: { key: jobKey, state: "busy", figures: s.jobQuote?.figures ?? null } });
  if (askSteps) set({ stepsQuote: { key: stepsKey!, state: "busy", figures: s.stepsQuote?.figures ?? null } });
  if (stepsKey === null) set({ stepsQuote: null });
  if (askJob) pendingProduct.job = [jobBody, jobKey];
  if (askSteps) pendingProduct.steps = [stepsBody!, stepsKey!];
  debounce("product", DEBOUNCE_MS, () => {
    const { job, steps: chips } = pendingProduct;
    delete pendingProduct.job;
    delete pendingProduct.steps;
    if (job !== undefined) void runQuote(job[0], job[1], (quoted) => set({ jobQuote: quoted }), () => get().jobQuote?.key);
    if (chips !== undefined) void runQuote(chips[0], chips[1], (quoted) => set({ stepsQuote: quoted }), () => get().stepsQuote?.key);
  });
}

/** The job's figures and its order's, as the quote panel shows them. */
export function jobFigures(): { job: Row | null; order: Row | null } {
  const figures = get().jobQuote?.figures ?? null;
  return { job: figures?.jobs[0] ?? null, order: figures?.order ?? null };
}

/** One quantity chip's figures, from the chips' dry run. */
export function stepFigures(qty: number): Row | null {
  const s = get();
  const product = productOf(s.productCode);
  if (product === null || s.catalogue === null) return null;
  const at = stepsOf(s.catalogue, product).indexOf(qty);
  return at === -1 ? null : (s.stepsQuote?.figures?.jobs[at] ?? null);
}

// ── the basket ────────────────────────────────────────────────────────────

export function lineOf(id: string | null): BasketLine | null {
  return id === null ? null : (get().basket.find((b) => b.id === id) ?? null);
}

export function requoteBasket(): void {
  const s = get();
  if (s.port === null || s.catalogue === null) return;
  if (s.basket.length === 0) {
    set({ basketQuote: null });
    return;
  }
  const van = chosenVan(s) !== null;
  const body = orderBody({ delivery_method: s.delivery, ...pricedDestination(s), ...(van ? vanValues(s) : {}), language: language() }, s.basket);
  const key = JSON.stringify(body);
  requoteVan();
  if (s.basketQuote?.key === key && s.basketQuote.state !== "failed") {
    if (s.basketQuote.state === "ok") vanTooSmall();
    return;
  }
  set({ basketQuote: { key, state: "busy", figures: s.basketQuote?.figures ?? null } });
  debounce("basket", DEBOUNCE_MS, () => {
    void runQuote(
      body,
      key,
      (quoted) => {
        set({ basketQuote: quoted });
        // The total the save is held to, until the customer is told of another.
        if (quoted.state === "ok" && get().priceMoves === null) set({ shownTotal: String(quoted.figures?.order["total"] ?? "") });
        if (!vanTooSmall()) requoteVan();
      },
      () => get().basketQuote?.key,
    );
  });
}

/** An order heavier than the van takes goes another way, and the page says so. */
function vanTooSmall(): boolean {
  const s = get();
  if (!s.van || s.delivery !== "deliver" || vanAreas(s).length > 0) return false;
  set({ van: false, vanGone: true });
  keepBasket();
  return true;
}

/** The same order as the works' own van would bring it, for the likely day beside the choice; not asked once the van is chosen, whose day the order's own answer tells. */
function requoteVan(): void {
  const s = get();
  if (s.port === null || s.catalogue === null) return;
  const area = vanArea(s);
  if (s.basket.length === 0 || area === null || chosenVan(s) !== null) return;
  const body = orderBody({ delivery_method: "deliver", van_area_id: area.id, language: language() }, s.basket);
  const key = JSON.stringify(body);
  if (s.vanQuote?.key === key && s.vanQuote.state !== "failed") return;
  set({ vanQuote: { key, state: "busy", figures: null } });
  debounce("van", DEBOUNCE_MS, () => void runQuote(body, key, (quoted) => set({ vanQuote: quoted }), () => get().vanQuote?.key));
}

let toastSeq = 0;
export function toast(key: MessageKey, params?: Record<string, string | number>, tone: Toast["tone"] = "ok"): void {
  const id = (toastSeq += 1);
  set({ toasts: [...get().toasts, { id, tone, key, ...(params === undefined ? {} : { params }) }] });
  setTimeout(() => set({ toasts: get().toasts.filter((one) => one.id !== id) }), 3600);
}

/** A basket line's own id: one more than any the basket holds, so a kept basket's ids stay its own. */
function lineId(): string {
  const taken = get().basket.map((b) => Number.parseInt(b.id.replace(/^j/, ""), 36)).filter((n) => Number.isFinite(n));
  return `j${(Math.max(0, ...taken) + 1).toString(36)}`;
}

/**
 * "Send your artwork": the job as set up goes in the basket (or back into
 * the line it was opened from), and the artwork screen opens for it.
 */
export function addJobForArtwork(): BasketLine | null {
  const s = get();
  const product = productOf(s.productCode);
  if (product === null || s.choice === null || s.catalogue === null) return null;
  if (sizeProblems(s.catalogue, product, s.choice).length > 0) {
    toast("shop.toast.fixSize", undefined, "warn");
    return null;
  }
  const editing = s.editing === null ? null : lineOf(s.editing);
  const line: BasketLine = editing === null ? { id: lineId(), productId: product.id, choice: { ...s.choice }, design: null, features: [], artwork: [] } : { ...editing, choice: { ...s.choice } };
  set({ basket: editing === null ? [...s.basket, line] : s.basket.map((b) => (b.id === line.id ? line : b)), editing: null, priceMoves: null });
  keepBasket();
  openArtwork(line.id);
  return line;
}

/** What the editor hands over: the design saved, as a new job or the job it was opened from. */
export function addDesignToBasket(design: DesignForBasket): "added" | "updated" {
  const s = get();
  const product = productOf(s.productCode);
  if (product === null || s.choice === null) return "added";
  const features = featureOptions(product.id, design.used);
  const kept = { ...design } as SavedDesign & { used?: string[] };
  delete kept.used;
  keepHeld(design, null);
  const editing = s.editing === null ? null : lineOf(s.editing);
  if (editing !== null) {
    set({ basket: s.basket.map((b) => (b.id === editing.id ? { ...b, choice: { ...s.choice! }, design: kept, features } : b)), editing: null, priceMoves: null });
    keepBasket();
    return "updated";
  }
  const line: BasketLine = { id: lineId(), productId: product.id, choice: { ...s.choice }, design: kept, features, artwork: [] };
  set({ basket: [...s.basket, line], priceMoves: null });
  keepBasket();
  return "added";
}

/** A design saved for later: its session is kept, for "Your designs". */
export function keepHeld(design: SavedDesign, email: string | null): void {
  const held = heldDesign(design, email);
  if (held === null) return;
  const rest = get().held.filter((one) => String(one.id) !== String(held.id));
  set({ held: [held, ...rest] });
  writeSlot(browserKey(KEYS.designs), get().held);
}

/**
 * A product's page set up as a past job or a saved quote was (Order it
 * again, a saved quote's Open): the choices given, priced there afresh.
 */
export function openProductAs(code: string, choice: Choice): void {
  set({ view: "product", productCode: code, editing: null, opening: null, choice: { ...choice }, used: [], jobQuote: null, stepsQuote: null, priceMoves: null });
  onNavigate?.("product", code);
  requoteProduct();
}

/** A saved design opened in the editor, on the product made on its base ("Open" in Your designs). */
export function openDesign(design: SavedDesign): boolean {
  const s = get();
  const product = s.catalogue?.products.find((p) => p.baseId !== null && String(p.baseId) === String(design.base_id)) ?? null;
  if (product === null || s.catalogue === null) return false;
  set({ view: "design", productCode: product.code, editing: null, opening: design, choice: firstChoice(s.catalogue, product), used: [], jobQuote: null, stepsQuote: null });
  onNavigate?.("design", product.code);
  requoteProduct();
  return true;
}

/** Jobs put in the basket as they were (a saved quote's Add to order): each a new line, priced again by the basket's dry run. */
export function addLinesToBasket(lines: readonly Omit<BasketLine, "id">[]): void {
  for (const line of lines) set({ basket: [...get().basket, { ...line, id: lineId() }], priceMoves: null });
  keepBasket();
  requoteBasket();
}

/** Back to a basket job's own page, to change it; saving it puts it back in its place. */
export function editLine(id: string): void {
  const line = lineOf(id);
  const product = line === null ? null : productById(line.productId);
  if (line === null || product === null) return;
  openProduct(product.code, "product", id);
}

/** Back into the editor with a basket job's design. */
export function editLineDesign(id: string): void {
  const line = lineOf(id);
  const product = line === null ? null : productById(line.productId);
  if (line === null || product === null) return;
  openProduct(product.code, "design", id);
}

export function removeLine(id: string): void {
  set({ basket: get().basket.filter((b) => b.id !== id), refusedLine: null, priceMoves: null });
  keepBasket();
  requoteBasket();
  toast("shop.toast.removed", undefined, "info");
}

/** How the customer gets it: by the usual carrier, by the works' own van (`van`), or collected. */
export function chooseDelivery(delivery: Delivery, van = false): void {
  set({ delivery, van: van && delivery === "deliver", vanGone: false, refusedFields: {}, failure: null });
  keepBasket();
  requoteBasket();
  if (withProduct(get().view)) requoteProduct();
}

/** Whether they pay the van's driver. */
export function choosePayDriver(payDriver: boolean): void {
  set({ payDriver });
  keepBasket();
}

/** The country the order goes to: one the works listed, or null for the works' own. Priced again at once. The works' own van stays at home. */
export function chooseCountry(code: string | null): void {
  const refused = { ...get().refusedFields };
  delete refused.phone;
  set({ destination: code, countryGone: null, ...(code === null ? {} : { van: false }), refusedFields: refused, failure: null });
  keepBasket();
  requoteBasket();
  if (withProduct(get().view)) requoteProduct();
}

// ── the artwork ───────────────────────────────────────────────────────────

let fileSeq = 0;

export function openArtwork(lineId: string): void {
  const line = lineOf(lineId);
  set({ artLine: line === null ? null : lineId, artFiles: line === null ? [] : line.artwork.map((f) => ({ ...f })) });
  goView(line === null ? "basket" : "artwork");
}

function patchFile(id: string, patch: Partial<ArtFile>): void {
  set({ artFiles: get().artFiles.map((f) => (f.id === id ? { ...f, ...patch } : f)) });
}

/** The refusal Adminium gave a file, in the page's words. */
function uploadRefusal(error: unknown): ShopMessage {
  if (!isShopError(error)) return "shop.artwork.refused.failed";
  const reason = error.refused.reason;
  if (reason === "too-big") return "shop.artwork.refused.big";
  if (reason === "kind") return "shop.artwork.refused.kind";
  if (reason === "cap" || reason === "quota") return "shop.artwork.refused.cap";
  // The works' malware scanner found something in it: nothing of it was kept.
  if (reason === "found") return "shop.artwork.refused.found";
  return "shop.artwork.refused.failed";
}

/**
 * The files the customer dropped or chose: each refused at once when it is
 * not a kind the works takes or over its cap, else sent to Adminium (which
 * judges it again by its bytes) while its five checks are read here.
 */
export function addFiles(files: readonly File[]): void {
  const s = get();
  const line = lineOf(s.artLine);
  const product = line === null ? null : productById(line.productId);
  if (line === null || product === null || s.catalogue === null || s.port === null) return;
  const port = s.port;
  const works = s.catalogue.works;
  const cap = works.artworkMaxMb * 1024 * 1024;
  const trim = trimOf(s.catalogue, product, line.choice) ?? { w: 0, h: 0 };
  const sides = sidesOf(s.catalogue, line.choice);
  for (const file of files) {
    fileSeq += 1;
    const id = `f${fileSeq.toString(36)}`;
    const refusal: ShopMessage | null = !isArtworkName(file.name) ? "shop.artwork.refused.kind" : file.size > cap ? "shop.artwork.refused.big" : null;
    const entry: ArtFile = { id, name: file.name, size: file.size, status: refusal === null ? "uploading" : "refused", refusal, rows: null, accepted: false, upload: null };
    set({ artFiles: [...get().artFiles, entry] });
    if (refusal !== null) continue;
    const controller = new AbortController();
    uploads.set(id, controller);
    void checkFile(file, { trim, sides, minDpi: works.minDpi }).then((rows) => patchFile(id, { rows }));
    port
      .upload(file, file.name, controller.signal)
      .then((upload) => {
        if (get().artFiles.some((f) => f.id === id && f.status === "uploading")) patchFile(id, { status: "in", upload });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        patchFile(id, { status: "refused", refusal: uploadRefusal(error) });
      })
      .finally(() => uploads.delete(id));
  }
}

/** Stop a file on its way, and take it off the list. */
export function dropFile(id: string): void {
  uploads.get(id)?.abort();
  uploads.delete(id);
  set({ artFiles: get().artFiles.filter((f) => f.id !== id) });
}

export function acceptFile(id: string): void {
  patchFile(id, { accepted: true });
}

export function startOver(): void {
  for (const f of get().artFiles) uploads.get(f.id)?.abort();
  set({ artFiles: [] });
}

/** Where the artwork screen stands, for its status line and its button. */
export function artworkState(files: readonly ArtFile[]): "empty" | "uploading" | "checking" | "none" | "warn" | "ok" {
  if (files.length === 0) return "empty";
  if (files.some((f) => f.status === "uploading")) return "uploading";
  const inFiles = files.filter((f) => f.status === "in");
  if (inFiles.length === 0) return "none";
  if (inFiles.some((f) => f.rows === null)) return "checking";
  if (inFiles.some((f) => needsAcceptance(f.rows!) && !f.accepted)) return "warn";
  return "ok";
}

/** The files in go with the job, and the basket opens. */
export function continueArtwork(): void {
  const s = get();
  if (artworkState(s.artFiles) !== "ok") return;
  const files = s.artFiles.filter((f) => f.status === "in");
  set({ basket: s.basket.map((b) => (b.id === s.artLine ? { ...b, artwork: files } : b)), artLine: null, artFiles: [] });
  keepBasket();
  goView("basket");
}

// ── the checkout ──────────────────────────────────────────────────────────

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** The shape Adminium holds a phone column to, said here first so the customer hears it beside the field. */
const PHONE = /^\+?\(?[0-9][0-9\s().-]{4,}$/;

/** What the page itself can say of the form before anything is sent. */
export function formErrors(details: Details, delivery: Delivery, abroad = false, van: "comes" | "outside" | null = null): FieldErrors {
  const e: FieldErrors = {};
  if (details.name.trim() === "") e.name = "shop.checkout.err.name";
  if (details.email.trim() === "") e.email = "shop.checkout.err.email";
  else if (!EMAIL.test(details.email.trim())) e.email = "shop.checkout.err.emailShape";
  if (delivery === "deliver") {
    if (details.line1.trim() === "") e.line1 = "shop.checkout.err.line1";
    if (details.town.trim() === "") e.town = "shop.checkout.err.town";
    if (details.postcode.trim() === "") e.postcode = "shop.checkout.err.postcode";
    else if (van === "outside") e.postcode = "shop.checkout.err.outside";
    const phone = details.phone.trim();
    // A carrier abroad needs one; the van's driver may be given one.
    if (abroad && phone === "") e.phone = "shop.checkout.err.phone";
    else if ((abroad || van !== null) && phone !== "" && (!PHONE.test(phone) || phone.length > 32)) e.phone = "shop.checkout.err.phoneShape";
  }
  return e;
}

export function setDetails(patch: Partial<Details>): void {
  const refused = { ...get().refusedFields };
  for (const key of Object.keys(patch)) delete refused[key as Field];
  set({ details: { ...get().details, ...patch }, refusedFields: refused, failure: null });
  // Another postcode may be in another area of the van's, at another price.
  if (patch.postcode !== undefined && (get().catalogue?.van.length ?? 0) > 0) requoteBasket();
}

/** The column Adminium names, as the field it is typed into. */
const FIELD_OF: Record<string, Field> = { name: "name", email: "email", address_line1: "line1", town: "town", postcode: "postcode", phone: "phone" };

/** Where a refusal goes: a field of the form, a job of the basket, or the summary. */
function placeRefusal(refused: Refused): void {
  // The country came off the works' list after it was chosen: nothing is placed, and the list is read again.
  if (refused.child === null && refused.column === "delivery_country_id") {
    set({ destination: null, countryGone: get().destination, failure: null });
    keepBasket();
    void get().port?.catalogue().then((catalogue) => {
      set({ catalogue });
      requoteBasket();
    });
    requoteBasket();
    return;
  }
  // The van stopped going there (or at all) after it was chosen: the same.
  if (refused.child === null && refused.column === "van_area_id") {
    set({ van: false, vanGone: true, failure: null });
    keepBasket();
    void get().port?.catalogue().then((catalogue) => {
      set({ catalogue });
      requoteBasket();
    });
    requoteBasket();
    return;
  }
  const field = refused.child === null && refused.column !== null ? FIELD_OF[refused.column] : undefined;
  if (field !== undefined) {
    set({ refusedFields: { ...get().refusedFields, [field]: "shop.checkout.err.refused" }, failure: null });
    return;
  }
  if (refused.child === "jobs" && refused.index !== null) {
    set({ refusedLine: { index: refused.index, reason: refused.reason, raw: refused.raw }, failure: "refused" });
    return;
  }
  set({ failure: refused.code === "PUBLIC_SWITCHED_OFF" ? "closed" : "refused" });
}

/** The jobs whose price moved between two answers, with the price each was. */
function movesBetween(before: Figures | null, after: Figures): PriceMove[] {
  const lines = get().basket;
  return after.jobs
    .map((job, i) => ({ was: before?.jobs[i]?.["price"], now: job["price"], line: lines[i] }))
    .filter((m) => m.line !== undefined && m.was !== undefined && m.was !== null && String(m.was) !== String(m.now))
    .map((m) => ({ lineId: m.line!.id, was: String(m.was) }));
}

/** The first field with something to fix, for the page to move focus to. */
export function firstBadField(): Field | null {
  const s = get();
  const errors = { ...(s.tried ? formErrors(s.details, s.delivery, abroadCountry(s) !== null, chosenVan(s)) : {}), ...s.refusedFields };
  return FIELDS.find((f) => errors[f] !== undefined) ?? null;
}

/**
 * Place the order: the form checked here, then a dry run with the customer's
 * own values (Adminium's refusals land on their fields), then the one save,
 * held to the total shown, with every job's artwork. A total that moved
 * stops it, saves nothing, and shows the customer the new figures; their
 * next press orders at those.
 */
export async function placeOrder(): Promise<"placed" | "fix" | "moved" | "terms" | "failed"> {
  const s = get();
  if (s.checking || s.port === null || s.basket.length === 0 || s.catalogue === null || s.shownTotal === null) return "failed";
  set({ tried: true, refusedLine: null, failure: null, countryGone: null, vanGone: false, termsMoved: false });
  const abroad = abroadCountry(s) !== null;
  const van = chosenVan(s);
  if (Object.keys(formErrors(s.details, s.delivery, abroad, van)).length > 0 || Object.keys(s.refusedFields).length > 0) return "fix";
  set({ checking: true });
  const values = {
    ...detailValues(s.details, s.delivery, abroad || van !== null),
    ...destinationValues(s),
    ...(van === null ? {} : { ...vanValues(s), ...(paysAtDoor(s) ? { pay_driver: true } : {}) }),
    delivery_method: s.delivery,
    language: language(),
  };
  try {
    const quoted = await s.port.quote(orderBody(values, s.basket));
    const total = String(quoted.order["total"] ?? "");
    const shown = get().shownTotal ?? "";
    if (shown !== total) {
      const moves = movesBetween(get().basketQuote?.figures ?? null, quoted);
      set({ checking: false, priceMoves: moves, shownTotal: total, basketQuote: { key: get().basketQuote?.key ?? "", state: "ok", figures: quoted } });
      return "moved";
    }
    // The legal texts version the page shows (null while Adminium has none published): the door sends it only where
    // this install takes one.
    const placed = await s.port.place(orderBody(values, s.basket, true), s.clientKey, shown, worksOf(get())?.legal?.version ?? null);
    confirm(placed);
    return "placed";
  } catch (error) {
    if (isShopError(error) && error.refused.code === "LEGAL_VERSION_MOVED") {
      // The works published new legal texts while the page was open: nothing was ordered. Read them again, show them,
      // and the customer presses again (the next press sends the version now shown). The button stays busy until the
      // texts are read, so the focus moves once: to the line that says so.
      await rereadLegal();
      set({ checking: false, termsMoved: true });
      return "terms";
    }
    set({ checking: false });
    if (!isShopError(error)) {
      set({ failure: "unreachable" });
      return "failed";
    }
    const refused = error.refused;
    if (refused.code === "PUBLIC_PRICE_CHANGED" && refused.changed !== null) {
      const moves = movesBetween(get().basketQuote?.figures ?? null, refused.changed);
      set({ priceMoves: moves, shownTotal: String(refused.changed.order["total"] ?? "") });
      return "moved";
    }
    placeRefusal(refused);
    return "fix";
  }
}

function confirm(placed: Placed): void {
  set({
    checking: false,
    confirmed: { order: placed.order, jobs: placed.jobs, token: placed.link?.token ?? null },
    basket: [],
    basketQuote: null,
    priceMoves: null,
    shownTotal: null,
    tried: false,
    refusedFields: {},
    clientKey: freshClientKey(),
  });
  keepBasket();
  goView("confirmed");
}
