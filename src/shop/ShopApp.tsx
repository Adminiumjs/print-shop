/**
 * The customer's side: its header and footer, the screen the address names,
 * and the toasts, under the install's own skin when it wears one
 * (`skin/kit.tsx`).
 *
 * The screens of an order after it is placed (Follow an order, Reorder,
 * proofs, saved quotes, sample packs, templates, delivery, find us, Your
 * designs, the sign-in link's page) are routed here and drawn by their own
 * modules (`ELSEWHERE` in `route.ts`).
 */
import { CircleCheck, Info, TriangleAlert } from "lucide-react";
import { onVisibleAgain } from "@adminiumjs/skin-kit/loader";
import { useEffect, useState, type ReactNode } from "react";

// The contract button's look with no skin on, first: the shop's own rules lay it out and draw its states.
import "@adminiumjs/skin-kit/contract.css";
import "./shop.css";
import "./after.css";

import { useI18n } from "../i18n/index.tsx";
import { browserKey, KEYS } from "../browser-keys.ts";
import { attachShopUrl, type Place } from "./route.ts";
import { drawnView, goView, loadPages, loadShop, onShopNavigate, openArtwork, openProduct, tellWords, useShop, type DrawnView } from "./store.ts";
import { ArtworkScreen } from "./screens/Artwork.tsx";
import { BasketScreen } from "./screens/Basket.tsx";
import { ConfigureScreen } from "./screens/Configure.tsx";
import { ConfirmedScreen } from "./screens/Confirmed.tsx";
import { DesignScreen } from "./screens/Design.tsx";
import { ProductsScreen } from "./screens/Products.tsx";
import { HomeScreen } from "./screens/Home.tsx";
import { Missing } from "./screens/Missing.tsx";
import { PageScreen } from "./screens/Page.tsx";
import { SurfaceGateScreen } from "./screens/SurfaceGate.tsx";
import { useHomeOn } from "./home.ts";
import { AgainScreen } from "./screens/Again.tsx";
import { DesignsScreen, SignInScreen } from "./screens/Designs.tsx";
import { DeliveryScreen, FindUsScreen, TemplatesScreen } from "./screens/Info.tsx";
import { OrderScreen } from "./screens/Order.tsx";
import { ProofsScreen } from "./screens/Proofs.tsx";
import { QuotesScreen, SaveQuoteSheet } from "./screens/Quotes.tsx";
import { SamplesScreen } from "./screens/Samples.tsx";
import { LegalNoticeScreen, PrivacyScreen, TermsScreen, WithdrawalInfoScreen, WithdrawScreen } from "./screens/Legal.tsx";
import { LegalBand } from "./LegalBand.tsx";
import { applyBrand } from "./brand.ts";
import { useWornSkin, WornSkin } from "./skins/index.ts";
import { useWornLook } from "./look.ts";
import { PreviewBanner } from "./preview.tsx";
import { LookContext } from "./skin/hosts.tsx";
import { ShopSkin, skin } from "./skin/kit.tsx";
import { AnnouncementPoint, FooterPoint, HeaderPoint } from "./skin/points.tsx";
import { useCountedVisits } from "./visits.ts";
import { ShopVisitBanner } from "./Visits.tsx";
import { ReviewLinkScreen, ReviewsScreen } from "./reviews.tsx";


/** The screens that open whatever else the shop could read: the legal band's pages and "Cancel a contract". */
const LEGAL_VIEWS: ReadonlySet<DrawnView> = new Set<DrawnView>(["legalNotice", "terms", "privacy", "withdrawalInfo", "withdraw"]);

