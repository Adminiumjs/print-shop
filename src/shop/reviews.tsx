/**
 * The shop's side of the reviews module (plan 91): its words, a product's block, the full reviews page (`/reviews`)
 * and the review mail's page (`/review#<token>`).
 *
 * The module is the same in every app (`../reviews-module/`); what is the works' is here: the words (written out key
 * by key, so the word files know where each is shown), which products the page's filter offers, and the works' switch:
 * `reviews_public` off, no review shows anywhere on the shop, and the review page promises the review stays with the
 * works. A review is about a product (`products`), never about one order's job: every order of business cards reviews
 * the same business cards. Many buyers are businesses: the name a review shows is cut from the customer's "Name or
 * business" ("Acme G."), and the works reads it before publishing.
 */
import { useCallback, useEffect, useMemo, useState } from "react";

import { useI18n, type MessageKey } from "../i18n/index.tsx";
import { promiseOf, ReviewForm, reviewLinkFromHash, ReviewsBlock, ReviewsPage, type RvKey, type RvSent, type RvSource, type RvThing, type RvWords } from "../reviews-module/index.ts";
import "../reviews-module/reviews.css";
import { isShopError, type Id } from "./port.ts";
import { hrefOf } from "./route.ts";
import { Missing } from "./screens/Missing.tsx";
import { goView, useShop } from "./store.ts";

/** Each of the module's words, by the shop's key for it. */
export const RV_WORDS: Record<RvKey, MessageKey> = {
  "block.title": "shop.rv.block.title",
  "block.count": "shop.rv.block.count",
  "block.seeAll": "shop.rv.block.seeAll",
  "stars.label": "shop.rv.stars.label",
  "stars.count": "shop.rv.stars.count",
  "page.title": "shop.rv.page.title",
  "page.stars": "shop.rv.page.stars",
  "page.allStars": "shop.rv.page.allStars",
  "page.thing": "shop.rv.page.thing",
  "page.allThings": "shop.rv.page.allThings",
  "page.noMatch": "shop.rv.page.noMatch",
  "page.newer": "shop.rv.page.newer",
  "page.older": "shop.rv.page.older",
  "page.pages": "shop.rv.page.pages",
  "page.pageN": "shop.rv.page.pageN",
  "page.shown": "shop.rv.page.shown",
  "page.takenDown": "shop.rv.page.takenDown",
  "card.reply": "shop.rv.card.reply",
  "form.title": "shop.rv.form.title",
  "form.rating": "shop.rv.form.rating",
  "form.star": "shop.rv.form.star",
  "form.errStars": "shop.rv.form.errStars",
  "form.titleLabel": "shop.rv.form.titleLabel",
  "form.body": "shop.rv.form.body",
  "form.errAddress": "shop.rv.form.errAddress",
  "form.sentAs": "shop.rv.form.sentAs",
  "form.promisePrivate": "shop.rv.form.promisePrivate",
  "form.promiseChecked": "shop.rv.form.promiseChecked",
  "form.promiseNow": "shop.rv.form.promiseNow",
  "form.mayShow": "shop.rv.form.mayShow",
  "form.notTicked": "shop.rv.form.notTicked",
  "form.nameLegend": "shop.rv.form.nameLegend",
  "form.send": "shop.rv.form.send",
  "form.failed": "shop.rv.form.failed",
  "form.takeDown": "shop.rv.form.takeDown",
  "thanks.title": "shop.rv.thanks.title",
  "thanks.published": "shop.rv.thanks.published",
  "thanks.waiting": "shop.rv.thanks.waiting",
  "thanks.elsewhere": "shop.rv.thanks.elsewhere",
  "thanks.back": "shop.rv.thanks.back",
  "already.title": "shop.rv.already.title",
  "expired.title": "shop.rv.expired.title",
  loading: "shop.rv.loading",
};

/** The module's words in the shop's own. (The module sets a name, an address and the works' name apart from the sentence itself.) */
function useRvWords(): RvWords {
  const { t } = useI18n();
  return useCallback<RvWords>((key, vars, count) => t(RV_WORDS[key], vars as Record<string, string | number> | undefined, count), [t]);
}

/** A link inside the shop: its router takes the click (the block's "See all" opens the page on its product). */
function useGo(): (href: string) => void {
  return useCallback((href: string) => {
    const url = new URL(href, window.location.href);
    if (url.pathname.endsWith("/reviews")) goView("reviews", url.searchParams.get("about"));
    else goView("home");
  }, []);
}

/** The works' reviews through the shop's door; null where the door has none (the demo without them). */
function useSource(): RvSource | null {
  const port = useShop((s) => s.port);
  return useMemo(() => port?.reviews?.()?.source() ?? null, [port]);
}

