/**
 * The demo's customer surface, for the visual run: `?gate=closed`,
 * `?gate=sign-in` or `?gate=not-member` draws the shop behind that gate
 * (`shop/gate.ts`), as a works' surface switched off, for customers who sign
 * in, or for invited ones would. Read once as the page opens. Anything else,
 * or nothing, is the open shop the demo always was.
 *
 * DEMO BUILD ONLY: nothing in a real build imports it.
 */
import type { SurfaceGate } from "../shop/port.ts";

const OPENED_WITH = typeof window === "undefined" ? "" : window.location.search;
const GATES: readonly SurfaceGate[] = ["closed", "sign-in", "not-member"];

/** The gate the demo was opened behind, or null. */
export function demoGate(search: string = OPENED_WITH): SurfaceGate | null {
  const asked = new URLSearchParams(search).get("gate");
  return (GATES as readonly (string | null)[]).includes(asked) ? (asked as SurfaceGate) : null;
}
