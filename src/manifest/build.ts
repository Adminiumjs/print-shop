/**
 * `manifest.json`, assembled from the modules beside this file.
 *
 * The manifest is what Adminium installs: the tables and their rules, the
 * pages, the roles, the customer side's doors, the e-mails, the add-ons. It is
 * written from typed modules rather than by hand because it is long and says
 * many things more than once; the modules say each thing once. The file
 * itself is still the product's input, checked in, and
 * `manifest-drift.test.ts` fails when it and the modules disagree
 * (`npm run manifest` writes it again).
 */
import { POINTS_TO_CHECK } from "../legal/points-to-check.ts";
import { euLegalSwitch } from "@adminiumjs/legal-kit";

import { ADD_ONS } from "./add-ons.ts";
import { AUTOMATIONS } from "./automations.ts";
import { DOCUMENTS } from "./documents.ts";
import { emailTemplates } from "./emails.ts";
import { KINDS, OUTBOX } from "./outbox.ts";
import { NAV_GROUPS, pages } from "./pages.ts";
import { peopleFor } from "./people.ts";
import { PAYMENTS } from "./payments.ts";
import { PUBLIC_ACCESS, PUBLIC_KEYS } from "./public.ts";
import { rolesFor } from "./roles.ts";
import { SETTINGS } from "./settings.ts";
import { TABLES } from "./tables.ts";

export const VERSION = "0.2.19";

/**
 * The works' legal texts, kept by Adminium for each install (Studio › Legal texts), numbered as versions: the shop reads
 * the newest from the public API and falls back to its own settings texts while Adminium has none published. The
 * terms and the withdrawal information are needed while the EU parts show (legal-kit's `euLegalSwitch()`, the
 * settings' `eu_on`: from 0.3.87 Adminium reads its empty value as off, so a works outside the EU that never said yes
 * is not told to write them); the business named on them is the owner's in Studio, else the
 * works' own settings, read live. The four texts the settings kept before become the install's version 1 at the
 * update, once.
 */
export const LEGAL = {
  kinds: ["legal_notice", "privacy", "terms", "withdrawal_info"],
  whenEu: ["terms", "withdrawal_info"],
  eu: euLegalSwitch("settings", "eu_on"),
  identity: { table: "settings", name: "works_name", address: ["address"], email: "email", phone: "phone" },
  import: { settings: { table: "settings", columns: { legal_notice: "legal_notice", privacy: "privacy", terms: "terms", withdrawal_info: "withdrawal_info" } } },
};

/** The skin contract the customer side speaks (`public/skin-contract.json`): a shop's own skin package is written for it. */
export const SKIN_CONTRACT = "1.5";

