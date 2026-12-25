/**
 * Which Adminium the shop talks to, and with which keys.
 *
 * In order:
 *   1. a build that baked `VITE_ADMINIUM_API_BASE_URL` and
 *      `VITE_ADMINIUM_PUBLISHABLE_KEY` (a shop served on its own) uses them,
 *      with `VITE_ADMINIUM_ORDER_KEY`, `VITE_ADMINIUM_QUOTE_KEY` and
 *      `VITE_ADMINIUM_DESIGN_KEY` for an order's, a quote's and a design's
 *      own links where it has them;
 *   2. the shop Adminium serves (`/apps/printing/customer/`) asks for
 *      `surface-config.json` beside itself: the newest key bound to the app,
 *      the tables' real names, the other keys by purpose, the app's own
 *      settings, the install's own skin package when it wears one, and
 *      where it takes the legal texts version an order was placed under;
 *   3. neither: null, and the page says the shop is not connected.
 *
 * The config names the customer surface the page is on (`surface`, Adminium
 * 0.3.83), and where the install's live Landing pages are read (`pages`,
 * while the Landing pages add-on is attached to it and switched on). A
 * surface whose key was taken back, or a host whose surface is gone, answers
 * `503 SURFACE_CLOSED`: the shop is closed there, and says so.
 *
 * A preview or throwaway server may name one of the shop's built-in skins
 * (`look`, plan 86 K2): the shop wears it for that page load, stores nothing,
 * and ignores an id it does not know.
 */
import { setServedWords } from "../i18n/served.ts";
import type { ShopServed } from "./door.ts";
import { servedLegalOf } from "./legal-texts.ts";
import type { ShopSurface } from "./port.ts";
import { isSkinId } from "./skins/looks.ts";

/**
 * Where to ask for the config document: the app's own mount, a database's
 * mount (its name before the side), or `/` on a domain of the shop's own.
 */
export function configBase(bakedBase: string, pathname: string): string {
  const baked = bakedBase.endsWith("/") ? bakedBase : `${bakedBase}/`;
  const b = baked.split("/").filter((p) => p !== "");
  if (b.length !== 3 || b[0] !== "apps") return baked;
  const [, appKey, side] = b;
  const parts = pathname.split("/").filter((p) => p !== "");
  const [root, app, slug, foundSide] = parts;
  if (root === "apps" && app === appKey && slug === side) return baked;
  if (parts.length >= 4 && root === "apps" && app === appKey && foundSide === side && slug !== undefined && slug !== "staff" && slug !== "customer") {
    return `/apps/${appKey}/${slug}/${side}/`;
  }
  if (root !== "apps") return "/";
  return baked;
}

/** A map of strings to strings, or null: anything else is ignored. */
function strings(value: unknown): Record<string, string> | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) if (typeof v === "string" && v !== "") out[k] = v;
  return Object.keys(out).length === 0 ? null : out;
}

/** A path on this site (`/…`, never `//…`): the only place the shop reads its pages from. */
const SITE_PATH = /^\/(?!\/)[^\s?#]*$/;
/** The list's path, which names the site format (`?v=2`) on a server with sites. */
const LIST_PATH = /^\/(?!\/)[^\s?#]*(?:\?v=2)?$/;

/**
 * The config's `pages` entry (Adminium 0.3.83): where this install's live Landing pages are read, when it serves any.
 * The shop asks for it in the site format (`?pages=2`); a server with sites names it only then.
 */
export function pagesOf(value: unknown): { base: string; list: string } | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const { base, list } = value as Record<string, unknown>;
  if (typeof base !== "string" || typeof list !== "string" || !SITE_PATH.test(base) || !base.endsWith("/") || !LIST_PATH.test(list)) return null;
  return { base, list };
}

/** A surface id as Adminium writes one (`main`, `trade`). */
const SURFACE_ID = /^[a-z][a-z0-9-]{0,31}$/;
const AUDIENCES: readonly ShopSurface["audience"][] = ["open", "signed-in", "group"];

/**
 * The config's `surface` entry, checked, or null for none or one the shop cannot read (it is then drawn as it
 * always was: the one shop, open to all). Its name and primary domain are the owner's, so only text is taken.
 */
export function surfaceOf(value: unknown): ShopSurface | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const { id, name, audience, open, primary } = value as Record<string, unknown>;
  if (typeof id !== "string" || !SURFACE_ID.test(id) || typeof open !== "boolean") return null;
  if (typeof audience !== "string" || !(AUDIENCES as readonly string[]).includes(audience)) return null;
  const words = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);
  return { id, name: words(name), audience: audience as ShopSurface["audience"], open, primary: words(primary) };
}

/** Is this the config's answer for a surface Adminium closed with nothing to serve (`503 SURFACE_CLOSED`)? */
async function closedAnswer(res: Response): Promise<boolean> {
  if (res.status !== 503) return false;
  try {
    const body = (await res.json()) as { error?: { code?: unknown } } | null;
    return body?.error?.code === "SURFACE_CLOSED";
  } catch {
    return false;
  }
}

