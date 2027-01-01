/**
 * A stand-in for Adminium behind the shop's door, for the screens' tests: a
 * few of Marlow Press's products and its rate card's rows, and a dry run
 * that answers each job's and the order's figures in the shape the
 * manifest's columns answer them. Its figures are its own: it is not
 * Adminium, and the contract test (`src/contract/`) places the order on a
 * real one.
 *
 * Tests only; nothing that ships imports it.
 */
import type { CustomiserApi } from "../../vendor/customiser/index.js";
import { demoReviewSource } from "../demo/reviews.ts";
import type { RvOpen, RvSent } from "../reviews-module/index.ts";
import { fakeAfter, type FakeAfter } from "./after-testing.ts";
import { ShopError, type Catalogue, type DriverTakes, type Figures, type Id, type JobNode, type Option, type OrderBody, type Placed, type Product, type QuoteBody, type QuoteFigures, type Refused, type Row, type SavedQuote, type ShopConfig, type ShopPort, type ShopReviews, type Uploaded, type VanArea } from "./port.ts";

const product = (p: Partial<Product> & Pick<Product, "id" | "code" | "name" | "family" | "kind">): Product => ({
  line: null,
  fromQty: 100,
  defaultWidth: null,
  defaultHeight: null,
  maxWidth: null,
  maxHeight: null,
  icon: null,
  photo: null,
  baseId: null,
  ...p,
});

const option = (o: Partial<Option> & Pick<Option, "id" | "productId" | "kind" | "code" | "name">): Option => ({
  materialId: null,
  sizeId: null,
  sides: null,
  finishId: null,
  coated: false,
  price: "0",
  featureCode: null,
  preselected: false,
  ...o,
});

