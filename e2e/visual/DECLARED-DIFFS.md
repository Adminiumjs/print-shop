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

## 4. The home page and the built-in skins (plan 84 A3w, A3; skin contract 1.1)

**No state from before moved.** Every state of §1–§3 now opens with
`?home=off`: the shop as an update leaves an install (the works' new "Home
page" setting off), whose address is the catalogue as it always was. Its
product list is now one `product.card` slot a product inside the shop's own
list (contract 1.1), drawn by Press exactly as the `home.kinds` slot drew it:
the same elements, classes and words. The PC's run against §3's Linux
baselines (`--update-snapshots=missing`, which writes only a baseline that is
not there and compares every other) matched all 73 of them.

**States added: 6 in Press, 96 in the three built-in skins.**

| State | Shots | What it shows |
|---|---|---|
| `home-page` | light 1280 (whole), dark 1280, light 390, ar-EG 390 | the works' home page on (`/`, the website's demo): the hero, "What we print" as a list of kinds with their "from" prices, "See everything we print", the reasons |
| `products-page` | light 1280, light 390 | the catalogue at `/products` while the home page is on, headed "Everything we print": the doors, a card a product, the VAT line in the EU |
| `<skin>-…` (Poster, Editorial, Letterpress) | 32 a skin | the reduced table (`SKIN_TABLE` in `shop.visual.ts`): the skin's own screens (the home page, the catalogue, Templates & sizes, Find us, Delivery, the 404) light and dark at 1280 and 390, the home page in Arabic at 390; the rules screens (the product page, the checkout, an order, the Customiser's design, artwork, the terms, "Cancel a contract", the withdrawal page) light at 1280 and dark at 390; the order button in German at 390 |

Print Shop has no phone menu (its nav wraps under the name at 390), so each
skin's Arabic 390 shots of the home page and the product page show its header
there, as A0 did for Press.

**Every one passes axe** with `color-contrast` and `target-size` on, and the
`ALLOWED` list still empty. Each skin's colours are also measured in
`src/shop/skins/<id>/tokens.test.ts` (every pair a skin is held to, in both
themes; none under AA).

**What a skin never moves (CD32–34, CD40):** the order button and "Accept and
pay" keep the kit's locked component, in the shop's own face and shape (a
skin's accent colours them, as it colours the page; the owner's own accent
outweighs it); every figure stays in the shop's mono face; the legal band, the
made-to-design line, the guarantee box and the model form are the shop's. No
skin rule names one of them (`src/shop/skins/skins.test.ts`).

## 5. The owner's theme layer and the Skin pane (plan 84 A4; skin contract 1.2)

