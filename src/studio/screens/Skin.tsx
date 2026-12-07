/**
 * THE SKIN PANE (comp P7 C, the owner's skin pane, built in the works' own
 * shell, CD60): what customers see of the shop, set by its owner, every part
 * empty by default so the skin decides.
 *
 *   - The skin (Press, Poster, Editorial, Letterpress), each thumbnail drawn in
 *     the owner's own colours, faces and corners, and the works' own skin
 *     package worn over it, when one is (chosen in Studio › Skins, CD61), or the
 *     one the server's admin chose for every shop; who may open Studio's Skins
 *     is offered the link there.
 *   - The colours: the accent, a second accent, the page background and the
 *     surface, each a light value and an optional dark one. Hex values only:
 *     one that is not can't be saved. A colour that would make text hard to read
 *     is shown as a nearby one that reads, and the pane says so ("Shown as …
 *     so text stays readable"), worked out by the same theme layer the shop
 *     draws with (`src/shop/brand.ts`).
 *   - The faces for headings and for text, from the chosen skin's own list, and
 *     the corners.
 *   - The home page: A3's switch (the master) and its three sections in order
 *     (moved with buttons, from the keyboard too), each shown or not.
 *   - The announcement: on or off, its line, its link (a page of the shop's, or
 *     an address) and the link's words.
 *   - The footer: the works' own contact lines, and its links elsewhere.
 *
 * Nothing reaches customers until "Make it live". EVERY FIELD MARKS THE PANE
 * CHANGED, and a field that can't be saved keeps "Make it live" off with the
 * bar naming it (comp map CD55). Preview opens the shop in a new tab with the
 * unsaved values, marked "Preview: not live", through the skin kit's handshake
 * (`@adminiumjs/skin-kit/preview`: a one-time number in the address's
 * fragment, never a query string on the live shop, CD29); the demo shows its
 * own shop instead. Never CSS, HTML or script: every value is a colour, a
 * choice from a list, plain words or a checked link. The thumbnails, swatches
 * and samples are SVG paint in the skins' own faces (`skin-faces.css`).
 *
 * An install a release behind has none of these columns (V9): the pane shows
 * only the fields its settings row has, and writes only those.
 */
