/**
 * The manifest validator is the one of this app's floor: its exact pin and
 * `compatibility.minAdminiumVersion` move together, in the commit that raises
 * the floor (with the engine ref of `.github/workflows/contract.yml`). The
 * suite is the kit's.
 */
import { fileURLToPath } from "node:url";

import { manifestFloorTests } from "@adminiumjs/app-kit/testing";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("..", import.meta.url));

manifestFloorTests({ vitest: { describe, expect, it }, root });