export function sampleCatalogue(): Catalogue {
  return {
    products: [
      product({ id: 1, code: "business-cards", name: "Business cards", family: "card", kind: "sheet", line: "Printed one or both sides on heavy board, trimmed square.", icon: "credit-card", baseId: 101 }),
      product({ id: 2, code: "letterheads", name: "Letterheads", family: "paper", kind: "sheet", line: "Your heading on good stock, one or both sides.", icon: "file-text" }),
      product({ id: 3, code: "pvc-banners", name: "PVC banners", family: "banner", kind: "large", line: "Outdoor banner by the metre, finished to hang.", icon: "flag", fromQty: 1, defaultWidth: 1200, defaultHeight: 2000 }),
    ],
    options: [
      option({ id: 10, productId: 1, kind: "material", code: "silk350", name: "350gsm silk board", materialId: 1, coated: true, preselected: true }),
      option({ id: 11, productId: 1, kind: "material", code: "uncoated300", name: "300gsm uncoated board", materialId: 2 }),
      option({ id: 12, productId: 1, kind: "size", code: "bcard", name: "Business card", sizeId: 1, preselected: true }),
      option({ id: 13, productId: 1, kind: "sides", code: "single", name: "Single-sided", sides: 1 }),
      option({ id: 14, productId: 1, kind: "sides", code: "double", name: "Double-sided", sides: 2, preselected: true }),
      option({ id: 15, productId: 1, kind: "lamination", code: "lam-one", name: "Lamination, one side", finishId: 1, coated: true }),
      option({ id: 16, productId: 1, kind: "lamination", code: "lam-both", name: "Lamination, both sides", finishId: 2, coated: true }),
      option({ id: 17, productId: 1, kind: "lamination", code: "lam-soft", name: "Soft-touch lamination", finishId: 3, coated: true }),
      option({ id: 18, productId: 1, kind: "spot_uv", code: "spot-uv", name: "Spot UV", finishId: 4, coated: true }),
      option({ id: 19, productId: 1, kind: "corners", code: "corners", name: "Round corners", finishId: 5 }),
      option({ id: 20, productId: 1, kind: "feature", code: "print-back", name: "Print the back", featureCode: "print-back" }),
      option({ id: 30, productId: 2, kind: "material", code: "silk130", name: "130gsm silk", materialId: 3, coated: true, preselected: true }),
      option({ id: 31, productId: 2, kind: "size", code: "a4", name: "A4", sizeId: 2, preselected: true }),
      option({ id: 32, productId: 2, kind: "sides", code: "single", name: "Single-sided", sides: 1, preselected: true }),
      option({ id: 40, productId: 3, kind: "material", code: "pvc510", name: "510gsm PVC banner", materialId: 4, preselected: true }),
      option({ id: 41, productId: 3, kind: "sides", code: "single", name: "Single-sided", sides: 1, preselected: true }),
      option({ id: 42, productId: 3, kind: "edges", code: "plain", name: "Plain edges", finishId: 6, preselected: true }),
      option({ id: 43, productId: 3, kind: "edges", code: "hemmed", name: "Hemmed & eyeletted", finishId: 7 }),
    ],
    materials: [
      { id: 1, code: "silk350", name: "350gsm silk board", shortName: "350gsm silk board", spec: "350gsm · silk coated", kind: "sheet", coated: true, gsm: 350, rate: "0.42", rollWidth: null },
      { id: 2, code: "uncoated300", name: "300gsm uncoated board", shortName: "300gsm uncoated", spec: "300gsm · uncoated", kind: "sheet", coated: false, gsm: 300, rate: "0.38", rollWidth: null },
      { id: 3, code: "silk130", name: "130gsm silk", shortName: "130gsm silk", spec: "130gsm · silk coated", kind: "sheet", coated: true, gsm: 130, rate: "0.11", rollWidth: null },
      { id: 4, code: "pvc510", name: "510gsm PVC banner", shortName: "510gsm PVC", spec: "510gsm · PVC", kind: "roll", coated: false, gsm: 510, rate: "28.00", rollWidth: 1370 },
    ],
    sizes: [
      { id: 1, code: "bcard", name: "Business card", width: 85, height: 55, up: 24, direct: false },
      { id: 2, code: "a4", name: "A4", width: 210, height: 297, up: 2, direct: false },
    ],
    finishes: [],
    breaks: [25, 50, 100, 250, 500, 1000].map((minQty, i) => ({ id: i + 1, minQty })),
    packaging: [
      { id: 1, code: "bundled", name: "Bundled in 50s", basis: "included", price: "0.00", productKind: "sheet" },
      { id: 2, code: "shrink", name: "Shrink-wrapped", basis: "unit", price: "0.04", productKind: "sheet" },
      { id: 3, code: "boxed", name: "Boxed", basis: "per_500", price: "4.50", productKind: "sheet" },
    ],
    bands: [
      { id: 1, code: "light", name: "Up to 2kg", tube: false, maxKg: "2.00", price: "6.50" },
      { id: 2, code: "mid", name: "Up to 10kg", tube: false, maxKg: "10.00", price: "9.80" },
      { id: 3, code: "heavy", name: "Up to 30kg", tube: false, maxKg: "30.00", price: "16.40" },
      { id: 4, code: "tube", name: "Rolled tube, up to 1.5m", tube: true, maxKg: "30.00", price: "14.00" },
    ],
    rules: [
      { id: 1, group: "lamination", test: "uncoated", gsm: null, reason: "Lamination isn't offered on an uncoated stock — lamination needs a coated stock." },
      { id: 2, group: "lamination", test: "roll", gsm: null, reason: "Lamination isn't offered on large-format media." },
      { id: 3, group: "spot_uv", test: "no_lamination", gsm: null, reason: "Spot UV needs a laminated surface — add a lamination first." },
      { id: 4, group: "corners", test: "over_gsm", gsm: 350, reason: "Round corners aren't offered above 350gsm." },
    ],
    countries: [],
    van: [],
    works: {
      name: "Marlow Press",
      address: "3 Market Square, Marlow SL7 1AA",
      homeCountry: "GB",
      phone: "01628 482 190",
      email: "hello@marlowpress.example",
      hours: "Mon–Fri, 8:00–17:00",
      about: null,
      taxRate: "20.00",
      standardDays: 3,
      expressDays: 1,
      expressPercent: "35.00",
      proofPostPrice: "12.00",
      proofPostDays: 2,
      changeDays: 1,
      tubeMaxMm: 1500,
      refPrefix: "MP-",
      quotePrefix: "MQ-",
      artworkMaxMb: 100,
      minDpi: 150,
      takingOrders: true,
      // Its legal notice, terms and privacy written: the band links a page only once it is.
      legalNotice: "Marlow Press Ltd\n\n3 Market Square, Marlow SL7 1AA",
      terms: "Every job is printed to your own design.",
      privacy: "We keep your details to make your order.",
      withdrawalInfo: null,
    },
  };
}

