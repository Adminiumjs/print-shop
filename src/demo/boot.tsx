/**
 * The demo build's start: the shop and the works' own screens, both, over the
 * one Marlow Press held in the page (`adminium.ts`), with no server anywhere.
 * Whoever the card says is using it — a customer or the works — has their
 * side drawn; an order placed on one side is on the other the moment it is
 * placed.
 *
 * The page answers the website's demo card (`demoBridge.ts`) and keeps no
 * card of its own. DEMO BUILD ONLY — `main.tsx` reaches it behind the
 * build-time `DEMO` flag.
 */
import { StrictMode, useEffect, useMemo } from "react";
import { createRoot } from "react-dom/client";

import "../shop/shop.css";
import "../studio/works.css";

import { I18nProvider, useI18n } from "../i18n/index.tsx";
import { resolveLocale } from "../i18n/locales.ts";
import ShopApp from "../shop/ShopApp.tsx";
import { useShop } from "../shop/store.ts";
import { WorksProvider, type WorksEnv } from "../studio/env.tsx";
import { useWorks } from "../studio/store.ts";
import { WorksApp } from "../studio/WorksApp.tsx";
import { attachDemoBridge, clearTab } from "../demoBridge.ts";
import { demoAdminium, useDemo } from "./adminium.ts";
import { setPersona } from "./shortcuts.ts";
import { demoGate } from "./surface.ts";
import { showPreview, stopPreview } from "../shop/preview.tsx";

/** The card's language, once it has said one. */
function CardLocale() {
  const { setLocale } = useI18n();
  const asked = useDemo((s) => s.locale);
  useEffect(() => {
    if (asked !== null) setLocale(resolveLocale([asked]));
  }, [asked, setLocale]);
  return null;
}

/** The works' theme and the card's, kept as one. */
function useOneTheme(): "light" | "dark" {
  const theme = useDemo((s) => s.theme);
  useEffect(() => {
    if (useWorks.getState().theme !== theme) useWorks.setState({ theme });
  }, [theme]);
  useEffect(
    () =>
      useWorks.subscribe((s) => {
        if (s.theme !== null && s.theme !== useDemo.getState().theme) useDemo.setState({ theme: s.theme });
      }),
    [],
  );
  return theme;
}

/**
 * The Skin pane's Preview in the demo: the demo's own shop, drawn in the page with the pane's unsaved values over
 * Marlow Press's rows and the band "Preview: not live" across it; "Close preview" goes back to the pane.
 */
function usePreviewHere(generation: number): void {
  useEffect(() => {
    const works = demoAdminium().works;
    works.onPreview = (values, makeLive) => {
      showPreview(values.settings, {
        makeLive,
        close: () => {
          stopPreview();
          void setPersona("shop");
        },
      });
      void setPersona("customer");
    };
    return () => {
      works.onPreview = null;
    };
  }, [generation]);
}

export function DemoRoot() {
  const persona = useDemo((s) => s.persona);
  const generation = useDemo((s) => s.generation);
  const theme = useOneTheme();
  usePreviewHere(generation);
  // A preview lasts while the shop is drawn: back on the works' side, or a fresh Marlow Press, the shop is live again.
  useEffect(() => {
    if (persona === "shop") stopPreview();
  }, [persona, generation]);
  const env = useMemo<WorksEnv>(
    // An add-on's page is the dashboard's, which the demo does not have: the links stay on this page.
    () => ({ door: demoAdminium().works, addOnPageHref: () => "#", addOnsHref: "#", skinsHref: "#", signInHref: "#", addOnSettingsHref: () => "#", privacyHref: "#" }),
    // A fresh world is a new door.
    [generation],
  );
  return (
    <>
      <CardLocale />
      {persona === "customer" ? (
        <ShopApp theme={theme} onTheme={(next) => useDemo.setState({ theme: next })} />
      ) : (
        <WorksProvider env={env}>
          <WorksApp />
        </WorksProvider>
      )}
    </>
  );
}

/**
 * `?eu=on`, read once as the page opens: Marlow Press says it sells to consumers in the EU, so the shop
 * shows its EU parts (the guarantee box and the made-to-design line above the order button, "Cancel a
 * contract" in the legal band). The works is in Britain, so the demo as the website opens it shows none of
 * them; the visual run (`e2e/visual/`) opens them this way. Beside it only `?home=off` (below), the built-in
 * skin's `?skin=` (`shop/skins/`), the Landing pages' `?pages=on` (`pages.ts`) and the surface's `?gate=`
 * (`surface.ts`) read the address's query.
 */
function euFromAddress(): void {
  if (new URLSearchParams(window.location.search).get("eu") !== "on") return;
  const world = demoAdminium().world;
  world.write(() => world.update("settings", world.settings().id, { sells_eu: true }));
}

/**
 * `?home=off`, read once as the page opens: the shop as an update leaves an install, its address the catalogue
 * with no home page of its own (the works' "Home page" off). The demo as the website opens it shows Marlow Press's
 * home page; the visual run opens every state from before the home page this way, so each still matches its
 * baseline.
 */
function homeFromAddress(): void {
  if (new URLSearchParams(window.location.search).get("home") !== "off") return;
  const world = demoAdminium().world;
  world.write(() => world.update("settings", world.settings().id, { home_page: false }));
}

export async function bootDemo(mount: HTMLElement): Promise<void> {
  // A new demo page is a new Marlow Press: nothing of the last one's basket, designs or sign-in.
  clearTab();
  euFromAddress();
  homeFromAddress();
  // `?gate=…` (the visual run): the shop behind a customer surface's gate (`surface.ts`).
  useShop.setState({ port: demoAdminium().shop, gate: demoGate() });
  createRoot(mount).render(
    <StrictMode>
      <I18nProvider>
        <DemoRoot />
      </I18nProvider>
    </StrictMode>,
  );
  attachDemoBridge();
}