function initialTheme(): "light" | "dark" {
  try {
    const kept = localStorage.getItem(browserKey(KEYS.theme));
    if (kept === "light" || kept === "dark") return kept;
  } catch {
    // no storage: follow the device
  }
  return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Open the screen a place names. */
export function openPlace(place: Place): void {
  const s = useShop.getState();
  if (place.view === "product" || place.view === "design" || place.view === "blank") openProduct(place.code, place.view, s.productCode === place.code ? s.editing : null);
  else if (place.view === "page") goView("page", place.code);
  // `/reviews?about=<product>`: the reviews page standing on that product.
  else if (place.view === "reviews") goView("reviews", place.code);
  else if (place.view === "confirmed") goView(s.confirmed === null ? "basket" : "confirmed");
  else if (place.view === "artwork") {
    if (s.artLine !== null) openArtwork(s.artLine);
    else goView("basket");
  } else goView(place.view);
}

function Screen({ view, home }: { view: DrawnView; home: boolean }): ReactNode {
  switch (view) {
    // The customer surface keeps the shop from this visitor: closed, sign in, or not invited.
    case "gate":
      return <SurfaceGateScreen />;
    // The shop's own address: its home page, or the catalogue while the works has the home page off.
    case "home":
      return home ? <HomeScreen /> : <ProductsScreen />;
    case "products":
      return <ProductsScreen />;
    case "product":
      return <ConfigureScreen />;
    case "design":
      return <DesignScreen blank={false} />;
    case "blank":
      return <DesignScreen blank />;
    case "artwork":
      return <ArtworkScreen />;
    case "basket":
      return <BasketScreen />;
    case "confirmed":
      return <ConfirmedScreen />;
    case "order":
    case "find":
      return <OrderScreen />;
    case "proofs":
      return <ProofsScreen />;
    case "reorder":
      return <AgainScreen />;
    case "quotes":
    case "quote":
      return <QuotesScreen />;
    case "samples":
      return <SamplesScreen />;
    case "templates":
      return <TemplatesScreen />;
    case "delivery":
      return <DeliveryScreen />;
    case "findUs":
      return <FindUsScreen />;
    case "savedDesign":
      return <DesignsScreen />;
    case "signIn":
      return <SignInScreen />;
    case "missing":
      return <Missing />;
    // One of the works' pages (`/pages/<address>`): a Landing page, the worn skin's own, or the 404.
    case "page":
      return <PageScreen />;
    // The legal band's pages and "Cancel a contract".
    case "legalNotice":
      return <LegalNoticeScreen />;
    case "terms":
      return <TermsScreen />;
    case "privacy":
      return <PrivacyScreen />;
    case "withdrawalInfo":
      return <WithdrawalInfoScreen />;
    case "withdraw":
      return <WithdrawScreen />;
    // Plan 91: every published review, and the review mail's page.
    case "reviews":
      return <ReviewsScreen />;
    case "review":
      return <ReviewLinkScreen />;
  }
}

function Loading() {
  const { t } = useI18n();
  return (
    <div className="mp-loading" aria-busy="true">
      <span className="mp-sr">{t("shop.loading")}</span>
      <div className="mp-skel mp-skel--title" />
      <div className="mp-grid">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="mp-skel mp-skel--tile" />
        ))}
      </div>
    </div>
  );
}

function Failed() {
  const { t } = useI18n();
  return (
    <section className="mp-screen mp-empty" aria-labelledby="mp-failed-title">
      <h1 id="mp-failed-title" className="mp-empty-title">
        {t("shop.failed.title")}
      </h1>
      <p>{t("shop.failed.body")}</p>
      <button type="button" className="mp-button mp-button--accent" onClick={() => void loadShop()}>
        {t("shop.retry")}
      </button>
    </section>
  );
}

function Toasts() {
  const { t } = useI18n();
  const toasts = useShop((s) => s.toasts);
  return (
    <div className="mp-toasts" role="status" aria-live="polite">
      {toasts.map((one) => (
        <div key={one.id} className="mp-toast">
          {one.tone === "ok" ? <CircleCheck size={16} aria-hidden="true" /> : one.tone === "warn" ? <TriangleAlert size={16} aria-hidden="true" /> : <Info size={16} aria-hidden="true" />}
          <span>{t(one.key, one.params)}</span>
        </div>
      ))}
    </div>
  );
}