export interface ResolveOptions {
  baked?: { baseUrl?: string; publishableKey?: string; orderKey?: string; designKey?: string; quoteKey?: string };
  hosted?: boolean;
  base?: string;
  pathname?: string;
  origin?: string;
  fetchImpl?: typeof fetch;
}

/** The shop as Adminium serves it, or null where it is not connected. A closed surface is not connected either. */
export async function resolveShop(opts: ResolveOptions = {}): Promise<ShopServed | null> {
  const read = await readShop(opts);
  return read === "closed" ? null : read;
}

/**
 * The shop as Adminium serves it; `"closed"` where Adminium says this surface is closed with nothing to serve (its
 * key was taken back, or the host's surface is gone); null where it is not connected at all.
 */
export async function readShop(opts: ResolveOptions = {}): Promise<ShopServed | "closed" | null> {
  // Dot access, each flag on its own: `define` in `vite.config.ts` matches the expression's text, so a bracket or an
  // alias of `import.meta.env` would match nothing and leave a lookup in the bundle.
  const baked = opts.baked ?? {
    baseUrl: import.meta.env.VITE_ADMINIUM_API_BASE_URL,
    publishableKey: import.meta.env.VITE_ADMINIUM_PUBLISHABLE_KEY,
    orderKey: import.meta.env.VITE_ADMINIUM_ORDER_KEY,
    designKey: import.meta.env.VITE_ADMINIUM_DESIGN_KEY,
    quoteKey: import.meta.env.VITE_ADMINIUM_QUOTE_KEY,
  };
  if (baked.baseUrl && baked.publishableKey) {
    const publicKeys: Record<string, string> = {};
    if (baked.orderKey) publicKeys["order"] = baked.orderKey;
    if (baked.designKey) publicKeys["customiser-link"] = baked.designKey;
    if (baked.quoteKey) publicKeys["quote"] = baked.quoteKey;
    return { baseUrl: baked.baseUrl, publishableKey: baked.publishableKey, publicKeys };
  }
  if (opts.hosted === false) return null;
  const base = opts.base ?? configBase(import.meta.env.BASE_URL, opts.pathname ?? window.location.pathname);
  try {
    // `?pages=2`: the shop reads its Landing pages in the site format (kit 1.3), so a server with sites names them.
    const res = await (opts.fetchImpl ?? fetch)(`${base}surface-config.json?pages=2`, { cache: "no-store" });
    if (!res.ok) return (await closedAnswer(res)) ? "closed" : null;
    const doc = (await res.json()) as Record<string, unknown> | null;
    if (doc === null || typeof doc !== "object") return null;
    // Where the words people changed are read, and the server's own languages (Adminium 0.3.99).
    setServedWords(doc, "customer");
    const key = doc["publishableKey"];
    if (typeof key !== "string" || key === "") return null;
    const served = doc["baseUrl"];
    const tables = strings(doc["tables"]);
    const publicKeys = strings(doc["publicKeys"]);
    const settings = doc["settings"] !== null && typeof doc["settings"] === "object" && !Array.isArray(doc["settings"]) ? (doc["settings"] as Record<string, unknown>) : null;
    const rehearsal = doc["rehearsal"] !== null && typeof doc["rehearsal"] === "object" ? (doc["rehearsal"] as Record<string, unknown>) : null;
    const legalVersion = servedLegalOf(doc["legal"]);
    // Where this install's live Landing pages are read, and the customer surface the page is on (Adminium 0.3.83).
    const pages = pagesOf(doc["pages"]);
    const surface = surfaceOf(doc["surface"]);
    // A preview or throwaway server's built-in skin (plan 86 K2): one of the shop's own ids, or nothing.
    const look = isSkinId(doc["look"]) ? doc["look"] : null;
    const addOns = doc["addOns"];
    const rehearsalToken = typeof rehearsal?.["csrfToken"] === "string" && rehearsal["csrfToken"] !== "" ? rehearsal["csrfToken"] : null;
    return {
      baseUrl: typeof served === "string" && served !== "" ? served : (opts.origin ?? window.location.origin),
      publishableKey: key,
      ...(tables === null ? {} : { tables }),
      ...(publicKeys === null ? {} : { publicKeys }),
      ...(settings === null ? {} : { settings }),
      ...(rehearsalToken === null ? {} : { rehearsalToken }),
      ...(doc["skin"] === undefined || doc["skin"] === null ? {} : { skin: doc["skin"] }),
      ...(look === null ? {} : { look }),
      // Where this install takes the legal texts version an order was placed under (Adminium 0.3.86): absent for an
      // install not updated yet, which then is sent none.
      ...(legalVersion === null ? {} : { legalVersion }),
      ...(pages === null ? {} : { pages }),
      ...(surface === null ? {} : { surface }),
      ...(addOns !== null && typeof addOns === "object" && !Array.isArray(addOns) ? { addOns: addOns as Record<string, { present?: boolean }> } : {}),
    };
  } catch {
    // No answer, or the page's own HTML answered for the document: not configured.
    return null;
  }
}