import { mix, type HeldTheme } from "@adminiumjs/skin-kit";
import { createPreviewHost, type PreviewHost } from "@adminiumjs/skin-kit/preview";
import { ArrowDown, ArrowUp, CircleAlert, CircleCheck, Contrast, ExternalLink, Info, Package, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import "./skin.css";
import "./skin-faces.css";

import { holdTheme } from "../../shop/brand.ts";
import { FACE_CATALOGUE, FACES, LOOKS, SKIN_IDS, type FaceId, type SkinId } from "../../shop/skins/looks.ts";
import { ANNOUNCEMENT_ROUTES, COLOUR_COLUMNS, COLOURS, hexOf, MAX, NETWORKS, PREVIEW_SHAPE, type AnnouncementRoute, type Colour, type HomeSection, type Theme } from "../../shop/theme.ts";
import { useI18n, useT, type MessageKey } from "../../i18n/index.tsx";
import type { WornPackage } from "../door.ts";
import { useData, useEnv, useRun } from "../env.tsx";
import { changedParts, draftOf, hasProblems, ownerOf, previewOf, problemsOf, saveOf, takes, withSkin, type Part, type SkinDraft } from "../skin.ts";
import { text } from "../wire.ts";

const NOTE: Record<SkinId, MessageKey> = { press: "skin.note.press", poster: "skin.note.poster", editorial: "skin.note.editorial", letterpress: "skin.note.letterpress" };
const NAME: Record<SkinId, MessageKey> = { press: "skin.name.press", poster: "skin.name.poster", editorial: "skin.name.editorial", letterpress: "skin.name.letterpress" };
const COLOUR_NAME: Record<Colour, MessageKey> = { accent: "skin.colour.accent", accent2: "skin.colour.accent2", bg: "skin.colour.bg", surface: "skin.colour.surface" };
const COLOUR_HELP: Record<Colour, MessageKey> = { accent: "skin.colour.accent.help", accent2: "skin.colour.accent2.help", bg: "skin.colour.bg.help", surface: "skin.colour.surface.help" };
/** Each colour's token, and the token of the words drawn on it. */
const COLOUR_TOKEN: Record<Colour, [string, string]> = { accent: ["--accent", "--accent-fg"], accent2: ["--accent-2", "--accent-2-fg"], bg: ["--bg", "--fg"], surface: ["--surface", "--fg"] };
const SECTION_NAME: Record<HomeSection, MessageKey> = { hero: "skin.section.hero", kinds: "skin.section.kinds", benefits: "skin.section.benefits" };
const PART_NAME: Record<Part, MessageKey> = { skin: "skin.part.skin", colours: "skin.part.colours", faces: "skin.part.faces", shape: "skin.part.shape", home: "skin.part.home", announcement: "skin.part.announcement", footer: "skin.part.footer" };
const SHAPES = ["square", "soft", "round"] as const;
const SHAPE_NAME: Record<(typeof SHAPES)[number], MessageKey> = { square: "skin.shape.square", soft: "skin.shape.soft", round: "skin.shape.round" };
/** A corner's radius in the thumbnails and the corner marks, per shape. */
const RADIUS: Record<(typeof SHAPES)[number], number> = { square: 1, soft: 6, round: 12 };
const DEVICE_FACE: Partial<Record<FaceId, MessageKey>> = { system: "skin.face.system", serif: "skin.face.serif", rounded: "skin.face.rounded" };
const PAGE_NAME: Record<AnnouncementRoute, MessageKey> = { products: "skin.page.products", samples: "skin.page.samples", templates: "skin.page.templates", delivery: "skin.page.delivery", "find-us": "skin.page.findUs", order: "skin.page.order" };
/** The four inks of a press's colour bar, drawn on Letterpress's thumbnail as its comp does. */
const CMYK = ["#00a0c6", "#d6197a", "#f2d500", "#111111"] as const;

function useFaceName(): (face: FaceId) => string {
  const t = useT();
  return (face) => {
    const key = DEVICE_FACE[face];
    return key === undefined ? (FACES[face].name ?? face) : t(key);
  };
}

/** A skin's own corners in a thumbnail: its card radius, at a thumbnail's scale. */
const ownRadius = (skin: SkinId) => Math.min(12, Math.round(Number.parseFloat(LOOKS[skin].radius) * 0.6));
const radiusOf = (draft: SkinDraft, skin: SkinId) => (draft.shape === "" ? ownRadius(skin) : RADIUS[draft.shape as (typeof SHAPES)[number]]);

/** One skin as a thumbnail, in the owner's colours, faces and corners: drawn as SVG paint, never a style. */
function Thumb({ skin, draft, name, live, onPick }: { skin: SkinId; draft: SkinDraft; name: string; live: boolean; onPick: () => void }) {
  const t = useT();
  const look = LOOKS[skin];
  const held = useMemo(() => holdTheme(look, ownerOf(withSkin(draft, skin))), [look, skin, draft]);
  const tk = held.tokens.light;
  const heading = FACE_CATALOGUE[held.faces.heading ?? look.faces.heading[0]!]!.stack;
  const radius = radiusOf(draft, skin);
  const loud = skin === "poster";
  const line = loud ? tk["--fg"]! : mix(tk["--fg"]!, tk["--surface"]!, 18);
  const checked = draft.skin === skin;
  const card = (x: number, fill: string) => (
    <g key={x}>
      {loud && <rect x={x + 2} y={66} width={44} height={24} rx={radius} fill={tk["--fg"]} />}
      <rect x={x} y={64} width={44} height={24} rx={radius} fill={fill} stroke={line} strokeWidth={loud ? 1.5 : 1} />
    </g>
  );
  return (
    <label className="wk-skin-thumb" data-checked={checked || undefined}>
      {/* A picture laid out left to right in any language: its words sit where its boxes are. */}
      <svg className="wk-skin-pic" viewBox="0 0 160 96" direction="ltr" aria-hidden="true" focusable="false">
        <rect width="160" height="96" fill={tk["--bg"]} />
        <text x="8" y="16" fill={tk["--fg"]} fontFamily={heading} fontWeight={look.headingWeight} fontSize="9">
          {name}
        </text>
        <rect x="124" y="10" width="12" height="3" fill={tk["--fg"]} opacity="0.45" />
        <rect x="140" y="10" width="12" height="3" fill={tk["--fg"]} opacity="0.45" />
        {skin === "letterpress" ? (
          <>
            <rect x="8" y="21" width="144" height="1" fill={tk["--fg"]} />
            <rect x="8" y="24" width="144" height="1" fill={tk["--fg"]} />
          </>
        ) : skin === "editorial" ? (
          <rect x="8" y="22" width="144" height="1" fill={line} />
        ) : null}
        {skin === "editorial" ? (
          <text x="8" y="46" fill={tk["--accent"]} fontFamily={heading} fontWeight={look.headingWeight} fontSize="14">
            {t("skin.sample")}
          </text>
        ) : (
          <>
            {loud && <rect x="10" y="32" width="144" height="26" rx={radius} fill={tk["--fg"]} />}
            <rect x="8" y="30" width="144" height="26" rx={radius} fill={tk["--accent"]} stroke={loud ? tk["--fg"] : "none"} strokeWidth={loud ? 1.5 : 0} />
            <text x="15" y="47" fill={tk["--accent-fg"]} fontFamily={heading} fontWeight={look.headingWeight} fontSize="10">
              {t("skin.sample")}
            </text>
          </>
        )}
        {card(8, tk["--surface"]!)}
        {card(58, tk["--surface"]!)}
        {card(108, tk["--accent-2"]!)}
        {skin === "letterpress" && CMYK.map((ink, i) => <rect key={ink} x={10 + i * 10} y={83} width={10} height={3} fill={ink} />)}
      </svg>
      <span className="wk-skin-thumb-head">
        <input type="radio" name="wk-skin-pick" className="wk-skin-radio" checked={checked} onChange={onPick} />
        <span className="wk-skin-thumb-name">{t(NAME[skin])}</span>
        {live && <span className="wk-chip-pos">{t("skin.live")}</span>}
      </span>
      <span className="wk-skin-thumb-note">{t(NOTE[skin])}</span>
    </label>
  );
}

/** The colour as shown, with the words drawn on it: SVG paint, never a style. */
function Swatch({ fill, words }: { fill: string | null; words: string }) {
  return (
    <svg className="wk-skin-swatch" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="0.5" y="0.5" width="23" height="23" rx="5.5" fill={fill ?? "none"} className="wk-skin-swatch-box" />
      {fill !== null && (
        <text x="12" y="15.5" textAnchor="middle" fill={words} fontSize="9.5" fontWeight="800">
          Aa
        </text>
      )}
    </svg>
  );
}

const Code = ({ children }: { children: ReactNode }) => <span className="wk-mono wk-skin-code">{children}</span>;

/** A sentence with one value set in it, by the `{name}` blank: the value drawn as a node. */
function withValue(sentence: string, blank: string, value: ReactNode): ReactNode {
  const at = sentence.indexOf(`{${blank}}`);
  if (at === -1) return sentence;
  return (
    <>
      {sentence.slice(0, at)}
      {value}
      {sentence.slice(at + blank.length + 2)}
    </>
  );
}

/** One colour in one theme: its field, its swatch with words on it, and what the shop does with it. */
function ColourField({ colour, theme, value, held, skin, onChange }: { colour: Colour; theme: Theme; value: string; held: HeldTheme; skin: SkinId; onChange: (v: string) => void }) {
  const t = useT();
  const id = `wk-skin-c-${colour}-${theme}`;
  const typed = value.trim();
  const hex = hexOf(typed);
  const invalid = typed !== "" && hex === null;
  const [token, on] = COLOUR_TOKEN[colour];
  const tokens = held.tokens[theme] as Record<string, string>;
  const shown = tokens[token] ?? LOOKS[skin].tokens[theme][token] ?? "#000000";
  const own = (colour === "accent" ? LOOKS[skin].accent[theme] : LOOKS[skin].tokens[theme][token]) ?? shown;
  const msg: { tone: "danger" | "warn" | "plain"; body: ReactNode } | null = invalid
    ? { tone: "danger", body: t("skin.colour.invalid") }
    : hex !== null && shown !== hex
      ? { tone: "warn", body: withValue(t("skin.colour.shownAs"), "hex", <Code>{shown}</Code>) }
      : typed === "" && theme === "dark"
        ? { tone: "plain", body: withValue(t("skin.colour.darkUses"), "hex", <Code>{shown}</Code>) }
        : null;
  const Icon = msg?.tone === "danger" ? CircleAlert : msg?.tone === "warn" ? Contrast : Info;
  return (
    <div className="wk-field wk-skin-cfield">
      <label className="wk-field-label" htmlFor={id}>
        {t(theme === "light" ? "skin.colour.light" : "skin.colour.dark")}
      </label>
      <span className="wk-skin-cbox" data-invalid={invalid || undefined}>
        <Swatch fill={invalid ? null : shown} words={tokens[on] ?? "#000000"} />
        <input id={id} className="wk-skin-hex wk-mono" dir="ltr" value={value} maxLength={9} spellCheck={false} autoComplete="off" placeholder={t("skin.colour.placeholder", { hex: own })} aria-invalid={invalid} aria-describedby={msg === null ? undefined : `${id}-msg`} onChange={(e) => onChange(e.target.value)} />
      </span>
      {msg !== null && (
        <span id={`${id}-msg`} className={`wk-skin-cmsg wk-skin-cmsg--${msg.tone}`}>
          <Icon size={13} aria-hidden="true" />
          <span>{msg.body}</span>
        </span>
      )}
    </div>
  );
}

/** A face's sample line, in the face itself: SVG paint, so no style is written. */
function FaceSample({ stack, words, heading }: { stack: string; words: string; heading: boolean }) {
  const { dir } = useI18n();
  return (
    <svg className={`wk-skin-sample${heading ? " wk-skin-sample--heading" : ""}`} viewBox="0 0 340 30" aria-hidden="true" focusable="false" direction={dir}>
      <text x={dir === "rtl" ? 340 : 0} y="21" textAnchor="start" fontFamily={stack} fontSize={heading ? 19 : 15} fontWeight={heading ? 700 : 400} className="wk-skin-sample-text">
        {words}
      </text>
    </svg>
  );
}

/** A switch, as the works' screens draw one: a button with `role="switch"`, named by the words beside it. */
function Switch({ on, labelledBy, disabled = false, onChange }: { on: boolean; labelledBy: string; disabled?: boolean; onChange: (on: boolean) => void }) {
  return <button type="button" role="switch" className="wk-skin-switch" aria-checked={on} aria-labelledby={labelledBy} disabled={disabled} onClick={() => onChange(!on)} />;
}

/** Up and down for one row of an ordered list, from the keyboard too: the focus follows the row. */
function MoveButtons({ name, first, last, onMove, idBase }: { name: string; first: boolean; last: boolean; onMove: (by: -1 | 1) => void; idBase: string }) {
  const t = useT();
  return (
    <>
      <button type="button" id={`${idBase}-up`} className="wk-btn wk-btn--small wk-skin-icon" disabled={first} aria-label={t("skin.moveUp", { name })} onClick={() => onMove(-1)}>
        <ArrowUp size={14} aria-hidden="true" />
      </button>
      <button type="button" id={`${idBase}-down`} className="wk-btn wk-btn--small wk-skin-icon" disabled={last} aria-label={t("skin.moveDown", { name })} onClick={() => onMove(1)}>
        <ArrowDown size={14} aria-hidden="true" />
      </button>
    </>
  );
}

function moved<T>(list: readonly T[], i: number, by: -1 | 1): T[] {
  const j = i + by;
  if (j < 0 || j >= list.length) return [...list];
  const out = [...list];
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
}

/** After a move, the focus follows the pressed button to the row's new place (or its other button at an end). */
function useFocusAfterMove(): (id: string, fallback: string) => void {
  const pending = useRef<[string, string] | null>(null);
  useEffect(() => {
    if (pending.current === null) return;
    const [id, fallback] = pending.current;
    pending.current = null;
    const el = document.getElementById(id) as HTMLButtonElement | null;
    (el !== null && !el.disabled ? el : document.getElementById(fallback))?.focus();
  });
  return (id, fallback) => {
    pending.current = [id, fallback];
  };
}

export function SkinScreen() {
  const t = useT();
  const data = useData();
  const settings = data.settings;
  return (
    <section className="wk-screen wk-skin" aria-labelledby="wk-skin-title">
      <div className="wk-head wk-head--tight">
        <div>
          <h1 className="wk-h1" id="wk-skin-title">
            {t("skin.title")}
          </h1>
          <p className="wk-lede">{t("skin.lead")}</p>
        </div>
      </div>
      {settings === null ? <p className="wk-muted">{t("skin.update")}</p> : <SkinPane settings={settings} />}
    </section>
  );
}

function SkinPane({ settings }: { settings: Readonly<Record<string, unknown>> }) {
  const t = useT();
  const faceName = useFaceName();
  const { door, skinsHref } = useEnv();
  const { busy, run } = useRun();
  const focusAfter = useFocusAfterMove();
  const columns = useMemo(() => takes(settings), [settings]);
  const saved = useMemo(() => draftOf(settings), [settings]);
  const savedKey = JSON.stringify(saved);
  const [state, setState] = useState<{ base: SkinDraft; draft: SkinDraft }>({ base: saved, draft: saved });
  // A fresh read: the draft follows it while nothing is unsaved, and keeps the owner's changes otherwise.
  useEffect(() => {
    setState((prev) => (changedParts(prev.draft, prev.base).length === 0 ? { base: saved, draft: saved } : { base: saved, draft: prev.draft }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedKey]);
  const { draft, base } = state;
  const live = useRef({ draft, base });
  live.current = { draft, base };

  const [pkg, setPkg] = useState<WornPackage | null>(null);
  const [mayOpenSkins, setMayOpenSkins] = useState(false);
  useEffect(() => {
    let on = true;
    void door.skinPackage?.().then((worn) => on && setPkg(worn));
    void door.mayOpenStudioSkins?.().then((may) => on && setMayOpenSkins(may));
    return () => {
      on = false;
    };
  }, [door]);

  const makeLive = async (): Promise<boolean> => {
    const { draft: d, base: b } = live.current;
    if (hasProblems(problemsOf(d))) return false;
    const values = saveOf(d, b, columns);
    if (Object.keys(values).length === 0) return true;
    return run(async (dd, fresh) => {
      if (fresh.settings === null) return null;
      await dd.updateSettings(fresh.settings, values);
      return t("skin.saved");
    });
  };
  const makeLiveRef = useRef(makeLive);
  makeLiveRef.current = makeLive;

  // ── Preview: a tab of the shop this pane opened, answered through the kit's handshake ──
  const shopAt = door.customerAddress?.() ?? null;
  const host = useRef<PreviewHost | null>(null);
  const [nonce, setNonce] = useState<string | null>(null);
  useEffect(() => {
    if (shopAt === null) return undefined;
    const shopOrigin = new URL(shopAt, window.location.href).origin;
    const made = createPreviewHost(PREVIEW_SHAPE, { shopOrigin, values: () => previewOf(live.current.draft, columns), makeLive: () => makeLiveRef.current() });
    host.current = made;
    setNonce(made.issue());
    return () => {
      made.stop();
      host.current = null;
    };
  }, [shopAt, columns]);
  // An open preview follows the owner's changes.
  useEffect(() => host.current?.push(), [draft]);

  if (!columns.has("skin")) return <p className="wk-muted">{t("skin.update")}</p>;

  const set = (patch: Partial<SkinDraft>) => setState((prev) => ({ ...prev, draft: { ...prev.draft, ...patch } }));
  const changed = changedParts(draft, base);
  const problems = problemsOf(draft);
  const cantSave = hasProblems(problems);
  const held = holdTheme(LOOKS[draft.skin], ownerOf(draft));
  const worksName = text(settings["works_name"]) ?? t("skin.name.press");
  const has = (column: string) => columns.has(column);

  const bad = [
    ...problems.colours.map((p) => t("skin.problem.colour", { name: t(COLOUR_NAME[p.colour]), theme: t(p.theme === "light" ? "skin.theme.light" : "skin.theme.dark") })),
    ...(problems.annAddress ? [t("skin.ann.addressLabel")] : []),
    ...(problems.annLabel ? [t("skin.ann.label")] : []),
    ...(problems.links.length > 0 ? [t("skin.footer.links")] : []),
  ];
  const barLine = cantSave ? t("skin.bar.problems", { what: bad.join(", ") }) : changed.length > 0 ? t("skin.bar.changes", { what: changed.map((part) => t(PART_NAME[part])).join(", ") }) : t("skin.bar.live");
  const BarIcon = cantSave ? CircleAlert : changed.length > 0 ? Pencil : CircleCheck;
  const faceOptions = (use: "heading" | "text") => LOOKS[draft.skin].faces[use];
  const sampleStack = (use: "heading" | "text") => FACE_CATALOGUE[(use === "heading" ? held.faces.heading : held.faces.text) ?? faceOptions(use)[0]!]!.stack;

  return (
    <div className="wk-skin-body">
      <div className="wk-skin-bar" data-tone={cantSave ? "danger" : changed.length > 0 ? "accent" : "pos"}>
        <p className="wk-skin-bar-line" id="wk-skin-bar-line" role="status">
          <BarIcon size={16} aria-hidden="true" />
          <span>{barLine}</span>
        </p>
        {door.previewHere !== undefined ? (
          <button type="button" className="wk-btn" onClick={() => door.previewHere?.(previewOf(draft, columns), () => makeLiveRef.current())}>
            <ExternalLink size={14} aria-hidden="true" />
            {t("skin.preview")}
          </button>
        ) : shopAt !== null && nonce !== null ? (
          // A link, not `noopener`: the tab asks this window, its opener, for the values; the number is spent once.
          <a
            className="wk-btn"
            href={`${shopAt}#look-preview=${nonce}`}
            target="_blank"
            rel="opener"
            onClick={() => {
              // A fresh number for the next tab, once this one is on its way.
              setTimeout(() => setNonce(host.current?.issue() ?? null), 0);
            }}
          >
            <ExternalLink size={14} aria-hidden="true" />
            {t("skin.preview")}
          </a>
        ) : null}
        <button type="button" className="wk-btn wk-btn--primary" disabled={busy || changed.length === 0 || cantSave} aria-describedby="wk-skin-bar-line" onClick={() => void makeLive()}>
          {t("skin.makeLive")}
        </button>
      </div>

      {/* ── the skin ── */}
      <div className="wk-panel wk-skin-sec" role="group" aria-labelledby="wk-skin-pick-h">
        <div>
          <h2 className="wk-skin-h2" id="wk-skin-pick-h">
            {t("skin.pick.title")}
          </h2>
          <p className="wk-field-hint">{t("skin.pick.help")}</p>
        </div>
        <div role="radiogroup" aria-labelledby="wk-skin-pick-h" className="wk-skin-thumbs">
          {SKIN_IDS.map((skin) => (
            <Thumb key={skin} skin={skin} draft={draft} name={worksName} live={base.skin === skin} onPick={() => setState((prev) => ({ ...prev, draft: withSkin(prev.draft, skin) }))} />
          ))}
        </div>
        {pkg !== null && (
          <div className="wk-skin-note" data-set={pkg.server ? "server" : "shop"}>
            <Package size={16} aria-hidden="true" />
            <p>{t(pkg.server ? "skin.package.server" : "skin.package", { name: pkg.name, skin: t(NAME[draft.skin]) })}</p>
            {mayOpenSkins && (
              <a className="wk-btn wk-btn--link" href={skinsHref} target="_blank" rel="noopener">
                <ExternalLink size={14} aria-hidden="true" />
                {t("skin.package.open")}
              </a>
            )}
          </div>
        )}
      </div>

      {/* ── the colours ── */}
      {COLOURS.some((c) => has(COLOUR_COLUMNS[c].light)) && (
        <div className="wk-panel wk-skin-sec" role="group" aria-labelledby="wk-skin-col-h">
          <div>
            <h2 className="wk-skin-h2" id="wk-skin-col-h">
              {t("skin.colour.title")}
            </h2>
            <p className="wk-field-hint">{t("skin.colour.help")}</p>
          </div>
          {COLOURS.filter((c) => has(COLOUR_COLUMNS[c].light)).map((colour) => (
            <div key={colour} className="wk-skin-crow" role="group" aria-labelledby={`wk-skin-c-${colour}`}>
              <div>
                <div className="wk-skin-cname" id={`wk-skin-c-${colour}`}>
                  {t(COLOUR_NAME[colour])}
                </div>
                <div className="wk-field-hint">{t(COLOUR_HELP[colour])}</div>
              </div>
              {(["light", "dark"] as const)
                .filter((theme) => has(COLOUR_COLUMNS[colour][theme]))
                .map((theme) => (
                  <ColourField key={theme} colour={colour} theme={theme} value={draft.colours[colour][theme]} held={held} skin={draft.skin} onChange={(v) => set({ colours: { ...draft.colours, [colour]: { ...draft.colours[colour], [theme]: v } } })} />
                ))}
            </div>
          ))}
        </div>
      )}

      {/* ── the faces and the corners ── */}
      {(has("heading_face") || has("shape")) && (
        <div className="wk-panel wk-skin-sec" role="group" aria-labelledby="wk-skin-type-h">
          <h2 className="wk-skin-h2" id="wk-skin-type-h">
            {t("skin.type.title")}
          </h2>
          {has("heading_face") && has("text_face") && (
            <div className="wk-skin-grid">
              {(["heading", "text"] as const).map((use) => (
                <div key={use} className="wk-field">
                  <label className="wk-field-label" htmlFor={`wk-skin-face-${use}`}>
                    {t(use === "heading" ? "skin.type.heading" : "skin.type.text")}
                  </label>
                  <select id={`wk-skin-face-${use}`} className="wk-input" value={use === "heading" ? draft.headingFace : draft.textFace} onChange={(e) => set(use === "heading" ? { headingFace: e.target.value } : { textFace: e.target.value })}>
                    <option value="">{t("skin.type.own", { face: faceName(faceOptions(use)[0]!) })}</option>
                    {faceOptions(use)
                      .slice(1)
                      .map((face) => (
                        <option key={face} value={face}>
                          {faceName(face)}
                        </option>
                      ))}
                  </select>
                  <FaceSample stack={sampleStack(use)} heading={use === "heading"} words={t(use === "heading" ? "skin.type.sampleHeading" : "skin.type.sampleText")} />
                </div>
              ))}
            </div>
          )}
          {has("shape") && (
            <fieldset className="wk-skin-corners">
              <legend className="wk-field-label">{t("skin.shape.title")}</legend>
              <div className="wk-skin-corner-list">
                {(["", ...SHAPES] as const).map((shape) => (
                  <label key={shape || "own"} className="wk-skin-corner" data-checked={draft.shape === shape || undefined}>
                    <input type="radio" name="wk-skin-shape" className="wk-skin-radio" checked={draft.shape === shape} onChange={() => set({ shape })} />
                    <svg className="wk-skin-corner-mark" viewBox="0 0 28 20" aria-hidden="true" focusable="false">
                      <rect x="1" y="1" width="26" height="18" rx={Math.min(9, (shape === "" ? ownRadius(draft.skin) : RADIUS[shape]) * 0.8)} />
                    </svg>
                    {shape === "" ? t("skin.shape.own") : t(SHAPE_NAME[shape])}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </div>
      )}

      {/* ── the home page ── */}
      {(has("home_page") || has("home_sections")) && (
        <div className="wk-panel wk-skin-sec" role="group" aria-labelledby="wk-skin-sec-h">
          <div className="wk-skin-switch-row">
            <span>
              <strong className="wk-skin-h2" id="wk-skin-sec-h">
                {t("skin.home.title")}
              </strong>
              <span className="wk-field-hint" id="wk-skin-home-help">
                {t(draft.homePage ? "skin.home.help" : "skin.home.off")}
              </span>
            </span>
            {has("home_page") && <Switch on={draft.homePage} labelledBy="wk-skin-sec-h" onChange={(homePage) => set({ homePage })} />}
          </div>
          {has("home_sections") && (
            <ol className="wk-skin-list" aria-labelledby="wk-skin-sec-h" aria-describedby="wk-skin-home-help">
              {draft.sections.map((row, i) => {
                const name = t(SECTION_NAME[row.section]);
                const idBase = `wk-skin-sec-${row.section}`;
                return (
                  <li key={row.section} className="wk-skin-item">
                    <span className="wk-skin-n wk-mono" aria-hidden="true">
                      {String(i + 1)}
                    </span>
                    <span id={`${idBase}-name`} className="wk-skin-item-name" data-off={!row.shown || undefined}>
                      {name}
                    </span>
                    <MoveButtons
                      name={name}
                      idBase={idBase}
                      first={i === 0}
                      last={i === draft.sections.length - 1}
                      onMove={(by) => {
                        set({ sections: moved(draft.sections, i, by) });
                        focusAfter(`${idBase}-${by < 0 ? "up" : "down"}`, `${idBase}-${by < 0 ? "down" : "up"}`);
                      }}
                    />
                    <Switch on={row.shown} labelledBy={`${idBase}-name`} onChange={(shown) => set({ sections: draft.sections.map((s, j) => (j === i ? { ...s, shown } : s)) })} />
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}

      {/* ── the announcement ── */}
      {has("announcement_text") && (
        <div className="wk-panel wk-skin-sec" role="group" aria-labelledby="wk-skin-ann-h">
          <div className="wk-skin-switch-row">
            <span>
              <strong className="wk-skin-h2" id="wk-skin-ann-h">
                {t("skin.ann.title")}
              </strong>
              <span className="wk-field-hint">{t("skin.ann.help")}</span>
            </span>
            {has("announcement_on") && <Switch on={draft.annOn} labelledBy="wk-skin-ann-h" onChange={(annOn) => set({ annOn })} />}
          </div>
          <div className="wk-field">
            <label className="wk-field-label" htmlFor="wk-skin-ann-text">
              {t("skin.ann.text")}
            </label>
            <input id="wk-skin-ann-text" className="wk-input" dir="auto" maxLength={MAX.announcementText} value={draft.annText} disabled={!draft.annOn} onChange={(e) => set({ annText: e.target.value })} />
          </div>
          {has("announcement_link") && (
            <div className="wk-skin-grid">
              <div className="wk-field">
                <label className="wk-field-label" htmlFor="wk-skin-ann-link">
                  {t("skin.ann.link")}
                </label>
                <select id="wk-skin-ann-link" className="wk-input" value={draft.annLinkKind} disabled={!draft.annOn} onChange={(e) => set({ annLinkKind: e.target.value })}>
                  <option value="">{t("skin.ann.noLink")}</option>
                  {ANNOUNCEMENT_ROUTES.map((route) => (
                    <option key={route} value={route}>
                      {t(PAGE_NAME[route])}
                    </option>
                  ))}
                  <option value="address">{t("skin.ann.address")}</option>
                </select>
              </div>
              {draft.annLinkKind === "address" && (
                <div className="wk-field">
                  <label className="wk-field-label" htmlFor="wk-skin-ann-address">
                    {t("skin.ann.addressLabel")}
                  </label>
                  <input id="wk-skin-ann-address" className={`wk-input wk-mono${problems.annAddress ? " wk-input--bad" : ""}`} dir="ltr" maxLength={MAX.announcementLink} placeholder="https://" value={draft.annAddress} disabled={!draft.annOn} aria-invalid={problems.annAddress} aria-describedby="wk-skin-ann-address-help" onChange={(e) => set({ annAddress: e.target.value })} />
                  <span id="wk-skin-ann-address-help" className={problems.annAddress ? "wk-error" : "wk-field-hint"}>
                    {t(problems.annAddress ? "skin.ann.addressBad" : "skin.ann.addressHelp")}
                  </span>
                </div>
              )}
              {draft.annLinkKind !== "" && has("announcement_link_label") && (
                <div className="wk-field">
                  <label className="wk-field-label" htmlFor="wk-skin-ann-label">
                    {t("skin.ann.label")}
                  </label>
                  <input id="wk-skin-ann-label" className={`wk-input${problems.annLabel ? " wk-input--bad" : ""}`} dir="auto" maxLength={MAX.announcementLabel} value={draft.annLabel} disabled={!draft.annOn} aria-invalid={problems.annLabel} aria-describedby={problems.annLabel ? "wk-skin-ann-label-err" : undefined} onChange={(e) => set({ annLabel: e.target.value })} />
                  {problems.annLabel && (
                    <span id="wk-skin-ann-label-err" className="wk-error">
                      {t("skin.ann.labelNeeded")}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── the footer ── */}
      {(has("footer_contact") || has("footer_links")) && (
        <div className="wk-panel wk-skin-sec" role="group" aria-labelledby="wk-skin-foot-h">
          <div>
            <h2 className="wk-skin-h2" id="wk-skin-foot-h">
              {t("skin.footer.title")}
            </h2>
            <p className="wk-field-hint">{t("skin.footer.help")}</p>
          </div>
          <div className="wk-skin-grid">
            {has("footer_contact") && (
              <div className="wk-skin-stack" role="group" aria-labelledby="wk-skin-contact-h">
                <span className="wk-field-label" id="wk-skin-contact-h">
                  {t("skin.footer.contact")}
                </span>
                {draft.contact.map((line, i) => (
                  <div key={i} className="wk-skin-rowfield">
                    <input className="wk-input" dir="auto" maxLength={MAX.contactLine} value={line} aria-label={t("skin.footer.contactLine", { n: String(i + 1) })} onChange={(e) => set({ contact: draft.contact.map((l, j) => (j === i ? e.target.value : l)) })} />
                    <button type="button" className="wk-btn wk-btn--small wk-skin-icon" aria-label={t("skin.footer.removeLine", { n: String(i + 1) })} onClick={() => set({ contact: draft.contact.filter((_, j) => j !== i) })}>
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                ))}
                {draft.contact.length < MAX.contactLines && (
                  <button type="button" className="wk-btn wk-btn--link wk-skin-add" onClick={() => set({ contact: [...draft.contact, ""] })}>
                    <Plus size={14} aria-hidden="true" />
                    {t("skin.footer.addLine")}
                  </button>
                )}
              </div>
            )}
            {has("footer_links") && (
              <div className="wk-skin-stack" role="group" aria-labelledby="wk-skin-links-h">
                <span className="wk-field-label" id="wk-skin-links-h">
                  {t("skin.footer.links")}
                </span>
                {draft.links.map((link, i) => {
                  const wrong = problems.links.includes(i);
                  return (
                    <div key={i} className="wk-skin-stack">
                      <div className="wk-skin-rowfield">
                        <select className="wk-input wk-skin-network" value={link.network} aria-label={t("skin.footer.network", { n: String(i + 1) })} onChange={(e) => set({ links: draft.links.map((l, j) => (j === i ? { ...l, network: e.target.value } : l)) })}>
                          {[...NETWORKS, ...((NETWORKS as readonly string[]).includes(link.network) ? [] : [link.network])].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                        <input
                          className={`wk-input wk-mono${wrong ? " wk-input--bad" : ""}`}
                          dir="ltr"
                          value={link.url}
                          maxLength={MAX.link}
                          placeholder="https://"
                          aria-label={t("skin.footer.address", { n: String(i + 1) })}
                          aria-invalid={wrong}
                          aria-describedby={wrong ? `wk-skin-link-${String(i)}-bad` : undefined}
                          onChange={(e) => set({ links: draft.links.map((l, j) => (j === i ? { ...l, url: e.target.value } : l)) })}
                        />
                        <button type="button" className="wk-btn wk-btn--small wk-skin-icon" aria-label={t("skin.footer.removeLink", { n: String(i + 1) })} onClick={() => set({ links: draft.links.filter((_, j) => j !== i) })}>
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                      {wrong && (
                        <span id={`wk-skin-link-${String(i)}-bad`} className="wk-error">
                          {t("skin.footer.linkBad")}
                        </span>
                      )}
                    </div>
                  );
                })}
                {draft.links.length < MAX.links && (
                  <button type="button" className="wk-btn wk-btn--link wk-skin-add" onClick={() => set({ links: [...draft.links, { network: NETWORKS[0], url: "" }] })}>
                    <Plus size={14} aria-hidden="true" />
                    {t("skin.footer.addLink")}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
