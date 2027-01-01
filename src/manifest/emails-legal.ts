/**
 * The order e-mails' legal parts and the cancellation's receipt, from
 * `@adminiumjs/legal-kit`: the kit words them in the eight languages and
 * builds the blocks; the works places them. And the money rows of an order
 * whose prices include VAT (the VAT inside the total, never added on top).
 *
 * WHICH TEXTS AN ORDER'S E-MAIL PRINTS (Adminium 0.3.87). An order keeps the
 * version of the legal texts it was placed under (`orders.legal_version`),
 * and its e-mails print THAT version's terms and withdrawal information
 * (`{{order.legal.*}}`), never a text published since. While the works sells
 * to consumers in the EU (`practice.eu_on`): legal-kit's line that every job
 * is printed to the customer's design and so carries no right of withdrawal,
 * then the withdrawal information (a placeholder line while that version has
 * none) and the EU's model withdrawal form naming the works' business as
 * Adminium keeps it for this install (`{{appName}}`, `{{legal.business.*}}`:
 * the owner's in Studio, else the works' settings).
 *
 * AN ORDER WITH NO VERSION (placed before the update, or while nothing was
 * published) prints no terms and no withdrawal information at all: never
 * today's texts for it. Where the works has texts now, one line says the terms
 * it was placed under came with its first confirmation and are sent again on
 * request (`legal-older`). The made-to-design line and the statutory model
 * form still show while the EU parts are on: they are the same for every
 * version.
 *
 * Every block an owner's edited copy must keep is in `MUST_CARRY`: Adminium
 * adds the works' own back where an edit dropped one.
 *
 * Product research, not legal advice. Drafts until a native speaker has read
 * them.
 */
import { GUARANTEE_NOTICE, noticeLanguageOf, noticeLink, type Locale } from "@adminiumjs/legal-kit";
import { legalEmailIntro, legalEmailParts, receiptTemplate, versionSource, type EmailBlock, type IdentityVars } from "@adminiumjs/legal-kit/manifest";

import type { Tag } from "./labels.ts";

/** The works behind the shop, as Adminium keeps it for this install: `appName` is the owner's name in Studio, else the settings'. */
export const IDENTITY: IdentityVars = { name: "{{appName}}", address: "{{legal.business.address|}}", email: "{{legal.business.email|}}" };

/** The texts of the version the order was placed under; the EU parts as the works' settings say. */
export const ORDER_LEGAL = versionSource("order.legal", "practice.eu_on");

/** Set only for an order placed under a version: its number. */
const ORDER_VERSION = ORDER_LEGAL.version ?? "order.legal.version";

/** An order with no version, while the works has texts now: where its terms are. */
export const OLDER_ORDER: Record<Tag, string> = {
  "en-US": "The terms this order was placed under came with its first confirmation. Reply to this e-mail and we'll send you a copy.",
  "de-DE": "Die Bedingungen, zu denen diese Bestellung aufgegeben wurde, waren in der ersten Bestätigung. Antworten Sie auf diese E-Mail, dann senden wir Ihnen eine Kopie.",
  "fr-FR": "Les conditions sous lesquelles cette commande a été passée figuraient dans sa première confirmation. Répondez à cet e-mail et nous vous en enverrons une copie.",
  "da-DK": "Betingelserne, som denne ordre blev afgivet på, fulgte med den første bekræftelse. Svar på denne e-mail, så sender vi dig en kopi.",
  "cs-CZ": "Podmínky, za kterých byla tato objednávka zadána, byly v jejím prvním potvrzení. Odpovězte na tento e-mail a pošleme vám kopii.",
  "ar-EG": "الشروط التي قُدِّم بموجبها هذا الطلب وصلتك مع تأكيده الأول. ردّ على هذه الرسالة وسنرسل لك نسخة منها.",
  "zh-CN": "此订单所依据的条款随首封确认邮件发送给您。回复本邮件，我们会再发一份给您。",
  "zh-TW": "此訂單所依據的條款隨首封確認郵件寄給您。回覆本郵件，我們會再寄一份給您。",
};

/** The made-to-design line's block: legal-kit's, the same in every confirmation while the EU parts are on. */
export const MADE_TO_DESIGN = "no-withdrawal-printedToDesign";

/** The ids of the legal blocks every copy of an order's confirmation keeps, whoever edited it. */
export const MUST_CARRY = ["keep-it", MADE_TO_DESIGN, "terms-title", "terms", "withdraw-title", "withdraw", "form-title", "form", "guarantee-notice", "legal-older"];

/** Under the confirmation's heading while the EU parts are on: keep this e-mail. */
export function legalIntro(tag: Tag): EmailBlock {
  return legalEmailIntro(ORDER_LEGAL, tag as Locale);
}

/**
 * Below the order: (EU) the made-to-design line; the terms of the order's version (left out while it has none); and
 * (EU) the withdrawal information of that version, the model withdrawal form and the EU's notice on the legal guarantee, by its link. For an order with no version, one
 * line in place of the texts. (Not legal-kit's `onlyVersioned`, which ties every block to the version: the
 * made-to-design line and the model form are the same for every version and stay on an older order's mail.)
 */
export function legalParts(tag: Tag): EmailBlock[] {
  const ofTheVersion = new Set(["withdraw-title", "withdraw"]);
  const parts = legalEmailParts(ORDER_LEGAL, tag as Locale, { identity: IDENTITY, lines: ["printedToDesign"] }).map((block) =>
    // The withdrawal information of a version the order has; an order with none prints none (never today's).
    ofTheVersion.has(block.id) ? { ...block, showWhen: { var: ORDER_VERSION } } : block,
  );
  const older = { block: "email.text", id: "legal-older", data: { paras: [OLDER_ORDER[tag]], onlyWithout: ORDER_VERSION }, showWhen: { var: "legal.version" } };
  // The Commission's guidelines want the EU's notice on the legal guarantee named in the confirmation too, by its link.
  const notice = { block: "email.text", id: "guarantee-notice", data: { paras: [`${GUARANTEE_NOTICE[tag].name}: ${noticeLink(noticeLanguageOf(tag))}`], onlyWith: "practice.eu_on" } };
  return [...parts, notice, older];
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
