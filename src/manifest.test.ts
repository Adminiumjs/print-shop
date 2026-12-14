/**
 * `manifest.json`, put through the validator the PRODUCT runs.
 *
 * ── WHY THIS FILE EXISTS ───────────────────────────────────────────────────
 *
 * [Added 2026-08-21, fleet rollout.] Thirteen of the fifteen marketplace repos
 * had NOTHING that read `manifest.json`. That is how they came to carry three
 * incompatible dialects — 18 to 415 issues each against the product's own
 * validator — with every suite green: nothing ever looked. Two of the thirteen
 * are still invalid as this lands, and this file is what says so out loud
 * instead of leaving it to an audit somebody has to remember to run.
 *
 * ── WHICH VALIDATOR ────────────────────────────────────────────────────────
 *
 * The published `@adminiumjs/manifest`, pinned exactly to this app's floor
 * (`compatibility.minAdminiumVersion`): the validator of the oldest engine the
 * app installs on. It is a devDependency and only tests import it, and
 * `manifest-floor.test.ts` holds its version to the floor.
 *
 * SYNCED FILE — edit it in `workplan/tools/manifest-gate/` and re-run the
 * rollout. A per-repo edit drifts and nothing will notice.
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  MANIFEST_CAPABILITIES,
  MANIFEST_CATEGORIES,
  MANIFEST_VERSION,
  RESERVED_KEYS,
  validateManifest,
} from "@adminiumjs/manifest";
import { describe, expect, it } from "vitest";

import manifest from "../manifest.json";

/* ─────────────────────────────────────────────────────────────────────────── */
/*  THE SCHEMA, ON EVERY MACHINE                                               */
/* ─────────────────────────────────────────────────────────────────────────── */