/**
 * The Adminium release that first reads everything below: delivery bands
 * picked by the basket's weight, ready-by dates in working days, a guest's
 * artwork uploaded into a job, the Customiser's design checked and
 * snapshotted by a job, its copies of a person, the panels' grants, a
 * formula's key kept by its `normalize` rule (one sample pack per address,
 * however the address is typed), and, from 0.3.47, the owner's erase of a
 * person, a role's personal columns and deletes of an add-on's rows (more
 * than twelve of its tables), and the columns the Jobs list opens on. 0.3.48
 * is the first to install the Customiser 1.0.19 it bundles, whose
 * `appGrants` let the works' roles save a proof on a design's version.
 * 0.3.49 installs the app once per database (`frontends[].instances`) and
 * tells each install's screens which install they are. 0.3.50 sends a job's
 * earlier proof again when a new one is made, whoever makes it
 * (`states.supersedes`), and 0.3.51 is the first to bundle the Customiser
 * 1.0.22, whose set-up page the owner's role opens and saves. 0.3.52 bundles
 * the Customiser 1.0.23 (an app's owner changes its settings, each shop kept
 * to its own rows) and tells a screens-only role which add-ons its app has,
 * so the counter books the delivery company's collection. 0.3.53 bundles the
 * Customiser 1.0.25, keeps a ready-by told to the customer from moving
 * earlier (`stamp.notEarlier`) and offers only the chosen order's jobs in the
 * proofs form's picker (`reference.scope`). 0.3.54 bundles the Customiser
 * 1.0.26, whose shop editor takes a ready-made design again, and gives at
 * every update a place to the jobs added by hand before places were numbered.
 * 0.3.60 lets an order be paid online (`payments.payables`, arriving switched
 * off), gives the owner the refund of the app's own payments
 * (`payments:@:refund`), answers the customer's page whether the works takes
 * payments online now and where to pay (`payments.available`,
 * `payments.start`), and fills a pay button's link in the e-mails (`pay_url`).
 * 0.3.61 tells the customer who comes back from the pay page how their
 * payment stands (`payments.state`: the bank still confirming it, not
 * finished, or the pay page's time run out). 0.3.62 sends an e-mail only
 * while the works takes payments online, or only while it does not
 * (`producers[].payments`), and tells the job ticket who gave money back and
 * why. 0.3.72 reads `shipping` below, so a real carrier can be asked about an
 * order, and a role's `shipping:@:*` rights on its labels. 0.3.74 reads where
 * an order's goods are (`shipping.orders[].customs`), for a parcel going
 * abroad, and leaves a cancelled job off the declaration. 0.3.83 serves an
 * install several customer surfaces and reads `publicAccess[].everySurface`:
 * the legal texts and "Cancel a contract" stay open on every one, a surface
 * for invited customers only or one switched off too; an older one refuses
 * the manifest. It also reads the skin contract the customer side speaks
 * (`frontends[].skin`, from 0.3.82), serves an install its own skin package
 * and lets a second one be attached (from 0.3.83, one per customer surface).
 * 0.3.86 keeps the legal texts for each install (`legal`) and copies the ones
 * the settings kept into it once, sends at most so many withdrawal receipts
 * a day (`dailyCap`) and keeps the legal lines in an e-mail the owner edited
 * (`mustCarry`); an older one refuses the manifest. 0.3.87 keeps the state a
 * works' screen saw on a table with a before hook, so an order records the
 * legal texts version it was placed under (`rules.legalVersion`) and a move
 * named from a state the order left is still refused; it reads an empty
 * worked-out EU switch as off, and its public client knows the refusal
 * `LEGAL_VERSION_MOVED`. 0.3.91 reads a staff row's `requires` naming a write
 * of one column (`column:@settings.skin:update`, the works' Skin row); a 0.3.89
 * or 0.3.90 server can't read that form and offers the row to nobody.
 * 0.3.93 serves the skin kit 1.2 the customer side's skin contract 1.3 is
 * written for (a page title's heading level, props shown together, the
 * contract button's pinned corner, a tint per theme); an older server's kit
 * refuses a contract that says kit 1.2. 0.3.96 serves the skin kit 1.3 the
 * skin contract 1.4 is written for, and on a server with sites serves the
 * works' Landing pages in the site page format to a shop that asks for it
 * (`?pages=2`); an older server's kit refuses a contract that says kit 1.3.
 * 0.3.98 counts what customers look at, for the owner's Visitors tab: a look
 * at one product (`publicAccess[].counted`; an older server refuses the
 * word), the shop's own screens by their route names (`pageSeen`), and the
 * visit banner the skin kit draws from the server's own words. 0.3.99 serves
 * the words people changed in Adminium for this app, read by its screens over
 * its own (the config's `translations: { v, base }` and
 * `_words/<part>/<tag>.json`), offers the server's own languages on both sides
 * (the config's `languages`), and the legal kit's words written there in a
 * language the kit does not ship (`_words/legal`, read through the kit's
 * `kitSetIn`; the kit is bundled, so its version is no floor). 0.4.0-rc.5
 * reads how the works' reviews go out (the review word's `publish`: checked
 * first, published at once with flagged ones held, or published at once),
 * keeps why a review waits for the Reviews screen, deletes a review for good
 * with a reason, and holds the shop's switch on the public read; an older
 * server refuses the word. 0.4.0-rc.7 asks to allow the app's public access
 * when the operator presses Connect on its page, so an updated install's shop
 * shows its published reviews; 0.4.0-rc.8 finds the reviews table by the name
 * the works' screens know it by, so why a review waits and Delete answer.
 * 0.4.15 lets an add-on answer the row that asked it (`hears` on a posting):
 * how an order learns from Deliveries that the works' own van brought it.
 * 0.4.17 removes a customer from the rows an add-on made of their orders
 * (`people[].copies` naming a posting), lets somebody with only the works'
 * screens record a payment (the counter), saves an order's correction while
 * an add-on is switched off, and updates an install from 0.2.5 or older on
 * MySQL 8, whose tables take 64 added columns at once. 0.4.34 lists the
 * points to check for the owner in Studio (`points`), holds the legal kit's
 * words this shop reads for the EU's guarantee notice, and answers the news
 * tick by country (`confirm: "by-country"`); an older server refuses both.
 */
export const MIN_ADMINIUM = "0.4.34";

/**
 * Where a carrier reads an order. The number and carrier of a bought label go
 * to the works' own two columns: `tracking` and `carrier` are what the customer
 * was told, written only when the order is handed over.
 */
export const SHIPPING = {
  orders: [
    {
      table: "orders",
      reference: "number",
      address: { name: "name", lines: ["address_line1", "address_line2"], city: "town", postcode: "postcode", country: "country", phone: "phone" },
      tracking: "label_tracking",
      carrier: "label_carrier",
      // An order's goods are its jobs. A saved quote's lines are a price kept for later, and never in a parcel.
      customs: {
        lines: {
          table: "jobs",
          order: "order_id",
          quantity: "qty",
          // The job's whole price, tax and delivery aside: `each` is rounded to the penny and would misstate a long run.
          lineTotal: "price",
          description: "product_name",
          unitWeight: "piece_grams",
          weightUnit: "g",
          product: { column: "product_id", table: "products", sku: "code" },
          unlessSet: "cancelled_at",
        },
        // Refunds sit on the order. While one stands its values are not what the customer paid, so Adminium stops the form.
        refunded: "refunded",
        // Once the shop changes currency, an order from before it cannot be declared in the new one.
        placedAt: "placed_at",
      },
    },
  ],
};

