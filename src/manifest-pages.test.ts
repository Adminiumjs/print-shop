/**
 * Every page this app declares can be built from this app's own tables: the
 * product's own check, from the built engine of the checkout `ADMINIUM_REPO`
 * names (or a sibling `adminium`). CI sets `ADMINIUM_REQUIRE_VALIDATOR`, which
 * turns a missing engine into a failure. The suite is the kit's.
 */
import { fileURLToPath } from "node:url";

import { manifestPagesTests } from "@adminiumjs/app-kit/testing";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("..", import.meta.url));

manifestPagesTests({
  vitest: { describe, expect, it },
  root,
  engineRoot: process.env.ADMINIUM_REPO || fileURLToPath(new URL("../../adminium", import.meta.url)),
});
