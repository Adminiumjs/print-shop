/**
 * The one request the shop makes outside its public client: Adminium's legal
 * texts for this install (`GET /api/v1/public/legal`, 0.3.86), which the
 * client does not name yet. The same Adminium the client talks to (the
 * `baseUrl` the shop's config names), with the shop's own publishable key,
 * and nothing else: no session, no body. Any refusal, an older Adminium's 404
 * or no answer reads as "none kept", and the shop shows its own settings
 * texts.
 */
import { legalAnswerOf, type LegalAnswer } from "./legal-texts.ts";

export async function readLegal(baseUrl: string, publishableKey: string, fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis)): Promise<LegalAnswer | null> {
  try {
    const res = await fetchImpl(`${baseUrl}/api/v1/public/legal`, { headers: { authorization: `Bearer ${publishableKey}` }, cache: "no-store" });
    return res.ok ? legalAnswerOf(await res.json()) : null;
  } catch {
    return null;
  }
}
