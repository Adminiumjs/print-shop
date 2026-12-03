/**
 * WHAT THE THEME LAYER KNOWS OF EACH BUILT-IN SKIN, AS PLAIN DATA: its colours
 * in each theme (the grounds an owner's colour is held to, every text token
 * drawn on them, its accents and their words), its own accent, how much of
 * the accent its soft fill takes, and the faces an owner may choose over it
 * for headings and for text. No drawing and no stylesheet: the shop
 * (`../brand.ts`) and the works' skin pane (`src/studio/screens/Skin.tsx`) read
 * the same values, so the "Shown as" an owner reads is what a shopper sees.
 * Each skin's `tokens.test.ts` (and Press's, `src/styles/tokens.test.ts`)
 * holds its colours equal to its `tokens.css`.
 *
 * THE FACES. A skin offers its own faces (the ones its sheet serves, so a
 * chosen face is always loaded while it is worn), Manrope (the shop's own,
 * always served) and three stacks every device has. A heading-only face is
 * never a text face: Zilla Slab ships only its two bold weights. The first of
 * each list is the skin's own.
 */
import type { FaceCatalogue, HoldLook } from "@adminiumjs/skin-kit";

/** The skins, Press first: the default keeps its id and its name, the shop's own (N5). */
export const SKIN_IDS = ["press", "poster", "editorial", "letterpress"] as const;
export type SkinId = (typeof SKIN_IDS)[number];

export const isSkinId = (value: unknown): value is SkinId => typeof value === "string" && (SKIN_IDS as readonly string[]).includes(value);

/** Each skin's shown name: a name of its own in every language (N5). */
export const SKIN_NAMES: Readonly<Record<SkinId, string>> = { press: "Press", poster: "Poster", editorial: "Editorial", letterpress: "Letterpress" };

/**
 * Every face a skin may offer, by the id the settings keep (`heading_face`, `text_face`): its stack as the skin's
 * `tokens.css` writes it (with the Arabic face the skin loads beside it), its own name (null for a device's stack),
 * and whether it is a heading face only.
 */
export const FACES = {
  manrope: { stack: '"Manrope", ui-sans-serif, system-ui, "Segoe UI", Roboto, sans-serif', name: "Manrope" },
  system: { stack: 'ui-sans-serif, system-ui, "Segoe UI", Roboto, sans-serif', name: null },
  serif: { stack: 'ui-serif, "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, Cambria, "Times New Roman", serif', name: null },
  rounded: { stack: 'ui-rounded, "Hiragino Maru Gothic ProN", Quicksand, Comfortaa, Manjari, "Arial Rounded MT", "Arial Rounded MT Bold", Calibri, sans-serif', name: null },
  bricolage: { stack: '"Bricolage Grotesque", "Changa", system-ui, sans-serif', name: "Bricolage Grotesque" },
  "dm-sans": { stack: '"DM Sans", "Changa", system-ui, sans-serif', name: "DM Sans" },
  fraunces: { stack: '"Fraunces", "Markazi Text", Georgia, serif', name: "Fraunces" },
  "libre-franklin": { stack: '"Libre Franklin", "Markazi Text", system-ui, sans-serif', name: "Libre Franklin" },
  "zilla-slab": { stack: '"Zilla Slab", "IBM Plex Sans Arabic", Rockwell, serif', name: "Zilla Slab", script: true },
  "plex-sans": { stack: '"IBM Plex Sans", "IBM Plex Sans Arabic", system-ui, sans-serif', name: "IBM Plex Sans" },
} as const satisfies Record<string, { stack: string; name: string | null; script?: boolean }>;
export type FaceId = keyof typeof FACES;
export const FACE_IDS = Object.keys(FACES) as FaceId[];
export const isFaceId = (value: unknown): value is FaceId => typeof value === "string" && Object.hasOwn(FACES, value);

/** The catalogue as the skin kit reads it (`holdOwnerTheme`'s `faces`, `allowedFace`). */
export const FACE_CATALOGUE: FaceCatalogue = Object.fromEntries(
  FACE_IDS.map((id) => {
    const face: { stack: string; script?: boolean } = FACES[id];
    return [id, face.script === true ? { stack: face.stack, script: true } : { stack: face.stack }];
  }),
);

/** The faces every skin offers besides its own: Manrope and the device's three. */
const SHARED_FACES = ["manrope", "system", "serif", "rounded"] as const satisfies readonly FaceId[];

/** A skin as the theme layer reads it: its colours, its faces by id, its accent's soft fill. */
export interface SkinLook extends HoldLook {
  faces: { heading: readonly FaceId[]; text: readonly FaceId[] };
  /** How much of the accent its `--accent-soft` takes, per theme (its `tokens.css`): the held accent reads on it. */
  soft: Readonly<Record<"light" | "dark", number>>;
  /** Its own corners and heading weight, for the works' thumbnails. */
  radius: string;
  headingWeight: number;
}

