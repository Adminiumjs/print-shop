// @vitest-environment jsdom
/**
 * THE SKIN PANE, DRAWN (comp P7 C, CD55): its bar, the four skins, the
 * colours with what the shop shows, the faces and corners, the home page, the
 * announcement and the footer; every field marks the pane changed, a field that
 * can't be saved keeps "Make it live" off and the bar names it, "Make it live"
 * writes only what changed; an install a release behind is told to update; the
 * whole pane passes axe; the thumbnails and samples are drawn in the skins' own
 * faces (the same `@font-face` rules as their sheets).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { act } from "react";
import { describe, expect, it } from "vitest";

import { LOOK_COLUMNS } from "../../shop/theme.ts";
import type { WornPackage } from "../door.ts";
import { fixture } from "../testing/fixture.ts";
import { FakeDoor } from "../testing/fakeDoor.ts";
import { button, click, freshPage, mount, settle, sweep, text, toasts, type } from "../testing/render.tsx";

freshPage();

/** Marlow Press on this release: every look column on its settings row, empty. */
function door(roles: string[] = ["owner"], more: Record<string, unknown> = {}): FakeDoor {
  const data = fixture();
  data.settings = { ...data.settings!, ...Object.fromEntries(LOOK_COLUMNS.map((c) => [c, null])), ...more };
  return new FakeDoor({ roles, data });
}

/** The owner's door, the shop wearing `pkg` (null: none), and Studio's Skins open to them or not. */
function wearing(pkg: WornPackage | null, mayOpen: boolean): FakeDoor {
  return Object.assign(door(), { skinPackage: async () => pkg, mayOpenStudioSkins: async () => mayOpen });
}

