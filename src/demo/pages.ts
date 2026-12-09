/**
 * Marlow Press's "Our story", a Landing page its owner made on the dashboard
 * and switched live: what the shop's own read (`_pages/`) would answer for
 * it while the Landing pages add-on is attached, in the site page format as a
 * server with sites serves it (`?v=2`): a one-page site document, its words
 * in the page's one language. What a page in the shop may hold: no form, and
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
  v: 2,
  rev: 0,
  defaultLanguage: "en-US",
  languages: ["en-US"],
  pages: [
    {
      id: "page",
      title: "page.title",
      description: "page.description",
      sections: [
        {
          id: "hero",
          kind: "section",
          children: [
            { id: "hero-1", kind: "text", as: "heading", level: 1, text: "b.hero.heading" },
            { id: "hero-2", kind: "text", as: "paragraph", text: "b.hero.text" },
          ],
          style: { padding: "xl" },
        },
        {
          id: "start",
          kind: "section",
          children: [{ id: "start-1", kind: "text", as: "heading", level: 2, text: "b.start.text" }],
        },
        {
          id: "start-text",
          kind: "section",
          children: [{ id: "start-text-1", kind: "text", as: "paragraph", text: "b.start-text.text" }],
        },
        {
          id: "how",
          kind: "section",
          children: [
            { id: "how-1", kind: "text", as: "heading", level: 2, text: "b.how.title" },
            {
              id: "how-2",
              kind: "grid",
              style: { columns: 3, gap: "l" },
              tablet: { columns: 2 },
              phone: { columns: 1 },
              children: [
                {
                  id: "how-6",
                  kind: "stack",
                  style: { gap: "s" },
                  children: [
                    { id: "how-3", kind: "icon", icon: "check" },
                    { id: "how-4", kind: "text", as: "heading", level: 3, text: "b.how.items.0.heading" },
                    { id: "how-5", kind: "text", as: "paragraph", text: "b.how.items.0.text" },
                  ],
                },
                {
                  id: "how-10",
                  kind: "stack",
                  style: { gap: "s" },
                  children: [
                    { id: "how-7", kind: "icon", icon: "clock" },
                    { id: "how-8", kind: "text", as: "heading", level: 3, text: "b.how.items.1.heading" },
                    { id: "how-9", kind: "text", as: "paragraph", text: "b.how.items.1.text" },
                  ],
                },
                {
                  id: "how-14",
                  kind: "stack",
                  style: { gap: "s" },
                  children: [
                    { id: "how-11", kind: "icon", icon: "map-pin" },
                    { id: "how-12", kind: "text", as: "heading", level: 3, text: "b.how.items.2.heading" },
                    { id: "how-13", kind: "text", as: "paragraph", text: "b.how.items.2.text" },
                  ],
                },
              ],
            },
          ],
          style: { background: "surface" },
        },
        {
          id: "said",
          kind: "section",
          children: [{ id: "said-1", kind: "quote", text: "b.said.text", who: "b.said.who" }],
        },
        {
          id: "asked",
          kind: "section",
          children: [
            { id: "asked-1", kind: "text", as: "heading", level: 2, text: "b.asked.title" },
            {
              id: "asked-2",
              kind: "disclosure",
              summary: "b.asked.items.0.question",
              children: [{ id: "asked-3", kind: "text", as: "paragraph", text: "b.asked.items.0.answer" }],
            },
            {
              id: "asked-4",
              kind: "disclosure",
              summary: "b.asked.items.1.question",
              children: [{ id: "asked-5", kind: "text", as: "paragraph", text: "b.asked.items.1.answer" }],
            },
          ],
        },
      ],
    },
  ],
  words: {
    "en-US": {
      "b.hero.heading": "Our story",
      "b.hero.text": "A print works on the market square since 1994: the sheet press at the front, the roll printer at the back, and a person who checks every file.",
      "b.start.text": "It started with one press",
      "b.start-text.text": "Marlow Press began as a single sheet press printing parish newsletters and raffle tickets.\n\nThe roll printer came later, for the banners the town hangs across the high street every summer, and the shop online after that, so you can order at midnight and collect at nine.",
      "b.how.title": "How we work",
      "b.how.items.0.heading": "Every file checked",
      "b.how.items.0.text": "A person opens your artwork before it goes to press, and tells you if anything will print badly.",
      "b.how.items.1.heading": "Ready when we say",
      "b.how.items.1.text": "The day your job is ready is worked out when you order, and we keep to it.",
      "b.how.items.2.heading": "Collect on the square",
      "b.how.items.2.text": "Pick your order up at 3 Market Square, or have it delivered.",
      "b.said.text": "They rang to say my logo was too faint before printing five hundred cards with it.",
      "b.said.who": "Harbour Bakery, Marlow",
      "b.asked.title": "Questions people ask",
      "b.asked.items.0.question": "Can I see a proof first?",
      "b.asked.items.0.answer": "Yes: ask for a printed proof when you order, and we post it before the run.",
      "b.asked.items.1.question": "Do you print on recycled stock?",
      "b.asked.items.1.answer": "Most of our papers come in a recycled version: ask for a sample pack to feel them.",
      "page.title": "Our story",
      "page.description": "How a print works on Marlow's market square came to check every file by hand.",
    },
  },
};

/** The demo's live pages. */
export function demoPageList(): PageEntry[] {
  return [{ address: ADDRESS, title: "Our story", language: "en-US" }];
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
