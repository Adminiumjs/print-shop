# Print Shop releases

## 0.2.20 (January 2027)

Needs Adminium **0.4.34** or later (0.2.19 needed 0.4.17): update Adminium
first. It updates a 0.2.19 install in place and keeps every row. It asks you to
allow what the shop's public pages newly read and take: whether the checkout asks
for a VAT ID, that number, and the currency of an order and a saved quote. Tick
it: without it the update does not run. **If you wrote your own version of an
e-mail,** Adminium keeps yours: the README says which sentences changed.

- **Points to check.** Adminium lists, in Studio beside your legal texts, 32
  matters where the law or the tax office may ask something of a print works:
  what the app does, why it can matter, and what we chose. Each says whether to
  ask a lawyer or a tax adviser, and for which countries it is. In eight
  languages.
- **The EU's own notice on the legal guarantee.** While the EU parts are on, it
  opens whole and in colour with one press: from every page, from a product's
  page and above the order button. The order's e-mail has the link to it.
- **A business customer's VAT ID.** Switch on "Ask for a VAT ID at checkout" in
  the settings, and the number is printed on the order's invoice. Nobody checks
  it, and it changes no price and no tax. Removing the customer's details leaves
  it on the order, with the name and the address.
- **An invoice says the country by its name**, "Germany" and no longer "DE". A
  country you listed before gets its name when you save its price once more.
- **An order keeps its currency.** Until now every order, old ones too, changed
  its sign when you changed the currency in Adminium. Now an order's and a saved
  quote's amounts stay in the currency they were paid or made in, on the pages,
  in the e-mails, on the invoice and on the works' screens. An order that is
  still open is the exception: it asks for the same figures in the new currency,
  and a payment noted by hand after the change counts in the new one. So let
  every open order be paid before you change it.
- **Whoever accepts a delivery quote is e-mailed the new total**, also while you
  take no payments online. Until now nobody was told.
- The "ready to collect" e-mail's first line no longer names a sum that the
  e-mail itself may not ask for.
- The e-mail that asks for a review no longer says that every review is read
  first: that depends on what you chose under Reviews.
- **The tick for news** waits for a click in an e-mail where the works is in the
  EU or the EEA, as in the other apps. Whoever said yes before stays.
- "The file has 1 page", no longer "1 pages".
- On a wide page beside other content the shop follows the room it has, not the
  width of the window.

## 0.2.19 (January 2027)

Needs Adminium **0.4.17** or later, as 0.2.18 did. Invoices need the add-on
Invoices & Receipts **1.0.70** or later, which needs Adminium **0.4.33**: update
Adminium, then the add-on, then the app. It updates a
0.2.18 install in place, keeps every row and asks you to allow nothing new.

- **An order has its invoice.** "Make invoice" failed for every order of every
  earlier version: the app never said which column holds the customer's name.
  Now the invoice says who it is for and where, each job with its quantity and
  its price, the delivery, the tax and the total, the payments so far and what
  is still due. The lines, the delivery and the tax come to the total to the
  penny, whether your prices include VAT or not.
- A cancelled job is no line of it. A cancelled order has no invoice, and an
  order whose delivery you still have to price has one once the price is
  agreed. Money given back is not on an invoice.
- An invoice you made before (by naming the column yourself) stays the file it
  was. The next one you make for that order is drawn the new way.
- **The shop says nothing untrue about your works.** Until you wrote a tagline
  and a text of your own, its header said "Est 1994", its home page and footer
  spoke of nine people in a market square, and "Find us" of an old post office:
  the sample's words.
- The price list says where to begin while nothing is on it.

## 0.2.18 (December 2026)

Needs Adminium **0.4.17** or later (0.2.17 needed 0.4.0-rc.8): update Adminium
first. It updates a 0.2.17 install in place and keeps every row. The update asks
you to allow what the shop's public pages newly show and take: the areas the van
goes to, which of them an order chose, its day and how far it is, and whether
the customer pays the driver. It also says that visitors could "delete more of
what is kept about them": that is the removal below. Leave the tick for the
shop's public access on, too: without it the checkout waits for your yes.

- **The works' own van**, with the add-on Deliveries (1.0.59 or later), offered
  at install and not ticked. Each area has its postcodes, its price and, if you
  like, the heaviest order it takes; the checkout offers it to a customer who
  lives there, with the day it is likely to come. An order goes to Deliveries
  when its last job is ready, comes back when a job is printed again or the
  order is cancelled, and follows a corrected address. The works reads on the
  job ticket, on the dispatch screen and on Today how far it is, and the
  customer on the order's own page: the day and the time, on its way, at the
  door, with a neighbour, only a part of it, or not delivered. An order the van
  takes is dispatched by itself, and only one "on its way" e-mail is sent.
