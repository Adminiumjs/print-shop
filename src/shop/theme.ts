/**
 * THE OWNER'S THEME LAYER OVER THE CHOSEN SKIN, AS THE SETTINGS ROW KEEPS IT.
 *
 * Every part is a column of the works' one settings row, empty until the owner
 * sets it on the works' Skin pane (`src/studio/screens/Skin.tsx`), so a works
 * that never sets one sees its skin exactly as it is:
 *
 *   accent, accent_dark,            each colour a light value and an optional
 *   accent_2, accent_2_dark,        dark one (`#rrggbb`), held to AA by the
 *   page_bg, page_bg_dark,          kit's `holdOwnerTheme` over the worn
 *   surface_bg, surface_bg_dark     skin before a shopper sees it (`brand.ts`)
 *   heading_face, text_face         a face from the worn skin's own list
 *   shape                           square, soft or round
 *   home_sections                   the home page's three sections in the
 *                                   owner's order, a hidden one marked `-`:
 *                                   `hero,-kinds,benefits`; the home page
 *                                   itself is still `home_page` (A3's switch)
 *   announcement_on                 false hides the line; empty shows it while
 *                                   it is written
 *   announcement_text               one line of the owner's plain words
 *   announcement_link(_label)       a page of the shop's by its route id
 *                                   (`delivery`), or an `https:` or `mailto:`
 *                                   address, and the link's words
 *   footer_contact                  the footer's own lines, one a line
 *   footer_links                    the works' pages elsewhere, one a line:
 *                                   a network's name and its `https:` address
 *
 * Read here, the same way for a saved row and for a preview's unsaved values
 * (`preview.tsx`), and written by the works' pane through the same checks:
 * what cannot be read is what a shopper never sees. An install a release
 * behind serves none of these columns (V9: a server hands every install the
 * newest page): every reader below takes a missing column as empty.
 *
 * Pure: the shop and the works' screens both import it.
 */
import { checkTarget, isShape, parseHex, sectionOrder, type OwnerTheme, type Shape } from "@adminiumjs/skin-kit";
import type { PreviewShape } from "@adminiumjs/skin-kit/preview";

import { isFaceId, isSkinId } from "./skins/looks.ts";

// ── the columns ─────────────────────────────────────────────────────────────

export const COLOURS = ["accent", "accent2", "bg", "surface"] as const;
export type Colour = (typeof COLOURS)[number];
export type Theme = "light" | "dark";

/** Each colour's two settings columns. */
export const COLOUR_COLUMNS: Readonly<Record<Colour, Readonly<Record<Theme, string>>>> = {
  accent: { light: "accent", dark: "accent_dark" },
  accent2: { light: "accent_2", dark: "accent_2_dark" },
  bg: { light: "page_bg", dark: "page_bg_dark" },
  surface: { light: "surface_bg", dark: "surface_bg_dark" },
};

/** Every column the theme layer reads, besides the skin (`skin`), the home page's switch (`home_page`) and the logo. */
export const THEME_COLUMNS = [
  ...COLOURS.flatMap((c) => [COLOUR_COLUMNS[c].light, COLOUR_COLUMNS[c].dark]),
  "heading_face",
  "text_face",
  "shape",
  "home_sections",
  "announcement_on",
  "announcement_text",
  "announcement_link",
  "announcement_link_label",
  "footer_contact",
  "footer_links",
] as const;
export type ThemeColumn = (typeof THEME_COLUMNS)[number];

/** The columns A4 adds to the settings row (the accent pair came with the works' own look, A1). */
export const NEW_THEME_COLUMNS = THEME_COLUMNS.filter((c) => c !== "accent" && c !== "accent_dark");

/** Every column the skin pane edits and a preview carries: the skin, the home page's switch, the theme's. */
export const LOOK_COLUMNS = ["skin", "home_page", ...THEME_COLUMNS] as const;

/** How long each word column may be: the manifest's `maxLength`, and the pane's. */
export const MAX = { announcementText: 160, announcementLink: 300, announcementLabel: 40, contactLine: 80, contactLines: 4, link: 300, links: 6, sections: 60, contact: 400, linksColumn: 1000 } as const;

// ── reading a row ───────────────────────────────────────────────────────────

const words = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);

