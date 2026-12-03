/**
 * The shop's ears for its customer surface: every request of the shop's
 * clients goes through the page's own fetch, and each answer is read for a
 * refusal for the surface's own reason (`SURFACE_SIGN_IN_REQUIRED`,
 * `SURFACE_NOT_MEMBER`, `SURFACE_CLOSED`) before the client reads it, so the
 * shop draws its gate whichever request was refused (`gate.ts`).
 */
import type { SurfaceGate } from "./port.ts";

/** The public API's refusals for a customer surface's own reasons, and the gate the shop draws for each. */
export const SURFACE_REFUSALS: Readonly<Record<string, SurfaceGate>> = {
  SURFACE_SIGN_IN_REQUIRED: "sign-in",
  SURFACE_NOT_MEMBER: "not-member",
  SURFACE_CLOSED: "closed",
};

/**
 * The shop's fetch, listening for what Adminium says of the customer surface: a request refused for the surface's
 * own reason (read from the answer itself, wherever it comes from: the catalogue, an order, a sign-in that ended).
 * The answer goes on to the client untouched.
 */
export function listenForSurface(base: typeof fetch | undefined, refused: (gate: SurfaceGate) => void): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    // The page's own fetch, asked for at the moment of sending (a test may stand in for it).
    const res = await (base ?? globalThis.fetch)(input, init);
    try {
      if (res.status !== 401 && res.status !== 403) return res;
      const copy = typeof res.clone === "function" ? res.clone() : null;
      if (copy === null) return res;
      const body = (await copy.json()) as { error?: { code?: unknown } } | null;
      const code = body?.error?.code;
      const gate = typeof code === "string" && Object.hasOwn(SURFACE_REFUSALS, code) ? SURFACE_REFUSALS[code] : undefined;
      if (gate !== undefined) refused(gate);
    } catch {
      // not an answer the shop can read: the client says what it was
    }
    return res;
  }) as typeof fetch;
}