describe("manifest.json passes the validator of its floor, always", () => {
  const result = validateManifest(manifest);

  it("validates against the frozen v1 schema with no issues at all", () => {
    // The issue LIST, not a bare boolean: a failure that prints
    // `expected true, got false` costs a debugging session that printing the
    // issues does not.
    expect(result.ok ? [] : result.issues).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it("is an app at the frozen spec version, keyed outside the reserved set", () => {
    expect(manifest.kind).toBe("app");
    expect(manifest.manifestVersion).toBe(MANIFEST_VERSION);
    expect(RESERVED_KEYS as readonly string[]).not.toContain(manifest.key);
  });

  it("is first-party, which is the only publisher v1 accepts", () => {
    expect(manifest.publisher.id).toBe("adminium");
  });

  it("takes its facets and capabilities from the closed vocabularies", () => {
    for (const facet of manifest.categories) {
      expect(MANIFEST_CATEGORIES as readonly string[]).toContain(facet);
    }
    // Read through a cast, not off the import. `capabilities` is OPTIONAL in
    // the schema, and TypeScript infers the JSON module's type from the file it
    // finds — so on the two manifests that omit it, `manifest.capabilities` is
    // not a property error but a COMPILE error, in a file synced to all
    // fifteen. `?? []` does not help; the access itself is what fails.
    const capabilities = (manifest as { capabilities?: readonly string[] }).capabilities ?? [];
    for (const cap of capabilities) {
      expect(MANIFEST_CAPABILITIES as readonly string[]).toContain(cap);
    }
  });

  it("refuses real mistakes, so it is wired up and not a stub", () => {
    // A validator nobody has watched REFUSE something might not be wired up at
    // all: an import that resolved to `{ validateManifest: () => ({ ok: true }) }`
    // would look exactly like the case above passing.
    for (const patch of [
      { publisher: { ...manifest.publisher, id: "somebody-else" } },
      { addOn: { attaches: [], provides: [] } },
      { manifestVersion: 2 },
      { categories: ["not-a-facet"] },
      { capabilities: ["telepathy"] },
      { frontends: [] },
    ]) {
      expect(validateManifest({ ...manifest, ...patch }).ok, JSON.stringify(patch)).toBe(false);
    }
  });
});

/* ─────────────────────────────────────────────────────────────────────────── */
/*  THE THREE SIDES, MADE CHECKABLE                                            */
/* ─────────────────────────────────────────────────────────────────────────── */

/**
 * The dashboard is mandatory and comes from Adminium, so it is never declared
 * here. What a manifest declares is the OPTIONAL halves, and the rule that
 * makes the taxonomy meaningful is that at least one exists: an app with
 * neither is not a micro-SaaS, it is a schema.
 */
describe("it declares which sides it ships", () => {
  const frontends = manifest.frontends as { side: string; kind: string; entry?: string }[];

  it("ships at least one side, which is what makes it an app and not a schema", () => {
    expect(frontends.length).toBeGreaterThanOrEqual(1);
  });

  it("declares each side at most once", () => {
    const sides = frontends.map((f) => f.side);
    expect(sides.length, `repeated side: ${sides.join(", ")}`).toBe(new Set(sides).size);
  });

  it("names no dashboard side — that half is Adminium's and is never optional", () => {
    expect(frontends.map((f) => f.side)).not.toContain("dashboard");
  });

  it("gives every declared side something to load", () => {
    // `entry` is OPTIONAL in the schema and present on every app in the fleet.
    // A side with nothing to load is a side the installer cannot serve, so this
    // is deliberately stricter than the spec.
    for (const frontend of frontends) {
      expect(typeof frontend.entry, `${frontend.side} has no entry`).toBe("string");
      expect((frontend.entry ?? "").length, `${frontend.side} entry is blank`).toBeGreaterThan(0);
    }
  });
});

/* ─────────────────────────────────────────────────────────────────────────── */
/*  MISTAKES THAT ARE CORRECTLY SHAPED AND STILL WRONG                         */
/* ─────────────────────────────────────────────────────────────────────────── */

interface Column {
  ref: string;
  type: string;
  references?: string;
}

/**
 * A schema constrains SHAPES. Each document below is correctly shaped and still
 * wrong, so both validators accept it — which is exactly the gap a gate written
 * around the schema leaves open.
 */
describe("mistakes the schema cannot see", () => {
  const tables = manifest.requiredSchema.tables as { ref: string; columns: Column[] }[];
  const byRef = new Map(tables.map((t) => [t.ref, t]));
  const pages = manifest.pages as { ref: string; bindings?: Record<string, string> }[];

  it("gives every table a distinct ref", () => {
    const refs = tables.map((t) => t.ref);
    expect(refs.length, `duplicate table refs: ${refs.join(", ")}`).toBe(new Set(refs).size);
  });

  it("gives every page a distinct ref", () => {
    // Two pages with one ref is an install that silently drops a screen.
    const refs = pages.map((p) => p.ref);
    expect(refs.length, `duplicate page refs: ${refs.join(", ")}`).toBe(new Set(refs).size);
  });

  it("names each facet once", () => {
    expect(manifest.categories.length).toBe(new Set(manifest.categories).size);
  });

  it("gives every table a distinct column ref", () => {
    for (const table of tables) {
      const refs = table.columns.map((c) => c.ref);
      expect(refs.length, `${table.ref} repeats a column: ${refs.join(", ")}`).toBe(
        new Set(refs).size,
      );
    }
  });

  it("points every foreign key at a table it also declares", () => {
    for (const table of tables) {
      for (const column of table.columns) {
        if (column.type !== "fk") continue;
        expect(byRef.has(column.references ?? ""), `${table.ref}.${column.ref}`).toBe(true);
      }
    }
  });

  it("binds every page to a table it declares", () => {
    for (const page of pages) {
      for (const target of Object.values(page.bindings ?? {})) {
        expect(byRef.has(target), `${page.ref} → ${target}`).toBe(true);
      }
    }
  });
});

/* ─────────────────────────────────────────────────────────────────────────── */
/*  THE VALIDATOR MUST NOT REACH THE SHIPPED BUNDLE                            */
/* ─────────────────────────────────────────────────────────────────────────── */

/**
 * The validator (`@adminiumjs/manifest`) and `zod` are devDependencies, and
 * `src/testing/` holds test-only helpers. One import from a screen would put
 * them into a customer's browser.
 *
 * Asserted HERE rather than in a `sources.test.ts`, because most repos in this
 * fleet do not have one. A gate that depends on a file that may not exist is
 * not a gate, and the barrel's own header would be claiming something untrue.
 */
describe("nothing shipped can reach the test-only directory", () => {
  const SRC = fileURLToPath(new URL(".", import.meta.url));
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((entry) => {
      const full = join(dir, entry);
      return statSync(full).isDirectory() ? walk(full) : [full];
    });

  const shipped = walk(SRC).filter(
    (f) => /\.(ts|tsx)$/.test(f) && !f.includes(".test.") && !f.includes(`${"testing"}/`),
  );

  it("read something, so an empty result is never a pass", () => {
    expect(shipped.length).toBeGreaterThan(0);
  });

  it("imports neither testing/, zod nor the validator from any shipped source", () => {
    const offenders = shipped.filter((file) => {
      const code = readFileSync(file, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, " ")
        .replace(/(^|[^:])\/\/.*$/gm, "$1");
      return /from\s+['"][^'"]*\/testing\/|from\s+['"](zod|@adminiumjs\/manifest)['"]/.test(code);
    });
    expect(offenders.map((f) => f.slice(SRC.length))).toEqual([]);
  });
});
