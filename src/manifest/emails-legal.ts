/**
 * The e-mails' words for the legal duties and for prices with VAT (plan 84,
 * W0; Maker Shop's B0, copied), in the eight languages: the receipt "Cancel
 * a contract" sends; what the order e-mails carry below the order while the
 * shop sells to consumers in the EU (the made-to-design line, the works'
 * terms, its withdrawal information and the EU's model withdrawal form,
 * `../legal/texts.ts`); and the money rows of an order whose prices include
 * VAT (the VAT inside the total, never added on top). Their own file, so the
 * e-mails' other words stay as they were; `emails.ts` lays them out.
 *
 * Every legal text is the works' own, read from its settings
 * (`{{practice.terms}}`, `{{practice.withdrawal_info}}`): nothing here is
 * legal prose of the app's. An empty withdrawal text prints the placeholder
 * line (`notWritten`) while the EU parts are on, so the owner sees what to
 * fill; empty terms are left out.
 *
 * Product research, not legal advice. Drafts until a native speaker has
 * read them.
 */
import { MODEL_FORM, NO_WITHDRAWAL, type ModelForm } from "../legal/texts.ts";
import type { Tag } from "./labels.ts";
import type { Words } from "./emails.ts";

/** The outbox kinds whose words are here. */
export const LEGAL_KINDS = ["withdrawal-receipt"] as const;
export type LegalKind = (typeof LEGAL_KINDS)[number];

export interface LegalEmailWords {
  "withdrawal-receipt": Words;
  /** The receipt's rows: what was sent, as typed. */
  reference: string;
  name: string;
  orderNumber: string;
  cancelling: string;
  received: string;
  /** The receipt's footer: why this address got it. */
  footWithdrawal: string;
  /** Under an order e-mail's heading while the EU parts are on: keep it. */
  keepIt: string;
  termsTitle: string;
  withdrawTitle: string;
  /** In place of a text the works has not written yet. */
  notWritten: string;
  /** The model form, in this language's official wording (or a translation, which its first line says it is). */
  form: EmailForm;
  /** While the EU parts are on: every job is printed to the customer's design, so there is no right of withdrawal. */
  madeToDesign: string;
  /** An order whose prices include VAT: its goods, and the VAT inside its total (never added on top). */
  goodsGross: string;
  vatIncluded: string;
}

/** The works' own name, address and e-mail, as the model form's first line wants them. */
const TRADER = "{{appName}}, {{practice.address|}}, {{practice.email|}}";

/** The model form as an e-mail prints it: the trader's line filled, a translation saying so in its first line. */
export type EmailForm = Omit<ModelForm, "translation">;

const withTrader = ({ translation, ...form }: ModelForm): EmailForm => ({
  ...form,
  intro: translation === null ? form.intro : `${translation} ${form.intro}`,
  to: form.to.replace("{to}", TRADER),
});

