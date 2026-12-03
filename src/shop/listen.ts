/**
 * The shop's own fetch: every request of the shop's door that is not the
 * public client's (the works' Landing pages, read beside the shop at the
 * paths the served config names) goes through the page's own fetch, or the
 * one a test stands in with.
 */

/** The page's own fetch, asked for at the moment of sending (a test may stand in for it). */
export function pageFetch(base: typeof fetch | undefined): typeof fetch {
  return ((input: RequestInfo | URL, init?: RequestInit) => (base ?? globalThis.fetch)(input, init)) as typeof fetch;
}