/** Choose an option of a select, as a person does: React hears its change. */
async function pick(select: HTMLSelectElement, value: string): Promise<void> {
  await act(async () => {
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await settle();
}

const bar = () => document.querySelector(".wk-skin-bar-line")?.textContent ?? "";
const makeLive = () => button("Make it live")!;
const field = (id: string) => document.getElementById(id) as HTMLInputElement;

describe("the Skin pane", () => {
  it("opens with everything live, Press chosen, and passes axe", async () => {
    await mount(door(), "skin");
    expect(document.querySelector("h1")?.textContent).toBe("Skin");
    expect(bar()).toBe("Everything here is live.");
    expect(makeLive().disabled).toBe(true);
    const radios = [...document.querySelectorAll<HTMLInputElement>('[role="radiogroup"] input[name="wk-skin-pick"]')];
    expect(radios.map((r) => r.closest("label")!.querySelector(".wk-skin-thumb-name")!.textContent)).toEqual(["Press", "Poster", "Editorial", "Letterpress"]);
    expect(radios.map((r) => r.checked)).toEqual([true, false, false, false]);
    // Each thumbnail is a picture in the owner's colours, never read out.
    expect(document.querySelectorAll(".wk-skin-thumb svg[aria-hidden='true']")).toHaveLength(4);
    await sweep("the Skin pane");
  });

  it("marks a change, names it, and writes only that on Make it live", async () => {
    const d = door();
    await mount(d, "skin");
    await click(document.querySelectorAll<HTMLInputElement>('input[name="wk-skin-pick"]')[3]!);
    await type(field("wk-skin-c-accent-light"), "#1a2a55");
    expect(bar()).toBe("Not live yet: skin, colours. Customers still see the live shop.");
    expect(makeLive().disabled).toBe(false);
    await click(makeLive());
    expect(d.of("updateSettings")).toEqual([{ id: 1, values: { skin: "letterpress", accent: "#1a2a55" } }]);
    expect(toasts()).toContain("Live. Customers see it now.");
    expect(bar()).toBe("Everything here is live.");
  });

  it("says what the shop shows for a colour that would not read, and keeps an invalid one from being saved", async () => {
    await mount(door(), "skin");
    await type(field("wk-skin-c-accent-light"), "#ffe066");
    const shown = document.getElementById("wk-skin-c-accent-light-msg")!.textContent!;
    expect(shown).toMatch(/^Shown as #[0-9a-f]{6} so text stays readable\.$/);
    expect(shown).not.toContain("#ffe066");
    await type(field("wk-skin-c-bg-dark"), "night");
    expect(field("wk-skin-c-bg-dark").getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById("wk-skin-c-bg-dark-msg")!.textContent).toContain("Not a hex colour");
    expect(bar()).toBe("Can't be made live until these are fixed: Page background, dark theme.");
    expect(makeLive().disabled).toBe(true);
  });

  it("orders the home page's sections from the keyboard, the focus following the row", async () => {
    const d = door(["owner"], { home_page: true });
    await mount(d, "skin");
    const names = () => [...document.querySelectorAll(".wk-skin-item-name")].map((n) => n.textContent);
    expect(names()).toEqual(["Welcome", "What we print", "Reasons to order"]);
    await click(button("Move Reasons to order up"));
    expect(names()).toEqual(["Welcome", "Reasons to order", "What we print"]);
    expect(document.activeElement?.id).toBe("wk-skin-sec-benefits-up");
    await click(document.querySelector('[role="switch"][aria-labelledby="wk-skin-sec-hero-name"]'));
    expect(bar()).toBe("Not live yet: home page. Customers still see the live shop.");
    await click(makeLive());
    expect(d.of("updateSettings")).toEqual([{ id: 1, values: { home_sections: "-hero,benefits,kinds" } }]);
  });

  it("keeps an announcement link without words, or an address the shop would not draw, from being saved", async () => {
    await mount(door(), "skin");
    await type(field("wk-skin-ann-text"), "Proofs by e-mail within the hour");
    const link = field("wk-skin-ann-link") as unknown as HTMLSelectElement;
    expect([...link.options].map((o) => o.textContent)).toEqual(["No link", "All products", "Sample packs", "Templates & sizes", "Delivery & collection", "Find us", "Follow an order", "A web or e-mail address"]);
    await pick(link, "address");
    await type(field("wk-skin-ann-address"), "javascript:alert(1)");
    expect(document.getElementById("wk-skin-ann-address-help")!.textContent).toBe("This address can't be used. Use a full https: or mailto: address.");
    expect(makeLive().disabled).toBe(true);
    await type(field("wk-skin-ann-address"), "https://marlow.example/news");
    expect(bar()).toBe("Can't be made live until these are fixed: Link words.");
    await type(field("wk-skin-ann-label"), "News");
    expect(makeLive().disabled).toBe(false);
  });

  it("adds footer lines and links, and refuses a link that is no https: address", async () => {
    const d = door();
    await mount(d, "skin");
    await click(button("Add a line"));
    await type(document.querySelector('input[aria-label="Contact line 1"]'), "3 Market Square, Marlow");
    await click(button("Add a link"));
    await type(document.querySelector('input[aria-label="Address of link 1"]'), "instagram.com/marlowpress");
    expect(text()).toContain("Use a full https: address.");
    expect(makeLive().disabled).toBe(true);
    await type(document.querySelector('input[aria-label="Address of link 1"]'), "https://instagram.com/marlowpress");
    await click(makeLive());
    expect(d.of("updateSettings")).toEqual([{ id: 1, values: { footer_contact: "3 Market Square, Marlow", footer_links: "Instagram https://instagram.com/marlowpress" } }]);
  });

  it("says nothing of a package while the shop wears none", async () => {
    await mount(wearing(null, true), "skin");
    expect(document.querySelector(".wk-skin-note")).toBeNull();
  });

  it("says which package the shop wears over its skin, and offers Studio's Skins only to who may open it", async () => {
    await mount(wearing({ name: "Fernlight", server: false }, false), "skin");
    const note = () => document.querySelector(".wk-skin-note")!;
    expect(note().getAttribute("data-set")).toBe("shop");
    expect(note().querySelector("p")!.textContent).toBe(
      "Your own skin package is worn over Press: Fernlight. Its layout is the package's; your colours and corners still apply, and its own faces stay. It is chosen in Studio › Skins.",
    );
    expect(note().querySelector("a")).toBeNull();
    await mount(wearing({ name: "Fernlight", server: false }, true), "skin");
    const link = note().querySelector("a")!;
    expect(link.textContent).toBe("Open Studio › Skins");
    expect(link.getAttribute("href")).toBe("/studio/add-ons#skins");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener");
    await sweep("the Skin pane, a package worn");
  });

  it("says the server's admin chose the package for every shop, and who may change it", async () => {
    await mount(wearing({ name: "Fernlight", server: true }, false), "skin");
    const note = document.querySelector(".wk-skin-note")!;
    expect(note.getAttribute("data-set")).toBe("server");
    expect(note.querySelector("p")!.textContent).toBe(
      "Fernlight was chosen by the server's admin for every shop, over Press. Its layout is the package's; your colours and corners still apply. Only someone who manages Studio can change it.",
    );
    expect(note.querySelector("a")).toBeNull();
    await mount(wearing({ name: "Fernlight", server: true }, true), "skin");
    expect(document.querySelector(".wk-skin-note a")!.textContent).toBe("Open Studio › Skins");
  });

  it("tells an install a release behind to update, and shows nobody but the owner the pane", async () => {
    await mount(new FakeDoor(), "skin");
    expect(text()).toContain("Update Print Shop to choose a skin and its colours here");
    expect(button("Make it live")).toBeUndefined();
    await mount(door(["press"]), "skin");
    expect(document.querySelector(".wk-skin")).toBeNull();
    expect([...document.querySelectorAll(".wk-nav-item")].map((n) => n.textContent)).not.toContain("Skin");
  });
});

describe("the pane's faces", () => {
  it("are the skins' own @font-face rules, byte for byte", () => {
    const root = join(__dirname, "..", "..", "..");
    const faces = (css: string) => css.match(/@font-face \{[^}]*\}/g) ?? [];
    const pane = faces(readFileSync(join(root, "src/studio/screens/skin-faces.css"), "utf8"));
    const skins = ["poster", "editorial", "letterpress"].flatMap((s) => faces(readFileSync(join(root, `src/shop/skins/${s}/${s}.css`), "utf8")));
    expect(pane).toEqual(skins);
    expect(pane.length).toBeGreaterThan(10);
  });
});
