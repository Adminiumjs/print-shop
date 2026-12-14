// @vitest-environment jsdom
/**
 * PLAN 91 IN THE WORKS: Reviews, as Forms & surveys keeps them. Waiting, published and hidden; Publish only while the
 * shop shows reviews and only for one sent since they went on; hiding asks a reason (the author's own ask among
 * them); a reply posted, never empty; the two switches; the sentence to read out for an order made on the dashboard;
 * the job each review came from. Prepress, the press and the counter see none of it, and nobody sees it without Forms.
 */
import { describe, expect, it } from "vitest";

import { jobOfReview, mayPublish, reviewsShown } from "./screens/Reviews.tsx";
import { FakeDoor } from "./testing/fakeDoor.ts";
import { click, freshPage, mount, sweep, text, toasts, type } from "./testing/render.tsx";
import { useWorks } from "./store.ts";
import type { Row } from "./wire.ts";

freshPage();

// Many buyers are businesses: the shown name is Adminium's cut of "Name or business".
const REVIEWS = (): Row[] => [
  { id: 3, state: "waiting", stars: 4, title: "Crisp colours", body: "The flyers came out sharper than the proof.", shown_name: "Marsh D.", submitted_at: "2026-08-14T10:20:00Z", about_table: "printing_products", about_key: "2", about_name: "Flyers & leaflets", about_detail: null, subject_key: 6, reply: null, hide_reason: null },
  { id: 2, state: "published", stars: 5, title: null, body: "Exactly as the proof showed.", shown_name: "Fenwick S.", submitted_at: "2026-08-10T08:00:00Z", about_table: "printing_products", about_key: "1", about_name: "Business cards", about_detail: null, subject_key: 7, reply: "Thank you, Fenwick & Sons.", hide_reason: null },
  { id: 1, state: "hidden", stars: 2, title: null, body: "Please take this down.", shown_name: "Ostara F.", submitted_at: "2026-08-02T08:00:00Z", about_table: "printing_products", about_key: "1", about_name: "Business cards", about_detail: null, subject_key: null, reply: null, hide_reason: "author-asked" },
];

function doorOf(settings: Record<string, unknown> = { reviews_on: true, reviews_public: true, reviews_public_since: null }, roles = ["owner"]): FakeDoor {
  const door = new FakeDoor({ roles });
  Object.assign(door.data.settings!, settings);
  door.data.reviews = REVIEWS();
  door.data.reviewTotals = [{ id: 1, about_table: "printing_products", about_key: "1", count: 1, sum: 5 }];
  return door;
}

const page = () => text().replace(/\s+/g, " ");
const cards = () => [...document.querySelectorAll<HTMLElement>(".wk-rv-card")];
const inCard = (card: HTMLElement | undefined, label: string) => [...(card?.querySelectorAll<HTMLButtonElement>("button") ?? [])].find((b) => (b.textContent ?? "").trim() === label);
const tab = (label: string) => [...document.querySelectorAll<HTMLButtonElement>(".wk-filter")].find((b) => (b.textContent ?? "").trim().startsWith(label));
const navHas = (label: string) => [...document.querySelectorAll(".wk-nav button")].some((b) => (b.textContent ?? "").includes(label));

describe("who sees Reviews", () => {
  it("the owner, while Forms keeps the works' reviews; never prepress, the press, the counter, or a works without Forms", async () => {
    const owner = doorOf();
    expect(reviewsShown(owner, await owner.load())).toBe(true);
    for (const role of ["prepress", "press", "counter"]) {
      const door = doorOf(undefined, [role]);
      expect(reviewsShown(door, await door.load()), role).toBe(false);
    }
    const without = new FakeDoor();
    expect(reviewsShown(without, await without.load())).toBe(false);
  });

  it("puts Reviews in the owner's menu, and nowhere else; the address leads nowhere for the rest", async () => {
    await mount(doorOf());
    expect(navHas("Reviews")).toBe(true);
    await mount(doorOf(undefined, ["counter"]));
    expect(navHas("Reviews")).toBe(false);
    await mount(doorOf(undefined, ["counter"]), "reviews");
    expect(document.querySelector(".wk-rv-screen")).toBeNull();
    await mount(new FakeDoor(), "reviews");
    expect(document.querySelector(".wk-rv-screen")).toBeNull();
  });
});

