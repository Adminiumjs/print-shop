import { defineConfig, type UserConfig } from "vite";
import react from "@vitejs/plugin-react";

import { surfaceJsonPlugin } from "./surface-emit.ts";
import { demoJsonPlugin } from "./demo-emit.ts";
import { CARD_MESSAGES, DEMO_CARD } from "./src/demo/card.ts";
import { MESSAGES } from "./src/i18n/messages/index.ts";
import { APP_KEY, APP_LABEL_KEY, SURFACE_NAV } from "./src/surface-nav.ts";

/*
 * Every build-time flag is defined, always, even when unset: Vite replaces
 * `import.meta.env` with an object of the variables it loaded, so an unset
 * one compiles to a lookup no minifier folds, and code meant for one build
 * ships in another. `define` always writes a literal, so `SURFACE_SIDE` and
 * the rest in `src/surface.ts` fold in every build.
 */
const FLAGS = [
  "VITE_ADMINIUM_SURFACE_SIDE",
  "VITE_ADMINIUM_API_BASE_URL",
  "VITE_ADMINIUM_PUBLISHABLE_KEY",
  "VITE_ADMINIUM_ORDER_KEY",
  "VITE_ADMINIUM_DESIGN_KEY",
] as const;
const define = Object.fromEntries(FLAGS.map((name) => [`import.meta.env.${name}`, JSON.stringify(process.env[name] ?? "")]));

/**
 * Vite's config type plus the block vitest reads out of the same file.
 *
 * NOT `import { defineConfig } from "vitest/config"`, and not
 * `/// <reference types="vitest/config" />` either. The import drags in the copy
 * of Vite nested under `vitest/`, and `tsc -b` then refuses the React plugin —
 * a `PluginOption` from one Vite is not assignable to `PluginOption` from the
 * other — which fails a build whose first half IS `tsc -b`. The triple-slash
 * reference does not augment under this tsconfig's resolution at all. One local
 * interface types the two settings that are actually used, keeps the plugin
 * types on Vite's own copy, and is checked like everything else.
 */
interface ViteWithVitest extends UserConfig {
  test: { testTimeout: number; hookTimeout: number };
}

// https://vite.dev/config/
// `base` defaults to "/" (root deploy on Vercel / DigitalOcean). The
// `build:demo` script overrides it with --base=/demo/print-shop/app/, where the
// website frames the demo.
const config: ViteWithVitest = {
  define,
  plugins: [
    react(),
    /*
     * `surface.json` beside `index.html`, on surface builds only: Adminium
     * reads it to list the app's sections. A build with no side writes
     * nothing, so the demo and standalone builds stay as they were.
     */
    surfaceJsonPlugin({ appKey: APP_KEY, appLabelKey: APP_LABEL_KEY, nav: SURFACE_NAV, messages: MESSAGES }),
    /*
     * `demo.json` beside the demo build's `index.html`, for the website's demo
     * card: the customer's screens and the shop's, the shortcuts, the two
     * people, the clock and the add-ons, in the card's eight languages. Only a
     * `/demo/` build writes it.
     */
    demoJsonPlugin({ ...DEMO_CARD, messages: CARD_MESSAGES }),
  ],
  /*
   * ── THE DEV SERVER, AND THE ONE THING IT PROXIES ──────────────────────────
   *
   * Connected add-on mode reads `GET /api/v1/add-ons`, which is behind
   * `manifests.manage` on a real Adminium SESSION rather than a publishable
   * key. A session is a cookie, and a cookie belongs to an ORIGIN — so the only
   * arrangement in which this works is the app being served from the same
   * origin as the API. In production that is what a hosted surface IS; Adminium
   * serves the bundle itself.
   *
   * `npm run dev:hosted` reproduces that without a surface build: the dev
   * server proxies `/api` to a local Adminium, so the browser signs in through
   * this origin, keeps the cookie on this origin, and the loader's own
   * same-origin fence is exercised for real rather than only in a suite. Point
   * it elsewhere with ADMINIUM_ORIGIN.
   *
   * It is dev-only. `vite build` does not read `server`, so nothing here
   * reaches a bundle — which is why this is not an address `sources.test.ts`
   * has to forgive: that gate walks `src/`, and this file is not in it.
   */
  server: {
    proxy: {
      '/api': {
        target: process.env['ADMINIUM_ORIGIN'] ?? 'http://127.0.0.1:4600',
        changeOrigin: false,
      },
    },
  },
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
          /*
           * The legal kit (MIT, Adminium's) in a chunk of its own too. The
           * lines the law fixes are read through its resolver (`i18n/kit.ts`,
           * so a language a server added reads the words written there), and
           * the resolver holds every one of the kit's word sets in its eight
           * languages, most of them lines this app never shows. They are the
           * kit's words, reviewed in its repo; a chunk that mixed them with
           * the shop's code would read as the shop's.
           */
          if (id.includes("node_modules/@adminiumjs/legal-kit/")) return "legal-kit";
          return undefined;
        },
      },
    },
  },
};

export default defineConfig(config);