/** Two areas of the works' own van, cheapest first; the near one takes nothing over 5 kg. */
export const VAN_AREAS: VanArea[] = [
  { id: 71, name: "Marlow", postcodes: "SL7, SL8", price: "5.00", maxKg: "5.00" },
  { id: 72, name: "Around Marlow", postcodes: "HP1, RG9", price: "9.00", maxKg: null },
];

/** The sample with the works' own van, whose driver takes cash. */
export const vanCatalogue = (driverTakes: DriverTakes = "cash"): Catalogue => {
  const base = sampleCatalogue();
  return { ...base, van: VAN_AREAS, works: { ...base.works, driverTakes } };
};

const cents = (n: number) => Math.round(n * 100);
const fixed = (c: number) => (c / 100).toFixed(2);

export interface FakeCall {
  call: "quote" | "place" | "upload" | "priceQuote" | "saveQuote";
  body?: OrderBody;
  quoteBody?: QuoteBody;
  clientKey?: string;
  expect?: string;
  name?: string;
  /** The legal texts version an order was placed with (null: none shown). */
  legalVersion?: number | null;
}

export interface FakePort extends ShopPort {
  calls: FakeCall[];
  /** Raise every job's price by this much a piece (the price the next dry run says). */
  raise: (by: number) => void;
  /** Refuse the next call with this refusal. */
  refuseNext: (refused: Partial<Refused> & { code: string }) => void;
  /** Refuse the next upload with this reason. */
  refuseUpload: (reason: string) => void;
  /** Hold the next answers until let go. */
  hold: () => () => void;
  /** Hold the uploads until let go. */
  holdUploads: () => () => void;
  customiserApi: CustomiserApi;
  /** The after-order door it hands the pages. */
  afterPort: FakeAfter;
  /** The screens told to Adminium for the Visitors tab, by their route names, in order. */
  screens: string[];
  /** The products whose one row was read (a look at each), by id, in order. */
  looks: string[];
  /** Plan 91: Forms' reviews as it keeps them (every state); null (no Forms) unless a test sets them. */
  reviewRows: Row[] | null;
  /** The review mail's links Adminium answers, by token. */
  reviewLinks: Record<string, RvOpen>;
  /** The reviews sent through a link, in order. */
  reviewsSent: { token: string; review: RvSent }[];
  /** What the stand-in says of a review sent: published, waiting, or nothing (an engine that says neither). */
  reviewTaken: "published" | "waiting" | null;
}

/** A few of Forms' reviews of the sample's products as the fake keeps them: two published, one waiting. */
export function sampleReviews(): Row[] {
  const review = (id: number, about: Id, name: string, stars: number, at: string, body: string, more: Row = {}): Row => ({ id, state: "published", stars, title: null, body, shown_name: name, submitted_at: at, about_table: "printing_products", about_key: String(about), about_name: "", about_detail: null, reply: null, ...more });
  return [
    review(1, IDS.letterheads, "Harbour B.", 5, "2026-07-28T09:00:00Z", "Heavy paper and the logo prints sharply.", { title: "Lovely paper", reply: "Thank you, Harbour Bakery." }),
    review(2, IDS.letterheads, "Kestrel J.", 4, "2026-08-02T09:00:00Z", "Good, though one box came a little crushed."),
    review(3, IDS.banners, "The G.", 5, "2026-08-04T09:00:00Z", "Bright and strong.", { state: "waiting" }),
  ];
}