**No existing state moved.** The 175 states before A4 (Press's 79 and the
three skins' 96) matched their Linux baselines on the PC and their own on the
Mac, pixel for pixel: the demo opens each of them with no theme set, the theme
columns empty, so the theme layer writes nothing (`brand.ts` gives no rule
while the skin's own stands whole). Two parts landed where the eye can't see
them: the home page's hidden heading over the reasons (a screen reader's
outline, `.mp-sr`), and Press's slot headings reading `--font-heading`, which
is Press's text face until the owner chooses another.

**States added: 27** (18 in Press's table, 3 in each built-in skin's).

| State | Shots | What it shows |
|---|---|---|
| `announcement` | light 1280, dark 1280, light 390, ar-EG 390 | the works' one line above the header, made live on the Skin pane ("Proofs by e-mail within the hour, every working day." and its link "Delivery times" to `/delivery`), Press's home page under it: on the accent, its focus ring the accent's own words (CD36) |
| `announcement-rules` | light 1280 | the same line on a rules screen (the basket): the shop's own drawing |
| `owner-theme` | light 1280, dark 1280, light 390 | the owner's theme made live on the pane: a deep teal accent, a warm paper page (a dark slate at night), a pale yellow second accent, serif headings, round corners, the reasons first and the welcome hidden, a footer line in place of the phone and hours and an Instagram link |
| `preview` | light 1280, ar-EG 390 | the pane's Preview: Letterpress chosen and a new line typed, not saved, the shop under the band "Preview: not live" with "Make it live" and "Close preview" |
| `skin-pane` | light 1280, dark 1280, light 390, ar-EG 390 | the works' Skin pane as the owner opens it: the bar ("Everything here is live."), the four thumbnails in the skins' own faces, the colours, faces and corners, the home page, the announcement, the footer |
| `skin-pane-changed` | light 1280, dark 1280 | Editorial chosen, a dark grey page and a yellow accent typed: each "Shown as" a nearby colour that reads, the bar naming the changes |
| `skin-pane-problems` | light 1280, light 390 | a dark accent typed as `teal` and a footer link with no `https:`: "Make it live" off, the bar naming both fields (CD55) |
| `<skin>-announcement` | light 1280, dark 390 | each skin's own drawing of the line: Poster bold under its outline, Editorial on the page's ground under a rule with the link in the accent, Letterpress in spaced small capitals |
| `<skin>-owner-theme` | light 1280 | the owner's theme held over each skin |

**Every one passes axe** with `color-contrast` and `target-size` on; `ALLOWED`
is still empty. Two findings on the way, fixed in the app, not allowed: the
pane's cards were named regions beside the screen's own "Skin" region
(`landmark-unique`: they are named groups now), and with the reasons moved
first a skin's `h3` reasons followed the page's `h1` (`heading-order`: the shop
now draws a hidden `h2` over the reasons wherever they are).

**Baselines:** `__screenshots__/linux/` **200 PNGs, 16 MB** (was 173, 13 MB).

## 6. The works' pages and the customer surfaces' gate (plan 84 A5, F4)

**No existing state moved.** The 202 states before A5 matched their Linux
baselines on the PC and their own on the Mac, pixel for pixel: the demo serves
no Landing page and stands behind no gate unless it is opened with `?pages=on`
or `?gate=`, so the nav, the footer and every screen draw as they did. The
footer's columns draw nothing only when they have no link (behind a gate), and
the 404 moved to a module of its own with the same markup.

**States added: 16** (13 in Press's table, 1 in each built-in skin's).

| State | Shots | What it shows |
|---|---|---|
| `owner-page` | light 1280, dark 1280, light 390 | Marlow Press's Landing page "Our story" at `/pages/our-story` (the demo's `?pages=on`), drawn by the kit's page renderer inside the shop's header and footer; the nav names it, current |
| `owner-page-nav` | light 1280 | the catalogue with the page named in the nav after the shop's places |
| `owner-page-draft` | light 1280 | `/pages/visiting`, a draft: the shop's own 404 at that address |
| `gate-closed` | light 1280, dark 1280, light 390 | a customer surface switched off (`?gate=closed`, EU parts on): "This shop is closed", the header with only the theme switch, the footer without its shop columns, the legal band with "Cancel a contract" |
| `gate-terms` | light 1280 | the terms behind the closed gate: the legal pages open as on any surface |
| `gate-sign-in` | light 1280, ar-EG 390 | a surface for customers who sign in: the e-mail and "Send me a sign-in link" |
| `gate-sign-in-code` | light 1280 | the link sent: "Check your e-mail" and the code field, focused |
| `gate-not-member` | light 1280 | signed in with an address the works has not invited: "Write to the works" and "Sign in with another address" |
| `<skin>-owner-page` | light 1280 | each skin dressing the page round the kit's renderer (a free screen) |

**Every one passes axe** with `color-contrast` and `target-size` on; `ALLOWED`
is still empty.

**Baselines:** `__screenshots__/linux/` **216 PNGs, 17 MB** (was 200, 16 MB). On the PC the
first run (writing the 16 new) had `announcement-rules` fail once on timing; the
compare run right after was green, 218/218.

## 7. Review requests (plan 91, step 1; skin contract 1.5)

