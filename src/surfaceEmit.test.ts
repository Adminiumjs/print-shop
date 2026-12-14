/**
 * The staff side's `surface.json` names who Adminium offers the Skin row to (Adminium 0.3.91 reads `requires`): a
 * write of the settings' `skin` column, which the owner holds and the works' other roles don't.
 */
import { describe, expect, it } from "vitest";

import { buildSurfaceJson } from "@adminiumjs/app-kit/vite";
import { MESSAGES } from "./i18n/messages/index.ts";
import { buildManifest } from "./manifest/build.ts";
import { SKIN_REQUIRES } from "./studio/nav.ts";
import { APP_KEY, APP_LABEL_KEY, SURFACE_NAV } from "./surface-nav.ts";

type Role = { key: string; permissions: string[]; limits?: Record<string, { writable?: string[] }> };
type Table = { ref: string; columns: { ref: string }[] };

const staff = buildSurfaceJson("staff", { appKey: APP_KEY, appLabelKey: APP_LABEL_KEY, nav: SURFACE_NAV, messages: MESSAGES });

describe("the staff side's surface.json", () => {
  it("offers the Skin row only to who may change the skin, every other row to all the works' staff", () => {
    expect(SKIN_REQUIRES).toBe("column:@settings.skin:update");
    expect(staff.nav.filter((row) => row.requires !== undefined).map((row) => [row.id, row.requires])).toEqual([["skin", SKIN_REQUIRES]]);
  });

  it("names a column the settings have, which the owner writes and no other role of the works does", () => {
    const manifest = buildManifest() as { roles: Role[]; requiredSchema: { tables: Table[] } };
    const settings = manifest.requiredSchema.tables.find((table) => table.ref === "settings");
    expect(settings?.columns.map((column) => column.ref)).toContain("skin");
    const writes = (role: Role) => role.permissions.includes("table:@settings:update") && (role.limits?.["settings"]?.writable?.includes("skin") ?? true);
    expect(manifest.roles.filter(writes).map((role) => role.key)).toEqual(["owner"]);
  });
});