describe("Publish (Q9, LEG-3)", () => {
  it("is offered while the shop shows reviews, for a review sent since they last went on", () => {
    const at = (submitted_at: string): Row => ({ id: 1, submitted_at });
    expect(mayPublish({ id: 1, reviews_public: true, reviews_public_since: null }, at("2026-08-01T00:00:00Z"))).toBe(true);
    expect(mayPublish({ id: 1, reviews_public: true, reviews_public_since: "2026-08-05T00:00:00Z" }, at("2026-08-06T00:00:00Z"))).toBe(true);
    expect(mayPublish({ id: 1, reviews_public: true, reviews_public_since: "2026-08-05T00:00:00Z" }, at("2026-08-04T00:00:00Z"))).toBe(false);
    expect(mayPublish({ id: 1, reviews_public: false, reviews_public_since: null }, at("2026-08-06T00:00:00Z"))).toBe(false);
    expect(mayPublish(null, at("2026-08-06T00:00:00Z"))).toBe(false);
  });

  it("publishes a waiting review, names the job it came from, and counts each tab", async () => {
    const door = doorOf();
    await mount(door, "reviews");
    expect(document.querySelector("h1")?.textContent).toBe("Reviews");
    expect(cards()).toHaveLength(1);
    expect(page()).toContain("Crisp colours");
    expect(page()).toContain("Marsh D.");
    expect(page()).toContain("From job MP-4119");
    expect(jobOfReview(await door.load(), REVIEWS()[0]!)?.id).toBe(6);
    expect([...document.querySelectorAll(".wk-rv-count")].map((c) => c.textContent)).toEqual(["1", "1", "1"]);
    await sweep("reviews · waiting");
    await click(inCard(cards()[0], "Publish"));
    expect(door.of("saveReview")).toEqual([{ id: 3, values: { state: "published" } }]);
    expect(toasts()).toContain("Review published.");
  });

  it("opens the job's ticket from its review", async () => {
    await mount(doorOf(), "reviews");
    await click(inCard(cards()[0], "MP-4119"));
    expect(useWorks.getState().view).toBe("ticket");
  });

  it("is never offered while the shop shows no reviews, and says the reviews stay with the works", async () => {
    await mount(doorOf({ reviews_on: true, reviews_public: false, reviews_public_since: null }), "reviews");
    expect(inCard(cards()[0], "Publish")).toBeUndefined();
    expect(page()).toContain("The shop shows no reviews, so none can be published.");
    expect(document.querySelectorAll('[role="note"]').length).toBeGreaterThanOrEqual(1);
    // The switch holds the shop's public read too (Adminium 0.4.0-rc.5): no caveat about the next release.
    expect(page()).not.toContain("Until the next Adminium release");
  });

  it("reads Adminium's mark over the old rule: a review taken private is never offered Publish, one not marked is", () => {
    const at = (submitted_at: string): Row => ({ id: 1, submitted_at });
    const on = { id: 1, reviews_public: true, reviews_public_since: "2026-08-05T00:00:00Z" };
    expect(mayPublish(on, at("2026-08-04T00:00:00Z"), { id: "1", reasons: [], private: null, mode: "check", held: false })).toBe(true);
    expect(mayPublish(on, at("2026-08-06T00:00:00Z"), { id: "1", reasons: [], private: "site-off", mode: "hold", held: false })).toBe(false);
    expect(mayPublish({ ...on, reviews_public: false }, at("2026-08-06T00:00:00Z"), { id: "1", reasons: [], private: null, mode: "open", held: false })).toBe(false);
  });

  it("says on a card Adminium marked private that it stays with the works, and offers no Publish", async () => {
    const door = doorOf();
    door.data.reviewHolds = new Map([["3", { id: "3", reasons: [], private: "site-off", mode: "check", held: false }]]);
    await mount(door, "reviews");
    expect(inCard(cards()[0], "Publish")).toBeUndefined();
    expect(cards()[0]!.textContent).toContain("Sent while the shop showed no reviews");
  });

  it("keeps a review sent in an earlier 'on' spell private, said so on its card", async () => {
    await mount(doorOf({ reviews_on: true, reviews_public: true, reviews_public_since: "2026-08-20T00:00:00Z" }), "reviews");
    expect(inCard(cards()[0], "Publish")).toBeUndefined();
    expect(cards()[0]!.textContent).toContain("Sent while the shop showed no reviews");
  });
});

