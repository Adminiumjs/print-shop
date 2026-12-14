/**
 * Plan 91: the works' reviews, as Forms & surveys keeps them, read and moved through the owner's own grant: waiting,
 * published, hidden. Publish; hide with a reason from Forms' fixed list (never about stars, and there is no "hide low
 * ratings"); a reply shown under the review as the works'.
 *
 * Above them the two switches, the works' own settings: "Ask customers for a review" (off on every install until the
 * owner turns it on: the settings row is the owner's own, so nothing seeds it) and "Show reviews on the shop". While
 * the shop shows no reviews nothing is published, and a review sent before the switch last went on
 * (`reviews_public_since`) was promised to stay with the works: it is never offered Publish (LEG-3). Under them, the
 * sentence staff read out before they tick "Told about the review e-mail" on an order made on the dashboard (LEG-6).
 *
 * Many buyers are businesses: the name a review shows is cut from the customer's "Name or business" ("Acme G."), and
 * it is shown here, before Publish, as the shop would show it.
 */
import { useRef, useState } from "react";
import { Eye, EyeOff, Info, Mail, MessageSquare, Star, TriangleAlert } from "lucide-react";

// The switch is the works' own (the Skin pane's).
import "./skin.css";

import { useData, useEnv, useRun } from "../env.tsx";
import { refOf } from "../facts.ts";
import { useFmt } from "../format.ts";
import { go } from "../store.ts";
import { num, text, type Row } from "../wire.ts";
import type { Person, WorksData, WorksDoor } from "../door.ts";
import { useT, type MessageKey } from "../../i18n/index.tsx";

/** Forms & surveys' reasons to hide a review: its fixed list (1.0.34 adds the author's own ask). */
export const HIDE_REASONS: Record<string, MessageKey> = {
  abusive: "works.rv.reason.abusive",
  "names-someone": "works.rv.reason.namesSomeone",
  "not-about-us": "works.rv.reason.notAboutUs",
  "looks-fake": "works.rv.reason.looksFake",
  "author-asked": "works.rv.reason.authorAsked",
};

type Tab = "waiting" | "published" | "hidden";
const TABS: { key: Tab; label: MessageKey }[] = [
  { key: "waiting", label: "works.rv.waiting" },
  { key: "published", label: "works.rv.published" },
  { key: "hidden", label: "works.rv.hidden" },
];

const same = (a: unknown, b: unknown) => a !== null && a !== undefined && String(a) === String(b);
export const reviewState = (review: Row): string => text(review["state"]) ?? "waiting";

/** Whether the Reviews screen shows: Forms keeps the works' reviews, and this person reads them and may write the settings. */
export function reviewsShown(door: WorksDoor, data: WorksData | null, who: Person = door.who()): boolean {
  return data !== null && data.reviews !== undefined && door.saveReview !== undefined && who.can("settings", "update");
}

/**
 * Whether a review may be published: the shop shows reviews, and it was sent after they last went on (an empty
 * stamp: on since the install). The safe side: a review from an earlier "on" spell loses Publish too.
 */
export function mayPublish(settings: Row | null, review: Row): boolean {
  if (settings === null || settings["reviews_public"] === false) return false;
  const since = text(settings["reviews_public_since"]);
  if (since === null) return true;
  const at = text(review["submitted_at"]);
  return at !== null && Date.parse(at) >= Date.parse(since);
}

/** The job a review came from: the job it is about (`subject_key`). */
export function jobOfReview(data: WorksData, review: Row): Row | undefined {
  return data.jobs.find((j) => same(j.id, review["subject_key"]));
}

function Switch({ id, on, label, hint, busy, set }: { id: string; on: boolean; label: string; hint: string; busy: boolean; set: (on: boolean) => void }) {
  return (
    <div className="wk-skin-switch-row wk-rv-switch">
      <span>
        <strong id={`${id}-h`}>{label}</strong>
        <span className="wk-muted" id={`${id}-help`}>
          {hint}
        </span>
      </span>
      <button type="button" role="switch" aria-checked={on} aria-labelledby={`${id}-h`} aria-describedby={`${id}-help`} className="wk-skin-switch" disabled={busy} onClick={() => set(!on)} />
    </div>
  );
}

/** The two switches, the Q9 warning while reviews are hidden, and the read-out for an order made on the dashboard. */
function SettingsCard({ settings }: { settings: Row }) {
  const t = useT();
  const { busy, run } = useRun();
  const on = settings["reviews_on"] === true;
  const shown = settings["reviews_public"] !== false;
  const save = (values: Record<string, unknown>) =>
    void run(async (door) => {
      await door.updateSettings(settings, values);
      return t("works.rv.toastSaved");
    });
  return (
    <section className="wk-panel wk-rv-settings" aria-labelledby="wk-rv-settings-h" id="wk-rv-settings">
      <h2 id="wk-rv-settings-h" className="wk-panel-head wk-panel-head--plain">
        {t("works.rv.settings")}
      </h2>
      <Switch id="wk-rv-on" on={on} label={t("works.rv.set.reviewsOn")} hint={t("works.rv.set.reviewsOnHint")} busy={busy} set={(v) => save({ reviews_on: v })} />
      <Switch id="wk-rv-public" on={shown} label={t("works.rv.set.reviewsPublic")} hint={t("works.rv.set.reviewsPublicHint")} busy={busy} set={(v) => save({ reviews_public: v })} />
      {!shown && (
        <p className="wk-note wk-rv-note" role="note">
          <TriangleAlert size={15} aria-hidden="true" />
          <span>{t("works.rv.set.reviewsPublicOff")}</span>
        </p>
      )}
      <div className="wk-rv-told">
        <strong>{t("works.rv.told.title")}</strong>
        <p className="wk-muted">{t("works.rv.told.lead")}</p>
        <p className="wk-muted">{t("works.rv.told.say", { email: text(settings["email"]) ?? text(settings["works_name"]) ?? "" })}</p>
      </div>
    </section>
  );
}

