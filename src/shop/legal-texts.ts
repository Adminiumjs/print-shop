/**
 * THE WORKS' LEGAL TEXTS, AS ADMINIUM KEEPS THEM (0.3.86, Studio › Legal texts).
 *
 * Adminium keeps the legal notice, the privacy notice, the terms and the
 * withdrawal information for each install, numbered as versions, with the
 * business named on them. The shop reads the newest published version from the
 * public API (`GET /api/v1/public/legal`, open on every customer surface, a
 * closed one too) and shows it. While nothing is published there (an install
 * whose first copy failed, an owner who never wrote any, or an install of the
 * app from before 0.2.9 that this build is served to), it shows the works' own
 * settings texts, as before.
 *
 * WHAT AN ORDER SENDS. One customer build serves every install of the app on a
 * server, and an install not yet updated takes no version: its rules refuse a
 * column they don't know. So the shop never decides from its own version
 * whether to send one. It sends the version it SHOWED only where the install's
 * own config says that install takes one (`legal.legalVersion`: by the key's
 * ref in `/public/config`, by table in `surface-config.json`), and only while
 * a version was shown. Otherwise it sends nothing, and the order is taken as it
 * always was.
 *
 * The texts are a small Markdown, read by legal-kit's `parse` and drawn as
 * text, never as HTML; the settings texts read the same way (a plain text is
 * its paragraphs).
 */
import type { LegalIdentity, Works } from "./port.ts";

export const LEGAL_KINDS = ["legal_notice", "privacy", "terms", "withdrawal_info"] as const;
export type LegalKind = (typeof LEGAL_KINDS)[number];

/** What `GET /api/v1/public/legal` answers, as the shop reads it. */
export interface LegalAnswer {
  /** The newest published version; null while none is. */
  version: number | null;
  texts: Partial<Record<LegalKind, string>>;
  /** The business named on them: the owner's in Studio, else the works' settings; null where Adminium names none. */
  identity: LegalIdentity | null;
}

/** Where each kind is shown from on the shop: the works' field it replaces. */
const FIELD: Record<LegalKind, "legalNotice" | "privacy" | "terms" | "withdrawalInfo"> = {
  legal_notice: "legalNotice",
  privacy: "privacy",
  terms: "terms",
  withdrawal_info: "withdrawalInfo",
};

const words = (value: unknown): string | null => (typeof value === "string" && value.trim() !== "" ? value : null);
const record = (value: unknown): Record<string, unknown> | null => (value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null);
/** A column name as Adminium writes one. */
const COLUMN = /^[a-z][a-z0-9_]{0,62}$/;

/** The public legal read's answer, checked; null for anything else (an Adminium before 0.3.86 answers 404 here). */
export function legalAnswerOf(body: unknown): LegalAnswer | null {
  const data = record(record(body)?.["data"]);
  if (data === null) return null;
  const n = data["version"];
  const version = typeof n === "number" && Number.isSafeInteger(n) && n > 0 ? n : null;
  const texts: Partial<Record<LegalKind, string>> = {};
  const given = record(data["texts"]) ?? {};
  for (const kind of LEGAL_KINDS) {
    const text = words(record(given[kind])?.["body"]);
    if (text !== null) texts[kind] = text;
  }
  const who = record(data["identity"]);
  const name = words(who?.["name"]);
  const identity = who === null || name === null ? null : { name, address: words(who["address"]), email: words(who["email"]), phone: words(who["phone"]) };
  return { version, texts, identity };
}

/**
 * The works with Adminium's texts in place of the settings' own, where Adminium has a version published (a kind that
 * version leaves empty is empty: Adminium is the record now); as it was otherwise, the settings texts being the shop's
 * fallback. Its `legal` says which version is shown and the business named on it.
 */
export function withLegal(works: Works, answer: LegalAnswer | null): Works {
  if (answer === null) return { ...works, legal: { version: null, identity: null } };
  const legal = { version: answer.version, identity: answer.identity };
  if (answer.version === null) return { ...works, legal };
  const out: Works = { ...works, legal };
  for (const kind of LEGAL_KINDS) out[FIELD[kind]] = answer.texts[kind] ?? null;
  return out;
}

/**
 * Where an order sends the version it showed, as the install's config says: `byRef` is the key's `/public/config`
 * (`legal.legalVersion`, by the door's ref), `byTable` the mount's `surface-config.json` (by table). Null: this install
 * takes no version, so nothing is sent.
 */
export function legalColumnOf(config: unknown, ref: string, byTable: Record<string, string> | null): string | null {
  const legal = record(record(config)?.["legal"]);
  // The key's own config speaks for its refs when it says anything of the legal texts; the mount's otherwise.
  const column = legal !== null ? record(legal["legalVersion"])?.[ref] : byTable?.["orders"];
  return typeof column === "string" && COLUMN.test(column) ? column : null;
}

/** The config's `legal` entry, checked: by table, where a create sends the version it showed; null for an install that takes none. */
export function servedLegalOf(value: unknown): Record<string, string> | null {
  const where = record(record(value)?.["legalVersion"]);
  if (where === null) return null;
  const out: Record<string, string> = {};
  for (const [table, column] of Object.entries(where)) if (typeof column === "string" && COLUMN.test(column)) out[table] = column;
  return Object.keys(out).length === 0 ? null : out;
}
