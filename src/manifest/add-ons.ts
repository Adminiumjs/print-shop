/**
 * The add-ons this app needs and the ones it works better with.
 *
 * It needs the Customiser: a customer fills in a ready-made design or starts
 * from blank there, and the job names the design they made. Everything else is
 * offered: the works takes, prints and hands over jobs without any of them.
 * Neither Design Studio nor the Canva import is offered: the Customiser took
 * the first's place, and a customer who made their artwork in Canva sends it
 * as a print PDF.
 *
 * The ranges name the add-ons' release whose Customiser this app's owner sets
 * up from its own role (1.0.21), its 3D models seen from above (1.0.22), and
 * each shop's owner keeps to their own set-up and settings (1.0.23), two
 * designs in one order labelled apart and each app's fonts kept to itself
 * (1.0.24), its job panel drawn on the works' screens (1.0.25), and a
 * ready-made design ordered again (1.0.26).
 */
import { l } from "./labels.ts";
import { CUSTOMISER } from "./postings.ts";
import { VAN_FEATURE_ENTRY, VAN_SUGGESTION } from "./van.ts";

/** The add-ons' release whose Customiser lets the owner's role change its settings and keeps each shop to its own rows. */
export const ADD_ONS_RANGE = "^1.0.26";

/** Plan 91: Forms 1.0.34 hides a review its author asked to take down (`author-asked`). */
export const FORMS_RANGE = "^1.0.34";

/** The first add-ons release whose invoice says what the delivery cost: an older one's lines don't come to its total. */
export const INVOICES_RANGE = "^1.0.70";

/** The first add-ons release with the Shippo carrier. */
const SHIPPO_RANGE = "^1.0.36";

export const ADD_ONS = {
  requires: [{ key: CUSTOMISER, range: ADD_ONS_RANGE, reason: l("Customers fill in a ready-made design, or start from blank, with their own words and logo.") }],
  suggests: [
    { key: "shipping-dhl", range: ADD_ONS_RANGE, reason: l("Try DHL's dispatch flow (a demo carrier this release).") },
    { key: "shipping-shippo", range: SHIPPO_RANGE, reason: l("Buy shipping labels on your own Shippo account, and keep each tracking number with its order.") },
    { key: "inventory", range: ADD_ONS_RANGE, reason: l("Keep the sheet stocks and rolls in stock, with what each job takes and spoils.") },
    { key: "invoices", range: INVOICES_RANGE, checked: true, reason: l("Make an order's invoice on its page in Adminium, to print or to send.") },
    { key: "forms", range: FORMS_RANGE, checked: true, reason: l("Take reviews from customers who ordered.") },
    { key: "holiday-calendars", range: ADD_ONS_RANGE, reason: l("Close the works for public holidays in a tap.") },
    VAN_SUGGESTION,
  ],
  features: [
    { id: "tracking", label: l("Tracking numbers"), requires: ["shipping-shippo"] },
    { id: "stock", label: l("Stock through Inventory"), requires: ["inventory"] },
    { id: "invoices", label: l("Invoices"), requires: ["invoices"] },
    { id: "holiday-closures", label: l("Public holidays as closures"), requires: ["holiday-calendars"] },
    // Plan 91: reviews of the products, kept by Forms & surveys; the review e-mails wait for it.
    { id: "reviews", label: l("Reviews"), requires: ["forms"] },
    // Orders the works brings itself: rounds, the driver's phone and the customer's page are Deliveries'.
    VAN_FEATURE_ENTRY,
  ],
};