- **Paying the driver**, off until the owner switches it on: the driver is shown
  what is still open, and the owner or the counter records what they brought
  once on the order. With less than all of it the rest stays open; a delivery
  that failed collects nothing, and a customer who pays by invoice is never
  asked at the door.
- **The counter can record a payment by hand** on Adminium 0.4.17; before, only
  the owner could.
- **The van is set up on the works' price list**. The days it drives are the
  app's setting "Our own van's days".
- **The address of a van order can be corrected** until the driver has set off
  for it.
- **Removing a customer reaches Deliveries too** (Adminium's Privacy page): the
  name, the address, who took the parcel and the photos go, while Deliveries is
  switched off as well. That it was delivered stays. The owner reads on an order
  still to be driven that its stop names nobody any more, and is reminded to
  remove the details in Deliveries by hand where an order was ready only after
  the removal. A storefront of your own that lets a customer delete their
  details does the same, and then also empties their saved quotes, artwork and
  proofs.
- **Deliveries switched off**: orders are made, sent and paid as ever, and the
  works says which part waits for an add-on that is off.
- A works without Deliveries works as before.

## 0.2.17 (December 2026)

Needs Adminium **0.4.0-rc.8** or later, as 0.2.16 did. It updates a 0.2.16
install in place, changes no table and keeps every row.

- Licensed under MIT from this version (earlier versions stay AGPL-3.0); built
  on Adminium's MIT packages 0.4.4.

## 0.2.16 (December 2026)

Needs Adminium **0.4.0-rc.8** or later. The add-ons stay at **1.0.26** or
later; the reviews need Forms & surveys **1.0.34** or later. It updates an
install on 0.2.15 in place and keeps every row: orders, jobs, the reviews
already taken and the owner's settings stay as they were.

- **Say how new reviews go out.** The works' Reviews screen gains a setting:
  check each first, publish at once and hold the ones Adminium's check flags,
  or publish at once. A review with a web or e-mail address is refused in every
  way. A change applies to reviews sent after it. An updated install and a new
  one check each first, and a one-time note offers the second way.
- **Why a review waits.** Each waiting review says what the check found in it.
- **Delete a review for good**, for the server's Super Admin and Admin only,
  with a reason from the fixed list. It can't be undone; the audit log keeps
  who, when and why.
- **The customer is told what happens.** The review page says whether the
  review goes up now or is checked first, and the thanks say which happened.
- **The read-out in eight languages.** The sentence staff read out before they
  tick "Told about the review e-mail" on an order made on the dashboard is in
  each of the app's languages.
- **The update asks for one wider read**, listed before it runs: the shop's
  settings read shows how reviews go out (`PUBLIC_WIDER`). **Update** in the
  dashboard allows it; without it the update is refused and nothing changes.
- **If Forms & surveys was already on this server for another app**, press
  **Connect** on this app's page (Studio › Apps › Print Shop).
- A shop served on its own now bakes in its saved-quote link key
  (`VITE_ADMINIUM_QUOTE_KEY`), beside the order's.
- The app's shared plumbing (the staff session, the address sync, the embed
  bridge, the build and release scripts) now comes from `@adminiumjs/app-kit`.
  Nothing changes for an install.

## 0.2.15 (December 2026)

Needs Adminium **0.3.99** or later, as before. The add-ons stay at **1.0.26**
or later; the reviews need Forms & surveys **1.0.34** or later. It updates an
install on 0.2.14 in place and keeps every row: orders, jobs, the works'
pages, legal texts, the skin and your words stay as they were.

- **Ask customers for a review.** The day after an order is collected, or a
  week after it is sent, the works can e-mail the customer to ask how the
  product was, with one reminder four days later if no review came. The
  e-mail is about the order's dearest job and links to a page on the shop
  ("How was it?") with the star they tapped already chosen. Every e-mail says
  how to stop them.
- **Asking starts off**, on an update and on a new install alike. The owner
  turns it on in the works' new **Reviews** screen ("Ask customers for a
  review"). No order from before the update is ever asked. An order made on
  the dashboard is asked only when staff tick "Told about the review e-mail"
  as they make it, after reading the sentence beside it to the customer.