describe("hiding and replying", () => {
  it("hides only with a reason, the author's own ask among them", async () => {
    const door = doorOf();
    await mount(door, "reviews");
    await click(inCard(cards()[0], "Hide"));
    const radios = [...document.querySelectorAll<HTMLInputElement>('.wk-rv-hide input[type="radio"]')];
    expect(radios.map((r) => r.value)).toEqual(["abusive", "names-someone", "not-about-us", "looks-fake", "author-asked"]);
    const confirm = () => inCard(cards()[0], "Hide the review")!;
    expect(confirm().disabled).toBe(true);
    await sweep("reviews · hiding");
    await click(radios[4]);
    await click(confirm());
    expect(door.of("saveReview")).toEqual([{ id: 3, values: { state: "hidden", hide_reason: "author-asked" } }]);
  });

  it("shows why a hidden review is hidden, and offers it again", async () => {
    await mount(doorOf(), "reviews");
    await click(tab("Hidden"));
    expect(cards()).toHaveLength(1);
    expect(inCard(cards()[0], "Hide")).toBeUndefined();
    expect(cards()[0]!.textContent).toContain("Hidden · The author asked");
    expect(inCard(cards()[0], "Show it again")).toBeTruthy();
  });

  it("shows a published review's reply under the works' name", async () => {
    await mount(doorOf(), "reviews");
    await click(tab("Published"));
    expect(cards()[0]!.textContent).toContain("Reply from Marlow Press");
    expect(cards()[0]!.textContent).toContain("Thank you, Fenwick & Sons.");
  });

  it("refuses an empty reply, then posts the words trimmed", async () => {
    const door = doorOf();
    await mount(door, "reviews");
    await click(inCard(cards()[0], "Reply"));
    const area = document.querySelector<HTMLTextAreaElement>(".wk-rv-card textarea")!;
    await click(inCard(cards()[0], "Post the reply"));
    expect(area.getAttribute("aria-invalid")).toBe("true");
    expect(door.of("saveReview")).toEqual([]);
    await type(area, "  Thank you, Marsh Lane.  ");
    await click(inCard(cards()[0], "Post the reply"));
    expect(door.of("saveReview")).toEqual([{ id: 3, values: { reply: "Thank you, Marsh Lane." } }]);
  });
});

describe("what the check found", () => {
  it("says why a held review waits, and gives the rest as advice before Publish", async () => {
    const door = doorOf();
    door.data.reviews = [...REVIEWS(), { ...REVIEWS()[0]!, id: 4, title: "Loud", body: "CALL ME", submitted_at: "2026-08-15T10:20:00Z" }];
    door.data.reviewHolds = new Map([
      ["3", { id: "3", reasons: ["phone", "shouting"], private: null, mode: "hold", held: true }],
      ["4", { id: "4", reasons: ["web-address"], private: null, mode: "check", held: false }],
    ]);
    await mount(door, "reviews");
    const [crisp, loud] = cards();
    expect(crisp!.textContent).toContain("Held for you to read: the check found what looks like a phone number and shouting.");
    expect(loud!.textContent).toContain("The check found what looks like a web address. Read it before you publish.");
    // A held review may still be published by whoever reads it.
    expect(inCard(crisp, "Publish")).toBeTruthy();
    await sweep("reviews · held and advice");
  });

  it("says nothing for a review with no note, or with nothing found", async () => {
    const door = doorOf();
    door.data.reviewHolds = new Map([["3", { id: "3", reasons: [], private: null, mode: "check", held: false }]]);
    await mount(door, "reviews");
    expect(cards()[0]!.textContent).not.toContain("The check found");
  });
});

describe("Delete (Q11)", () => {
  it("is offered only to whoever may delete for good (the Super Admin and the Admin)", async () => {
    await mount(doorOf(), "reviews");
    expect(inCard(cards()[0], "Delete")).toBeUndefined();
  });

  it("asks a reason from the fixed list, says it can't be undone, and deletes", async () => {
    const door = doorOf();
    door.data.mayDeleteReviews = true;
    await mount(door, "reviews");
    await click(inCard(cards()[0], "Delete"));
    expect(cards()[0]!.textContent).toContain("This can't be undone.");
    const radios = [...cards()[0]!.querySelectorAll<HTMLInputElement>('.wk-rv-delete input[type="radio"]')];
    expect(radios.map((r) => r.value)).toEqual(["abusive", "names-someone", "not-about-us", "looks-fake", "author-asked"]);
    await click(inCard(cards()[0], "Delete the review"));
    expect(cards()[0]!.textContent).toContain("Choose a reason.");
    expect(door.of("deleteReview")).toEqual([]);
    await sweep("reviews · deleting");
    await click(radios[3]);
    await click(inCard(cards()[0], "Delete the review"));
    expect(door.of("deleteReview")).toEqual([{ id: 3, reason: "looks-fake" }]);
    expect(toasts()).toContain("Review deleted.");
  });

  it("goes back without deleting", async () => {
    const door = doorOf();
    door.data.mayDeleteReviews = true;
    await mount(door, "reviews");
    await click(inCard(cards()[0], "Delete"));
    await click(inCard(cards()[0], "Cancel"));
    expect(document.querySelector(".wk-rv-delete")).toBeNull();
    expect(door.of("deleteReview")).toEqual([]);
  });
});

