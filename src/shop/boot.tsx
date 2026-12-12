/**
 * The shop's start: find the Adminium it talks to, open its door, put on the
 * install's own skin when it wears one, and draw the customer's side. A build
 * with nowhere to reach says so and stops; it never shows invented rows.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./shop.css";

import { I18nProvider, preloadChangedWords } from "../i18n/index.tsx";
import { AdminiumShop } from "./door.ts";
import { startSkinPreview } from "./preview.tsx";
import { readShop, resolveShop } from "./served.ts";
import ShopApp from "./ShopApp.tsx";
import { ClosedAlone } from "./screens/SurfaceGate.tsx";
import { skin } from "./skin/kit.tsx";
import { takeServedLook } from "./skins/index.ts";
import { useShop } from "./store.ts";

function notConnected(mount: HTMLElement): void {
  mount.innerHTML = "";
  const box = document.createElement("div");
  box.setAttribute("role", "alert");
  box.className = "mp-unconnected";
  const h = document.createElement("h1");
  h.textContent = "This shop is not connected";
  const p = document.createElement("p");
  p.textContent = "It needs a key bound to it in Adminium (or VITE_ADMINIUM_PUBLISHABLE_KEY and VITE_ADMINIUM_API_BASE_URL baked into a build of its own).";
  box.append(h, p);
  mount.append(box);
}

/** The origin of an address (the Adminium the shop talks to), or the page's own where it is none. */
function originOf(url: string): string {
  try {
    return new URL(url, window.location.href).origin;
  } catch {
    return window.location.origin;
  }
}

function draw(mount: HTMLElement): void {
  createRoot(mount).render(
    <StrictMode>
      <I18nProvider>
        <ShopApp />
      </I18nProvider>
    </StrictMode>,
  );
}

export async function bootShop(mount: HTMLElement): Promise<void> {
  const served = await readShop();
  if (served === null) {
    notConnected(mount);
    return;
  }
  // Adminium closed this surface with nothing to read by (its key was taken back, or its host names a surface that
  // is gone): the shop says so, in the customer's language, and asks for nothing else.
  // The words people changed in Adminium for the language the page opens in, before the first frame (none asked when
  // the config names no folder).
  await preloadChangedWords();
  if (served === "closed") {
    createRoot(mount).render(
      <StrictMode>
        <I18nProvider>
          <ClosedAlone />
        </I18nProvider>
      </StrictMode>,
    );
    return;
  }
  useShop.setState({ port: new AdminiumShop(served) });
  // A tab the works' Skin pane opened as its preview takes the unsaved skin from it, and only from it: the shop's own
  // origin and the Adminium's it talks to, from the served config, never from the address (`preview.tsx`).
  startSkinPreview([window.location.origin, originOf(served.baseUrl)]);
  // A preview or throwaway server's built-in skin, worn for this page load only (stored nowhere); a package draws over it.
  takeServedLook(served.look);
  // The install's own look, when it wears one: loaded within the kit's budget or not at all, before the first paint.
  // The demo never comes here, so it never wears one.
  await skin.boot(served.skin, async () => (await resolveShop())?.skin ?? null);
  draw(mount);
}