- **The customer can say no.** At checkout, "Don't ask me to review this
  order" and a line saying what will be sent and how to say no; in every
  e-mail, a stop link (or the works' address to write to).
- **Forms & surveys keeps the reviews.** The update suggests it, ticked. On the
  Reviews screen the owner publishes a review, hides it with a reason, or
  replies. Nothing shows on the shop until the owner publishes it, and only
  while "Show reviews on the shop" is on; a review sent while that is off is
  never published.
- **On the shop:** a product's published reviews on its page, and every one at
  `/reviews`, with the line on how reviews are checked and when one is taken
  down.
- **The update asks for two wider things**, listed before it runs: the shop's
  settings read shows whether the works asks for and shows reviews, and its
  review-site link, and an order placed on the shop takes the customer's "no"
  box (`PUBLIC_WIDER`); the owner reads and moderates Forms & surveys' reviews
  and their totals (`ROLE_TABLES_WIDER`). **Update** in the dashboard allows
  both; without them the update is refused and nothing changes.
- **A flagged artwork file is named.** When the malware check flags an uploaded
  file, the artwork step now says so, instead of a plain "didn't reach us".

## 0.2.14 (December 2026)

Needs Adminium **0.3.99** or later (it was 0.3.98): update Adminium first. The
add-ons stay at **1.0.26** or later. It updates an install on 0.2.13 in place;
the update changes no table and asks nothing new: orders, the works' pages,
legal texts, the skin and the words on every screen stay as they were.

- **Change the shop's words in Adminium.** Every word on the shop and the
  works' screens can now be changed in Studio › Translations, for this install
  or for every install, and a change stays across updates.
- **The server's own languages.** A language added in Adminium is offered on
  the shop and the works' screens too. Its words show in English until someone
  writes them there.
- **The legal lines in an added language.** In a language the shop ships, the
  order button, the withdrawal button, the guarantee and the model withdrawal
  form keep the law's own wording and cannot be changed. In an added language
  they can be written once in Adminium, and show in English until they are.
- **The news box at checkout stays as written.** "Send me news now and then"
  and the line under it cannot be changed in a language the shop ships, since
  the consent a customer gives is recorded in those words.
- **Plural words in French and Czech** are now chosen by each language's own
  plural rules. Every count shows the same words as before.

## 0.2.13 (December 2026)

Needs Adminium **0.3.98** (it was 0.3.96): update Adminium first. The add-ons
stay at **1.0.26** or later. The update changes no table and asks nothing
new: orders, the works' pages, the skin and your words stay as they were.

- **Screens for the Visitors tab.** The shop tells Adminium which screen a
  customer is shown, by the names its customer routes give them (the product
  list, a product's page, the Customiser's two ways in and the works' pages
  among the new ones). Adminium decides whether any of it is counted, and asks
  the customer first where the owner said so; the shop keeps no consent of its
  own, and the demo sends nothing.
- **A look at a product is counted under "Products".** Opening a product's
  page reads that product's own row, so the Visitors tab can show which
  products are looked at. Orders, quotes, proofs, artwork and accounts are
  never counted.
- **The visit banner and "Visit counting".** Where Adminium counts visits, the
  shop shows its banner once, and a "Visit counting" link in the legal band
  opens what this browser said, to change it, stop it or delete its history.

## 0.2.12 (December 2026)

Needs Adminium **0.3.96** (it was 0.3.93): update Adminium first. The add-ons
stay at **1.0.26** or later. The update changes no table and asks nothing
new: orders, the works' pages, the skin and your words stay as they were.

- **Landing pages in the site page format.** The shop asks Adminium for the
  pages the works makes with Landing pages in the new site page format, and
  draws them with the renderer Adminium draws its own pages with. A server that
  still sends the older page format is drawn as before, so the pages keep
  showing whichever one Adminium serves.
- **Skin contract 1.4** only says the shop takes its pages in the site format
  (kit 1.3). A skin written for 1.0 to 1.3 works unchanged, and a skin's own
  pages may now be written in the site format too.
- A page may show any of the site format's icons, the arrows, menu, search,
  bag, cutlery, coffee, scissors, camera, music, gift, home and info among
  them.

## 0.2.11 (December 2026)

Needs Adminium **0.3.93** (it was 0.3.91): update Adminium first. The add-ons
stay at **1.0.26** or later. The update changes no table and asks nothing
new: orders, their legal texts versions, the skin and your words stay as they
were.

- **Skins that use only the published contract may be under any licence.**
  The licence says so now in plain words (AGPL section 7 permission). The
  files of the skins built into Print Shop are MIT, so a copy may reuse them.
- **The Skin pane says who chose the skin.** When a skin package is worn, or
  was chosen by the server's admin for every shop, the pane names it and, for
  people who may manage add-ons, links to Studio, Skins.
- **The skin contract is 1.3.** It adds a heading slot on the home page title
  and asks that a product card shows the price-from line together with its
  note; a package whose card shows the first without the second is refused.
  The contract's button follows the shop's corner radius.
- **The built-in looks are listed in the skin contract** (Press, Poster,
  Editorial, Letterpress), so a copy of Print Shop can be asked to wear one by
  name for a single visit. Nothing is stored by that.

## 0.2.10 (December 2026)

Needs Adminium **0.3.91** (it was 0.3.87): update Adminium first. The add-ons
stay at **1.0.26** or later. The update changes no table and asks nothing
new: orders, their legal texts versions, the skin and your words stay as they
were. Product research, not legal advice.

- **"How your contract is made"** above the main points and the total of every
  press that makes a duty to pay (the order, and accepting a delivery quote),
  folded to its title and opened with one press, and open on the terms page
  after your terms. The words are Adminium's legal kit's, in every language the
  shop speaks: the steps to the contract and the button's own words, that the
  works keeps every order, that the order's confirmation e-mail carries its
  terms, how to correct an entry before the press, the languages, and that the
  works follows no code of conduct.
- **The Skin row in Adminium's sidebar** is offered only to people who may
  change the shop's skin (the owner, and any role that may write the settings'
  skin). The Skin screen still opens by its address.
