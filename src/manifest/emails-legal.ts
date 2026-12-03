/**
 * The order e-mails' legal parts and the cancellation's receipt, from
 * `@adminiumjs/legal-kit`: the kit words them in the eight languages and
 * builds the blocks; the works places them. And the money rows of an order
 * whose prices include VAT (the VAT inside the total, never added on top).
 *
 * WHICH TEXTS AN ORDER'S E-MAIL PRINTS (Adminium 0.3.86). The works' texts as
 * Adminium keeps them for this install, as published when the e-mail is sent
 * (`{{legal.*}}`). (Orders do not record their version yet: on 0.3.86 a table
 * with `legalVersion` loses the state the works' screen saw on every update.
 * With the engine release that keeps it, they print the order's own version,
 * `{{order.legal.*}}`.) While the works sells
 * to consumers in the EU (`practice.eu_on`): legal-kit's line that every job
 * is printed to the customer's design and so carries no right of withdrawal,
 * then the withdrawal information (a placeholder line while that version has
 * none) and the EU's model withdrawal form naming the works' business as
 * Adminium keeps it for this install (`{{appName}}`, `{{legal.business.*}}`:
 * the owner's in Studio, else the works' settings).
 *
 * While the works has published nothing, the terms are left out and the
 * withdrawal information prints its placeholder (EU).
 *
 * Every block an owner's edited copy must keep is in `MUST_CARRY`: Adminium
 * adds the works' own back where an edit dropped one.
 *
 * Product research, not legal advice. Drafts until a native speaker has read
 * them.
 */
import type { Locale } from "@adminiumjs/legal-kit";
import { legalEmailIntro, legalEmailParts, receiptTemplate, type EmailBlock, type IdentityVars, type LegalSource } from "@adminiumjs/legal-kit/manifest";

import type { Tag } from "./labels.ts";

/** The works behind the shop, as Adminium keeps it for this install: `appName` is the owner's name in Studio, else the settings'. */
export const IDENTITY: IdentityVars = { name: "{{appName}}", address: "{{legal.business.address|}}", email: "{{legal.business.email|}}" };

/** The works' texts as published now; the EU parts as the works' settings say. */
export const ORDER_LEGAL: LegalSource = { terms: "legal.terms", withdrawalInfo: "legal.withdrawal_info", euOn: "practice.eu_on" };

/** The made-to-design line's block: legal-kit's, the same in every confirmation while the EU parts are on. */
export const MADE_TO_DESIGN = "no-withdrawal-printedToDesign";

/** The ids of the legal blocks every copy of an order's confirmation keeps, whoever edited it. */
export const MUST_CARRY = ["keep-it", MADE_TO_DESIGN, "terms-title", "terms", "withdraw-title", "withdraw", "form-title", "form"];

/** Under the confirmation's heading while the EU parts are on: keep this e-mail. */
export function legalIntro(tag: Tag): EmailBlock {
  return legalEmailIntro(ORDER_LEGAL, tag as Locale);
}

/**
 * Below the order: (EU) the made-to-design line; the works' terms (left out while it has none); and (EU) its
 * withdrawal information (a placeholder line while it is empty) and the model withdrawal form.
 */
export function legalParts(tag: Tag): EmailBlock[] {
  return legalEmailParts(ORDER_LEGAL, tag as Locale, { identity: IDENTITY, lines: ["printedToDesign"] });
}

/** A template as legal-kit's receipt builder gives it. */
export interface ReceiptTemplate {
  key: string;
  name: Record<string, string>;
  vars: string[];
  locales: Record<string, { subject: string; preheader: string; blocks: EmailBlock[]; footer?: string }>;
}

/**
 * "Cancel a contract"'s receipt: legal-kit's template in every language (what was sent, as typed, and when it was
 * received; no link at all), naming the works' business as Adminium keeps it, with the works' own footer.
 */
export function receipt(footer: Record<Tag, string>): ReceiptTemplate {
  return receiptTemplate({ key: "printing-withdrawal-receipt", identity: IDENTITY, footer }) as unknown as ReceiptTemplate;
}

/** The money rows of an order whose prices include VAT: its goods, and the VAT inside its total. */
export interface VatEmailWords {
  goodsGross: string;
  vatIncluded: string;
}

export const VAT_EMAIL_WORDS: Record<Tag, VatEmailWords> = {
  "en-US": { goodsGross: "Goods", vatIncluded: "Incl. VAT" },
  "de-DE": { goodsGross: "Waren", vatIncluded: "Enthaltene MwSt." },
  "fr-FR": { goodsGross: "Marchandises", vatIncluded: "Dont TVA" },
  "da-DK": { goodsGross: "Varer", vatIncluded: "Heraf moms" },
  "cs-CZ": { goodsGross: "Zboží", vatIncluded: "Z toho DPH" },
  "ar-EG": { goodsGross: "البضاعة", vatIncluded: "شامل ضريبة القيمة المضافة" },
  "zh-CN": { goodsGross: "货款", vatIncluded: "其中增值税" },
  "zh-TW": { goodsGross: "貨款", vatIncluded: "其中增值稅" },
};
