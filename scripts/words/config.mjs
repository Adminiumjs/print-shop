// SPDX-License-Identifier: AGPL-3.0-only
/**
 * THIS APP'S WORDS: WHICH FILES ARE WHICH SIDE'S.
 *
 * `adminium-app words` (the kit's) reads this. The screens' words and the
 * manifest's labels are the folder's own now: a run reads the folder back and
 * files each screen key by the side whose files show it.
 */
export default {
  /** `|` plural forms, one per plural category of the language. */
  plural: 'pipe',

  /**
   * The plural categories the app's own runtime wrote each language's `|` forms in before the folder (its
   * `PLURAL_ORDER`): a word moves with every category given the form that runtime showed.
   */
  pluralOrder: {
    'en-US': ['one', 'other'],
    'de-DE': ['one', 'other'],
    'fr-FR': ['one', 'other'],
    'da-DK': ['one', 'other'],
    'cs-CZ': ['one', 'few', 'other'],
    'zh-CN': ['other'],
    'zh-TW': ['other'],
    'ar-EG': ['zero', 'one', 'two', 'few', 'many', 'other'],
  },

  /** The source files a key is looked for in, and those that name nothing (tests, the words' own modules, test kits). */
  scan: { root: 'src', skip: ['src/i18n', 'src/manifest', 'src/testing', 'src/contract'] },

  /**
   * The files only one side draws. The shop is the customer side, the works the staff side, and the demo's two
   * halves follow them; every other file (the add-on host, the shared modules, the surface's nav) may be drawn by
   * either, so its words are `shared`.
   */
  sides: {
    customer: ['src/shop/', 'src/demo/shop.ts'],
    staff: ['src/studio/', 'src/demo/works.ts'],
  },

  /**
   * The review ledger before the folder. This app's is a copy ledger (`reviewed-copy.json`, mode `copy`): a
   * fingerprint per key, which a person updates only after reading a changed word in every language. In the folder
   * each language pins its own words.
   */
  status: {
    mode: 'copy',
    from: 'src/i18n/reviewed-copy.json',
    note: 'Every word this app shows, pinned per language: a word added, changed or removed fails src/i18n/reviewedCopy.test.ts until somebody has read it in every language and run it with UPDATE_COPY_LEDGER=1. Read for one question above all: does it tell the reader that something costs money, or that more of the product can be had by paying?',
  },

  /**
   * Keys the folder's `index.json` names as locked: the newsletter tick at checkout and the line under it, which
   * Adminium's consent log keeps as shipped with each yes (`src/manifest/people.ts`, `NEWS_TICK`), so no edit may make
   * what a customer saw differ from what they agreed to. None read on signed-out screens or announced.
   */
  locked: ['shop.checkout.news', 'shop.checkout.newsLine'],
  sensitive: [],
  accessibleNames: [],
};