/** Press's colours (`src/styles/tokens.css`). */
export const PRESS_LOOK: SkinLook = {
  accent: { light: "#ba2165", dark: "#f9a8d4" },
  tokens: {
    light: { "--bg": "#f6f6f8", "--surface": "#ffffff", "--surface-2": "#fafafa", "--surface-3": "#f1f1f4", "--border-control": "#84848f", "--fg": "#191920", "--fg-muted": "#4a4a54", "--fg-subtle": "#5a5a65", "--accent-fg": "#ffffff", "--accent-2": "#0f766e", "--accent-2-fg": "#ffffff", "--pos": "#0b7d59", "--warn": "#a95800", "--danger": "#cf273c", "--info": "#1c59e0" },
    dark: { "--bg": "#0a0a0d", "--surface": "#141419", "--surface-2": "#1a1a20", "--surface-3": "#24242c", "--border-control": "#8b8b96", "--fg": "#f4f4f6", "--fg-muted": "#b7b7c3", "--fg-subtle": "#a1a1ad", "--accent-fg": "#0f0f14", "--accent-2": "#5eead4", "--accent-2-fg": "#0f0f14", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff" },
  },
  faces: { heading: SHARED_FACES, text: SHARED_FACES },
  soft: { light: 0.1, dark: 0.2 },
  radius: "16px",
  headingWeight: 800,
};

/** Poster's colours (`poster/tokens.css`), Maker Shop 0.2.12's. */
export const POSTER_LOOK: SkinLook = {
  accent: { light: "#1c3dd1", dark: "#93a8ff" },
  tokens: {
    light: { "--bg": "#fff8e6", "--surface": "#ffffff", "--surface-2": "#fff2d1", "--surface-3": "#ffe6a6", "--border-control": "#18181c", "--fg": "#111114", "--fg-muted": "#3b3b43", "--fg-subtle": "#4a4a53", "--accent-fg": "#ffffff", "--accent-2": "#ff6a3d", "--accent-2-fg": "#111114", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc" },
    dark: { "--bg": "#0e0e11", "--surface": "#18181d", "--surface-2": "#202027", "--surface-3": "#2b2b34", "--border-control": "#f3f1ea", "--fg": "#f8f6f0", "--fg-muted": "#cecbc3", "--fg-subtle": "#b3b0a8", "--accent-fg": "#0e0e11", "--accent-2": "#ff8c66", "--accent-2-fg": "#0e0e11", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff" },
  },
  faces: { heading: ["bricolage", "dm-sans", ...SHARED_FACES], text: ["dm-sans", "bricolage", ...SHARED_FACES] },
  soft: { light: 0.12, dark: 0.2 },
  radius: "14px",
  headingWeight: 800,
};

/** Editorial's colours (`editorial/tokens.css`), Maker Shop 0.2.12's. */
export const EDITORIAL_LOOK: SkinLook = {
  accent: { light: "#8a1d14", dark: "#f2a091" },
  tokens: {
    light: { "--bg": "#f4f0e8", "--surface": "#fbf9f4", "--surface-2": "#f7f3ec", "--surface-3": "#ebe5d9", "--border-control": "#8c8270", "--fg": "#17150f", "--fg-muted": "#47423a", "--fg-subtle": "#57513f", "--accent-fg": "#ffffff", "--accent-2": "#1f3a5f", "--accent-2-fg": "#ffffff", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc" },
    dark: { "--bg": "#12110e", "--surface": "#1a1915", "--surface-2": "#211f1a", "--surface-3": "#2b2822", "--border-control": "#8d8676", "--fg": "#f2eee4", "--fg-muted": "#c8c1b2", "--fg-subtle": "#ada596", "--accent-fg": "#17150f", "--accent-2": "#a9c2e3", "--accent-2-fg": "#12110e", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff" },
  },
  faces: { heading: ["fraunces", "libre-franklin", ...SHARED_FACES], text: ["libre-franklin", "fraunces", ...SHARED_FACES] },
  soft: { light: 0.1, dark: 0.2 },
  radius: "2px",
  headingWeight: 500,
};

/** Letterpress's colours (`letterpress/tokens.css`), the comp's Tokens screen. */
export const LETTERPRESS_LOOK: SkinLook = {
  accent: { light: "#ab301a", dark: "#ff8a68" },
  tokens: {
    light: { "--bg": "#f2ead8", "--surface": "#f9f4e8", "--surface-2": "#efe6d1", "--surface-3": "#e6dbc2", "--border-control": "#7a6b54", "--fg": "#1d1a16", "--fg-muted": "#463f35", "--fg-subtle": "#574e41", "--accent-fg": "#fbf6ea", "--accent-2": "#0091c8", "--accent-2-fg": "#1d1a16", "--pos": "#2c6a37", "--warn": "#844a00", "--danger": "#a3261d", "--info": "#1f5590" },
    dark: { "--bg": "#16130f", "--surface": "#1e1a15", "--surface-2": "#25201a", "--surface-3": "#2f2921", "--border-control": "#9a8b74", "--fg": "#f1e8d6", "--fg-muted": "#cfc3ad", "--fg-subtle": "#b6aa92", "--accent-fg": "#16130f", "--accent-2": "#5cc6ee", "--accent-2-fg": "#16130f", "--pos": "#6cc77f", "--warn": "#e7ac5c", "--danger": "#ff7a6b", "--info": "#82b4ee" },
  },
  faces: { heading: ["zilla-slab", "plex-sans", ...SHARED_FACES], text: ["plex-sans", ...SHARED_FACES] },
  soft: { light: 0.12, dark: 0.12 },
  radius: "2px",
  headingWeight: 700,
};

export const LOOKS: Readonly<Record<SkinId, SkinLook>> = { press: PRESS_LOOK, poster: POSTER_LOOK, editorial: EDITORIAL_LOOK, letterpress: LETTERPRESS_LOOK };