export const LEGAL_EMAIL_WORDS: Record<Tag, LegalEmailWords> = {
  "en-US": {
    "withdrawal-receipt": {
      name: "Cancellation received",
      subject: "We received your cancellation {{withdrawal.number}}",
      preheader: "Received {{withdrawal.received_at}}. This is your receipt.",
      eyebrow: "Cancellation",
      heading: "We received your cancellation",
      paras: ["This is your receipt. It repeats what you sent us, as you typed it.", "{{appName}} checks it against the order and replies."],
    },
    reference: "Reference",
    name: "Name",
    orderNumber: "Order number",
    cancelling: "Cancelling",
    received: "Received",
    footWithdrawal: "You're getting this e-mail because this address was given when a contract with {{appName}} was cancelled.",
    keepIt: "This e-mail confirms your order. Keep it: it holds the order, our terms, the withdrawal information and the model form.",
    termsTitle: "Terms of sale",
    withdrawTitle: "Withdrawal information",
    notWritten: "We have not written this text yet.",
    form: withTrader(MODEL_FORM["en-US"]),
    madeToDesign: NO_WITHDRAWAL["en-US"],
    goodsGross: "Goods",
    vatIncluded: "Incl. VAT",
  },
  "de-DE": {
    "withdrawal-receipt": {
      name: "Widerruf eingegangen",
      subject: "Ihr Widerruf {{withdrawal.number}} ist bei uns eingegangen",
      preheader: "Eingegangen am {{withdrawal.received_at}}. Dies ist Ihre Eingangsbestätigung.",
      eyebrow: "Widerruf",
      heading: "Ihr Widerruf ist bei uns eingegangen",
      paras: ["Dies ist Ihre Eingangsbestätigung. Sie wiederholt, was Sie uns geschickt haben, so wie Sie es eingegeben haben.", "{{appName}} prüft ihn anhand der Bestellung und antwortet Ihnen."],
    },
    reference: "Referenz",
    name: "Ihr Name",
    orderNumber: "Bestellnummer",
    cancelling: "Widerrufen wird",
    received: "Eingegangen",
    footWithdrawal: "Sie erhalten diese E-Mail, weil diese Adresse bei einem Widerruf eines Vertrags mit {{appName}} angegeben wurde.",
    keepIt: "Diese E-Mail bestätigt Ihre Bestellung. Bewahren Sie sie auf: Sie enthält die Bestellung, unsere Geschäftsbedingungen, die Widerrufsbelehrung und das Muster-Widerrufsformular.",
    termsTitle: "Allgemeine Geschäftsbedingungen",
    withdrawTitle: "Widerrufsbelehrung",
    notWritten: "Diesen Text haben wir noch nicht geschrieben.",
    form: withTrader(MODEL_FORM["de-DE"]),
    madeToDesign: NO_WITHDRAWAL["de-DE"],
    goodsGross: "Waren",
    vatIncluded: "Enthaltene MwSt.",
  },
  "fr-FR": {
    "withdrawal-receipt": {
      name: "Rétractation reçue",
      subject: "Nous avons reçu votre rétractation {{withdrawal.number}}",
      preheader: "Reçue le {{withdrawal.received_at}}. Voici votre accusé de réception.",
      eyebrow: "Rétractation",
      heading: "Nous avons reçu votre rétractation",
      paras: ["Voici votre accusé de réception. Il reprend ce que vous nous avez envoyé, tel que vous l'avez saisi.", "{{appName}} la vérifie au regard de la commande et vous répond."],
    },
    reference: "Référence",
    name: "Nom",
    orderNumber: "Numéro de commande",
    cancelling: "Rétractation de",
    received: "Reçue",
    footWithdrawal: "Vous recevez cet e-mail parce que cette adresse a été indiquée lors d'une rétractation d'un contrat avec {{appName}}.",
    keepIt: "Cet e-mail confirme votre commande. Conservez-le : il contient la commande, nos conditions, les informations sur la rétractation et le formulaire type.",
    termsTitle: "Conditions générales de vente",
    withdrawTitle: "Informations sur la rétractation",
    notWritten: "Nous n'avons pas encore rédigé ce texte.",
    form: withTrader(MODEL_FORM["fr-FR"]),
    madeToDesign: NO_WITHDRAWAL["fr-FR"],
    goodsGross: "Marchandises",
    vatIncluded: "Dont TVA",
  },
  "da-DK": {
    "withdrawal-receipt": {
      name: "Fortrydelse modtaget",
      subject: "Vi har modtaget din fortrydelse {{withdrawal.number}}",
      preheader: "Modtaget {{withdrawal.received_at}}. Dette er din kvittering.",
      eyebrow: "Fortrydelse",
      heading: "Vi har modtaget din fortrydelse",
      paras: ["Dette er din kvittering. Den gentager, hvad du sendte os, sådan som du skrev det.", "{{appName}} tjekker den mod bestillingen og svarer dig."],
    },
    reference: "Referencenummer",
    name: "Navn",
    orderNumber: "Ordrenummer",
    cancelling: "Fortrydelse af",
    received: "Modtaget",
    footWithdrawal: "Du får denne e-mail, fordi denne adresse blev oplyst, da en aftale med {{appName}} blev fortrudt.",
    keepIt: "Denne e-mail bekræfter din bestilling. Gem den: den indeholder bestillingen, vores betingelser, oplysningerne om fortrydelse og standardformularen.",
    termsTitle: "Salgsbetingelser",
    withdrawTitle: "Oplysninger om fortrydelsesret",
    notWritten: "Vi har ikke skrevet denne tekst endnu.",
    form: withTrader(MODEL_FORM["da-DK"]),
    madeToDesign: NO_WITHDRAWAL["da-DK"],
    goodsGross: "Varer",
    vatIncluded: "Heraf moms",
  },
  "cs-CZ": {
    "withdrawal-receipt": {
      name: "Odstoupení přijato",
      subject: "Přijali jsme vaše odstoupení {{withdrawal.number}}",
      preheader: "Přijato {{withdrawal.received_at}}. Toto je vaše potvrzení o přijetí.",
      eyebrow: "Odstoupení",
      heading: "Přijali jsme vaše odstoupení",
      paras: ["Toto je vaše potvrzení o přijetí. Opakuje, co jste nám poslali, tak jak jste to napsali.", "{{appName}} ho porovná s objednávkou a odpoví vám."],
    },
    reference: "Číslo",
    name: "Jméno",
    orderNumber: "Číslo objednávky",
    cancelling: "Odstoupení od",
    received: "Přijato",
    footWithdrawal: "Tento e-mail dostáváte, protože tato adresa byla uvedena při odstoupení od smlouvy s {{appName}}.",
    keepIt: "Tento e-mail potvrzuje vaši objednávku. Uschovejte si ho: obsahuje objednávku, naše obchodní podmínky, poučení o odstoupení a vzorový formulář.",
    termsTitle: "Obchodní podmínky",
    withdrawTitle: "Poučení o odstoupení od smlouvy",
    notWritten: "Tento text jsme zatím nenapsali.",
    form: withTrader(MODEL_FORM["cs-CZ"]),
    madeToDesign: NO_WITHDRAWAL["cs-CZ"],
    goodsGross: "Zboží",
    vatIncluded: "Z toho DPH",
  },
  "ar-EG": {
    "withdrawal-receipt": {
      name: "تم استلام الانسحاب",
      subject: "استلمنا طلب الانسحاب {{withdrawal.number}}",
      preheader: "استُلم في {{withdrawal.received_at}}. هذا إيصالك.",
      eyebrow: "الانسحاب",
      heading: "استلمنا طلب الانسحاب الخاص بك",
      paras: ["هذا إيصالك. يكرر ما أرسلته إلينا كما كتبته.", "يراجعه {{appName}} مقابل الطلب ويرد عليك."],
    },
    reference: "المرجع",
    name: "الاسم",
    orderNumber: "رقم الطلب",
    cancelling: "الانسحاب من",
    received: "تاريخ الاستلام",
    footWithdrawal: "تصلك هذه الرسالة لأن هذا العنوان ذُكر عند الانسحاب من عقد مع {{appName}}.",
    keepIt: "تؤكد هذه الرسالة طلبك. احتفظ بها: فهي تتضمن الطلب وشروطنا ومعلومات الانسحاب والنموذج الخاص به.",
    termsTitle: "شروط البيع",
    withdrawTitle: "معلومات الانسحاب",
    notWritten: "لم نكتب هذا النص بعد.",
    form: withTrader(MODEL_FORM["ar-EG"]),
    madeToDesign: NO_WITHDRAWAL["ar-EG"],
    goodsGross: "البضاعة",
    vatIncluded: "شامل ضريبة القيمة المضافة",
  },
  "zh-CN": {
    "withdrawal-receipt": {
      name: "已收到撤销",
      subject: "我们已收到您的撤销 {{withdrawal.number}}",
      preheader: "收到时间 {{withdrawal.received_at}}。这是您的回执。",
      eyebrow: "撤销",
      heading: "我们已收到您的撤销",
      paras: ["这是您的回执。它按您填写的原样重复您发给我们的内容。", "{{appName}} 会对照订单核对后回复您。"],
    },
    reference: "编号",
    name: "姓名",
    orderNumber: "订单号",
    cancelling: "撤销内容",
    received: "收到时间",
    footWithdrawal: "您收到此邮件，是因为在撤销与 {{appName}} 的合同时填写了此地址。",
    keepIt: "此邮件确认您的订单。请保存：其中包含订单、我们的条款、撤销须知及示范表格。",
    termsTitle: "销售条款",
    withdrawTitle: "撤销须知",
    notWritten: "我们尚未撰写此文本。",
    form: withTrader(MODEL_FORM["zh-CN"]),
    madeToDesign: NO_WITHDRAWAL["zh-CN"],
    goodsGross: "货款",
    vatIncluded: "其中增值税",
  },
  "zh-TW": {
    "withdrawal-receipt": {
      name: "已收到撤銷",
      subject: "我們已收到您的撤銷 {{withdrawal.number}}",
      preheader: "收到時間 {{withdrawal.received_at}}。這是您的回執。",
      eyebrow: "撤銷",
      heading: "我們已收到您的撤銷",
      paras: ["這是您的回執。它依您填寫的原樣重述您寄給我們的內容。", "{{appName}} 會對照訂單核對後回覆您。"],
    },
    reference: "編號",
    name: "姓名",
    orderNumber: "訂單編號",
    cancelling: "撤銷內容",
    received: "收到時間",
    footWithdrawal: "您收到此郵件，是因為在撤銷與 {{appName}} 的合約時填寫了此地址。",
    keepIt: "此郵件確認您的訂單。請保存：其中包含訂單、我們的條款、撤銷須知及示範表格。",
    termsTitle: "銷售條款",
    withdrawTitle: "撤銷須知",
    notWritten: "我們尚未撰寫此文字。",
    form: withTrader(MODEL_FORM["zh-TW"]),
    madeToDesign: NO_WITHDRAWAL["zh-TW"],
    goodsGross: "貨款",
    vatIncluded: "其中增值稅",
  },
};