/**
 * The release that reads two more things this app says: a role's grant of
 * the Customiser's panels on a job and a product, and a person's copies in
 * the versions of their designs and those versions' files. They are written
 * only in a manifest whose floor is that release or later; the floor above
 * is, so the manifest that ships says them.
 */
export const PANELS_AND_COPIES = "0.3.44";

/** Whether release `a` is `b` or later, on major.minor.patch. */
export function atLeast(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split(/[.-]/).slice(0, 3).map(Number));
  for (let i = 0; i < 3; i += 1) if (x![i] !== y![i]) return x![i]! > y![i]!;
  return true;
}

const ENV = {
  VITE_ADMINIUM_API_BASE_URL: { required: false, example: "https://admin.example.com" },
  VITE_ADMINIUM_PUBLISHABLE_KEY: { required: false, example: "adm_pub_..." },
};

/** The works' screens open on one address; their tabs are its own. */
export const STAFF_ROUTES = { works: "/" };

/** The customer side. An order's own link lands on `/order`, a quote's on `/quote`, the code in the fragment. */
export const CUSTOMER_ROUTES = {
  home: "/",
  product: "/product",
  artwork: "/artwork",
  basket: "/basket",
  confirmed: "/confirmed",
  order: "/order",
  find: "/find",
  reorder: "/reorder",
  proofs: "/proofs",
  quotes: "/quotes",
  quote: "/quote",
  samples: "/samples",
  templates: "/templates",
  delivery: "/delivery",
  findUs: "/find-us",
  // The legal notice, the terms, privacy, the withdrawal information, and "Cancel a contract".
  legalNotice: "/legal-notice",
  terms: "/terms",
  privacy: "/privacy",
  withdrawal: "/withdrawal",
  withdraw: "/withdraw",
  // Plan 91: every published review, and the page a review mail's link opens (`/review#<token>`, the outbox's
  // `reviewLinks.page`).
  reviews: "/reviews",
  review: "/review",
  // A saved design's link: the key the Customiser's own e-mail looks for.
  customiserDesign: "/design",
  // The sign-in link Adminium e-mails lands here, its code in the fragment.
  link: "/c",
  // The screens the shop counts for the owner's Visitors tab by these names (Adminium 0.3.98), beside those above: the
  // catalogue, a product's two ways into the Customiser (under its page, `/product/<code>/design` and `/blank`), and
  // one of the works' pages (each at `/pages/<address>`; the prefix alone names none).
  products: "/products",
  design: "/product",
  blank: "/product",
  page: "/pages",
};

/** `floor` builds the manifest for another floor than the one it ships with (the tests try an older one). */
export function buildManifest(options: { floor?: string } = {}): Record<string, unknown> {
  const floor = options.floor ?? MIN_ADMINIUM;
  const newer = atLeast(floor, PANELS_AND_COPIES);
  return {
    kind: "app",
    manifestVersion: 1,
    key: "printing",
    name: "Print Shop",
    version: VERSION,
    publisher: { id: "adminium", name: "Adminium", url: "https://adminium.dev" },
    license: "MIT",
    description: {
      key: "mft.printing.desc",
      fallback:
        "A print works, front and back. Customers choose a product, its stock, size, sides and finishes, fill in a ready-made design or send their own artwork, and see the price and the day it will be ready; the works proofs every job, prints it and hands it over — every price and date decided by your own database.",
    },
    categories: ["commerce"],
    compatibility: {
      minAdminiumVersion: floor,
      engines: ["sqlite", "postgres", "mysql"],
    },
    capabilities: ["email-delivery", "file-storage"],
    frontends: [
      { side: "staff", kind: "spa", entry: "index.html", env: ENV, placement: "external", routes: STAFF_ROUTES, instances: true },
      { side: "customer", kind: "spa", entry: "index.html", env: ENV, routes: CUSTOMER_ROUTES, instances: true, skin: { contract: SKIN_CONTRACT } },
    ],
    settings: SETTINGS,
    addOns: ADD_ONS,
    shipping: SHIPPING,
    documents: DOCUMENTS,
    navGroups: NAV_GROUPS,
    requiredSchema: { prefixed: true, tables: TABLES },
    pages: pages(),
    roles: rolesFor(newer),
    publicKeys: PUBLIC_KEYS,
    publicAccess: PUBLIC_ACCESS,
    outbox: OUTBOX,
    automations: AUTOMATIONS,
    people: peopleFor(newer),
    emailTemplates: emailTemplates(KINDS),
    payments: PAYMENTS,
    legal: LEGAL,
    points: POINTS_TO_CHECK,
    sampleData: { file: "seeds/printing.sample.json", addOns: { customiser: { file: "seeds/printing.customiser.sample.json" } } },
  };
}

/** The file's text: two-space JSON and a final newline. */
export function manifestText(options: { floor?: string } = {}): string {
  return `${JSON.stringify(buildManifest(options), null, 2)}\n`;
}