**One existing state moved:** `privacy` (light 1280). The demo's sample
privacy notice (`src/demo/legal.ts`) gained the line LEG-13 asks for while the
works asks for reviews: after an order is collected or sent the works may
e-mail to ask for a review, with one reminder (its legitimate interest), how to
say no, and what a published review shows (the first word of the name, or of
the business's, and the last word's initial). Nothing else moved: the header
nav is the shop's own (the new `reviews` entry is Adminium's surface nav only),
the demo's reviews avoid the business cards and the PVC banners, so the product
states stay as they were, and the works' Reviews row is not in any shot of the
Skin pane.

**States added: 22** (16 in Press's table, 2 in each built-in skin's).

| State | Shots | What it shows |
|---|---|---|
| `reviews` | light and dark, 1280 and 390, en-US and ar-EG (8) | every published review at `/reviews`: the works' average and star bars, how the reviews are checked and when one is taken down, four reviews newest first, two with the works' reply; business names as Adminium cuts them ("Harbour B.", "Fenwick S.") |
| `product-reviews` | light 1280, dark 1280, light 390, ar-EG 390 | the letterheads' page scrolled to its reviews block (`#reviews`): one published review and the line on how reviews are checked |
| `review-link` | light 1280, dark 1280, light 390, ar-EG 390 | the review e-mail's page (`/review#<token>&star=4`, the demo's one link): "How was it?", four stars chosen, the name it will show, the works' address to write to later |
| `<skin>-reviews` | light 1280, dark 390 | each built-in skin dressing the reviews page, a rules screen |

**Every one passes axe** with `color-contrast` and `target-size` on; `ALLOWED`
is still empty. The module's accent-coloured words read Press's light accent
(`#ba2165`, which holds 4.5:1 since section 2), so the app needs no override.

**Baselines:** `__screenshots__/linux/` **238 PNGs, 18 MB** (was 216, 17 MB).

## 8. The review screens looked at (plan 91 T09): the works' Reviews screen, the checkout's box

**No existing state moved.** The promise line on the review e-mail's page names the review's shown name inside a
sentence ("…فسيظهر باسم “Marsh D.”."); in Arabic the name, a left-to-right run ending in a full stop, was not
isolated, so its full stop and the closing quote came out in the wrong places. The shop's glue now isolates the
name (U+2068 … U+2069, `isolateName` in `src/shop/reviews.tsx`). In `review-link` (ar-EG 390) that moves a few
glyphs, under the run's tolerance: the baseline still matches and was not remade. The isolates draw nothing in a
left-to-right sentence.

**States added: 13**, all in Press's table.

| State | Shots | What it shows |
|---|---|---|
| `works-reviews` | light 1280, dark 1280, light 390, dark 390, ar-EG 390 | the works' Reviews screen as an install starts: the note that the works doesn't ask yet, the two switches (asking off, showing on), the sentence staff read out before they tick "Told about the review e-mail", the tabs, and The Little Gallery's review waiting with the name the shop would show ("The G.") |
| `works-reviews-hide` | light 1280, ar-EG 390 | Hide pressed on that review: Forms' five reasons, "The author asked" chosen |
| `works-reviews-published` | light 1280, dark 1280, ar-EG 390 | asking turned on, the Published tab: each card with its product's average, the works' replies, Hide and Reply |
| `checkout-reviews` | light 1280, light 390, ar-EG 390 | asking turned on in the works, then the checkout: "Don't ask me to review this order" and the notice under it, below the news box |

The screen's own fixes are in these first baselines: Publish, Hide and Reply carry their icon beside the word; a
note's icon sits beside its words; an empty star is a control's edge (`--border-control`, 3:1), not a hairline;
the hide reasons' legend is the card's 13 px bold; the tab counts are written in the language's digits.

**Every one passes axe** with `color-contrast` and `target-size` on; `ALLOWED` is still empty.

**Baselines:** `__screenshots__/linux/` **251 PNGs** (was 238).

## 9. How new reviews go out, why one waits, and delete (plan 91, step 2)

**States added: 4, and one shot more of an old one**, all in Press's table.

