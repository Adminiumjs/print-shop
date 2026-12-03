/**
 * THE SHOP'S SKIN CONTRACT, HELD TO THE SHOP'S OWN CODE.
 *
 *  - `public/skin-contract.json` is a contract the kit reads, served beside
 *    the customer side's `index.html` (where Adminium reads it), and the
 *    released copy of its version in `skin-contracts/` is the same file.
 *  - It says what the shop's code does (the kit's `contractConformance`): the
 *    slots, hosts, hosts per slot, rules slots, routes, words and icons of
 *    `props.ts`, `hosts.tsx`, `routes.ts`, `slot.tsx` and `parts.tsx`.
 *  - Its screens come from the shop's router, not its manifest (N3): every
 *    view the address bar can name is in exactly one of rules, bare and free,
 *    and every one of them is reached by its own path.
 *  - Every route it lists resolves to a place of the shop's; a product route
 *    names one product and nothing else.
 *  - The faces it reserves are every family the shop's own stacks name; the
 *    derived tint it measures is the one the shop draws.
 *  - A minor only adds: every released contract stays additive to the
 *    current one (the kit's `assertAdditive`).
 *  - The manifest says the contract the customer side speaks.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { contractProblems, parseContract, type SkinContract } from "@adminiumjs/skin-kit";
import { kebabView } from "@adminiumjs/skin-kit/boot";
import { assertAdditive, contractConformance } from "@adminiumjs/skin-kit/testing";
import { describe, expect, it } from "vitest";

import { SKIN_CONTRACT } from "../../manifest/build.ts";
import { SHOP_ICONS } from "../parts.tsx";
import { ALL_VIEWS, pathOf, placeOf } from "../route.ts";
import { FIXED_ROUTES, FREE_VIEWS, HOST_IDS, RULES_SLOTS, SLOT_HOSTS, SLOT_IDS } from "./props.ts";
import { placeOfRoute } from "./routes.ts";
import { WORDS } from "./slot.tsx";

const root = join(__dirname, "..", "..", "..");
const text = (path: string): string => readFileSync(join(root, path), "utf8");
const read = (path: string): unknown => JSON.parse(text(path));
const contract = read("public/skin-contract.json") as SkinContract;

/** Each slot's own word keys, as `slot.tsx` hands them. */
const words = Object.fromEntries(SLOT_IDS.map((id) => [id, Object.keys(WORDS[id](((key: string) => key) as never))]));

describe("the shop's skin contract", () => {
  it("is a contract the kit reads, and the released copy of its version is the same file", () => {
    expect(contractProblems(contract)).toEqual([]);
    expect(parseContract(contract).app).toBe("printing");
    expect(text(`skin-contracts/${contract.contract}.json`)).toBe(text("public/skin-contract.json"));
  });

  it("says what the shop's own code draws, and every view of its router is a rules, bare or free screen", () => {
    expect(
      contractConformance(contract, {
        slots: SLOT_IDS,
        hosts: HOST_IDS,
        slotHosts: SLOT_HOSTS as Record<string, readonly string[]>,
        rulesSlots: RULES_SLOTS,
        routes: FIXED_ROUTES,
        icons: SHOP_ICONS,
        words,
        views: ALL_VIEWS.map(kebabView),
        free: FREE_VIEWS.map(kebabView),
      }),
    ).toEqual([]);
    // Each icon it lists is one the shop draws, too.
    expect([...(contract.icons ?? [])].sort()).toEqual([...SHOP_ICONS].sort());
    // Every host the header places is required: a skin can't leave out the nav, the basket or the theme switch.
    expect(contract.slots["header"]?.requiredHosts).toEqual([["nav"], ["basket"], ["theme"]]);
  });

  it("takes its screens from the router: every view is reached by its own path, and only the listed ones are free", () => {
    for (const view of ALL_VIEWS) expect(placeOf(pathOf({ view, code: view === "product" || view === "design" || view === "blank" ? "business-cards" : null })).view, view).toBe(view === "missing" ? "home" : view);
    expect(placeOf("no/such/page").view).toBe("missing");
    const free = FREE_VIEWS.map(kebabView);
    expect(free).toEqual(["home", "products", "templates", "delivery", "find-us", "missing"]);
    expect([...contract.screens.rules].sort()).toEqual(ALL_VIEWS.map(kebabView).filter((v) => !free.includes(v)).sort());
    expect(contract.screens.bare).toEqual([]);
  });

  it("resolves every route it lists to a place of the shop's, and a product route to one product only", () => {
    for (const route of contract.routes) expect(placeOfRoute(route), route).not.toBeNull();
    expect(placeOfRoute("product:business-cards")).toEqual({ view: "product", code: "business-cards" });
    for (const bad of ["product:../x", "product:", "https://example.com", "javascript:alert(1)", "//evil.example", "checkout"]) expect(placeOfRoute(bad), bad).toBeNull();
  });

  it("reserves every family the shop's own stacks name, and measures the tint the shop draws", () => {
    const tokens = text("src/styles/tokens.css");
    const stack = (name: string) =>
      (new RegExp(`${name}:\\s*([^;]+);`).exec(tokens)?.[1] ?? "")
        .split(",")
        .map((f) => f.trim().replace(/^"|"$/g, ""))
        .filter((f) => !["ui-sans-serif", "system-ui", "sans-serif", "ui-monospace", "monospace"].includes(f));
    expect([...contract.reservedFaces].sort()).toEqual([...stack("--app-font-text"), ...stack("--app-font-mono")].sort());
    // The accent's tint, light: the accent at 10% (`--accent-soft`); the pair the shop's chosen chips and the basket button draw on.
    expect(tokens).toMatch(/--accent-soft: color-mix\(in srgb, var\(--accent\) 10%, transparent\);/);
    expect(contract.derived).toEqual({ "--accent-soft": ["--accent", "--surface", 10] });
    expect(contract.aaPairs).toEqual([{ fg: "--accent", on: "--accent-soft", need: 4.5 }]);
  });

  it("keeps the legal band and the main content guarded, never a slot or a host", () => {
    expect(contract.guards).toEqual(["[data-kit-band]", "main.mp-main"]);
    for (const id of Object.keys(contract.slots)) expect(id).not.toMatch(/legal|contract|page\.text/);
    expect(Object.keys(contract.hosts)).not.toContain("legal");
  });

  it("only adds within a major", () => {
    for (const file of readdirSync(join(root, "skin-contracts"))) {
      const released = read(join("skin-contracts", file)) as SkinContract;
      if (released.contract.split(".")[0] === contract.contract.split(".")[0]) expect(() => assertAdditive(released, contract), file).not.toThrow();
    }
  });

  it("is the contract the manifest says the customer side speaks, with the owner's pages at /pages/", () => {
    expect(contract.contract).toBe(SKIN_CONTRACT);
    const manifest = read("manifest.json") as { frontends: { side: string; skin?: { contract: string } }[] };
    expect(manifest.frontends.find((f) => f.side === "customer")?.skin?.contract).toBe(contract.contract);
    expect(manifest.frontends.find((f) => f.side === "staff")?.skin).toBeUndefined();
    expect(contract.pages).toEqual({ prefix: "/pages/" });
  });
});
