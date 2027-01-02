# Print Shop

A print works, front and back, installed into [Adminium](https://adminium.dev).
Customers choose a product, its stock, size, sides and finishes, fill in a
ready-made design in the Customiser or send their own artwork, and see the price
at every quantity and the day it will be ready; the works proofs every job,
prints it and hands it over at the counter or sends it. Adminium decides every
price (the rate card, the quantity breaks, the sheets a run takes, the delivery
band), every ready-by date, order and quote number and status — the pages only
ask.

**Made it in Canva?** Download it as PDF Print and send the file: the artwork
step checks it (size, bleed, resolution, colour, fonts) before anybody prints
anything.

The demo is dressed as **Marlow Press**, a fictional print works on the market
square in Marlow. Its clock stands at **Wednesday 5 August 2026, 10:20** — before
the two o'clock cut-off — and the works prints Monday to Friday.

**Live demo → [adminium.dev/demo/print-shop](https://adminium.dev/demo/print-shop)**

## What it needs

- Adminium **0.4.34** or later, on SQLite, Postgres or MySQL.
- The **Customiser** add-on (1.0.26 or later): it is where a customer fills in a
  ready-made design or starts from blank, and the job names the design they
  made. Adminium installs it with the app.
- Nothing else. Seven add-ons are offered at install, and the app is whole without
  any of them:
  - **DHL shipping** — book a collection for a delivery, with the service the
    customer chose already picked, print its label, and send the customer the
    tracking number. Without it, the "on its way" e-mail says the works' own
    courier took it and has no tracking number.
  - **Shipping labels** — labels bought on your own Shippo account, each tracking
    number kept with its order.
  - **Inventory** — the sheet stocks and rolls kept as stock, with what each job
    takes and spoils.
  - **Invoices & Receipts** (1.0.70 or later, with Adminium 0.4.33) — an
    order's invoice, made with "Make invoice" on its page in the dashboard, to
    print or to send. It has the order's number. There is no credit note, and
    it is a PDF, not an e-invoice. Where your prices include VAT and nothing is delivered, its
    tax may differ from the order's by a few pence, at most half a penny a job.
  - **Holiday calendars** — the coming bank holidays of England and Wales on the
    works' price list, each added as a closure in a tap, so no job is due on one.
  - **Forms & surveys** — keeps the reviews customers leave.
  - **Deliveries** (1.0.59 or later) — the works' own van: rounds for whoever
    plans them, a phone for the driver, a page for the customer (see "The works'
    own van" below). Without it, orders are sent or collected as before.
  - **Landing pages** (attach it yourself; not offered at install) — pages of
    your own inside the shop, at `/pages/<address>`.

## What it does

**For customers** (the app's customer side):
- The products and a product's configurator: its stocks, sizes, sides and
  finishes (a finish a stock cannot take is locked, with the reason), the price
  at each quantity step and what moves it, and the ready-by date, all worked out
  by Adminium before anything is placed.
- "Design it" opens the Customiser's editor on the page; "Send your artwork"
  uploads a PDF, TIFF or JPEG and shows its five checks, a warning accepted kept
  with the file.
- The basket and the checkout: one delivery for the whole order (by weight, a
  delivery band; over the bands the works prices it and e-mails a quote, and the
  customer who accepts it is e-mailed the new total), or collection from the
  works. One write places the order, its jobs, their designs
  and artwork, checked against the total the customer saw.
- An e-mail with the order's own link; the order's page with each job's stages
  and its proofs, each answered there ("Approve" or "Ask for a change"); finding
  an order by its number and a code e-mailed to the customer; ordering again at
  today's prices; saved quotes (`MQ-…`); a sample pack of the stocks; templates
  and sizes; delivery and collection; find us; their designs.

**For the works** (the app's staff side): Today's board with the proof gate (a
job goes to press only once its proof is approved), the job ticket (the
imposition, the artwork and its checks, the Customiser's panel on a designed job
where its proof and print files are made, the proofs sent and answered,
spoilage, printed, ready, collected or dispatched; a proof sent again sends the
job's earlier one still out again, whether it is sent from the ticket or made in
the dashboard), the jobs, materials and
stock, the price list (the rate card edited in place, the closures, and the
public holidays to add as one), DHL's dispatch page and shipments, and the
add-ons; a sign-out in the header. Roles: **owner** (everything, the
Customiser's set-up page on the owner's own role, its starter fonts added on the
way in, and only the print shop's own set-up rows where the Maker Shop shares
the install (every role reaches only the print shop's customers' designs), Holiday calendars' closed days, and finding and erasing a customer's
data on the dashboard's privacy page), **prepress** (the artwork, the
proofs and the Customiser's panel, an approved job onto the press), **press**
(the press, the finishing, spoilage, the Customiser's panel) and **counter**
(handing over, a delivery quote, the sample packs).

**In the dashboard** (the Print Shop section): orders, jobs (the list opens on
the order, product, quantity, stage, proof and ready-by), proofs, artwork,
saved quotes, sample packs, the rate card (products, options, materials, sizes,
finishes, quantity breaks, packaging, delivery bands, the rules between options),
machines and closures, customers, the e-mails sent, and the works' settings.

**E-mails.** Order received, proof ready, proof approved, ready to collect, on
its way, quote saved, sample pack posted and the delivery quote of an order over
the bands go to the customer, in the language the order was placed in (eight
languages); a change asked to a proof and a new order whose customer accepted an
artwork warning are copied to the works' own address. All of them are service
mail: the do-not-email list never stops them and none has an unsubscribe line.
The sign-in code is Adminium's own e-mail; the saved design's is the
Customiser's.

**Skins and the home page.** The shop wears one of four built-in skins
(**Press**, the shop's own, **Poster**, **Editorial** or **Letterpress**) or a
skin package of your own attached in Studio › Apps. The owner sets it on the
works' **Skin** pane: the skin, colours, faces and corners (held so text stays
readable), a home page and its sections, an announcement line and the footer's
contact lines and links, with **Preview** before **Make it live**. The logo,
tagline and accent are in Print Shop › Settings. A package is worn only when it
fits the shop's skin contract (`public/skin-contract.json`, 1.2; the copies in
`skin-contracts/`); `skins/fernlight/` is an example. The order button, the
legal band and the checkout's legal lines are always the shop's own. With the
Landing pages add-on, your live pages show at `/pages/<address>` inside the
shop.

**Legal texts.** The legal notice, terms of sale, privacy and withdrawal
information are kept by Adminium (Studio › Legal texts), one set per copy of
the app. The shop's legal pages and the order e-mails read them, each order
records the version its customer saw, and Today warns while one the shop needs
is missing. "Cancel a contract" sits in the band under the footer while the EU
parts are on. Product research, not legal advice: the texts are your own.

**The EU's notice on the legal guarantee** opens whole and in colour with one
press while the EU parts are on: from every page, from a product's page and above
the order button. The order's e-mail has the link to it.

**Points to check.** Adminium lists, beside the legal texts, 32 matters where
the law or the tax office may ask something of a print works: what the app does,
why it can matter, what we chose, and whether to ask a lawyer or a tax adviser.

**What the app leaves to you.** It sends no e-mail when you cancel an order or
pay money back: write to the customer. It doesn't check a VAT ID and takes no tax
off for one ("Ask for a VAT ID at checkout" in the settings, off at first). One
tax rate holds for everything you print. It asks nobody about the rights to their
artwork, and it deletes no file by itself.

**Customer surfaces.** A shop on a domain of its own can be open to everyone,
to customers who sign in, to invited customers only, or switched off; the
legal pages and "Cancel a contract" open on every one of them.

**Paying online** (optional, off until you switch it on). A customer may pay
for an order online once every proof is approved and no delivery price is
still to agree: "Pay now" on their order page, and a pay button in the
"proof approved", "ready to collect" and "on its way" e-mails while something
is owed. They pay on the Stripe or PayPal page through Adminium's pay page,
and come back to their order page, which says when it is paid (or that
their bank is still confirming it, or that nothing was taken). Collecting at
the works, or paying by the invoice sent with a delivery, stays beside it.
At the counter "Mark collected" becomes **Take payment and hand over**: card
on the works' own terminal (the approval code and the card's last four from
its slip), cash, or the order's pay link and its QR code on the customer's
own phone; Adminium records the payment, never above what is owed. The job
ticket shows Paid or Not paid beside the reference, each payment and refund,
"Copy pay link" while something is owed, and **Refund** on an online payment
for the **owner** (the only role that may give money back; it reaches this
app's payments only). A refund does not make the order owe the money again.
Adminium e-mails the customer's receipt.

Nothing changes until someone who manages payments connects a payment
service in Adminium and switches Print Shop on in **Payments**: installing or
updating the app leaves it off, and with it off every page, e-mail and the
counter read exactly as before. To try it first, switch on **Rehearsal** in
Payments with the service in test mode and place an order on the shop
yourself: it is sample data, and goes when you remove sample data.

## Installing it

Install Print Shop from Adminium's app catalog and pick the database it should
use. Adminium creates the app's tables (each named `printing_…`), installs the
Customiser, and makes the dashboard pages, the four roles, the shop's browser
keys and the e-mails. Tick sample data at the install step to start with Marlow
Press's Wednesday, or add it later from the app's settings.

Once installed, the works' screens are served at `/apps/printing/staff/` and the
shop at `/apps/printing/customer/`. A works can also give the shop a domain of
its own.

**Starting without the sample.** In the dashboard, under Print Shop: one row in
Settings (only the works' name is asked; the tax rate, the setup and printing
prices and the order numbers' prefix are there too), then Materials, Sizes and
Products, and for each product its Options (its stocks, its sizes, its sides).
Quantity breaks, finishes, packaging and delivery bands come when you need them;
without a delivery band you price each delivery yourself.

**A second works on the same Adminium.** Install Print Shop again and pick
another database. That copy has its own tables, roles, settings, keys and
e-mails, and its own Customiser, installed with it in its database. Its
screens are served too: the works' at `/apps/printing/<slug>/staff/` and the
shop at `/apps/printing/<slug>/customer/`, where `<slug>` is the short name
Adminium made from the database's name. Its owner sets up its shop on its own
Customiser's set-up page, `/add-ons/customiser~<slug>/customiser`; the
dashboard's menu lists that page once for each copy you can open, with its
database's name beside it. Every copy runs the same version of Print Shop.

**Updating from 0.2.2 or earlier?** From 0.2.3 the roles hold more of the
Customiser: the owner changes its settings, and prepress and press read them.
Adminium lists what each role gets before the update, and updates only once
you allow it: **Update** in the dashboard allows it, and through the API the
update is sent with `"roleTables": true`. Without it the update is refused
(`ROLE_TABLES_WIDER`) and nothing changes.

**Updating to the release that takes payments online?** It needs Adminium
0.3.62. The update adds the payments table (`printing_payments`) and the
order's paid and owed figures (every order already there reads as owing its
total, and nothing in it changes), lets the shop's pages read those figures,
and gives the owner the refund of this app's online payments. Adminium lists
the wider reads and the owner's new right before the update and updates only
once you allow it (**Update** in the dashboard). Payments stay off until you
switch them on.

**Updating to 0.2.20 (from 0.2.19)?** Update Adminium to 0.4.34 or
later first. The update keeps every row and asks you to allow what the shop's
public pages newly read and take: whether the checkout asks for a VAT ID, that
number, and the currency of an order and a saved quote. Tick it: without it the
update does not run. Then:

- **Did you write your own version of an e-mail?** Adminium keeps yours, as it
  was. The line with the link to the EU's notice on the legal guarantee is added
  to your order e-mails by itself while the EU parts are on. Two sentences are
  yours to change: "Ready to collect" no longer names the sum in its first line; and the
  e-mail that asks for a review no longer says "We read every review first".
  Take that one out unless you do read them first.
- **Do you send abroad?** Save the price of each country once more, in the works'
  delivery settings under "Countries", or type its "Name on invoices" in the
  dashboard. The next order's invoice then says "Germany" where it said "DE".
- **Do you sell to businesses?** Switch on "Ask for a VAT ID at checkout".
- **Will you change Adminium's currency one day?** Let every open order be paid
  first, also those paid by hand: one still open asks for the same figures in the
  new currency, and a payment noted after the change counts in the new one. An order from before the update that was never paid online has no
  currency of its own written down: it follows Adminium's.
- **Look at the points to check** in Adminium's Studio, beside your legal texts.

**Updating to 0.2.19 (from 0.2.18)?** It needs Adminium 0.4.17 or later, as
0.2.18 did, keeps every row and asks you to allow nothing new. For the
orders' invoices update Invoices & Receipts to 1.0.70 or later first (it needs
Adminium 0.4.33): an older one draws them without the row for the delivery. An invoice made before stays the file it was.

**Updating to 0.2.18 (from 0.2.17)?** Update Adminium to 0.4.17 or later first,
then Print Shop in place; every row stays, and orders on the floor, ready or on
their way go on as they were. The update asks you to allow what the shop's
public pages newly show and take: the areas the van goes to, which of them an
order chose, its day and how far it is, and whether the customer pays the
driver. It also says that visitors could "delete more of what is kept about
them", which is the removal below. Allow it, or keep 0.2.17. Deliveries (1.0.59
or later) is suggested, never needed.

**Updating to 0.2.17?** It needs Adminium 0.4.0-rc.8 or later, as 0.2.16
did. It updates a 0.2.16 install in place, changes no table and keeps every
row. It is the first version licensed under MIT (earlier versions stay
AGPL-3.0).

**Updating to 0.2.16?** It needs Adminium 0.4.0-rc.8 or later: update
Adminium first. It updates a 0.2.15 install in place and keeps every row:
orders, jobs, the reviews already taken and the owner's settings stay as they
were. What it adds:

- **How new reviews go out**, a new setting on the works' **Reviews** screen:
  each checked first (every new review waits until the owner publishes it),
  published at once with the ones Adminium's check flags held (abuse, a phone
  number, a web address, another review's words, shouting), or published at
  once. A review with a web or e-mail address is refused in every way. A change
  applies to reviews sent after it; one already waiting stays waiting. After
  the update, and on a new install, the works checks each first; a one-time
  note on the Reviews screen offers the second way until the owner answers it.
- **Why a review waits**: each waiting review says what the check found.
- **Delete for good**, for the server's Super Admin and Admin only, with a
  reason from the same list as hiding. It can't be undone; Adminium's audit log
  keeps who, when and why.
- **The customer is told** on the review page whether the review goes up now
  or is checked first, and the thanks say which happened.
- The sentence staff read out before ticking "Told about the review e-mail" on
  an order made on the dashboard is now in each of the app's eight languages.

The update asks for one wider read and updates only once you allow it
(**Update** in the dashboard lists it; through the API `"publicWider": true`;
without it the update is refused, `PUBLIC_WIDER`, and nothing changes): the
shop's settings read shows `reviews_publish`, so the review page can say what
happens to a review.

If Forms & surveys was already on this server for another app, press
**Connect** on this app's page (Studio › Apps › Print Shop).

**Updating to 0.2.15?** It needs Adminium 0.3.99 or later, as 0.2.14 did. It
updates a 0.2.14 install in place and keeps every row. Print Shop can now ask a
customer for a review the day after an order is collected, or a week after it
is sent, by e-mail, with one reminder four days later. **Asking starts off**,
after an update and on a new install alike: the owner turns it on in the
works' **Reviews** screen ("Ask customers for a review"). No order from before
the update is ever asked. Forms & surveys (1.0.34 or later) keeps the reviews:
the update suggests it, ticked. The update asks for two wider things and
updates only once you allow both (**Update** in the dashboard lists them;
through the API `"publicWider": true` and `"roleTables": true`; without them
it is refused, `PUBLIC_WIDER` or `ROLE_TABLES_WIDER`, and nothing changes):
the shop's settings read shows `reviews_on`, `reviews_public` and
`review_link`, and an order placed on the shop takes `no_review_request` (the
customer's "Don't ask me to review this order"); and the owner reads and
moderates Forms & surveys' `reviews` and `review_totals`. Nothing is published
unless the owner publishes it on the Reviews screen while "Show reviews on the
shop" is on; a review sent while that is off is never published.

**Updating to 0.2.14?** It needs Adminium 0.3.99: update Adminium first. It
updates a 0.2.13 install in place, changes no table and asks nothing new;
orders, the works' pages, legal texts, the skin and your words stay as they
were.

**Updating to 0.2.13?** It needs Adminium 0.3.98: update Adminium first. The
update changes no table and asks nothing new; orders, the works' pages, legal
texts and the skin stay as they were.

**Updating to 0.2.12?** It needs Adminium 0.3.96: update Adminium first. The
update changes no table and asks nothing new; orders, the works' pages, legal
texts and the skin stay as they were.

**Updating to 0.2.11?** It needs Adminium 0.3.93: update Adminium first. The
update changes no table and asks nothing new; orders, legal texts and the skin
stay as they were.

**Updating to 0.2.10?** It needs Adminium 0.3.91: update Adminium first. The
update changes no table and asks nothing new; orders, legal texts and the skin
stay as they were.

**Updating to 0.2.9?** It needs Adminium 0.3.87. Update every copy of Print
Shop on the server one after the other: Adminium serves every copy the newest
shop page it holds. The update copies the four legal texts in the settings into
Studio › Legal texts as version 1 (read them once there), keeps the shop in
Press with the home page off, and adds every new setting empty. Adminium lists
what the update widens and updates once you allow it (**Update** in the
dashboard).

**Coming from 0.1.x?** The 0.1 Print Shop was an example with its own database,
and the Design studio and Import from Canva add-ons in place of the Customiser.
0.2 is a different app on new tables:

1. **Detach and remove Design studio and Import from Canva** from the app on its
   Add-ons page. Both are retired: the Customiser does what Design studio did,
   and a design made in Canva comes in as its PDF Print file.
2. **Then install Print Shop 0.2** on the same database. Its tables are all named
   `printing_…`, so the old `jobs`, `quotes`, `customers` and the rest stay
   exactly as they are, row for row, and nothing is carried over from them.
   Drop them yourself once you no longer need them.

## The works' own van

With **Deliveries** installed and connected, the owner sets the van up on the
works' price list: each area with its name, the postcodes it goes to (`SL7`, or
`37`; none is everywhere at home), its price and, if there is one, the heaviest
order it takes. The checkout then offers the van to a customer whose postcode is
in one of them, with the day it is likely to come. The days it drives are the
app's setting "Our own van's days".

- **An order goes to Deliveries when its last job is ready**, with its address
  and what each parcel is. Jobs ready earlier wait for the rest; an order whose
  proof still waits for an answer goes nowhere, and no day is named for it.
- **A job printed again brings the order back**, and it is a new stop when it is
  ready again. Until the driver has heard, the first may still be handed over;
  the works says so, and shows it if it happened.
- **A corrected address reaches the driver** until they have set off for the
  door, and again after a failed try. The price stays as bought.
- **The order turns to Dispatched by itself** when the driver sets off for the
  door, or when it was handed over or could not be; its jobs follow within
  minutes. The works' own "on its way" e-mail stays unsent for these orders,
  because Deliveries writes to the customer.
- **A delivery that failed decides nothing.** Today and the job ticket say what
  happened and whether the van comes again; the works sends it again or gives
  the money back.
- **Paying the driver** (off until the owner switches it on, and only once
  Payments is on): cash, or cash or card. A customer who chooses it is charged
  nothing at the checkout, and the driver is shown what is still open. Back at
  the works, the owner or the counter counts what the driver brought and
  records it once on the order. With less than all of it the rest stays open and
  the order says so; a delivery that failed collects nothing. A customer who
  pays by invoice is never asked at the door.
- **Deliveries switched off or removed**, the van is not offered, and an order
  under way is dispatched from the works like any other. Its address can still be
  corrected as long as Deliveries has no stop of it; otherwise once Deliveries is
  back.
- **Handed over only in part**, the order says how much ("3 of 6"), and Today
  names it until money went back or a month has passed.
- **Someone whose details are removed** (Adminium's Privacy page) is removed
  from Deliveries too, while it is switched off as well: their name and address,
  who took the parcel, and the photos. That it was delivered stays. A stop still
  to be driven stays on its round without a name or an address. The owner reads
  so on the order, where the address still is, and tells the driver. An order
  that is ready only after the removal is a new stop with the order's address:
  once the van is done with it, the owner is reminded, on the order and on
  Today, to remove it there.

A works without Deliveries sees none of this.

## This app's words

Every word the app shows is in `translations/`, the folder Adminium reads from
0.3.99 (format `adminium-translations/1`), in eight languages: English (US),
German, French, Danish, Czech, Arabic (Egypt) and Chinese (Simplified and
Traditional). On a server, the people who run it can change any of these
words, add a language of their own, and switch one off; the app reads what
they wrote over its own words, offers the server's languages on both sides,
and shows English for a word nobody wrote in a language. Adminium is updated
first: an older one never names a change, and the app's own words stand.

- **The parts.** `translations/customer/<tag>.json` holds the shop's words,
  `staff/` the works', `shared/` the words both show (and any word no screen
  names in its source), and `manifest/` the dashboard's labels for this app,
  keyed by their English. A key is in one part only.
- **Changing a word.** Edit it in every language's file and run `npm test`.
  The build writes `manifest.json`'s labels from `translations/manifest`
  (`npm run manifest`), and a test fails when the two differ.
- **A new key.** Add it to every language's file of a part, then run
  `npm run words`: it moves the key to the part its screens name (a key the
  shop and the works both name goes to `shared`), and `npm run words
  -- --check` says whether a file would change.
- **Plurals.** A word that counts is written `{count} job|{count} jobs`:
  one form for each of the language's plural categories as `Intl` names them,
  in the order zero, one, two, few, many, other. English, German and Danish
  take two forms, French three, Czech four, Arabic six and Chinese one.
- **Locked words.** The newsletter tick at checkout and the line under it are
  kept by Adminium's consent log as the customer saw them, so `index.json`
  names them `locked`: no change made on a server replaces them in the eight
  languages the app ships.
- **The legal lines.** The order button, the delivery quote's accept button,
  "Cancel a contract" and its confirm, the checkout's fixed lines, the
  guarantee box, the made-to-design line and the model withdrawal form are the
  legal kit's, locked in its eight languages and never in `translations/`. In
  a language the server added they read the words written there for the kit,
  else the English.
- **Who has read them.** No word is added, changed or removed in any language
  unless somebody reads it: `translations/status/<tag>.json` pins each of that
  language's words, and `src/i18n/reviewedCopy.test.ts` fails, naming the
  language and the key, until a person has read the new word and run it with
  `UPDATE_COPY_LEDGER=1`. The status files are not shipped.
- **Checking it.** `adminium words check .` reads the folder as a server does;
  `src/i18n/translations-folder.test.ts` runs a copy of the server's reader
  over it.

The words scripts come from `@adminiumjs/app-kit` (`npm run words`):
`scripts/words/config.mjs` says where this app's words were kept before the
folder and which source files are the shop's and which the works'.

## Local development

```bash
npm install
npm run dev        # the demo: the shop and the works on Marlow Press's sample, in the browser
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server on the in-browser demo. |
| `npm run dev:staff` | The dev server on the works' hosted side (it reads its session from the Adminium that serves it). |
| `npm run build` | Write `manifest.json`, type-check and build to `dist/` (the demo). |
| `npm run build:demo` | Build the website's demo, at base `/demo/print-shop/app/`, with its `demo.json`. |
| `npm run build:surface` | Write `manifest.json` and build the two sides Adminium serves (`dist-surface/printing/`). |
| `npm run manifest` | Write `manifest.json` from `src/manifest/`. A test fails when the two disagree. |
| `npm run manifest:check` | Validate `manifest.json` with the published validator, `@adminiumjs/manifest`, pinned to the app's floor. |
| `npm run words` | File each key of `translations/` in the part its screens name; `-- --check` only compares. |
| `npm run sample` | Write the sample bundle (`seeds/`) from `src/sample/`. |
| `npm run templates` | Write the templates' PDFs (`public/templates/`) from the products' sizes. |
| `npm run sync:customiser` | Vendor the Customiser's editor from its release (`vendor/customiser/`); `-- --check` only compares. |
| `npm test` | Run the suite. |
| `npm run contract` | Run the contract against a built Adminium (`ADMINIUM_REPO`) and add-ons (`ADD_ONS_REPO`) checkout, on SQLite and, with `TEST_POSTGRES_URL` / `TEST_MYSQL_URL`, Postgres and MySQL. |

## Project structure

```
manifest.json  what Adminium installs (written from src/manifest/)
translations/  every word the app shows, by part and language (see "This app's words")
seeds/         the sample bundle, the app's rows and the Customiser's (written from src/sample/)
public/        the fonts, the skin contract, and the templates customers download
skin-contracts/ every skin contract the shop has spoken (each one additive)
skins/         fernlight, an example skin package
src/
  manifest/    the tables and their rules (the rate card and the price as
               calculated columns), the pages, the roles, the shop's doors,
               the e-mails in eight languages, the people, the add-ons
  shop/        the customer's side: its screens and its door (the public API)
  studio/      the works' side: its screens and its door (the staff session)
  add-ons/     the host the works mounts DHL's dispatch flow with
  demo/        the in-browser demo for the website's card (never in a hosted build)
  sample/      Marlow Press's Wednesday, which both the bundle and the demo are made from
  contract/    the contract with a built Adminium (`npm run contract`)
  i18n/        the 8-locale runtime: the shipped words, the words changed in Adminium
  styles/      design tokens and base styles
  testing/     the product's manifest validator, vendored for the tests
vendor/        the Customiser's editor, as its release ships it
```

## License

[MIT](LICENSE) © 2026 Print Shop. An example app for Adminium.

## Building on this app with a coding agent

The Adminium skills teach Claude Code, Codex and other agents to build and change an app:
`npx skills add Adminiumjs/skills` — https://github.com/Adminiumjs/skills
