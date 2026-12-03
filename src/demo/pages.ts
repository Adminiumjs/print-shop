/**
 * Marlow Press's "Our story", a Landing page its owner made on the dashboard
 * and switched live: what the shop's own read (`_pages/`) would answer for
 * it while the Landing pages add-on is attached, as the kit's served page
 * document. In the Landing blocks a page in the shop may hold: no form, and
 * no picture (the demo carries none). "Visiting the press" is a draft: its
 * address is the shop's own 404, as any page that isn't live.
 *
 * Served only when the demo is opened with `?pages=on`, read once as the
 * page opens: the demo as an install with no Landing pages add-on is the
 * default, so the shop looks as it always did.
 *
 * DEMO BUILD ONLY: nothing in a real build imports it.
 */
import type { PageEntry, ServedPage, ShopPages } from "../shop/port.ts";

/** The address as the page opened, before anything rewrote it. */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.search;

/** Whether the demo serves its Landing pages (`?pages=on`). */
export const pagesAsked = (search: string = OPENED_WITH): boolean => new URLSearchParams(search).get("pages") === "on";

const ADDRESS = "our-story";

const STORY: ServedPage = {
  v: 1,
  title: "Our story",
  description: "How a print works on Marlow's market square came to check every file by hand.",
  language: "en-US",
  blocks: [
    {
      id: "hero",
      kind: "hero",
      heading: "Our story",
      text: "A print works on the market square since 1987: the sheet press at the front, the roll printer at the back, and a person who checks every file.",
    },
    { id: "start", kind: "heading", text: "It started with one press" },
    {
      id: "start-text",
      kind: "text",
      text: "Marlow Press began as a single sheet press printing parish newsletters and raffle tickets.\n\nThe roll printer came later, for the banners the town hangs across the high street every summer, and the shop online after that, so you can order at midnight and collect at nine.",
    },
    {
      id: "how",
      kind: "features",
      title: "How we work",
      items: [
        { icon: "check", heading: "Every file checked", text: "A person opens your artwork before it goes to press, and tells you if anything will print badly." },
        { icon: "clock", heading: "Ready when we say", text: "The day your job is ready is worked out when you order, and we keep to it." },
        { icon: "map-pin", heading: "Collect on the square", text: "Pick your order up at 3 Market Square, or have it delivered." },
      ],
    },
    { id: "said", kind: "quote", text: "They rang to say my logo was too faint before printing five hundred cards with it.", who: "Harbour Bakery, Marlow" },
    {
      id: "asked",
      kind: "questions",
      title: "Questions people ask",
      items: [
        { question: "Can I see a proof first?", answer: "Yes: ask for a printed proof when you order, and we post it before the run." },
        { question: "Do you print on recycled stock?", answer: "Most of our papers come in a recycled version: ask for a sample pack to feel them." },
      ],
    },
  ],
};

/** The demo's live pages. */
export function demoPageList(): PageEntry[] {
  return [{ address: ADDRESS, title: STORY.title, language: STORY.language ?? "" }];
}

/** A live page by its address, as the read answers it: null for any other (a draft, "visiting-the-press", is one of those). */
export function demoPage(address: string): ServedPage | null {
  return address === ADDRESS ? structuredClone(STORY) : null;
}

/** The demo's pages, as the real door's `pages()` answers: null unless the demo was opened with `?pages=on`. */
export function demoPages(): ShopPages | null {
  if (!pagesAsked()) return null;
  return { list: async () => demoPageList(), page: async (address) => demoPage(address) };
}
