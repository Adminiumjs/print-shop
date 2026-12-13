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
 *    derived tint it measures is the one the shop draws, in each theme, and
 *    the contract button's corner it pins is the shop's own (1.3, kit 1.2).
 *  - It takes the works' Landing pages in the site page format (1.4, kit
 *    1.3), and changes nothing else: a skin for an older minor fits as it is.
 *  - It adds the works' reviews (1.5, plan 91): the route to every review and
 *    the two rules screens, every review and the review mail's page; a skin
 *    for an older minor fits as it is.
 *  - A minor only adds: every released contract stays additive to the
 *    current one (the kit's `assertAdditive`).
 *  - The manifest says the contract the customer side speaks.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { contractProblems, parseContract, type SkinContract } from "@adminiumjs/skin-kit";
import { kebabView } from "@adminiumjs/skin-kit/boot";
import { assertAdditive, checkSkin, contractConformance, diffContracts } from "@adminiumjs/skin-kit/testing";
import { describe, expect, it } from "vitest";

import { SKIN_CONTRACT } from "../../manifest/build.ts";
import { SHOP_ICONS } from "../parts.tsx";
import { ALL_VIEWS, pathOf, placeOf } from "../route.ts";
import { FIXED_ROUTES, FREE_VIEWS, HOST_IDS, RULES_SLOTS, SLOT_HOSTS, SLOT_IDS } from "./props.ts";
import { placeOfRoute } from "./routes.ts";
import { skin } from "./kit.tsx";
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
        // The router's views, and the customer surface's gate drawn in place of any of them.
        views: [...ALL_VIEWS.map(kebabView), "gate"],
        free: FREE_VIEWS.map(kebabView),
      }),
    ).toEqual([]);
    // Each icon it lists is one the shop draws, too.
    expect([...(contract.icons ?? [])].sort()).toEqual([...SHOP_ICONS].sort());
    // Every host the header places is required: a skin can't leave out the nav, the basket or the theme switch.
    expect(contract.slots["header"]?.requiredHosts).toEqual([["nav"], ["basket"], ["theme"]]);
  });

  it("takes its screens from the router: every view is reached by its own path, and only the listed ones are free", () => {
    const codeOf = (view: string) => (view === "product" || view === "design" || view === "blank" ? "business-cards" : view === "page" ? "our-story" : null);
    for (const view of ALL_VIEWS) expect(placeOf(pathOf({ view, code: codeOf(view) })).view, view).toBe(view === "missing" ? "home" : view);
    expect(placeOf("no/such/page").view).toBe("missing");
    const free = FREE_VIEWS.map(kebabView);
    expect(free).toEqual(["home", "products", "templates", "delivery", "find-us", "page", "missing"]);
    // Every view no skin dresses, and the customer surface's gate (no address names it: it is drawn in a view's place).
    expect([...contract.screens.rules].sort()).toEqual([...ALL_VIEWS.map(kebabView).filter((v) => !free.includes(v)), "gate"].sort());
    expect(contract.screens.bare).toEqual([]);
  });

  it("resolves every route it lists to a place of the shop's, and a product route to one product only", () => {
    for (const route of contract.routes) expect(placeOfRoute(route), route).not.toBeNull();
    expect(placeOfRoute("product:business-cards")).toEqual({ view: "product", code: "business-cards" });
    for (const bad of ["product:../x", "product:", "https://example.com", "javascript:alert(1)", "//evil.example", "checkout"]) expect(placeOfRoute(bad), bad).toBeNull();
  });

  it("shows the works' pages at /pages/, in the site format kit 1.3 reads, and resolves a page's route id to its address only", () => {
    expect(parseContract(contract).pages).toEqual({ prefix: "/pages/", format: 2 });
    expect(contract.kit).toBe("1.3");
    expect(placeOfRoute("page:our-story")).toEqual({ view: "page", code: "our-story" });
    expect(pathOf({ view: "page", code: "our-story" })).toBe("pages/our-story");
    expect(placeOf("pages/our-story")).toEqual({ view: "page", code: "our-story" });
    for (const bad of ["page:", "page:Our-Story", "page:a/b", "page:-a", "page:../x", `page:${"a".repeat(81)}`]) expect(placeOfRoute(bad), bad).toBeNull();
    for (const bad of ["pages/Our-Story", "pages/a%2Fb", "pages/%E0%A4%A", "pages/-a", "pages/a/b", "pages"]) expect(placeOf(bad).view, bad).toBe("missing");
  });

  it("reserves every family the shop's own stacks name, and measures the tint the shop draws", () => {
    const tokens = text("src/styles/tokens.css");
    const stack = (name: string) =>
      (new RegExp(`${name}:\\s*([^;]+);`).exec(tokens)?.[1] ?? "")
        .split(",")
        .map((f) => f.trim().replace(/^"|"$/g, ""))
        .filter((f) => !["ui-sans-serif", "system-ui", "sans-serif", "ui-monospace", "monospace"].includes(f));
    expect([...contract.reservedFaces].sort()).toEqual([...stack("--app-font-text"), ...stack("--app-font-mono")].sort());
    // The accent's tint: the accent at 10% light and 20% dark (`--accent-soft`); the pair the shop's chosen chips and the basket button draw on.
    const shares = [...tokens.matchAll(/--accent-soft: color-mix\(in srgb, var\(--accent\) (\d+)%, transparent\);/g)].map((m) => Number(m[1]));
    expect(shares[0]).toBe(10);
    expect(shares.slice(1).every((share) => share === 20) && shares.length > 1).toBe(true);
    expect(contract.derived).toEqual({ "--accent-soft": ["--accent", "--surface", { light: 10, dark: 20 }] });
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
    expect(contract.pages).toEqual({ prefix: "/pages/", format: 2 });
  });

  it("takes its pages in the site format and changes nothing else (1.4, kit 1.3): a 1.3 skin fits as it is", () => {
    // 1.4 against 1.3, as released: 1.5 adds more (below).
    const released = read("skin-contracts/1.3.json") as SkinContract;
    const changes = diffContracts(released, read("skin-contracts/1.4.json") as SkinContract);
    expect(changes.map((c) => `${c.kind} ${c.path} ${c.what}`)).toEqual(["additive pages.format takes its pages in the site format"]);
    const files = (read("skins/fernlight/manifest.json") as { addOn: { skin: { assets: string[] } } }).addOn.skin.assets;
    expect(checkSkin(contract, read("skins/fernlight/skin.json"), files).problems).toEqual([]);
  });

  it("adds the reviews' two rules screens and their route, and changes nothing else (1.5, plan 91): a 1.4 skin fits as it is", () => {
    expect(contract.contract).toBe("1.5");
    expect(contract.kit).toBe("1.3");
    const changes = diffContracts(read("skin-contracts/1.4.json") as SkinContract, contract);
    expect(changes.every((c) => c.kind === "additive"), JSON.stringify(changes)).toBe(true);
    expect(changes.map((c) => c.path).filter((p) => !/route|screen|rules/.test(p))).toEqual([]);
    expect(contract.routes).toContain("reviews");
    expect(contract.screens.rules).toEqual(expect.arrayContaining(["reviews", "review"]));
    expect(skin.isRulesScreen("reviews")).toBe(true);
    expect(skin.isRulesScreen("review")).toBe(true);
    expect(placeOfRoute("reviews")).toEqual({ view: "reviews", code: null });
    const files = (read("skins/fernlight/manifest.json") as { addOn: { skin: { assets: string[] } } }).addOn.skin.assets;
    expect(checkSkin(contract, read("skins/fernlight/skin.json"), files).problems).toEqual([]);
  });

  it("adds the announcement and the footer's own lines in 1.2, and draws no package's announcement on a rules screen", () => {
    // One line of the works' words and its checked link: a page of the shop's, or an https: or mailto: address.
    expect(contract.slots["announcement"]?.props).toEqual({ text: { kind: "text" }, link: { kind: "object", props: { label: { kind: "text" }, to: { kind: "target" } }, optional: true } });
    expect(contract.slots["announcement"]?.words).toEqual(["label"]);
    expect(contract.rulesSlots).toEqual(["header", "footer"]);
    expect(contract.slots["footer"]!.props["lines"]).toEqual({ kind: "list", of: { kind: "text" }, optional: true });
    expect(contract.slots["footer"]!.props["social"]).toEqual({ kind: "list", of: { kind: "object", props: { label: { kind: "text" }, to: { kind: "target" } } }, optional: true });
    // 1.0 and 1.1, as released, have neither.
    for (const minor of ["1.0", "1.1"]) {
      const released = read(`skin-contracts/${minor}.json`) as SkinContract;
      expect(Object.keys(released.slots), minor).not.toContain("announcement");
      expect(Object.keys(released.slots["footer"]!.props), minor).not.toEqual(expect.arrayContaining(["lines"]));
    }
  });

  it("names the hero's title the page's title, keeps a card's price with what it buys, and pins the contract button's corner in 1.3", () => {
    expect(contract.slots["home.hero"]!.props["title"]).toEqual({ kind: "text", heading: 1 });
    expect(contract.slots["product.card"]!.together).toEqual([["fromPrice", "fromNote"]]);
    // The corner the shop draws its contract buttons with, whatever skin is worn.
    expect(contract.contractRadius).toBe(/--app-contract-radius: ([^;]+);/.exec(text("src/styles/tokens.css"))?.[1]);
    // 1.2, as released, says none of it.
    const released = read("skin-contracts/1.2.json") as SkinContract;
    expect([released.kit, released.contractRadius, released.slots["home.hero"]!.props["title"], released.slots["product.card"]!.together]).toEqual(["1.1", undefined, { kind: "text" }, undefined]);
  });
});

