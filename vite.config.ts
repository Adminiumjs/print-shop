import { adminiumApp } from "@adminiumjs/app-kit/vite";
import { defineConfig, type Plugin, type UserConfig } from "vite";
import type { InlineConfig } from "vitest/node";
import react from "@vitejs/plugin-react";

import { CARD_MESSAGES, DEMO_CARD } from "./src/demo/card.ts";
import { MESSAGES } from "./src/i18n/messages/index.ts";
import { APP_KEY, APP_LABEL_KEY, SURFACE_NAV } from "./src/surface-nav.ts";

/*
 * The shop's own build flags, beside the kit's three: an order's, a design's
 * and a saved quote's links (the manifest's `quote` key), baked for a shop
 * served on its own. Named in a list of their own so `define-rules.test.ts`
 * reads them here, as it reads the kit's in the kit's build.
 */
const SHOP_FLAGS = ["VITE_ADMINIUM_ORDER_KEY", "VITE_ADMINIUM_DESIGN_KEY", "VITE_ADMINIUM_QUOTE_KEY"];

/**
 * The demo works its figures out by `manifest.json`'s own rules (`src/demo/rules.ts`), and reads nothing else of it. What
 * the dashboard shows of a column (its names in eight languages, its choices and their colours) stays out of the build.
 */
const demoRulesOnly = (): Plugin => ({
  name: "printing:demo-rules-only",
  apply: "build",
  enforce: "pre",
  transform(code, id) {
    if (!id.split("?")[0]!.endsWith("/manifest.json")) return null;
    const { requiredSchema } = JSON.parse(code) as { requiredSchema: unknown };
    const shown = new Set(["label", "enum", "enumLabels"]);
    return { code: JSON.stringify({ requiredSchema }, (key, value: unknown) => (shown.has(key) ? undefined : value)), map: null };
  },
});

// https://vite.dev/config/
// `base` defaults to "/" (root deploy on Vercel / DigitalOcean). The
// `build:demo` script overrides it with --base=/demo/print-shop/app/, where the
// website frames the demo.
/*
 * The suite's settings sit beside the build's. Vitest carries its own Vite, so
 * its `test` key is typed here rather than by its augmentation of that copy
 * (whose `PluginOption` `tsc -b` would refuse beside this one's).
 */
const config: UserConfig & { test: InlineConfig } = {
  plugins: [
    react(),
    demoRulesOnly(),
    /*
     * The kit's plugin. Every build flag defined, always, even when unset, so
     * `SURFACE_SIDE` and the rest in `src/surface.ts` fold in every build: the
     * kit's three and the shop's own. A hosted build blanks the address and
     * every key: the shop then reads them from `surface-config.json`
     * (`src/shop/served.ts`).
     *
     * The dev proxy: `npm run dev:hosted` sends `/api` to a local Adminium
     * (`ADMINIUM_ORIGIN`), so the browser signs in through this origin and the
     * loader's own same-origin fence is exercised for real. `vite build` does
     * not read it, so nothing of it reaches a bundle, and `sources.test.ts`,
     * which walks `src/`, has no address to forgive.
     *
     * `surface.json` beside a surface build's `index.html`, from the same nav
     * the app routes with (Adminium reads it to list the app's sections), and
     * `demo.json` beside the demo build's only, for the website's demo card.
     */
    adminiumApp({
      flags: SHOP_FLAGS,
      proxy: { targetEnv: "ADMINIUM_ORIGIN" },
      emit: {
        surface: { appKey: APP_KEY, appLabelKey: APP_LABEL_KEY, nav: SURFACE_NAV, messages: MESSAGES },
        demo: { ...DEMO_CARD, messages: CARD_MESSAGES },
      },
    }),
  ],
  /*
   * ── THE TEST RUN, AND WHY IT NEEDS A TIMEOUT AT ALL ───────────────────────
   *
   * `npm test` was RED on a clean tree for a whole round. Three suites —
   * `a11y.test.tsx`, `add-ons/egress.test.tsx` and `i18n/numerals.arabic.test.tsx`
   * — each failed with "Test timed out in 5000ms", and every one of them passes.
   * Nothing was wrong with them; nothing here said how long they are allowed to
   * take, so vitest's 5 s default applied, and the round that wrote them only
   * ever ran vitest directly with `--testTimeout` on the command line. A gate
   * that is green only when it is run with a flag the README does not mention is
   * not a gate. This is that flag, in the file, where the documented command
   * picks it up.
   *
   * ── WHY THOSE THREE ARE SLOW, WHICH IS NOT A DEFECT ───────────────────────
   *
   * All three are the same thing: `testing/tour.tsx` mounts the whole app and
   * CRAWLS it — every view, every overlay, every surface a press opens, with the
   * add-ons off and on, up to a 400-render budget. That crawl is the coverage.
   * It is what reaches inside an add-on's own flow, and the three questions
   * asked of it (is everything named, does anything reach off-origin, is there a
   * Latin digit on an Arabic page) are only as wide as it is. Measured on this
   * repo: about 17 s per suite, ~40 ms per render.
   *
   * The three files run in PARALLEL, so the whole documented run is about 19 s
   * of wall clock — the cost of one crawl, not three. That is a gate a developer
   * waits for. Making the number smaller would mean crawling less, which is the
   * one saving not worth having.
   *
   * So the timeout is generous rather than tight: enough headroom for a loaded
   * CI box (3× the measured worst case), still short enough that a genuinely
   * hung test fails the run instead of hanging it. `src/sources.test.ts` asserts
   * it is still here — this is the sort of line that gets lost in a merge and is
   * missed only by whoever next runs the command as documented.
   */
  test: {
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
  build: {
    rollupOptions: {
      output: {
        /*
         * Two vendor chunks. React barely changes between releases and the
         * icon set is the biggest dependency, so splitting them keeps the app
         * chunk under Rollup's 500 kB warning and lets a browser reuse both
         * across deploys.
         */
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return "react";
          if (id.includes("node_modules/lucide-react")) return "icons";
          /*
           * The vendored Customiser's editor in a chunk of its own: it is
           * another repo's code, reviewed there, and `builtOutput.test.ts`
           * tells it from this app's by the chunk's provenance, which a chunk
           * that mixed the two would not have. Its 3D preview (`stage3d.js`)
           * is left to the editor's own `import()`, so it still loads only
           * when a customer turns the piece round.
           */
          if (id.endsWith("/vendor/customiser/index.js")) return "customiser";
          /*
           * The visit banner's drawn parts (Adminium 0.3.98) in a chunk of
           * their own: the kit loads them only once the server asks or tells
           * the visitor something, so they stay lazy, out of the kit's chunk
           * every page loads.
           */
          if (/node_modules\/@adminiumjs\/skin-kit\/dist\/visits-(?:drawn|css)\.js$/.test(id)) return "kit-visits";
          /*
           * The skin kit (MIT, Adminium's) in a chunk of its own for the same
           * reason: its loader and checks name words of their own (the screens
           * a skin may dress, the page addresses a skin may not take), and a
           * chunk that mixed them with the shop's code would read as the shop's.
           */
          if (id.includes("node_modules/@adminiumjs/skin-kit/")) return "skin-kit";
          return undefined;
        },
      },
    },
  },
};

export default defineConfig(config);
