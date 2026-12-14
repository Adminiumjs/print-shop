/**
 * `manifest.json`, put through the validator of this app's floor (the
 * published `@adminiumjs/manifest`, pinned exactly; `manifest-floor.test.ts`
 * holds it to the floor), and no shipped source reaching a test-only module.
 * The suite is the kit's.
 */
import { fileURLToPath } from "node:url";

import { manifestTests } from "@adminiumjs/app-kit/testing";
import * as manifest from "@adminiumjs/manifest";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("..", import.meta.url));

manifestTests({ vitest: { describe, expect, it }, validator: manifest, root });