describe("packages written for each minor", () => {
  const manifest = read("skins/fernlight/manifest.json") as { addOn: { skin: { assets: string[] } } };
  const files = manifest.addOn.skin.assets;
  /** Fernlight (written for 1.0), as a works' package for another minor of the contract. */
  const fernlight = (minor: string, change: (skin: Record<string, unknown> & { slots: Record<string, unknown> }) => void = () => undefined) => {
    const skin = structuredClone(read("skins/fernlight/skin.json")) as Record<string, unknown> & { slots: Record<string, unknown>; of: { contract: string } };
    skin.of = { ...skin.of, contract: minor };
    change(skin);
    return skin;
  };
  const card = { t: "stack", cls: "card", c: [{ t: "link", to: "{to}", cls: "a", text: "{name}" }, { t: "text", cls: "from", when: "fromPrice", parts: [{ text: "{t.from} " }, { text: "{fromPrice}", mono: true }, { text: " {fromNote}" }] }] };
  const announcement = { t: "stack", cls: "ann", c: [{ t: "text", cls: "line", text: "{text}" }, { t: "link", when: "link", to: "{link.to}", cls: "a", text: "{link.label}" }] };

  it("fits a 1.0 package and a 1.1 package to 1.5 as they are", () => {
    const released = { "1.0": read("skin-contracts/1.0.json") as SkinContract, "1.1": read("skin-contracts/1.1.json") as SkinContract };
    expect(checkSkin(released["1.0"], fernlight("1.0"), files).problems).toEqual([]);
    expect(checkSkin(contract, fernlight("1.0"), files).problems).toEqual([]);
    const withCard = fernlight("1.1", (s) => (s.slots["product.card"] = card));
    expect(checkSkin(released["1.1"], withCard, files).problems).toEqual([]);
    expect(checkSkin(contract, withCard, files).problems).toEqual([]);
  });

  it("fits a 1.2 package that draws the announcement to 1.2, and to no older minor", () => {
    const withAnnouncement = fernlight("1.2", (s) => (s.slots["announcement"] = announcement));
    expect(checkSkin(contract, withAnnouncement, files).problems).toEqual([]);
    expect(checkSkin(read("skin-contracts/1.1.json") as SkinContract, withAnnouncement, files).problems).not.toEqual([]);
    // A link to anything but a target the shop checked is no link at all: an announcement's `to` is never a raw address.
    const scripted = fernlight("1.2", (s) => (s.slots["announcement"] = { t: "link", to: "javascript:alert(1)", text: "{text}" }));
    expect(checkSkin(contract, scripted, files).problems).not.toEqual([]);
  });

  it("fits Fernlight, the stand-in for every installed package, to 1.5 unchanged", () => {
    const skin = read("skins/fernlight/skin.json");
    expect(checkSkin(contract, skin, files).problems).toEqual([]);
    expect(checkSkin(read("skin-contracts/1.4.json") as SkinContract, skin, files).problems).toEqual([]);
    expect(checkSkin(read("skin-contracts/1.3.json") as SkinContract, skin, files).problems).toEqual([]);
    expect(checkSkin(read("skin-contracts/1.2.json") as SkinContract, skin, files).problems).toEqual([]);
  });

  it("refuses from 1.3 a card that shows its price without what it buys, or a hero title drawn as anything but a level-1 heading", () => {
    const released = read("skin-contracts/1.2.json") as SkinContract;
    const priceAlone = fernlight("1.1", (s) => (s.slots["product.card"] = { t: "stack", cls: "card", c: [{ t: "link", to: "{to}", cls: "a", text: "{name}" }, { t: "text", cls: "from", when: "fromPrice", text: "{fromPrice}" }] }));
    expect(checkSkin(released, priceAlone, files).problems).toEqual([]);
    expect(checkSkin(contract, priceAlone, files).problems.map((p) => p.message).join(" ")).toContain("they go together");
    const titleAsText = fernlight("1.0", (s) => (s.slots["home.hero"] = { t: "stack", cls: "hero", c: [{ t: "text", cls: "h", text: "{title}" }, { t: "text", cls: "p", text: "{text}" }] }));
    expect(checkSkin(released, titleAsText, files).problems).toEqual([]);
    expect(checkSkin(contract, titleAsText, files).problems.map((p) => p.message).join(" ")).toContain("is the page's title");
  });
});
