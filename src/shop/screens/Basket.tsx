/**
 * "Your order": the basket and the checkout on one page, as the works draws
 * it. Each job with its choices, its artwork or its design, and its price
 * from a dry run of the whole order; one delivery for the whole order (one
 * band on its weight, or collection, or over the top band a quote by hand);
 * the customer's details, the news tick and the line that says it can be
 * undone; how paying works (nothing is charged now); the summary.
 *
 * Placing is one write of the order with every job, its features and its
 * artwork, held to the total shown; a total that moved is refused, nothing
 * is kept, and the new figures are shown before the next press.
 */
import { CalendarCheck, CircleAlert, Globe, Info, Mail, PackageOpen, Palette, Paperclip, Pencil, ReceiptText, TrendingUp, TriangleAlert, Truck } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useI18n } from "../../i18n/index.tsx";
import { optionById, optionsOf, sidesOf, trimOf } from "../config.ts";
import { deliveryOf, figure, topBand } from "../figures.ts";
import { dayFull, dayShort, decimal, money } from "../format.ts";
import { ProductIcon, rich, tintOf } from "../parts.tsx";
import { usePay } from "../pay.ts";
import type { Catalogue, Id } from "../port.ts";
import { areasSaid } from "../../van.ts";
import { abroadCountry, chooseCountry, chooseDelivery, choosePayDriver, chosenVan, editLine, editLineDesign, firstBadField, formErrors, goView, openArtwork, paysAtDoor, placeOrder, productById, removeLine, setDetails, useShop, vanArea, vanAreas, type BasketLine, type Field } from "../store.ts";
import { BeforeOrder, CheckoutStartLines, ContractButton, TermsMoved } from "./CheckoutLegal.tsx";

type T = ReturnType<typeof useI18n>["t"];

