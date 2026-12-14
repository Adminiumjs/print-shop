/**
 * The staff config this page's install is served (`surface-config.json`),
 * read with the kit: which database the works' tables are in, their real
 * names, the zone and money, who is signed in and the token their writes
 * carry, the add-ons on. `null` is a complete answer: an unbound surface and
 * an older Adminium both give it, and the works' start says so.
 */
import { loadStaffConfig as loadServed, type StaffConfig } from "@adminiumjs/app-kit/staff";

import { setServedWords } from "../../i18n/served.ts";
import { HOSTED, SURFACE_SIDE } from "../../surface.ts";

export type { StaffAccess, StaffAddOn, StaffConfig, StaffKit, StaffPayments, TableAction } from "@adminiumjs/app-kit/staff";

/** What the document says beside the config: the words people changed in Adminium, and the server's own languages. */
export function onStaffDocument(doc: Record<string, unknown>): void {
  setServedWords(doc, "staff");
}

/** The staff config, asked at this install's own mount (`pathname`), so a later install never reads the first one's. */
export function loadStaffConfig(): Promise<StaffConfig | null> {
  return loadServed({ hosted: HOSTED && SURFACE_SIDE === "staff", base: import.meta.env.BASE_URL, pathname: location.pathname, onDocument: onStaffDocument });
}