/** The theme the page is told (the demo card's), and who to tell when the customer switches it; without them the shop keeps its own. */
export interface ShopAppProps {
  theme?: "light" | "dark";
  onTheme?: (theme: "light" | "dark") => void;
}

export default function ShopApp({ theme: given, onTheme }: ShopAppProps = {}) {
  const { t } = useI18n();
  tellWords(t);
  // The screen the address names, or the surface's gate in its place.
  const view = useShop(drawnView);
  const loading = useShop((s) => s.loading);
  const home = useHomeOn();
  const [own, setOwn] = useState(initialTheme);
  const theme = given ?? own;
  const setTheme = (next: "light" | "dark") => (onTheme === undefined ? setOwn(next) : onTheme(next));

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(browserKey(KEYS.theme), theme);
    } catch {
      // not remembered, still shown
    }
  }, [theme]);

  useEffect(() => {
    const url = attachShopUrl(openPlace);
    openPlace(url.current());
    onShopNavigate((next, code) => url.push({ view: next, code }));
    void loadShop().then(() => loadPages());
    // The works' pages are asked again when the tab is shown again: one switched off drops out of the nav.
    const stopPages = onVisibleAgain(() => void loadPages());
    return () => {
      stopPages();
      onShopNavigate(null);
      url.detach();
    };
  }, []);

  // The built-in skin the works chose on its Skin pane, worn once its sheet is in (Press otherwise), and the owner's
  // theme over it (colours, faces, corners), every colour held to AA in both themes over the worn skin, or over the
  // works' own skin package while one is worn (`brand.ts`, `look.ts`). A preview the pane opened shows its unsaved ones.
  const wornLook = useWornLook();
  const worn = useWornSkin(wornLook.skin);
  useEffect(() => applyBrand(wornLook.owner, wornLook.look, { packageWorn: wornLook.packageWorn }), [wornLook]);

  // Each screen the customer is shown, and each product they look at, told to Adminium once a change (Visitors).
  useCountedVisits();

  // A new screen starts at its top.
  useEffect(() => {
    window.scrollTo?.(0, 0);
  }, [view]);

  return (
    <LookContext.Provider value={{ theme, setTheme }}>
      <WornSkin.Provider value={worn}>
      <ShopSkin view={view}>
        <div className="mp-app">
          {/* A tab the works' Skin pane opened: what it is, "Make it live" and "Close preview" (`preview.tsx`). */}
          <PreviewBanner />
          {/* The works' one line, above the header on every screen (Skin pane, contract 1.2). */}
          <AnnouncementPoint />
          <HeaderPoint />

          {/* The review mail's page draws its own `<main>` (the reviews module's): one main on the page. */}
          {view === "review" && loading === "ok" ? (
            <div className="mp-main">
              <div className="mp-page" data-kit-rules-main="">
                <Screen view={view} home={home} />
              </div>
            </div>
          ) : (
            <main className="mp-main">
              {/* The legal pages and "Cancel a contract" open even where the catalogue could not be read (a closed surface). */}
              {/* On a rules screen the main content keeps the shop's own faces, whatever a skin's (and draws no slot). */}
              <div className="mp-page" {...(skin.isRulesScreen(view) ? { "data-kit-rules-main": "" } : {})}>
                {loading === "loading" ? <Loading /> : loading === "failed" && !LEGAL_VIEWS.has(view) ? <Failed /> : <Screen view={view} home={home} />}
              </div>
            </main>
          )}

          <FooterPoint />
          <LegalBand />

          <SaveQuoteSheet />
          <Toasts />
          {/* The visit banner, the server's own words: outside every slot, so no skin reaches it. */}
          <ShopVisitBanner />
        </div>
      </ShopSkin>
      </WornSkin.Provider>
    </LookContext.Provider>
  );
}