export function ReviewsScreen() {
  const t = useT();
  const fmt = useFmt();
  const data = useData();
  const [tab, setTab] = useState<Tab>("waiting");
  const settings = data.settings;
  const all = data.reviews ?? [];
  const list = all.filter((r) => reviewState(r) === tab);
  return (
    <section className="wk-screen wk-rv-screen" aria-labelledby="wk-rv-title">
      <div className="wk-head">
        <h1 className="wk-h1" id="wk-rv-title">
          {t("works.rv.title")}
        </h1>
      </div>
      {/* Q12: no seed turns it on, so the screen says where it is turned on, as a setup step. */}
      {settings !== null && settings["reviews_on"] !== true && (
        <p className="wk-note wk-rv-note" role="note">
          <Mail size={15} aria-hidden="true" />
          <span>
            <strong>{t("works.rv.ask.title")}</strong> {t("works.rv.ask.body")}
          </span>
        </p>
      )}
      {settings !== null && <SettingsCard settings={settings} />}
      {settings !== null && settings["reviews_public"] === false && (
        <p className="wk-note wk-rv-note" role="note">
          <Info size={15} aria-hidden="true" />
          <span>{t("works.rv.private")}</span>
        </p>
      )}
      <div className="wk-filters" role="group" aria-label={t("works.rv.title")}>
        {TABS.map((b) => (
          <button key={b.key} type="button" className="wk-filter" aria-pressed={tab === b.key} onClick={() => setTab(b.key)}>
            {t(b.label)} <span className="wk-rv-count">{fmt.number(all.filter((r) => reviewState(r) === b.key).length)}</span>
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <div className="wk-empty">
          <span className="wk-empty-body">{t("works.rv.none")}</span>
        </div>
      ) : (
        <ul className="wk-rv-list">
          {list.map((r) => (
            <li key={String(r.id)}>
              <ReviewCard review={r} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ReviewCard({ review }: { review: Row }) {
  const t = useT();
  const fmt = useFmt();
  const data = useData();
  const { busy, run } = useRun();
  const [replying, setReplying] = useState(false);
  const [hiding, setHiding] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [draft, setDraft] = useState(text(review["reply"]) ?? "");
  const [error, setError] = useState(false);
  const replyButton = useRef<HTMLButtonElement>(null);
  const stars = num(review["stars"]) ?? 0;
  const totals = (data.reviewTotals ?? []).find((row) => same(row["about_key"], review["about_key"]));
  const count = num(totals?.["count"]) ?? 0;
  const sum = num(totals?.["sum"]) ?? 0;
  const job = jobOfReview(data, review);
  const state = reviewState(review);
  const id = String(review.id);
  const at = text(review["submitted_at"]);
  const hidden = text(review["hide_reason"]);
  const publishable = mayPublish(data.settings, review);
  // Sent while the shop showed no reviews: promised to stay with the works (LEG-3).
  const keptPrivate = data.settings !== null && data.settings["reviews_public"] !== false && !publishable;
  const works = text(data.settings?.["works_name"]) ?? "";
  const closeReply = () => {
    setReplying(false);
    setError(false);
    replyButton.current?.focus();
  };
  return (
    <article className="wk-panel wk-rv-card" aria-labelledby={`wk-rv-${id}-h`}>
      <div className="wk-rv-card-top">
        <div>
          <h2 className="wk-rv-card-name" id={`wk-rv-${id}-h`}>
            {text(review["about_name"])}
            {text(review["about_detail"]) !== null && <span className="wk-muted"> · {text(review["about_detail"])}</span>}
          </h2>
          <div className="wk-muted">{count === 0 ? t("works.rv.noAverage") : t("works.rv.average", { avg: fmt.number(Math.round((sum / count) * 10) / 10, 1) }, count)}</div>
        </div>
        <span className="wk-rv-stars" role="img" aria-label={t("works.rv.starsAria", undefined, stars)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Star key={n} size={16} aria-hidden="true" className={n <= stars ? "wk-rv-star--on" : "wk-rv-star--off"} />
          ))}
        </span>
      </div>
      {text(review["title"]) !== null && (
        <p className="wk-rv-card-title" dir="auto">
          {text(review["title"])}
        </p>
      )}
      {text(review["body"]) !== null && (
        <p className="wk-rv-card-body" dir="auto">
          {text(review["body"])}
        </p>
      )}
      <div className="wk-muted">
        {/* The name the shop shows, as Forms cut it from the customer's "Name or business": read it before publishing. */}
        <span dir="auto">{text(review["shown_name"])}</span>
        {at !== null && <> · {fmt.moment(at)}</>}
        {job !== undefined && (
          <>
            {" · "}
            {t("works.rv.fromJob")}{" "}
            <button type="button" className="wk-btn wk-btn--link" onClick={() => go("ticket", { jobId: job.id as never })}>
              {refOf(data, job)}
            </button>
          </>
        )}
      </div>
      {state === "hidden" && hidden !== null && (
        <p className="wk-note wk-rv-note">
          <EyeOff size={15} aria-hidden="true" />
          <span>{t("works.rv.hiddenWhy", { reason: t(HIDE_REASONS[hidden] ?? "works.rv.reason.abusive") })}</span>
        </p>
      )}
      {keptPrivate && state !== "published" && (
        <p className="wk-note wk-rv-note">
          <Info size={15} aria-hidden="true" />
          <span>{t("works.rv.takenPrivate")}</span>
        </p>
      )}
      {text(review["reply"]) !== null && !replying && (
        <div className="wk-rv-reply">
          <strong className="wk-muted">{t("works.rv.replyFrom", { works })}</strong>
          <p dir="auto">{text(review["reply"])}</p>
        </div>
      )}
      {replying && (
        <div className="wk-field" onKeyDown={(e) => e.key === "Escape" && closeReply()}>
          <label htmlFor={`wk-rv-${id}-reply`}>{t("works.rv.yourReply")}</label>
          <textarea
            id={`wk-rv-${id}-reply`}
            className="wk-input"
            rows={3}
            autoFocus
            value={draft}
            aria-invalid={error}
            aria-describedby={error ? `wk-rv-${id}-err` : undefined}
            onChange={(e) => setDraft(e.target.value)}
          />
          {error && (
            <span className="wk-error" id={`wk-rv-${id}-err`}>
              {t("works.rv.errReply")}
            </span>
          )}
          <div className="wk-rv-moves">
            <button
              type="button"
              className="wk-btn wk-btn--primary wk-btn--small"
              disabled={busy}
              onClick={() => {
                if (draft.trim() === "") {
                  setError(true);
                  return;
                }
                void run(async (door) => {
                  await door.saveReview!(review, { reply: draft.trim() });
                  closeReply();
                  return t("works.rv.toastReplied");
                });
              }}
            >
              {t("works.rv.postReply")}
            </button>
            <button type="button" className="wk-btn wk-btn--small" onClick={closeReply}>
              {t("works.rv.cancel")}
            </button>
          </div>
        </div>
      )}
      {hiding && (
        <fieldset className="wk-rv-hide">
          <legend>{t("works.rv.hideWhy")}</legend>
          {Object.entries(HIDE_REASONS).map(([key, word]) => (
            <label key={key} className="wk-rv-hide-reason">
              <input type="radio" name={`wk-rv-${id}-why`} value={key} checked={reason === key} onChange={() => setReason(key)} />
              {t(word)}
            </label>
          ))}
          <p className="wk-muted">{t("works.rv.hideNote")}</p>
          <div className="wk-rv-moves">
            <button
              type="button"
              className="wk-btn wk-btn--primary wk-btn--small"
              disabled={busy || reason === null}
              onClick={() =>
                void run(async (door) => {
                  await door.saveReview!(review, { state: "hidden", hide_reason: reason! });
                  setHiding(false);
                  return t("works.rv.toastHidden");
                })
              }
            >
              {t("works.rv.hideConfirm")}
            </button>
            <button type="button" className="wk-btn wk-btn--small" onClick={() => setHiding(false)}>
              {t("works.rv.cancel")}
            </button>
          </div>
        </fieldset>
      )}
      <div className="wk-rv-moves">
        {state !== "published" && publishable && (
          <button type="button" className="wk-btn wk-btn--primary wk-btn--small" disabled={busy} onClick={() => void run(async (door) => (await door.saveReview!(review, { state: "published" }), t("works.rv.toastPublished")))}>
            <Eye size={15} aria-hidden="true" />
            {state === "hidden" ? t("works.rv.showAgain") : t("works.rv.publish")}
          </button>
        )}
        {state !== "hidden" && !hiding && (
          <button type="button" className="wk-btn wk-btn--small" disabled={busy} onClick={() => setHiding(true)}>
            <EyeOff size={15} aria-hidden="true" />
            {t("works.rv.hide")}
          </button>
        )}
        {!replying && (
          <button ref={replyButton} type="button" className="wk-btn wk-btn--small" onClick={() => setReplying(true)}>
            <MessageSquare size={15} aria-hidden="true" />
            {t("works.rv.reply")}
          </button>
        )}
      </div>
    </article>
  );
}

/** Whether the works' Reviews row shows in the sidebar: the screen does, for this person. */
export function useReviewsShown(): boolean {
  const { door } = useEnv();
  const data = useData();
  return reviewsShown(door, data);
}