/** `vat`: the prices include VAT (the works' rate card typed with it): the total is the subtotal, the tax inside it. */
export function fakePort(catalogue: Catalogue = sampleCatalogue(), options: { vat?: boolean } = {}): FakePort {
  const calls: FakeCall[] = [];
  let bump = 0;
  let refusal: Refused | null = null;
  let uploadRefusal: string | null = null;
  let held: Promise<void> | null = null;
  let uploadsHeld: Promise<void> | null = null;
  let number = 4127;
  let uploadSeq = 0;

  const jobFigures = (job: JobNode): Row => {
    const v = job.values;
    const p = catalogue.products.find((one) => String(one.id) === String(v.product_id))!;
    const laminated = v.lamination_option_id !== undefined;
    const base = p.kind === "sheet" ? 18 + v.qty * (0.09 - Math.min(0.05, v.qty / 20000)) : 40 * v.qty;
    const price = cents(base + (laminated ? 9.6 : 0) + bump * v.qty + (v.proof_by_post ? 12 : 0));
    const capped = v.qty === 999 ? 1000 : null;
    return {
      product_id: p.id,
      product_name: p.name,
      qty: v.qty,
      price: fixed(price),
      each: fixed(Math.round(price / v.qty)),
      setup: p.kind === "sheet" ? "18.00" : null,
      print_charge: p.kind === "sheet" ? fixed(price - 1800 - (laminated ? 960 : 0)) : null,
      lamination_charge: laminated ? "9.60" : "0.00",
      lamination_option_id: v.lamination_option_id ?? null,
      next_qty: capped,
      cap_charge: capped === null ? "0.00" : "-0.10",
      proof_by_post: v.proof_by_post,
      express: v.express,
      weight_kg: p.kind === "sheet" ? (v.qty / 400).toFixed(2) : (2.5 * v.qty).toFixed(2),
      design_id: v.design_code === undefined ? null : 900,
      turnaround_days: v.express ? 1 : 3,
      ready_by: v.express ? "2026-08-06" : "2026-08-10",
    };
  };

  const figures = (body: OrderBody): Figures => {
    const jobs = body.children.jobs.map(jobFigures);
    const goods = jobs.reduce((sum, j) => sum + cents(Number(j["price"])), 0);
    const weight = jobs.reduce((sum, j) => sum + Number(j["weight_kg"]), 0);
    const band = catalogue.bands.filter((b) => !b.tube).find((b) => weight <= Number(b.maxKg)) ?? null;
    const collect = body.values["delivery_method"] === "collect";
    const area = collect ? undefined : catalogue.van.find((one) => String(one.id) === String(body.values["van_area_id"]));
    const delivery = area !== undefined ? cents(Number(area.price)) : collect || band === null ? 0 : cents(Number(band.price));
    const subtotal = goods + delivery;
    const tax = options.vat === true ? Math.round((subtotal * 20) / 120) : Math.round(subtotal * 0.2);
    return {
      order: {
        delivery_method: body.values["delivery_method"] ?? "collect",
        item_count: jobs.length,
        goods_total: fixed(goods),
        weight_kg: weight.toFixed(2),
        delivery_band_id: band?.id ?? null,
        delivery: fixed(delivery),
        delivery_to_quote: !collect && band === null && area === undefined ? 1 : 0,
        ...(area === undefined ? {} : { by_van: 1, est_van_day: "2026-08-14", ...(body.values["pay_driver"] === true ? { pays_driver: 1, driver_takes: catalogue.works.driverTakes } : {}) }),
        subtotal: fixed(subtotal),
        tax_rate: "20.00",
        ...(options.vat === true ? { vat_in_prices: 1 } : {}),
        tax: fixed(tax),
        total: fixed(options.vat === true ? subtotal : subtotal + tax),
        ready_by: jobs.map((j) => String(j["ready_by"])).sort().pop() ?? null,
      },
      jobs,
    };
  };

  const answer = async <T>(run: () => T): Promise<T> => {
    if (held !== null) await held;
    if (refusal !== null) {
      const r = refusal;
      refusal = null;
      throw new ShopError(r, r.code);
    }
    return run();
  };

  const holder = (put: (p: Promise<void> | null) => void) => {
    let release = () => {};
    put(
      new Promise<void>((resolve) => {
        release = () => {
          put(null);
          resolve();
        };
      }),
    );
    return () => release();
  };

  const api = {} as CustomiserApi;
  const afterPort = fakeAfter();
  let quoteNumber = 2042;
  /** A saved quote's figures: its lines as jobs, the quote as an order. */
  const quoteFigures = (body: QuoteBody): QuoteFigures => {
    const made = figures({ values: body.values, children: { jobs: body.children.quote_lines } });
    return { quote: made.order, lines: made.jobs };
  };
  const screens: string[] = [];
  const looks: string[] = [];
  let reviewDoor: ShopReviews | null = null;
  const port: FakePort = {
    reviewRows: null,
    reviewLinks: {},
    reviewsSent: [],
    reviewTaken: null,
    reviews: () => {
      if (port.reviewRows === null) return null;
      reviewDoor ??= {
        source: (() => {
          const source = demoReviewSource(() => port.reviewRows ?? []);
          return () => source;
        })(),
        readLink: async (token: string) => {
          const open = port.reviewLinks[token];
          if (open === undefined) throw new ShopError({ code: "PUBLIC_REVIEW_LINK_INVALID", status: 404, column: null, child: null, index: null, reason: null, changed: null, raw: null }, "gone");
          return structuredClone(open);
        },
        sendLink: async (token: string, review: RvSent) => {
          port.reviewsSent.push({ token, review });
          const open = port.reviewLinks[token];
          if (open !== undefined) port.reviewLinks[token] = { ...open, open: false, reviewedAt: "2026-08-06T15:40:00.000Z" };
          return { state: port.reviewTaken };
        },
      };
      return reviewDoor;
    },
    afterPort,
    after: () => afterPort,
    screens,
    looks,
    seen: (screen: string) => {
      screens.push(screen);
    },
    looked: (productId: Id) => {
      looks.push(String(productId));
    },
    settings: () => ({ working_days: "mon,tue,wed,thu,fri", cutoff: "14:00" }),
    priceQuote: (body) => {
      calls.push({ call: "priceQuote", quoteBody: body });
      return answer(() => quoteFigures(body));
    },
    saveQuote: (body, clientKey, expect) => {
      calls.push({ call: "saveQuote", quoteBody: body, clientKey, expect });
      return answer((): SavedQuote => {
        const made = quoteFigures(body);
        const number = `MQ-${quoteNumber}`;
        quoteNumber += 1;
        afterPort.rows.quotes.push({ id: quoteNumber, number, label: null, email: body.values["email"], delivery_method: body.values["delivery_method"], total: made.quote["total"], created_at: "2026-08-05T09:20:00Z" });
        afterPort.rows.quoteLines.push(...body.children.quote_lines.map((line, i) => ({ id: quoteNumber * 10 + i, quote_id: quoteNumber, position: i + 1, ...line.values })));
        return { quote: { ...made.quote, number }, lines: made.lines, replayed: false, link: { token: "QUOTECODE000000B", session: { token: "QS", expiresAt: Date.parse("2099-01-01") } } };
      });
    },
    calls,
    customiserApi: api,
    raise: (by) => {
      bump += by;
    },
    refuseNext: (r) => {
      refusal = { status: 400, column: null, child: null, index: null, reason: null, changed: null, raw: { code: r.code, params: {} }, ...r };
    },
    refuseUpload: (reason) => {
      uploadRefusal = reason;
    },
    hold: () => holder((p) => (held = p)),
    holdUploads: () => holder((p) => (uploadsHeld = p)),
    config: async (): Promise<ShopConfig> => ({ timezone: "Europe/London", currency: "GBP" }),
    catalogue: async () => catalogue,
    quote: (body) => {
      calls.push({ call: "quote", body });
      return answer(() => figures(body));
    },
    place: (body, clientKey, expect, legalVersion = null) => {
      calls.push({ call: "place", body, clientKey, expect, legalVersion });
      return answer((): Placed => {
        const made = figures(body);
        if (made.order["total"] !== expect) {
          throw new ShopError({ code: "PUBLIC_PRICE_CHANGED", status: 409, column: null, child: null, index: null, reason: null, changed: made, raw: null }, "changed");
        }
        const order: Row = { ...made.order, number: `MP-${number}` };
        number += 1;
        return { order, jobs: made.jobs, replayed: false, link: { token: "LINKCODE0000000A" } };
      });
    },
    upload: async (file, name): Promise<Uploaded> => {
      calls.push({ call: "upload", name });
      if (uploadsHeld !== null) await uploadsHeld;
      if (uploadRefusal !== null) {
        const reason = uploadRefusal;
        uploadRefusal = null;
        throw new ShopError({ code: "PUBLIC_UPLOAD_REFUSED", status: 415, column: null, child: null, index: null, reason, changed: null, raw: null }, "refused");
      }
      uploadSeq += 1;
      return { id: `UPLOAD${String(uploadSeq).padStart(26, "0")}`, name, size: file.size, kind: name.endsWith(".pdf") ? "pdf" : "jpg" };
    },
    customiser: () => api,
  };
  return port;
}

/** The ids of the sample catalogue the tests reach for. */
export const IDS = { cards: 1 as Id, letterheads: 2 as Id, banners: 3 as Id };