| State | Shots | What it shows |
|---|---|---|
| `works-reviews-mode` | light 1280, dark 1280, ar-EG 390 | under the two switches, the choice of how new reviews go out (checked first, published at once with flagged ones held, published at once), "publish at once, hold flagged ones" picked, which also answers the one-time note |
| `works-reviews-held` | light 1280, dark 1280, ar-EG 390 | Bramble Yoga's review, waiting, with why: the check found a phone number |
| `works-reviews-delete` | light 1280, dark 1280, ar-EG 390 | Delete open on a review (`?admin=on`: the demo's owner also runs the server): the fixed reasons, "Looks fake" chosen, "This can't be undone" |
| `review-link-sent` | light 1280, dark 1280, ar-EG 390 | the review e-mail's page once sent: thanked, and told the review waits to be checked |
| `checkout-reviews` | dark 1280 (new) | the checkout's review box in the dark look, which T09 left out |

**Baselines that moved, and why.** The module's step 2 (`src/reviews-module/`, copied from the master):
`review-link*` and the skins' `*-reviews` drop the "Shown as" line (the name choice now says it), and the form's
inputs take a control's edge (`--border-control`); `works-reviews*` lose the "the shop shows no reviews" note
(the one-time mode note and the held notes replace it), and their mode radios take the accent (`accent-color`).
The shop's `/reviews` page (`reviews`, all 8) moves with the same copy of the module.

**Every one passes axe** with `color-contrast` and `target-size` on; `ALLOWED` is still empty. `works-reviews-held`
is framed at the tabs (`.wk-rv-screen .wk-filters`): framed at the list or the held card, the page scrolls to its
end at 1280 and the mode radio "Check each first" sits half under the sticky header, which axe's `target-size`
counts.

**Baselines made** in the Playwright image on the PC (`--update-snapshots=changed -g review`, then the whole run:
264 passed): 13 new, `works-reviews-mode`, `works-reviews-held`, `works-reviews-delete`, `review-link-sent` (light
1280, dark 1280, ar-EG 390 each) and `checkout-reviews` dark 1280; 25 moved, `reviews` (all 8), `review-link` (light
1280, dark 1280, light 390, ar-EG 390), `works-reviews` (light 1280, dark 1280, light 390, dark 390, ar-EG 390),
`works-reviews-hide` (light 1280, ar-EG 390), and the skins' `editorial-reviews`, `letterpress-reviews`,
`poster-reviews` (light 1280, dark 390 each). No other state moved.

**Baselines:** `__screenshots__/linux/` **264 PNGs** (was 251).

## 10. The shop's own words are no longer the sample's (0.2.19)

Without a tagline and a text of its own, every works' shop said "PRINT WORKS ·
EST 1994" under its name and spoke of nine people in a market square in its
footer. Both are neutral now, in every language, and shorter: on a phone the
header and the footer wrap otherwise, so what stands under them moves up.

**Moved:** 19 states (`checkout`, `checkout-eu`, `gate-closed`, `gate-sign-in`,
`order-find`, `review-link-sent`, `owner-theme`, and the checkout and the
missing page in the three other looks). In the others only those words differ,
which is less than the run's tolerance, so their baselines still show the old
ones.

## 11. The EU's notice on the legal guarantee

With sales to consumers in the EU on, the EU's own notice stands small in the
checkout's guarantee box, beside its link, and opens whole with one press; a
product page and the foot of every page link to it. The checkout's box is
taller, so what stands above it moves up.

**Moved:** 12 states: `checkout-eu` (light 1280, light 390, de-DE 390), the same
in the three other looks (de-DE 390), `gate-closed` (the foot's new link: light
1280, dark 1280, light 390), `quote-sheet` (the product's link behind the sheet:
light 390, ar-EG 390) and `withdraw` (ar-EG 390: the kit's clearer Arabic words
for leaving a contract). The header's and the footer's own words of section 10
show in some of them for the first time.

**Baselines:** **264 PNGs**, as before.