- The withdrawal form's title in French and Traditional Chinese in the order
  e-mails follows Adminium's legal kit ("Modèle de formulaire de rétractation",
  "撤銷表格範本").

## 0.2.9 (December 2026)

Needs Adminium **0.3.87** (it was 0.3.83): update Adminium first. The add-ons
stay at **1.0.26** or later. Product research, not legal advice: the legal
texts are your own, and the app writes none of them.

**Updating**

- **Update every copy of Print Shop on one server, one after the other.**
  Adminium serves every copy the newest shop page it holds, so a copy still on
  0.2.8 is already shown this one. It keeps working (no skin, no home page, its
  legal texts from its settings, nothing new sent with an order), but it looks
  and reads as this release only once it is updated too.
- **Your legal texts move to Adminium.** The update copies the four texts in
  Print Shop › Settings (legal notice, terms of sale, privacy, withdrawal
  information) into **Studio › Legal texts** as version 1, and from then on the
  shop and the e-mails read them from there. The four fields leave the
  Settings page. Read version 1 once in Studio, and publish a new version when
  you change one. Adminium lists what the update widens (the owner may edit
  the legal texts; the shop's pages read them) and updates once you allow it
  (**Update** in the dashboard).
- **The shop looks as it did.** The skin stays Press, the shop's own; the home
  page is off, so `/` still opens on the products; every new setting below is
  added empty. Nothing changes for customers until you choose it.
- **Orders keep going.** An order placed before the update keeps no legal
  version; its e-mails say its terms came with its first confirmation.

**Your legal texts live in Adminium** (Studio › Legal texts). Each order records
the version of the texts the customer saw when they pressed "Order and pay",
and its confirmation prints that version's terms and withdrawal information,
never a text published since. A page left open when you publish new texts
still orders under the texts it showed for two hours; after that nothing is
ordered, and the basket shows the new texts and asks for the press again
("Our terms changed while you were ordering…").

- **The legal pages** show the published text with its headings, lists and
  links, and "On this page" once a text has five parts or more. The band under
  the footer links a page only once it is written; withdrawal information only
  while the EU parts are on. "Cancel a contract" shows while the EU parts are
  on, written or not.
- **Today** warns while a text the shop needs is not written (privacy and the
  legal notice always; terms and withdrawal information while you sell in the
  EU), while the business's name and address are missing, and if the copy into
  Adminium failed, and says where to fix it: "In Adminium: Studio › Legal
  texts". A works outside the EU that never said it sells there is no longer
  asked for terms and withdrawal information.
- **The model withdrawal form and every e-mail's foot** name the business as
  Adminium keeps it for this copy of the app (Studio's name and address, else
  your settings).
- **Your edited e-mails keep their legal parts.** The order confirmations (and
  the delivery quote accepted) keep their terms, no-withdrawal line, withdrawal
  information and model form even in a copy you edited in Adminium.
- **"Cancel a contract" has new limits:** two a day from one e-mail address,
  three an hour from one visitor, thirty an hour in all. Its receipt e-mail
  goes to at most 50 a day; past that it waits as "Held: today's limit
  reached", and Today's cancellations card says "Receipt not delivered".
- The order button reads "Zahlungspflichtig bestellen" in German, and the
  lines above it, the receipt and the e-mails use Adminium's shared legal
  wording in every language.

**Skins.** The shop can wear one of four built-in skins: **Press** (the shop's
own, as before), **Poster**, **Editorial** or **Letterpress**. Each is
readable in light and dark, and in Arabic. The order button keeps its own
face, shape and words in every skin; its colour follows the skin's accent, or
yours.

**The home page** ("Home page" in Settings; off after the update, on in the
sample): `/` opens on a welcome, what you print with its "from" prices, and
the reasons to order, and the whole catalogue moves to `/products` ("See
everything we print").

**Your name, logo and colours.** Settings takes a logo, a tagline under the
name and an accent colour (a light and a dark value). Left empty, the shop
shows Press's own mark and accent.

**The Skin pane** (the works' own screens, **Skin** in the sidebar; the
owner's): what customers see of the shop, set without a build of your own.
Nothing changes for customers until you press **Make it live**; **Preview**
opens the shop in a new tab with your unsaved changes, marked "Preview: not
live", which only you see.

- **The skin**: Press, Poster, Editorial or Letterpress, each thumbnail drawn
  in your colours, faces and corners.
- **Colours**: the accent, a second accent, the page background and the
  surface, each a light value and an optional dark one. Hex values only. A
  colour that would make text hard to read (or the order button's words) is
  shown as a nearby colour that keeps it readable, and the pane says which
  ("Shown as #… so text stays readable").
- **Faces and corners**: headings and text from the chosen skin's own faces,
  Manrope or the device's own, and square, slightly rounded or round corners.
- **Home page**: the switch, and its three sections (the welcome, what you
  print, the reasons to order) in your order, each shown or hidden.
- **Announcement**: one line above the header on every page, with an optional
  link to one of the shop's pages or an https: or mailto: address.
- **Footer**: your own contact lines (shown in place of the phone, e-mail and
  hours) and links to your pages on Instagram, Facebook, Pinterest, LinkedIn or
  Mastodon (https: only).

Any field that can't be saved (a colour that is no hex value, a link with no
words, an address the shop would not show) keeps **Make it live** off, and the
bar names it. Preview opens the shop at its own address with a one-time number
after `#`, never in the address a server sees; the values stay in that tab.

**Your own skin package** (attached to Print Shop in Studio › Apps): the shop
wears it in place of the built-in skin, for that copy of the app only. A
package that does not fit the shop, or breaks a rule (a remote picture, a
script, a hidden basket, text that can't be read), is not worn: the shop
stays in Press, and Studio says why. `?skin=off` on the shop's address shows
it without the package. Your colours and corners still apply over a package,
held to the package's own colours so its text stays readable; your faces do
not, because a package keeps its own. The order button, the legal band and
the checkout's legal lines are always the shop's own. `skins/fernlight/` is an
example package.

**Your Landing pages inside the shop:** with the Landing pages add-on attached
to Print Shop and switched on, each live page shows at `/pages/<its address>`
inside the shop's header and footer, in the skin it wears, and the nav and the
footer's "Before you order" list them (in the order Adminium lists them). A
draft, a page switched off and an address nobody made all show the shop's own
"This one never went to press." A page's form is not drawn inside the shop (it
stays at its own address under `/x/pages/`). Without the add-on nothing
changes. A skin package's own pages show at the same addresses where no
Landing page has that address.

**Customer surfaces** (set on the app's page in Studio): a second shop on its
own domain, open to everyone, to customers who sign in, or to the customers
you invite, or switched off.

- **Switched off:** "This shop is closed", with the legal pages and "Cancel a
  contract" still open.
- **For customers who sign in, or invited ones:** the shop asks for an e-mail
  and sends a sign-in link and a code (no password); signed in, the shop opens
  as usual. Someone signed in with an address you have not invited is told to
  ask you, with a button to write to you and one to sign in with another
  address.
- Behind any of these, the nav, the basket and the footer's shop links are
  gone; the legal pages, "Cancel a contract" and the sign-in link's page (`/c`)
  always open.
- **A sign-in link for another of your shops**, opened here, goes to that
  shop's address with the same link; it is never spent on the wrong one.
- A shop whose key was taken back says "This shop is closed" and nothing else.

**Easier to read and to use**

- The accent is a shade darker (`#ba2165`) so text in it reads at 4.5:1;
  buttons, fields, choices and ticks have a visible edge; the size on a
  product's tile and a refused file's name read clearly.
- The order button can be reached with Tab while it can't be pressed yet
  (missing artwork), and says why; while an order is sent it keeps the focus
  and a screen reader hears that it is working.
- The home page's "Before you order" links and the footer's no longer read as
  two places of the same name, and the order's progress strip can be scrolled
  with the keyboard.

**Fixed**

- **Two copies of the shop on the dashboard's host no longer share a basket.**
  At `/apps/printing/<name>/customer/` each copy keeps its own basket, saved
  quotes and designs, language and theme. The shop at its bare address or on
  its own domain keeps what customers had.
- A printed legal page no longer prints the shop's header and footer.

**For skin authors:** the shop's skin contract is **1.2**
(`public/skin-contract.json`; 1.0 and 1.1 packages keep working). Slots:
`header`, `footer`, `home.hero`, `home.kinds`, `home.benefits`,
`product.card` (1.1) and `announcement` (1.2: `text`, and `link` with `label`
and a checked `to`), drawn above the header on every screen but a rules
screen, where the shop draws its own. The footer gains the optional `lines`
(plain words) and `social` (each `label` and an https: `to`). 1.2 also names
the works' pages (`page`, a screen a skin dresses; links to them are
`page:<address>` routes) and the gate (`gate`, a rules screen, where the nav
and the basket are drawn as off). On rules screens (the product page, the
basket, every page after the order, the legal pages) a package draws only
the header and footer.

## 0.2.8 (December 2026)

Needs Adminium **0.3.83** (it was 0.3.74): update Adminium first. The add-ons
stay at **1.0.26** or later. The update adds one table (cancellations), new
columns to the works' settings, orders, saved quotes and e-mails, and leaves
every figure you have as it was: no price, order or quote changes. Orders are
never paused. Product research, not legal advice: the legal texts are your own,
and the app writes none of them.

**After updating, three things to do** (Today asks for each until it is done):

1. **Set your country** if it is empty (Today, or Print Shop › Settings). With
   no country the shop shows its EU parts, to be safe.
2. **Check your prices.** If your works is in the EU (or "Sells to consumers in
   the EU" is on) and your rate card is typed before tax, Today shows "Your
   prices have tax added on top". Choose **"My prices already include VAT"** if
   they do, or **"Convert my prices"**: every price on the rate card goes up by
   the tax rate you charge today (shown on each row before anything changes),
   so what a customer pays stays the same, and from then on each price is the
   final price with the VAT inside it. Until you choose, nothing changes: tax
   is still added on top. If a conversion stops half way, Today finishes it
   without converting a price twice. A works set up from 0.2.8 in the EU starts
   with prices that include VAT, and Today asks it once to confirm.
3. **Fill in your legal texts** in Print Shop › Settings: the legal notice,
   terms of sale, privacy and withdrawal information. Today warns while one
   the shop needs is empty.

- **"Cancel a contract" on every page** (EU). A band under the footer links
  your legal notice, terms of sale and privacy, and while the EU parts are on
  your withdrawal information and the withdrawal button "Cancel a contract"
  ("Vertrag widerrufen"). It needs no sign-in, and it opens on every customer
  surface, one for invited customers only or one switched off too. The
  customer gives their name, the order number, the whole order or some items,
  and an e-mail, checks it on a second step and sends it. Nothing is looked
  up, so every case gets the same answer and the same receipt e-mail.
- **Cancellations to check on Today** (the owner's): each as the customer
  typed it, oldest first, with "Receipt not delivered" when the e-mail did
  not go. Link it to an order and mark it checked. Print Shop › Cancellations
  lists them all.
- **The order button says "Order and pay"** ("zahlungspflichtig bestellen"),
  also after a price moved; it never carries the amount. Above it: each job
  and how many, the delivery, the ready-by and the total, the EU's
  legal-guarantee notice and the line "Every order is printed to your own
  design: there is no right of withdrawal" (EU), and links to the terms,
  privacy and withdrawal pages. The start of the basket says where you deliver
  and how a customer pays. Accepting a delivery quote is **"Accept and pay"**
  ("Angebot zahlungspflichtig annehmen"), with the new total above it.
- **The order e-mails carry the contract.** The order confirmations (and the
  delivery quote accepted) end with your terms, and while the EU parts are on
  with the no-withdrawal line, your withdrawal information and the EU's model
  withdrawal form. If you edited these templates in Adminium, your copies do
  not get the new blocks: put the template back, or add them yourself.
- **Prices with VAT.** While your prices include VAT, the shop, the quote panel,
  the basket and the e-mails show the total and the VAT inside it ("incl. VAT
  (19%)"), never tax added on top, and the product list says "Prices incl. VAT,
  plus delivery". The invoice prints the amount before tax, the tax and the
  total. Every order keeps the maths it was placed with.
- **The legal pages open on a closed shop too.** Where a customer surface is
  for invited customers only or switched off, the legal notice, terms,
  privacy, withdrawal information and "Cancel a contract" still open.

## 0.2.5 (11 November 2026)

Needs Adminium **0.3.54** and asks for the add-ons at **1.0.26**.

Corrects what 0.2.4 said of its update: "the update gives the jobs already
there their place in their order" was not so. The update named the proofs of
the jobs the shop had placed, but a job added on the dashboard in 0.2.3 or
before kept no place: it read "MP-4129", and its proofs "MP-4129 #2".

- **A customer can order a ready-made design again.** With the Customiser
  1.0.24 and 1.0.25 the shop's editor refused every ready-made design ("This
  design can't be made as it is"); 1.0.26 takes them. Starting from blank and
  uploaded files were not affected.
- **Jobs added on the dashboard before 0.2.4 are given their place.** Adminium
  0.3.54 gives each job with no place the next one in its order at every
  update, so this update does it for a works already on 0.2.4 too; it and its
  proofs are named by it ("MP-4129/2", "MP-4129/2 #1").
- **Each job is named by its order and its place** ("MP-4129/1") on the
  dashboard: the Jobs list, a job's page, and every picker and link to a job,
  so two jobs of one order (two lots of business cards) never read the same.
  The New Proof form's job picker offers each by that name, its product under
  it.
- **The customer and the works are told which job a proof is of.** On an
  order of several jobs the customer's order page names each job ("MP-4129/2
  · Business cards") on its proof and on the answer given, and the proof's
  file is named after its job. The "proof ready" e-mail and the works' copy of
  a change asked name the proof they are about ("Proof: MP-4129/2 #1") and
  list each proof by its job.
- **Jobs in progress keep their ready-by at the update.** The update counts,
  for each job, every change asked of its proofs, those sent again since
  included, and the working days they add; it writes no ready-by. So a job
  whose change was asked of a proof since sent again (the sample's MP-4114)
  keeps the day it had, which left that change's day out; its next change
  asked sets the day again from then, and its approval counts from the
  approval, never earlier.
- **The sample says only what it holds.** Its proofs never had a PDF, and the
  customer's page no longer says they are "no longer kept". Harbour Bakery's
  card (MP-4112) shows the place for a logo rather than "their own logo": the
  sample brings no logo file.

## 0.2.4 (10 November 2026)

Needs Adminium **0.3.53** and asks for the add-ons at **1.0.25**. The update
gives the jobs already there their place in their order and names their proofs.

- **The Customiser's panel draws on the works' screens again.** With the
  Customiser 1.0.24 a job's panel on prepress and the press stayed on
  "Loading"; 1.0.25 draws it.
- **Two customised jobs in one order.** With the Customiser 1.0.24, an order
  that holds two jobs a customer designed is taken: each design's version is
  labelled by its design, where two were refused as the same.
- **A proof is made with its PDF.** A proof added on the dashboard without its
  PDF is refused, and the form asks for it: the proof it would have sent again
  stays the customer's to answer, and nothing is said to be sent before there
  is something to open. The works' screens always sent the PDF with the proof.
  The dashboard's form also marks the PDF as needed when an older proof
  without one is edited.
- **The ready-by never moves earlier than the day the customer was told.** A
  change asked adds a working day, and it stays when the next proof goes out.
  An approval counts the work from the approval, but never before that day,
  whether it comes the same day or days later; taking back days on the
  dashboard (a proof by post) leaves the day as it is too. The job, the
  order's page and the approval e-mail say the same day. Each further change
  adds one more, and erasing the customer's data keeps them. Needs Adminium
  0.3.53.
- **Proofs are named by their order, job and number** ("MP-4129/1 #2", the
  second proof of the order's first job) wherever the dashboard links or opens
  one, and the New Proof form's job picker offers only the chosen order's
  jobs, each by its order number with its product under it. A job added on
  the dashboard is given the next place in its order. Proofs already there are
  named by the update.
- **The ticket keeps a replaced proof's change asked** once the customer's
  words were erased with their data.
- **The screens import only the add-on code that fills their slots.** From
  Adminium 0.3.53 the add-ons list also names add-on pages and record panels,
  and their code is never taken for a slot's; the counter's dispatch screen
  draws DHL's "Book a collection", which 0.3.53 serves it.

## 0.2.3 (10 November 2026)

Needs Adminium **0.3.52** and asks for the add-ons at **1.0.23**. Updating from
0.2.2, Adminium lists what the roles now hold more of the Customiser (the
owner changes its settings, prepress and the press read them) and updates once
the operator allows it (`roleTables`).

- **Every proof is e-mailed, not only an order's first.** A proof sent after a
  change asked, or sent again, now e-mails the customer its "proof ready" too,
  as the toast and the order's page promised. Each change a customer asks
  reaches the works' own address too, not only the first on an order. The
  e-mails are written in the language the order was placed in, as before.
- **Each job's approval is e-mailed.** An order with two jobs tells the
  customer "we're printing" for each, listing the jobs approved so far, not
  only for the first.
- **A proof with no PDF is never e-mailed.** A proof added on the dashboard
  without its PDF waits until it is given one, and is e-mailed then. The
  customer's order page no longer says such a proof, or the design, is "no
  longer kept": that is said only of a PDF erased with the customer's data.
  Proofs made before this release all came with their PDF, and still read as
  no longer kept once their customer is erased.
- **The ticket's proof history keeps the customer's change** once the next
  proof has replaced the one they answered, and says a replaced proof was
  replaced ("Proof 1 sent, since replaced").
- **Prepress, the press and the counter no longer ask Adminium for what their
  role does not read** (Holiday calendars' public holidays, and for the counter
  a design's versions), so their screens make no refused reads in the
  background. Prepress and the press no longer ask for the list of add-ons.
- **The counter books DHL's collection.** Its screens ask which add-ons the
  print shop has, which Adminium tells a screens-only role from 0.3.52, so
  "Book a collection" and DHL's shipments reach the counter too.
- **Prepress and the press read the Customiser's settings**, so a proof they
  make draws a one-colour picture to the shop's own line, as the shopper saw it.
- **The owner changes the Customiser's shop settings** (the bleed and safe
  area, the one-colour line, the thinnest line and the least resolution) on the
  set-up page's Shop settings (add-ons 1.0.23).
- **With the Maker Shop on the same install, the owner sees and changes only the
  print shop's own Customiser set-up.** A row the owner adds is the print
  shop's; another shop's bases, areas, pieces, ready-made designs and their
  parts, fonts, palettes, colours and priced features are not there to them.
  The starter fonts belong to no shop: the owner reads them and gives them their
  files, and never removes one; a font the owner adds is never a starter, and
  no font changes whether it is one. Likewise the owner, prepress, the press
  and the counter reach only the print shop's own customers' designs, and a
  design's versions and print files only the print shop's; a version they add
  is the print shop's.
- The shopper's editor is the Customiser 1.0.23's. The Customiser's `appGrants`
  are vendored with it
  (`vendor/customiser/app-grants.json`), and every role's hold on its tables is
  tested against them.

## 0.2.2 (8 November 2026)

Needs Adminium **0.3.51** and asks for the add-ons at **1.0.22**.

- **A proof sent again sends the earlier one again, wherever it is made.** A new
  proof of a job moves the job's earlier proof still out (waiting, or with a
  change asked) to "Sent again" in the same write. Adminium does it
  (`states.supersedes` on the proofs, from 0.3.50), so a proof made in the
  dashboard or through the data API does the same as one sent from the ticket.
  The ticket no longer moves the earlier proof itself, and prepress no longer
  changes a proof: sending again is a new one.
- **The owner sets the shop up on their own role.** The Customiser's set-up page
  reads its settings and the customers' designs, and adds, changes and takes
  away ready-made designs and their parts, the bases' areas and pieces, fonts,
  palettes and their colours, and priced features; a base is added and changed,
  never taken away. Thirteen of the Customiser's tables, within the 24 a role
  holds. The owner no longer needs a Customiser role beside theirs.
- **The starter fonts' files are added the first time the owner opens the
  set-up**, so a shopper's editor loads every starter font.
- **Each part of a ready-made design is listed once** on a job's Customiser
  panel, for a design with more than one layout.
- **The Customiser's 3D models are seen from above** (add-ons 1.0.22), in the
  shopper's editor the shop ships.
- From Adminium 0.3.50 and the add-ons 1.0.21: erasing a customer also takes
  the earlier files of a proof made again; the record page's Edit dialog uses
  the designed form, and the dashboard's lists open on their stored order;
  Holiday calendars' picker starts on the shop's own country (Great Britain
  for Marlow Press).

Upgrading from 0.2.1 changes no table. The prepress role loses its change of a
proof's answer, which nothing uses any more.