describe("how new reviews go out", () => {
  const withMode = (mode: string | null, noted = false) => ({ reviews_on: true, reviews_public: true, reviews_public_since: null, reviews_publish: mode, reviews_publish_noted: noted });

  it("offers the three ways, each saying what it does, and saves the one chosen", async () => {
    const door = doorOf(withMode("check", true));
    await mount(door, "reviews");
    const radios = [...document.querySelectorAll<HTMLInputElement>('#wk-rv-settings input[type="radio"]')];
    expect(radios.map((r) => [r.value, r.checked])).toEqual([["check", true], ["hold", false], ["open", false]]);
    expect(page()).toContain("A change applies to reviews sent after it.");
    expect(page()).toContain("A review with a web or e-mail address is still refused.");
    await click(radios[1]);
    expect(door.of("updateSettings").map((c) => c["values"])).toEqual([{ reviews_publish: "hold", reviews_publish_noted: true }]);
  });

  it("shows the one-time note while the works checks each and has not answered it, and keeps either answer", async () => {
    const door = doorOf(withMode("check"));
    await mount(door, "reviews");
    expect(page()).toContain("New reviews wait for you");
    await sweep("reviews · the note");
    await click([...document.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent === "Keep checking each"));
    expect(door.of("updateSettings").map((c) => c["values"])).toEqual([{ reviews_publish: "check", reviews_publish_noted: true }]);
    expect(page()).not.toContain("New reviews wait for you");
    const other = doorOf(withMode(null));
    await mount(other, "reviews");
    await click([...document.querySelectorAll<HTMLButtonElement>(".wk-rv-part button")].find((b) => b.textContent === "Publish at once, hold flagged ones"));
    expect(other.of("updateSettings").map((c) => c["values"])).toEqual([{ reviews_publish: "hold", reviews_publish_noted: true }]);
  });

  it("shows no note once answered or on another way, and neither part on an install a release behind", async () => {
    await mount(doorOf(withMode("check", true)), "reviews");
    expect(page()).not.toContain("New reviews wait for you");
    await mount(doorOf(withMode("hold")), "reviews");
    expect(page()).not.toContain("New reviews wait for you");
    await mount(doorOf(), "reviews");
    expect(page()).not.toContain("New reviews wait for you");
    expect(document.querySelectorAll('#wk-rv-settings input[type="radio"]')).toHaveLength(0);
  });
});

describe("the settings (Q12, LEG-6)", () => {
  it("says the works doesn't ask yet, and turns asking on", async () => {
    const door = doorOf({ reviews_on: false, reviews_public: true, reviews_public_since: null });
    await mount(door, "reviews");
    expect(page()).toContain("The works doesn't ask for reviews yet");
    expect(page()).toContain("the day after an order is collected, or a week after it is sent");
    const on = document.querySelector<HTMLButtonElement>('#wk-rv-settings [role="switch"]')!;
    expect(on.getAttribute("aria-checked")).toBe("false");
    await sweep("reviews · not asking yet");
    await click(on);
    expect(door.of("updateSettings").map((c) => c["values"])).toEqual([{ reviews_on: true }]);
    expect(page()).not.toContain("The works doesn't ask for reviews yet");
  });

  it("gives the sentence to read out at the counter, with the works' address", async () => {
    await mount(doorOf({ reviews_on: true, reviews_public: true, reviews_public_since: null, email: "hello@marlowpress.example" }), "reviews");
    expect(page()).toContain("or write to hello@marlowpress.example.");
  });

  it("names the privacy line on Today while the works asks (LEG-13)", async () => {
    await mount(doorOf({ reviews_on: true, reviews_public: true, reviews_public_since: null, privacy: null }));
    expect(page()).toContain("While the works asks for reviews, your privacy notice should say");
    await mount(doorOf({ reviews_on: false, reviews_public: true, reviews_public_since: null, privacy: null }));
    expect(page()).not.toContain("While the works asks for reviews");
  });
});