/** A strict `#rrggbb` value as typed (`#abc` and no `#` are read too); null for anything else. */
export const hexOf = (v: unknown): string | null => (typeof v === "string" ? parseHex(v.trim()) : null);

/** The owner's theme as the kit reads it, from the settings row: each null where the skin decides. */
export function ownerThemeOf(settings: Readonly<Record<string, unknown>>): OwnerTheme {
  const c = (colour: Colour, theme: Theme) => hexOf(settings[COLOUR_COLUMNS[colour][theme]]);
  return {
    accent: c("accent", "light"),
    accentDark: c("accent", "dark"),
    accent2: c("accent2", "light"),
    accent2Dark: c("accent2", "dark"),
    bg: c("bg", "light"),
    bgDark: c("bg", "dark"),
    surface: c("surface", "light"),
    surfaceDark: c("surface", "dark"),
    headingFace: isFaceId(settings["heading_face"]) ? settings["heading_face"] : null,
    textFace: isFaceId(settings["text_face"]) ? settings["text_face"] : null,
    shape: isShape(settings["shape"]) ? (settings["shape"] as Shape) : null,
  };
}

// ── the home page's sections ────────────────────────────────────────────────

/** The home page's sections, in Press's own order: the hero, the kinds of thing the works prints, the reasons. */
export const HOME_SECTIONS = ["hero", "kinds", "benefits"] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];

export interface SectionRow {
  section: HomeSection;
  shown: boolean;
}

/** The sections as the owner set them: every one once, in their order, each shown or not (the kit's `sectionOrder`). */
export function sectionsOf(raw: unknown): SectionRow[] {
  const rows = (typeof raw === "string" ? raw : "")
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "")
    .map((part) => (part.startsWith("-") ? { section: part.slice(1).trim(), shown: false } : { section: part, shown: true }));
  return sectionOrder(HOME_SECTIONS, rows);
}

/** The sections as the column keeps them; null while they are Press's own order, all shown. */
export function sectionsText(rows: readonly SectionRow[]): string | null {
  const all = sectionOrder(HOME_SECTIONS, rows);
  const own = all.every((row, i) => row.shown && row.section === HOME_SECTIONS[i]);
  return own ? null : all.map((row) => `${row.shown ? "" : "-"}${row.section}`).join(",");
}

/** The sections a shopper's home page draws, top to bottom. */
export const shownSections = (raw: unknown): HomeSection[] => sectionsOf(raw).flatMap((row) => (row.shown ? [row.section] : []));

// ── the announcement ────────────────────────────────────────────────────────

/** The shop's pages an owner's announcement may link to, besides an `https:` or `mailto:` address. */
export const ANNOUNCEMENT_ROUTES = ["products", "samples", "templates", "delivery", "find-us", "order"] as const;
export type AnnouncementRoute = (typeof ANNOUNCEMENT_ROUTES)[number];

/** The announcement's link as typed: a route id of the list above, or an `https:` or `mailto:` address the kit checked. */
export function announcementTarget(raw: unknown): string | null {
  const typed = words(raw);
  if (typed === null) return null;
  return checkTarget(typed, { routes: (to) => (ANNOUNCEMENT_ROUTES as readonly string[]).includes(to) });
}

export interface Announcement {
  text: string;
  /** Its link, words and a checked target; null for none. */
  link: { label: string; to: string } | null;
}

/** Whether the owner switched the line off (`false`); empty, or anything else, leaves it on while it is written. */
export const announcementOff = (v: unknown): boolean => v === false || v === 0 || v === "0" || v === "false";

/** The announcement a shopper sees: null while it is switched off or unwritten. A link with no words, or one that fails its check, is left out. */
export function announcementOf(settings: Readonly<Record<string, unknown>>): Announcement | null {
  if (announcementOff(settings["announcement_on"])) return null;
  const text = words(settings["announcement_text"])?.replace(/\s+/g, " ").slice(0, MAX.announcementText) ?? null;
  if (text === null) return null;
  const to = announcementTarget(settings["announcement_link"]);
  const label = words(settings["announcement_link_label"])?.replace(/\s+/g, " ").slice(0, MAX.announcementLabel) ?? null;
  return { text, link: to === null || label === null ? null : { label, to } };
}

// ── the footer's own lines ──────────────────────────────────────────────────

