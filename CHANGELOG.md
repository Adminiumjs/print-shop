# Print Shop releases

## Next release (not yet released)

Needs Adminium **0.3.87** (it was 0.3.83): update Adminium first.

**Your legal texts live in Adminium** (Studio › Legal texts). Each order records the version of the texts the
customer saw when they pressed "Order and pay", and its confirmation prints that version's terms and withdrawal
information, never a text published since. A page left open when you publish new texts still orders under the
texts it showed for two hours; after that nothing is ordered, and the basket shows the new texts and asks for the
press again. An order placed before the update
keeps no version; its e-mails say its terms came with its first confirmation. A works outside the EU that never
said it sells there is no longer asked for terms and withdrawal information.

**The Skin pane** (the works' own screens, **Skin** in the sidebar; the owner's): what customers see of the shop,
set without a build of your own. Nothing changes for customers until you press **Make it live**; **Preview** opens
the shop in a new tab with your unsaved changes, marked "Preview: not live", which only you see.

- **The skin**: Press (the shop's own), Poster, Editorial or Letterpress, each thumbnail drawn in your colours,
  faces and corners.
- **Colours**: the accent, a second accent, the page background and the surface, each a light value and an
  optional dark one. Hex values only. A colour that would make text hard to read (or the order button's words) is
  shown as a nearby colour that keeps it readable, and the pane says which ("Shown as #… so text stays readable").
- **Faces and corners**: headings and text from the chosen skin's own faces, Manrope or the device's own, and
  square, slightly rounded or round corners. The order button keeps its own face, shape and words.
- **Home page**: the "Home page" switch, and its three sections (the welcome, what you print, the reasons to
  order) in your order, each shown or hidden.
- **Announcement**: one line above the header on every page, with an optional link to one of the shop's pages
  or an https: or mailto: address.
- **Footer**: your own contact lines (shown in place of the phone, e-mail and hours) and links to your pages on
  Instagram, Facebook, Pinterest, LinkedIn or Mastodon (https: only).

Any field that can't be saved (a colour that is no hex value, a link with no words, an address the shop would not
show) keeps **Make it live** off, and the bar names it.

**Over your own skin package** (attached in Studio › Apps): your colours and corners still apply, held to the
package's own colours so its text stays readable; your faces do not, because a package keeps its own faces. This
replaces "the accent stands aside while a package is worn".

**Preview** opens the shop at its own address with a one-time number after `#` (never in the address a server
sees, never a query string on the live shop); the values stay in that tab. Adminium 0.3.86 has no separate
preview address for apps.

**For skin authors:** the shop's skin contract is now **1.2** (1.0 and 1.1 packages keep working): a new
`announcement` slot (`text`, and `link` with `label` and a checked `to`), drawn above the header on every screen
but a rules screen, where the shop draws its own; and the footer's optional `lines` (plain words) and `social`
(each `label` and an https: `to`).

**Updating:** the update adds the new settings columns empty, so the shop looks exactly as it did until you set
something. The settings page keeps the logo, tagline, accent, skin and "Home page" fields.

**Your Landing pages inside the shop:** with the Landing pages add-on attached to Print Shop and switched on, each
live page shows at `/pages/<its address>` inside the shop's header and footer, in the skin it wears, and the nav and
the footer's "Before you order" list them (in the order Adminium lists them). A draft, a page switched off and an
address nobody made all show the shop's own "This one never went to press." A page's form is not drawn inside the
shop (it stays at its own address under `/x/pages/`). Without the add-on nothing changes. A skin package's own
pages show at the same addresses where no Landing page has that address.

**Customer surfaces** (Adminium 0.3.83+, set on the app's page in Studio): a second shop on its own domain, open to
everyone, to customers who sign in, or to the customers you invite, or switched off.
- **Switched off:** "This shop is closed", with the legal pages and "Cancel a contract" still open.
- **For customers who sign in, or invited ones:** the shop asks for an e-mail and sends a sign-in link and a code
  (no password); signed in, the shop opens as usual. Someone signed in with an address you have not invited is
  told to ask you, with a button to write to you and one to sign in with another address.
- Behind any of these, the nav, the basket and the footer's shop links are gone; the legal pages, "Cancel a
  contract" and the sign-in link's page (`/c`) always open.
- **A sign-in link for another of your shops**, opened here, goes to that shop's address with the same link; it is
  never spent on the wrong one.
- A shop whose key was taken back says "This shop is closed" and nothing else.

**For skin authors:** contract 1.2 also names the works' pages (`page`, a screen a skin dresses; links to them are
`page:<address>` routes) and the gate (`gate`, a rules screen). On the gate the nav and the basket are drawn as off.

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
