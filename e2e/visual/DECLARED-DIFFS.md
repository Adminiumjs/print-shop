# Declared diffs: what a change moved on purpose

The baselines under `__screenshots__/linux/` are Print Shop's customer side as
it was when the run was added (0.2.8, the default look). A change that moves
pixels on purpose lists each move here, with the states it moved and why; a
state not listed as moved must still match its baseline. Linux baselines are
made again in the Playwright image (`mcr.microsoft.com/playwright:v1.62.1-noble`)
only for the moves listed below.

## 1. The skin seam (plan 84 A1): the sheets onto tokens, no pixel moved

Every `border-radius`, `font-size`, `font-weight`, `font-family` and colour in
the customer sheets (`src/shop/*.css`, `src/styles/base.css`) now reads a
token (`src/styles/sheets.test.ts` holds it), mapped **1:1**: no value was
merged onto another. A size or a corner between the kit's steps is written as
its nearest step and an offset (`calc(var(--text-sm) + 0.5px)`,
`calc(var(--radius-chip) + 2px)`), so it is the pixel it always was; the one
size more than 3 px off a step (`.mp-h1`, 28 px) is named in the guard's
`ALLOWED`. `99px` pills read `--radius-pill` (999 px): the same on every pill
the shop draws. The sheets' colours (the family tints, the over-tile words and
glass, the stock swatches, a proof's paper, the shadows) are named tokens in
`tokens.css`; every shadow is `--shadow-color` mixed to the alpha it had.

The slots (header, footer, `home.hero`, `home.kinds`, `home.benefits`,
`page.text`), the hosts, the kit's contract button, the per-install browser
keys and the works' brand settings (none set in the demo) moved **nothing**
either.

**Proof:** a run with no tolerance at all (`maxDiffPixels: 0`, `threshold: 0`)
against Mac baselines made from the step before, after each step: every state
matched but for anti-aliasing (at most 45 pixels a shot, each at most 2 levels
of 255 off) and the timing of the checkout states, which matched when run again.

## 2. O1, ruled A (comp map §7): the default look's AA failures, fixed

Only the failing values moved; Press keeps its character.

| What | Before | After | Measured |
|---|---|---|---|
| The accent, light (links, the chosen option, the step counter, the basket button's words; and every accent fill) | `#db2777`: 4.08:1 on `--surface-3`, 3.5–3.9:1 on its own 10% tint | `#ba2165` | 5.33–6.01:1 as words on the grounds, 4.56–5.13:1 on its tint; white on it 6.01:1 (was 4.60) |
| A control's edge (fields, options, ticks, radios, buttons on a surface, the stepper, the code boxes, the drop zone, "Cancel a contract") | `--border-strong` `#e2e2e8` / white 13%: 1.24–1.45:1 | `--border-control` `#84848f` / `#8b8b96` | 3.28–5.87:1 on every ground, both themes |
| A tile's size chip (the envelopes' ochre) | 32% glass: "220×110mm" 4.27:1 | 36% glass (`--mp-tile-glass`) | 4.71:1 at its worst pixel |
| A refused file's name on its grey ground | 36% glass: 2.69:1 | 55% glass (`--mp-refused-glass`) | 4.93:1 |

`#ba2165` is the first step from `#db2777` toward black (1% at a time) that
reads 4.5:1 everywhere the accent is drawn, the rule the skin kit's
`holdAccent` holds an owner's accent to, so the hold leaves it as it is
(`tokens.test.ts`). The accent's dark value (`#f9a8d4`) passed and is kept. The
tile chips are measured in a real browser (`tile chips read at 4.5:1`, light
and dark): axe can't read words over a gradient.

**Not moved, on purpose:** the product tiles and the "How would you like to
make it?" cards keep their `--border` edge (a card is named by its words, not
its edge; CD41 keeps Press's product card). The Customiser's own editor (the
`blank` state) draws its controls from the add-on's `--cz-border-strong`: the
add-on's to fix, not this app's.

**A0's other findings, fixed with no pixel:** the home page's doors are a group,
not a second "Before you order" landmark beside the footer's (`landmark-unique`);
the order's progress strip takes the focus, so a keyboard scrolls it at 390
(`scrollable-region-focusable`). The axe `ALLOWED` list is empty.

**States moved:** all 70. The header's basket button and theme switch are
controls on every screen (their edge), and the light states draw the accent
(64 light shots; the 6 dark ones moved by the control edges alone).

## 3. The legal texts kept by Adminium, and legal-kit's fixed lines (plan 84 LW)

Print Shop now reads its legal texts from Adminium (0.3.86, Studio › Legal
texts) and takes the law's fixed lines from `@adminiumjs/legal-kit`, so every
app words them alike. Nothing of the look moved; these words and these pages
did, on purpose:

| What | Before | After | States moved |
|---|---|---|---|
| The demo's legal pages | "The shop hasn't written this page yet." | Marlow Press's sample texts, as the demo's Adminium keeps them (version 1, each saying it is a sample), drawn through legal-kit's reader: a heading is a part's own `h2` | `legal-notice`, `terms` (light, dark, ar-EG 390), `privacy`, `withdrawal` (1280, 390) |
| The checkout's start line | "How you pay:" | legal-kit's "How you can pay:" (and its words in every language) | `checkout` (390 en-US), `checkout-eu` (390 en-US), `checkout-moved`, `basket-artwork` (the line at the top of the basket) |
| The made-to-design line | the app's own words, a full stop at the end | legal-kit's `printedToDesign` line, word for word (no full stop; Arabic reworded) | `quote-sheet` (ar-EG 390: reworded; en-US 390: the full stop), `product-eu`, `checkout-eu` (1280: the full stop, 4 pixels) |
| The order button in German | "zahlungspflichtig bestellen" | legal-kit's "Zahlungspflichtig bestellen"; Czech "Přijetí nabídky zavazující k platbě" on the delivery quote | `checkout-eu` (de-DE 390) |

**New state:** `checkout-terms-moved` (1280): the works published new legal
texts while the customer was at the checkout (the card's "New terms
published"); the press is refused (`LEGAL_VERSION_MOVED`), nothing is ordered,
and the line above the button says so with the pages linked, the focus on it.

**The band links a page only once it is written** (one rule with Adminium's
needs): the demo's texts are written, so the band shows the same links as
before in every state.

**Proof:** Linux baselines remade on the PC (`offload-runner:pw1.62.1`, `--update-snapshots=all`, 72 passed); a
PNG kept only where its bytes changed for one of the reasons above (19 shots and the new one). One remade shot
whose only change was 4 pixels of anti-aliasing (`checkout--dark-1280-en-US`) was put back as it was. A compare run
then passes with the remade set.