/** Whether the shop shows the works' reviews: its switch, on a row that has it. */
export const useReviewsShown = (): boolean => useShop((s) => s.catalogue?.works.reviewsPublic ?? true);

/** A product's reviews on its page (`#reviews`): nothing until it has a published one, nothing while reviews are hidden. */
export function ProductReviews({ productId }: { productId: Id }) {
  const { t, locale } = useI18n();
  const words = useRvWords();
  const shown = useReviewsShown();
  const business = useShop((s) => s.catalogue?.works.name ?? "");
  const source = useSource();
  const goTo = useGo();
  if (!shown || source === null) return null;
  // The block's own anchor is `#reviews`.
  return (
    <ReviewsBlock
      source={source}
      about={String(productId)}
      words={words}
      locale={locale}
      howChecked={t("shop.product.reviewsNote")}
      fallbackName={t("shop.product.aCustomer")}
      business={business}
      allHref={hrefOf({ view: "reviews", code: String(productId) })}
      go={goTo}
    />
  );
}

/** `/reviews`: every published review, the filter offering the products the works sells now. */
export function ReviewsScreen() {
  const { t, locale } = useI18n();
  const words = useRvWords();
  const shown = useReviewsShown();
  const business = useShop((s) => s.catalogue?.works.name ?? "");
  const about = useShop((s) => s.productCode);
  const products = useShop((s) => s.catalogue?.products);
  const source = useSource();
  // The catalogue is already read: its products by name, for the filter.
  const things = useMemo<RvThing[]>(
    () => [...(products ?? [])].sort((a, b) => a.name.localeCompare(b.name, locale)).map((p) => ({ key: String(p.id), name: p.name })),
    [products, locale],
  );
  // Whether the works has any published review: none yet, and the page says so under its heading.
  const [any, setAny] = useState<boolean | null>(null);
  useEffect(() => {
    if (source === null) return;
    let on = true;
    source
      .totals(null)
      .then((totals) => on && setAny(totals !== null && totals.count > 0))
      .catch(() => on && setAny(false));
    return () => {
      on = false;
    };
  }, [source]);
  // Reviews hidden, or no Forms: the address leads nowhere.
  if (!shown || source === null) return <Missing />;
  if (any === false) {
    return (
      <section className="mp-screen mp-reviews-page" aria-labelledby="mp-reviews-none">
        <h1 id="mp-reviews-none" className="mp-h1">
          {words("page.title")}
        </h1>
        <p className="mp-small">{t("shop.reviews.none")}</p>
      </section>
    );
  }
  return (
    <section className="mp-screen mp-reviews-page">
      <ReviewsPage source={source} words={words} locale={locale} things={things} howChecked={t("shop.product.reviewsNote")} fallbackName={t("shop.product.aCustomer")} business={business} about={about} />
    </section>
  );
}

/**
 * `/review#<token>&star=4`: the review mail's link. Nothing is saved until the review is sent (mail scanners follow
 * links). The module draws the page's own `<main id="main">`, so the shop draws this screen without its own.
 */
export function ReviewLinkScreen() {
  const { t, locale } = useI18n();
  const words = useRvWords();
  const shown = useReviewsShown();
  const works = useShop((s) => s.catalogue?.works ?? null);
  const port = useShop((s) => s.port);
  const { token, star } = useMemo(() => reviewLinkFromHash(typeof window === "undefined" ? "" : window.location.hash), []);
  const load = useCallback(async () => {
    const reviews = port?.reviews?.() ?? null;
    return token === null || reviews === null ? null : reviews.readLink(token);
  }, [port, token]);
  const send = useCallback(
    async (review: RvSent) => {
      const reviews = port?.reviews?.() ?? null;
      if (token === null || reviews === null) throw new Error("no link");
      try {
        // What Adminium did with it: the thanks say "on the shop now" or "we'll check it first".
        return await reviews.sendLink(token, review);
      } catch (error) {
        // The module reads a refusal by its code (an address in the words: `PUBLIC_WRITE_REJECTED`).
        throw isShopError(error) ? Object.assign(new Error(error.message), { code: error.refused.code }) : error;
      }
    },
    [port, token],
  );
  return (
    <ReviewForm
      load={load}
      send={send}
      words={words}
      promise={promiseOf(shown, works?.reviewsPublish)}
      locale={locale}
      fallbackName={t("shop.product.aCustomer")}
      contactEmail={works?.email ?? null}
      elsewhere={works?.reviewLink ?? null}
      homeHref={hrefOf({ view: "home", code: null })}
      go={() => goView("home")}
      chosen={star}
    />
  );
}