/** A country's name in the reader's language; its code where the browser has none. */
function countryName(code: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Names as the reader's language lists them. */
function listOf(names: readonly string[], locale: string): string {
  try {
    return new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(names);
  } catch {
    return names.join(", ");
  }
}

/** Whether the works offers a choice of country: it knows its own, and the owner listed at least one more. */
function picksCountry(catalogue: Catalogue): boolean {
  return catalogue.works.homeCountry !== null && catalogue.countries.some((c) => c.code !== catalogue.works.homeCountry);
}

/** The job's choices as the basket's chips say them. */
function chipsOf(line: BasketLine, catalogue: Catalogue, t: T, locale: string): string[] {
  const product = productById(line.productId);
  if (product === null) return [];
  const c = line.choice;
  const name = (id: Id | null) => optionById(catalogue, id)?.name ?? null;
  const stock = optionById(catalogue, c.materialId);
  const material = catalogue.materials.find((m) => stock !== null && String(m.id) === String(stock.materialId));
  const chips: (string | null)[] = [material?.shortName ?? stock?.name ?? null];
  const trim = trimOf(catalogue, product, c);
  if (trim !== null) chips.push(t("shop.mm2", { w: trim.w, h: trim.h }));
  if (product.kind === "sheet" && optionsOf(catalogue, product.id, "sides").length > 1) chips.push(name(c.sidesId));
  chips.push(name(c.laminationId), name(c.spotUvId), name(c.cornersId));
  if (product.kind === "large") {
    const edges = optionById(catalogue, c.edgesId);
    if (edges !== null && edges.code !== "plain") chips.push(edges.name);
    const canvas = optionById(catalogue, c.canvasId);
    if (canvas !== null && canvas.code !== "rolled") chips.push(canvas.name);
  }
  chips.push(t("shop.basket.qty", { n: new Intl.NumberFormat(locale).format(c.qty) }));
  const pack = catalogue.packaging.find((p) => String(p.id) === String(c.packagingId));
  if (pack !== undefined && pack.basis !== "included") chips.push(pack.name);
  if (c.proof) chips.push(t("shop.basket.proof"));
  if (c.express) chips.push(t("shop.basket.express"));
  return chips.filter((x): x is string => x !== null && x !== "");
}

function Line({ line, index }: { line: BasketLine; index: number }) {
  const { t, locale } = useI18n();
  const catalogue = useShop((s) => s.catalogue)!;
  const currency = useShop((s) => s.config.currency);
  const quote = useShop((s) => s.basketQuote);
  const moves = useShop((s) => s.priceMoves);
  const refused = useShop((s) => s.refusedLine);
  const product = productById(line.productId);
  if (product === null) return null;
  const m = (v: unknown) => money(v, currency, locale);
  const job = quote?.figures?.jobs[index] ?? null;
  const price = figure(job, "price");
  const was = moves?.find((mv) => mv.lineId === line.id)?.was ?? null;
  const art = line.artwork.map((f) => (f.accepted ? t("shop.basket.artAccepted", { file: f.name }) : f.name)).join(", ");
  const missing = line.design === null && line.artwork.length === 0;
  const isRefused = refused !== null && refused.index === index;
  const sides = sidesOf(catalogue, line.choice);
  return (
    <li className={isRefused || missing ? "mp-line mp-line--refused" : "mp-line"}>
      <div className="mp-line-top">
        <span className={`mp-line-mark ${tintOf(product.family)}`}>
          <ProductIcon name={product.icon} size={22} />
        </span>
        <div className="mp-line-body">
          <div className="mp-line-head">
            <span className="mp-line-name">{product.name}</span>
            <span className="mp-line-price">
              {was !== null && (
                <s>
                  <span className="mp-sr">{t("shop.basket.was")} </span>
                  {m(was)}
                </s>
              )}
              {quote?.state === "busy" && price === null ? <span className="mp-skel mp-skel--price" aria-hidden="true" /> : price !== null && <span>{m(price)}</span>}
            </span>
          </div>
          {line.design !== null && <div className="mp-line-design">{t(sides === 2 ? "shop.basket.designBoth" : "shop.basket.designFront")}</div>}
          {line.artwork.length > 0 && (
            <div className="mp-line-art">
              <Paperclip size={11} aria-hidden="true" />
              {art}
            </div>
          )}
          {missing && (
            <div className="mp-line-art mp-line-art--missing">
              <TriangleAlert size={11} aria-hidden="true" />
              {t("shop.basket.noArtwork")}
            </div>
          )}
          <div className="mp-tags">
            {chipsOf(line, catalogue, t, locale).map((chip, i) => (
              <span key={`${chip}-${String(i)}`} className="mp-tag">
                {chip}
              </span>
            ))}
          </div>
        </div>
      </div>
      {isRefused && (
        <p className="mp-line-refusal" role="alert">
          <CircleAlert size={13} aria-hidden="true" />
          {t("shop.basket.lineRefused")}
        </p>
      )}
      <div className="mp-line-actions">
        {line.design !== null ? (
          <button type="button" className="mp-button mp-button--small" onClick={() => editLineDesign(line.id)}>
            <Palette size={14} aria-hidden="true" />
            {t("shop.basket.editDesign")}
          </button>
        ) : (
          <button type="button" className="mp-button mp-button--small" onClick={() => openArtwork(line.id)}>
            <Paperclip size={14} aria-hidden="true" />
            {line.artwork.length === 0 ? t("shop.basket.sendArtwork") : t("shop.basket.changeArtwork")}
          </button>
        )}
        <button type="button" className="mp-button mp-button--small" aria-label={t("shop.basket.editAria", { product: product.name })} onClick={() => editLine(line.id)}>
          <Pencil size={14} aria-hidden="true" />
          {t("shop.basket.edit")}
        </button>
        <button type="button" className="mp-button mp-button--small mp-button--remove" aria-label={t("shop.basket.removeAria", { product: product.name })} onClick={() => removeLine(line.id)}>
          {t("shop.basket.remove")}
        </button>
      </div>
    </li>
  );
}

/**
 * The works' own van, where it could bring this order: the postcodes it goes to, its one price for the order and its
 * likely day. Before a postcode is typed the cheapest area stands for them all.
 */
function VanWay() {
  const { t, locale } = useI18n();
  const s = useShop();
  const areas = vanAreas(s);
  if (areas.length === 0) return null;
  const chosen = chosenVan(s);
  const area = vanArea(s);
  const from = area !== null && s.details.postcode.trim() === "" && areas.some((one) => Number(one.price) !== Number(area.price));
  const price = area === null ? null : money(area.price, s.config.currency, locale);
  const day = (chosen !== null ? s.basketQuote : s.vanQuote)?.figures?.order["est_van_day"];
  const everywhere = areas.some((one) => one.postcodes === null);
  const codes = [...new Set((area !== null && s.details.postcode.trim() !== "" ? [area] : areas).map((one) => areasSaid(one.postcodes)))].join(", ");
  return (
    <button type="button" role="radio" aria-checked={chosen !== null} className="mp-radio" onClick={() => chooseDelivery("deliver", true)} data-testid="van-way">
      <span className="mp-radio-ring" aria-hidden="true" />
      <span className="mp-radio-text">
        <span className="mp-radio-label">{t("van.label")}</span>
        {/* Its postcodes, or, once one is typed that it does not reach, that it does not. */}
        <span className="mp-radio-sub">{area === null ? t("shop.checkout.err.outside") : everywhere ? t("van.home") : t("van.areas", { areas: codes })}</span>
        {area !== null && typeof day === "string" && day !== "" && <span className="mp-radio-sub">{rich(t, "van.likely", { day: <span className="mp-mono">{dayShort(day, locale)}</span> })}</span>}
      </span>
      <span className="mp-radio-price">{price === null ? "" : from ? t("van.from", { price }) : price}</span>
    </button>
  );
}

function Getting() {
  const { t, locale } = useI18n();
  const catalogue = useShop((s) => s.catalogue)!;
  const currency = useShop((s) => s.config.currency);
  const delivery = useShop((s) => s.delivery);
  const van = useShop((s) => chosenVan(s) !== null);
  const vanGone = useShop((s) => s.vanGone);
  const order = useShop((s) => s.basketQuote?.figures?.order ?? null);
  const m = (v: unknown) => money(v, currency, locale);
  const band = deliveryOf(order, catalogue.bands);
  const kg = band.weight === null ? null : decimal(band.weight, locale, 1);
  const works = catalogue.works;
  // Chosen abroad, the delivery is that country's one price, also while the customer looks at collecting instead.
  const destination = useShop((s) => s.destination);
  const abroad = destination === null ? null : (catalogue.countries.find((c) => c.code === destination) ?? null);
  const offered = abroad !== null && !band.toQuote ? abroad.price : band.offered;
  const deliverLabel = band.toQuote ? t("shop.basket.deliver.quote") : t("shop.basket.deliver");
  const deliverSub = band.toQuote
    ? t("shop.basket.deliver.quoteSub", { top: decimal(topBand(catalogue.bands) ?? "0", locale), kg: kg ?? "" })
    : abroad !== null
      ? t("shop.basket.deliver.abroad", { country: countryName(abroad.code, locale) })
      : band.band === null
        ? ""
        : kg === null
          ? band.band.name
          : t("shop.basket.deliver.sub", { band: band.band.name, kg });
  return (
    <section className="mp-card" aria-labelledby="mp-getting-title">
      <h2 id="mp-getting-title" className="mp-card-title">
        {t("shop.config.getting")}
      </h2>
      <div className="mp-radios" role="radiogroup" aria-labelledby="mp-getting-title">
        <button type="button" role="radio" aria-checked={delivery === "deliver" && !van} className="mp-radio" onClick={() => chooseDelivery("deliver")}>
          <span className="mp-radio-ring" aria-hidden="true" />
          <span className="mp-radio-text">
            <span className="mp-radio-label">{deliverLabel}</span>
            {deliverSub !== "" && <span className="mp-radio-sub">{deliverSub}</span>}
          </span>
          <span className="mp-radio-price">{band.toQuote ? t("shop.toQuote") : offered === null ? "" : m(offered)}</span>
        </button>
        <VanWay />
        <button type="button" role="radio" aria-checked={delivery === "collect"} className="mp-radio" onClick={() => chooseDelivery("collect")}>
          <span className="mp-radio-ring" aria-hidden="true" />
          <span className="mp-radio-text">
            <span className="mp-radio-label">{t("shop.config.collect")}</span>
            {(works.address !== null || works.hours !== null) && <span className="mp-radio-sub">{[works.address, works.hours].filter((x) => x !== null).join(", ")}</span>}
          </span>
          <span className="mp-radio-price">{m("0.00")}</span>
        </button>
      </div>
      {vanGone && (
        <p className="mp-line-refusal" role="alert">
          <CircleAlert size={13} aria-hidden="true" />
          {t("van.gone")}
        </p>
      )}
    </section>
  );
}

function Input({ field, label, auto, type = "text", hint }: { field: Field | "line2" | "vatId"; label: string; auto: string; type?: string; hint?: string }) {
  const { t } = useI18n();
  const details = useShop((s) => s.details);
  const delivery = useShop((s) => s.delivery);
  const tried = useShop((s) => s.tried);
  const refused = useShop((s) => s.refusedFields);
  const abroad = useShop((s) => abroadCountry(s) !== null);
  const van = useShop((s) => chosenVan(s));
  const key = field === "line2" || field === "vatId" ? null : field;
  const error = key === null ? undefined : (refused[key] ?? (tried ? formErrors(details, delivery, abroad, van)[key] : undefined));
  const value = details[field] ?? "";
  const id = `mp-d-${field}`;
  const described = [error === undefined ? null : `${id}-err`, hint === undefined ? null : `${id}-hint`].filter((x) => x !== null).join(" ");
  return (
    <label className="mp-field">
      <span className="mp-field-label">{label}</span>
      <input
        id={id}
        className="mp-input"
        type={type}
        value={value}
        autoComplete={auto}
        // As many as its column holds: a longer one would be refused without a word of why.
        maxLength={field === "vatId" ? 20 : undefined}
        aria-invalid={error !== undefined}
        {...(described === "" ? {} : { "aria-describedby": described })}
        onChange={(e) => setDetails({ [field]: e.target.value })}
      />
      {error !== undefined && (
        <span id={`${id}-err`} role="alert" className="mp-field-error">
          <CircleAlert size={13} aria-hidden="true" />
          {t(error)}
        </span>
      )}
      {hint !== undefined && (
        <span id={`${id}-hint`} className="mp-field-hint">
          {hint}
        </span>
      )}
    </label>
  );
}

/**
 * Where it goes: only once the owner has listed a country. The works' own and
 * each listed one, a way to say yours is not there, and for a parcel leaving
 * the country the phone the carrier needs and a word about import charges.
 */
function CountryChoice({ onNotListed }: { onNotListed: () => void }) {
  const { t, locale } = useI18n();
  const catalogue = useShop((s) => s.catalogue)!;
  const destination = useShop((s) => s.destination);
  const gone = useShop((s) => s.countryGone);
  const home = catalogue.works.homeCountry;
  if (!picksCountry(catalogue) || home === null) return null;
  const listed = catalogue.countries.filter((c) => c.code !== home).map((c) => ({ code: c.code, name: countryName(c.code, locale) }));
  listed.sort((a, b) => a.name.localeCompare(b.name, locale));
  const abroad = destination !== null && listed.some((c) => c.code === destination);
  return (
    <div className="mp-country">
      <label className="mp-field">
        <span className="mp-field-label">{t("shop.checkout.country")}</span>
        <select id="mp-d-country" className="mp-input" value={abroad ? destination : home} autoComplete="country" onChange={(e) => chooseCountry(e.target.value === home ? null : e.target.value)}>
          <option value={home}>{countryName(home, locale)}</option>
          {listed.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      {gone !== null && (
        <p className="mp-line-refusal" role="alert">
          <CircleAlert size={13} aria-hidden="true" />
          {t("shop.checkout.countryGone", { country: countryName(gone, locale) })}
        </p>
      )}
      <button type="button" className="mp-country-missing" onClick={onNotListed}>
        {t("shop.checkout.notListed")}
      </button>
      {abroad && (
        <>
          <Input field="phone" label={t("shop.checkout.phone")} auto="tel" type="tel" hint={t("shop.checkout.phoneWhy", { country: countryName(home, locale) })} />
          <p className="mp-country-note">
            <Info size={15} aria-hidden="true" />
            <span>{t("shop.checkout.importCharges")}</span>
          </p>
        </>
      )}
    </div>
  );
}

/** "We don't deliver to your country yet": who it does deliver to, and how to ask. */
function NotServed({ onBack }: { onBack: () => void }) {
  const { t, locale } = useI18n();
  const catalogue = useShop((s) => s.catalogue)!;
  const works = catalogue.works;
  const heading = useRef<HTMLHeadingElement>(null);
  // The page got shorter under a reader who had scrolled down to the address: start them at its heading.
  useEffect(() => {
    window.scrollTo?.(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);
  const names = [...(works.homeCountry === null ? [] : [works.homeCountry]), ...catalogue.countries.map((c) => c.code).filter((c) => c !== works.homeCountry)].map((c) => countryName(c, locale));
  return (
    <section className="mp-screen mp-notserved" aria-labelledby="mp-notserved-title">
      <span className="mp-notserved-icon">
        <Globe size={19} aria-hidden="true" />
      </span>
      <h1 ref={heading} id="mp-notserved-title" className="mp-notserved-title" tabIndex={-1}>
        {t("shop.notServed.title")}
      </h1>
      <p className="mp-notserved-served">{t("shop.notServed.served", { works: works.name, list: listOf(names, locale) })}</p>
      <p>{t("shop.notServed.write")}</p>
      {works.email !== null && (
        <a className="mp-notserved-mail" href={`mailto:${works.email}`}>
          <Mail size={15} aria-hidden="true" />
          {works.email}
        </a>
      )}
      <div>
        <button type="button" className="mp-button mp-button--accent" onClick={onBack}>
          {t("shop.notServed.back")}
        </button>
      </div>
    </section>
  );
}

function Details({ onNotListed }: { onNotListed: () => void }) {
  const { t } = useI18n();
  const delivery = useShop((s) => s.delivery);
  const news = useShop((s) => s.details.news);
  const works = useShop((s) => s.catalogue?.works.name ?? "");
  // Plan 91: the review request's box and notice show while the works asks for reviews.
  const reviewsOn = useShop((s) => s.catalogue?.works.reviewsOn === true);
  const noReview = useShop((s) => s.details.noReview === true);
  const reviewEmail = useShop((s) => s.catalogue?.works.email ?? s.catalogue?.works.name ?? "");
  const van = useShop((s) => chosenVan(s) !== null);
  const asksVatId = useShop((s) => s.catalogue?.works.asksVatId === true);
  return (
    <section className="mp-card" aria-labelledby="mp-details-title">
      <h2 id="mp-details-title" className="mp-card-title">
        {t("shop.checkout.details")}
      </h2>
      <div className="mp-details">
        <Input field="name" label={t("shop.checkout.name")} auto="organization" />
        <Input field="email" label={t("shop.checkout.email")} auto="email" type="email" hint={t("shop.checkout.emailHint")} />
        {asksVatId && <Input field="vatId" label={t("shop.checkout.vatId")} auto="off" hint={t("shop.checkout.vatIdHint")} />}
      </div>
      {delivery === "deliver" && (
        <div className="mp-details mp-details--address">
          <Input field="line1" label={t("shop.checkout.line1")} auto="address-line1" />
          <Input field="line2" label={t("shop.checkout.line2")} auto="address-line2" />
          <Input field="town" label={t("shop.checkout.town")} auto="address-level2" />
          <Input field="postcode" label={t("shop.checkout.postcode")} auto="postal-code" />
          {van && <Input field="phone" label={t("van.phone")} auto="tel" type="tel" hint={t("van.phoneWhy")} />}
          <CountryChoice onNotListed={onNotListed} />
        </div>
      )}
      <label className="mp-consent">
        <input type="checkbox" checked={news} aria-describedby="mp-news-line" onChange={(e) => setDetails({ news: e.target.checked })} />
        <span>{t("shop.checkout.news", { works })}</span>
      </label>
      <p id="mp-news-line" className="mp-consent-line">
        {t("shop.checkout.newsLine")}
      </p>
      {/* Plan 91: while the works asks for reviews, the customer's own "no" for this order (Q10), and the notice
          under the e-mail's ticks (LEG-5). */}
      {reviewsOn && (
        <>
          <label className="mp-consent">
            <input type="checkbox" checked={noReview} aria-describedby="mp-review-line" onChange={(e) => setDetails({ noReview: e.target.checked })} />
            <span>{t("shop.checkout.reviewsNo")}</span>
          </label>
          <p id="mp-review-line" className="mp-consent-line">
            {t("shop.checkout.reviewsLine", { email: reviewEmail })}
          </p>
        </>
      )}
    </section>
  );
}

function Summary() {
  const { t, locale } = useI18n();
  const catalogue = useShop((s) => s.catalogue)!;
  const currency = useShop((s) => s.config.currency);
  const quote = useShop((s) => s.basketQuote);
  const delivery = useShop((s) => s.delivery);
  const checking = useShop((s) => s.checking);
  const shown = useShop((s) => s.shownTotal);
  const failure = useShop((s) => s.failure);
  const basket = useShop((s) => s.basket);
  const termsMoved = useShop((s) => s.termsMoved);
  const van = useShop((s) => chosenVan(s) !== null);
  const m = (v: unknown) => money(v, currency, locale);
  const order = quote?.figures?.order ?? null;
  const band = deliveryOf(order, catalogue.bands);
  const missing = basket.find((line) => line.design === null && line.artwork.length === 0);
  const ready = order?.["ready_by"];
  // Prices with VAT (a consumer in the EU sees the final price): the goods and delivery as typed, the total, and the VAT inside it under the total. The
  // order's own answer once priced, the works' before; tax on top as it always was otherwise.
  const vatInside = order !== null && order["vat_in_prices"] !== undefined ? Number(order["vat_in_prices"]) === 1 : catalogue.works.vatIncluded === true;
  const rate = decimal(order?.["tax_rate"] ?? catalogue.works.taxRate ?? "0", locale);
  const place = async () => {
    if (missing !== undefined) return;
    const done = await placeOrder();
    if (done === "fix") document.getElementById(`mp-d-${firstBadField() ?? "name"}`)?.focus();
    if (done === "moved") window.scrollTo?.(0, 0);
  };
  return (
    <aside className="mp-summary" aria-labelledby="mp-summary-title">
      <h2 id="mp-summary-title">{t("shop.basket.summary")}</h2>
      <dl className="mp-sums">
        <dt>{t(vatInside ? "legal.vat.goods" : "shop.basket.goods")}</dt>
        <dd>{m(order?.["goods_total"])}</dd>
        {delivery === "deliver" && band.toQuote && !van ? (
          <dt className="mp-sums-wide">{t("shop.basket.deliveryQuote")}</dt>
        ) : (
          <>
            <dt>{delivery === "collect" ? t("shop.basket.collection") : van ? t("van.label") : t("shop.basket.delivery")}</dt>
            <dd>{m(order?.["delivery"])}</dd>
          </>
        )}
        {!vatInside && (
          <>
            <dt>{t("shop.quote.tax", { rate })}</dt>
            <dd>{m(order?.["tax"])}</dd>
          </>
        )}
      </dl>
      <dl className="mp-sum-total">
        <dt>{t("shop.quote.total")}</dt>
        <dd>{m(order?.["total"])}</dd>
      </dl>
      {vatInside && (
        <dl className="mp-sums" data-legal="vat-inside">
          <dt>{t("legal.vat.inside", { rate })}</dt>
          <dd>{m(order?.["tax"])}</dd>
        </dl>
      )}
      {typeof ready === "string" && ready !== "" && (
        <div className="mp-ready">
          <CalendarCheck size={16} aria-hidden="true" />
          <strong>{rich(t, "shop.quote.ready", { day: <span className="mp-mono">{dayFull(ready, locale)}</span> })}</strong>
        </div>
      )}
      {van && typeof order?.["est_van_day"] === "string" && order["est_van_day"] !== "" && (
        <div className="mp-ready">
          <Truck size={16} aria-hidden="true" />
          <span>{rich(t, "van.dayLine", { day: <span className="mp-mono">{dayShort(order["est_van_day"], locale)}</span> })}</span>
        </div>
      )}
      {missing !== undefined && (
        <p id="mp-order-blocked" className="mp-line-refusal" role="alert">
          <TriangleAlert size={13} aria-hidden="true" />
          {t("shop.basket.needsArtwork", { product: productById(missing.productId)?.name ?? "" })}
        </p>
      )}
      {failure !== null && (
        <p className="mp-line-refusal" role="alert">
          <CircleAlert size={13} aria-hidden="true" />
          {t(failure === "closed" ? "shop.checkout.closed" : failure === "unreachable" ? "shop.checkout.unreachable" : "shop.checkout.refused")}
        </p>
      )}
      {/* The works published new legal texts while the customer ordered: nothing was ordered; read them, press again. */}
      {termsMoved && <TermsMoved />}
      {/* Directly above the button: the main points with the total in mono, the guarantee and the locked line (EU), the pages it accepts. */}
      <BeforeOrder />
      {/* The law's own words, whatever the way to pay and after a price moved too (§ 312j(3) BGB): never the amount. */}
      <ContractButton words="legal.orderButton" busy={checking} busyWords={t("shop.checkout.checking")} unavailable={missing !== undefined || shown === null} onPress={() => void place()} {...(missing === undefined ? {} : { reasonId: "mp-order-blocked" })} />
    </aside>
  );
}

export function BasketScreen() {
  const { t } = useI18n();
  const basket = useShop((s) => s.basket);
  const moves = useShop((s) => s.priceMoves);
  const catalogue = useShop((s) => s.catalogue);
  const delivery = useShop((s) => s.delivery);
  // Paying online only once the proofs are approved; the works' own way said beside it. With payments off, as before.
  const online = usePay((s) => s.offer?.online === true);
  const takes = catalogue?.works.driverTakes ?? "none";
  const van = useShop((s) => chosenVan(s) !== null);
  const atDoor = useShop((s) => paysAtDoor(s));
  const payingLine = atDoor ? t(takes === "cash" ? "van.pay.cash" : "van.pay.cashCard") : !online ? t("shop.checkout.payingBody") : delivery === "deliver" ? t("pay.checkout.onDelivery") : t("pay.checkout.on");
  const alert = useRef<HTMLDivElement>(null);
  const [notServed, setNotServed] = useState(false);
  const refocus = useRef(false);
  useEffect(() => {
    if (moves !== null) alert.current?.focus();
  }, [moves]);
  useEffect(() => {
    if (!notServed && refocus.current) {
      refocus.current = false;
      document.getElementById("mp-d-country")?.focus();
    }
  }, [notServed]);
  if (catalogue === null) return null;
  if (notServed) {
    return (
      <NotServed
        onBack={() => {
          refocus.current = true;
          setNotServed(false);
        }}
      />
    );
  }
  return (
    <section className="mp-screen" aria-labelledby="mp-basket-title">
      <h1 id="mp-basket-title" className="mp-h1 mp-h1--basket">
        {t("shop.basket.title")}
      </h1>
      {/* At the start (§ 312j(1) BGB): where the works delivers and how one pays, before anything is typed. */}
      {basket.length > 0 && <CheckoutStartLines paying={payingLine} />}
      {moves !== null && (
        <div ref={alert} tabIndex={-1} role="alert" className="mp-alert">
          <TrendingUp size={18} aria-hidden="true" />
          <span>
            {t("shop.basket.moved")}
            <span className="mp-alert-sub">{t("shop.basket.movedSub")}</span>
          </span>
        </div>
      )}
      {basket.length === 0 ? (
        <div className="mp-empty">
          <span className="mp-empty-icon">
            <PackageOpen size={26} aria-hidden="true" />
          </span>
          <h2 className="mp-empty-title">{t("shop.basket.empty")}</h2>
          <p>{t("shop.basket.emptyBody")}</p>
          <button type="button" className="mp-button mp-button--accent" onClick={() => goView("products")}>
            {t("shop.basket.see")}
          </button>
        </div>
      ) : (
        <div className="mp-basket">
          <div className="mp-basket-main">
            <ul className="mp-lines" aria-label={t("shop.basket.jobs")}>
              {basket.map((line, i) => (
                <Line key={line.id} line={line} index={i} />
              ))}
            </ul>
            <Getting />
            <Details onNotListed={() => setNotServed(true)} />
            <section className="mp-card" aria-labelledby="mp-paying-title">
              <h2 id="mp-paying-title" className="mp-card-title">
                {t("shop.checkout.paying")}
              </h2>
              <div className="mp-paying">
                <ReceiptText size={18} aria-hidden="true" />
                <p>{payingLine}</p>
              </div>
              {van && takes !== "none" && (
                <label className="mp-consent">
                  <input type="checkbox" checked={atDoor} onChange={(e) => choosePayDriver(e.target.checked)} />
                  <span>{t("van.pay.choose")}</span>
                </label>
              )}
            </section>
          </div>
          <Summary />
        </div>
      )}
    </section>
  );
}
