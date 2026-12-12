/**
 * THE LINES THE LAW FIXES, FROM `@adminiumjs/legal-kit`: PLACED HERE, NEVER WORDED.
 *
 * The order button and the delivery quote's accept button, "Cancel a contract"
 * and its confirm, the checkout's fixed lines, the legal-guarantee box, the
 * made-to-design line and the EU's model withdrawal form are the kit's, so
 * every app says them alike: the law's own words where a language has them
 * (German "Zahlungspflichtig bestellen" and "Angebot zahlungspflichtig
 * annehmen", § 312j(3) BGB; "Vertrag widerrufen" and "Widerruf bestätigen",
 * § 356a BGB), the EU directives' own language versions in French, Danish and
 * Czech, and an equally plain wording in Arabic and Chinese. Product research,
 * not legal advice. The buttons never carry the amount: the total stands above
 * them.
 *
 * Every line is read through the kit's resolver (`kitSetIn`, handed each set
 * by name, so the bundle carries only the sets this app shows): in the kit's
 * eight languages its own words, which are locked there whatever anyone wrote;
 * in a language the server added (Adminium 0.3.99), the kit's English with the
 * words a person wrote on the server for every app laid over it, by the kit's
 * ids (`buttons.order`, `withdrawalButtons.start`, `checkout.total` …), which
 * the page reads from its config's `_words/legal` (`useI18n().legal`). A line
 * nobody wrote stays English, so none is ever missing.
 *
 * The screens name the button and checkout lines by message keys
 * (`t("legal.orderButton")`): `KIT_KEYS` are those keys, which the runtime
 * reads here and never from `translations/`, so no translation of the app's
 * own words can soften one.
 */
import { BUTTON_WORDS, CHECKOUT_WORDS, GUARANTEE, kitSetIn, MODEL_FORM, NO_WITHDRAWAL, WITHDRAWAL_BUTTONS, type Guarantee, type ModelForm } from "@adminiumjs/legal-kit";

/** The kit's words a person wrote on the server, by the kit's ids. */
export type WrittenKitWords = Readonly<Record<string, string>>;

/** The message keys the screens name the kit's lines by. */
export const KIT_KEYS = [
  "legal.band.cancel",
  "legal.wd.title",
  "legal.wd.confirm",
  "legal.co.delivers",
  "legal.co.pays",
  "legal.co.points",
  "legal.co.total",
  "legal.orderButton",
  "legal.acceptButton",
] as const;

export type KitKey = (typeof KIT_KEYS)[number];

const KIT = new Set<string>(KIT_KEYS);

/** Whether a message key is one of the kit's lines. */
export const isKitKey = (key: string): key is KitKey => KIT.has(key);

/** The kit's lines by message key, in a language (`de-DE`, `sw-KE`). */
export function kitMessages(tag: string, written: WrittenKitWords = {}): Record<KitKey, string> {
  const buttons = kitSetIn(BUTTON_WORDS, "buttons", tag, written);
  const withdrawal = kitSetIn(WITHDRAWAL_BUTTONS, "withdrawalButtons", tag, written);
  const checkout = kitSetIn(CHECKOUT_WORDS, "checkout", tag, written);
  return {
    "legal.band.cancel": withdrawal.start,
    "legal.wd.title": withdrawal.start,
    "legal.wd.confirm": withdrawal.confirm,
    "legal.co.delivers": checkout.delivers,
    "legal.co.pays": checkout.pays,
    "legal.co.points": checkout.points.order,
    "legal.co.total": checkout.total,
    "legal.orderButton": buttons.order,
    "legal.acceptButton": buttons.acceptQuote,
  };
}

/** The legal-guarantee box above the order button (EU only), in a language. */
export const guarantee = (tag: string, written: WrittenKitWords = {}): Guarantee => kitSetIn(GUARANTEE, "guarantee", tag, written);

/**
 * The locked line that a job printed to the customer's own design has no right of withdrawal (§ 312g(2) Nr. 1 BGB:
 * it says no right exists, never that a job "can't be returned"), in a language.
 */
export const printedToDesign = (tag: string, written: WrittenKitWords = {}): string => kitSetIn(NO_WITHDRAWAL, "noWithdrawal", tag, written).printedToDesign;

/** The EU's model withdrawal form, in a language. */
export const modelForm = (tag: string, written: WrittenKitWords = {}): ModelForm => kitSetIn(MODEL_FORM, "modelForm", tag, written);
