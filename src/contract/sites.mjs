// SPDX-License-Identifier: AGPL-3.0-only
/**
 * Preloaded into the contract's Adminium (`node --import`) only when the
 * contract asks for a server with sites, or one without, by name
 * (`ADMINIUM_EXPERIMENTAL_SITES`, the pages contract's two servers).
 *
 * The e2e boot script (`apps/e2e/scripts/e2e-server.mjs` of the checkout)
 * seals the server's own environment: it hands the server a few variables of
 * its own and nothing it was started with, so the switch never reaches it.
 * Here the script's text is read as it loads, and the switch is written into
 * the environment it hands the server, beside the public API's origins. If
 * the script no longer says that line, the boot fails, by name, rather than
 * running a server without the switch asked for. Nothing else is touched.
 * Never used outside the pages contract.
 */
import { register } from "node:module";
import { isMainThread } from "node:worker_threads";

/** The line of the script's sealed environment the switch is written beside. */
const ANCHOR = "ADMINIUM_PUBLIC_API_ORIGINS:";
const SCRIPT = /[\\/]apps[\\/]e2e[\\/]scripts[\\/]e2e-server\.mjs$/;

let sites;

if (isMainThread) {
  const asked = process.env.ADMINIUM_EXPERIMENTAL_SITES;
  if (asked !== undefined && asked !== "") register(import.meta.url, { data: { sites: asked } });
}

/** In the loader's own thread: the switch the contract asked for. */
export function initialize(data) {
  sites = data.sites;
}

/** The e2e script, with the switch in the environment it hands the server; every other module as it is. */
export async function load(url, context, nextLoad) {
  const loaded = await nextLoad(url, context);
  if (sites === undefined || !SCRIPT.test(url)) return loaded;
  const text = typeof loaded.source === "string" ? loaded.source : new TextDecoder().decode(loaded.source);
  if (!text.includes(ANCHOR)) throw new Error(`sites.mjs: ${url} no longer says ${ANCHOR}, so the server cannot be handed ADMINIUM_EXPERIMENTAL_SITES`);
  return { ...loaded, source: text.replace(ANCHOR, `ADMINIUM_EXPERIMENTAL_SITES: ${JSON.stringify(sites)}, ${ANCHOR}`) };
}