/** The networks a footer link may name (comp P7 C), each an `https:` address. */
export const NETWORKS = ["Instagram", "Facebook", "Pinterest", "LinkedIn", "Mastodon"] as const;
export type Network = (typeof NETWORKS)[number];
export const isNetwork = (v: unknown): v is Network => typeof v === "string" && (NETWORKS as readonly string[]).includes(v);

/** The footer's contact lines: plain words, one a line, at most four. */
export function contactLinesOf(raw: unknown): string[] {
  return (typeof raw === "string" ? raw : "")
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim().slice(0, MAX.contactLine))
    .filter((line) => line !== "")
    .slice(0, MAX.contactLines);
}

export interface FooterLink {
  network: Network;
  /** The address as the kit checked it: `https:` only. */
  to: string;
}

/** One footer link's address, checked: an `https:` one, as the browser writes it; null for anything else. */
export function socialTarget(raw: unknown): string | null {
  const typed = words(raw);
  if (typed === null) return null;
  const to = checkTarget(typed, { routes: [] });
  return to !== null && to.startsWith("https:") ? to : null;
}

/** The footer's links, as typed: one a line, the network's name, a space, the address. */
export function footerLinksTyped(raw: unknown): { network: string; url: string }[] {
  return (typeof raw === "string" ? raw : "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .map((line) => {
      const at = line.search(/\s/);
      return at === -1 ? { network: "", url: line } : { network: line.slice(0, at), url: line.slice(at).trim() };
    });
}

/** The footer's links a shopper sees: a known network and a checked `https:` address each, at most six; any other line is left out. */
export function footerLinksOf(raw: unknown): FooterLink[] {
  return footerLinksTyped(raw)
    .flatMap(({ network, url }) => {
      const to = socialTarget(url);
      return isNetwork(network) && to !== null ? [{ network, to }] : [];
    })
    .slice(0, MAX.links);
}

/** The footer's links as the column keeps them. */
export const footerLinksText = (links: readonly { network: string; url: string }[]): string | null => {
  const lines = links.filter((l) => l.url.trim() !== "").map((l) => `${l.network} ${l.url.trim()}`);
  return lines.length === 0 ? null : lines.join("\n");
};

// ── the preview ─────────────────────────────────────────────────────────────

/** Plain words within a length, or empty. */
const wordsUpTo = (max: number) => (v: string | boolean | null) => v === null || (typeof v === "string" && v.length <= max);

/**
 * What a preview may carry from the works' Skin pane to a shop tab it opened (the kit's handshake,
 * `@adminiumjs/skin-kit/preview`), and each column's check: the same the shop reads a saved row with, so a preview can
 * show nothing a saved skin could not. A column that fails is left as saved.
 */
export const PREVIEW_SHAPE: PreviewShape = {
  prefix: "printing-skin-preview",
  columns: {
    skin: (v) => v === null || isSkinId(v),
    home_page: (v) => v === null || typeof v === "boolean",
    ...Object.fromEntries(COLOURS.flatMap((c) => [COLOUR_COLUMNS[c].light, COLOUR_COLUMNS[c].dark]).map((column) => [column, (v: string | boolean | null) => v === null || hexOf(v) !== null])),
    heading_face: (v) => v === null || isFaceId(v),
    text_face: (v) => v === null || isFaceId(v),
    shape: (v) => v === null || isShape(v),
    home_sections: (v) => v === null || (typeof v === "string" && v.length <= MAX.sections && /^[-a-z, ]*$/.test(v)),
    announcement_on: (v) => v === null || typeof v === "boolean",
    announcement_text: wordsUpTo(MAX.announcementText),
    announcement_link: (v) => v === null || (typeof v === "string" && v.length <= MAX.announcementLink && announcementTarget(v) !== null),
    announcement_link_label: wordsUpTo(MAX.announcementLabel),
    footer_contact: wordsUpTo(MAX.contact),
    footer_links: wordsUpTo(MAX.linksColumn),
  },
};

/** The look's part of a settings row: the columns it has of `LOOK_COLUMNS`, as they are (an older install has none). */
export function lookOf(row: Readonly<Record<string, unknown>>): Record<string, unknown> {
  return Object.fromEntries(LOOK_COLUMNS.filter((column) => Object.hasOwn(row, column)).map((column) => [column, row[column]]));
}
