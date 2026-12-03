/**
 * The manifest's words for the legal duties (as Maker Shop words them) and for prices with VAT, in the seven
 * languages beside English, keyed by the English label as `labels.ts` looks
 * them up. Their own file, beside `words.ts`. Drafts until a native speaker
 * has read them.
 */
import type { Translation } from "./labels.ts";

export const LEGAL_WORDS: Record<string, Translation> = {
  "Terms of sale": { "de-DE": "Allgemeine Geschäftsbedingungen", "fr-FR": "Conditions générales de vente", "da-DK": "Salgsbetingelser", "cs-CZ": "Obchodní podmínky", "ar-EG": "شروط البيع", "zh-CN": "销售条款", "zh-TW": "銷售條款" },
  "Privacy": { "de-DE": "Datenschutz", "fr-FR": "Confidentialité", "da-DK": "Privatliv", "cs-CZ": "Ochrana soukromí", "ar-EG": "الخصوصية", "zh-CN": "隐私", "zh-TW": "隱私" },
  "Received at": { "de-DE": "Eingegangen am", "fr-FR": "Reçue le", "da-DK": "Modtaget den", "cs-CZ": "Přijato dne", "ar-EG": "تاريخ الاستلام", "zh-CN": "收到时间", "zh-TW": "收到時間" },
  "Legal texts": { "de-DE": "Rechtstexte", "fr-FR": "Textes juridiques", "da-DK": "Juridiske tekster", "cs-CZ": "Právní texty", "ar-EG": "النصوص القانونية", "zh-CN": "法律文本", "zh-TW": "法律文字" },
  "Cancellation": { "de-DE": "Widerruf", "fr-FR": "Rétractation", "da-DK": "Fortrydelse", "cs-CZ": "Odstoupení", "ar-EG": "انسحاب", "zh-CN": "撤销", "zh-TW": "撤銷" },
  "Cancellations": { "de-DE": "Widerrufe", "fr-FR": "Rétractations", "da-DK": "Fortrydelser", "cs-CZ": "Odstoupení", "ar-EG": "طلبات الانسحاب", "zh-CN": "撤销", "zh-TW": "撤銷" },
  "Cancellation received": { "de-DE": "Widerruf eingegangen", "fr-FR": "Rétractation reçue", "da-DK": "Fortrydelse modtaget", "cs-CZ": "Odstoupení přijato", "ar-EG": "تم استلام الانسحاب", "zh-CN": "已收到撤销", "zh-TW": "已收到撤銷" },
  "Checked": { "de-DE": "Geprüft", "fr-FR": "Vérifiée", "da-DK": "Tjekket", "cs-CZ": "Zkontrolováno", "ar-EG": "تمت المراجعة", "zh-CN": "已核对", "zh-TW": "已核對" },
  "Checked at": { "de-DE": "Geprüft am", "fr-FR": "Vérifiée le", "da-DK": "Tjekket den", "cs-CZ": "Zkontrolováno dne", "ar-EG": "تاريخ المراجعة", "zh-CN": "核对时间", "zh-TW": "核對時間" },
  "Checked by": { "de-DE": "Geprüft von", "fr-FR": "Vérifiée par", "da-DK": "Tjekket af", "cs-CZ": "Zkontroloval(a)", "ar-EG": "راجعه", "zh-CN": "核对人", "zh-TW": "核對人" },
  "E-mail for the receipt": { "de-DE": "E-Mail für die Bestätigung", "fr-FR": "E-mail pour l’accusé de réception", "da-DK": "E-mail til kvitteringen", "cs-CZ": "E-mail k potvrzení", "ar-EG": "البريد الإلكتروني للإيصال", "zh-CN": "接收回执的邮箱", "zh-TW": "接收回執的電子郵件" },
  "EU consumer parts shown": { "de-DE": "EU-Verbraucherteile werden gezeigt", "fr-FR": "Mentions pour les consommateurs de l’UE affichées", "da-DK": "EU-forbrugerdele vises", "cs-CZ": "Části určené spotřebitelům v EU zobrazeny", "ar-EG": "عرض أجزاء مستهلكي الاتحاد الأوروبي", "zh-CN": "显示欧盟消费者部分", "zh-TW": "顯示歐盟消費者部分" },
  "Legal notice": { "de-DE": "Impressum", "fr-FR": "Mentions légales", "da-DK": "Kontaktoplysninger og virksomhedsoplysninger", "cs-CZ": "Právní informace", "ar-EG": "البيانات القانونية", "zh-CN": "法律声明", "zh-TW": "法律聲明" },
  "Order number, as typed": { "de-DE": "Bestellnummer, wie eingegeben", "fr-FR": "Numéro de commande, tel que saisi", "da-DK": "Ordrenummer, som skrevet", "cs-CZ": "Číslo objednávky, jak bylo napsáno", "ar-EG": "رقم الطلب كما كُتب", "zh-CN": "订单号（按填写原样）", "zh-TW": "訂單編號（依填寫原樣）" },
  "Reference": { "de-DE": "Referenz", "fr-FR": "Référence", "da-DK": "Reference", "cs-CZ": "Číslo", "ar-EG": "المرجع", "zh-CN": "编号", "zh-TW": "編號" },
  "Sells to consumers in the EU": { "de-DE": "Verkauft an Verbraucher in der EU", "fr-FR": "Vend à des consommateurs dans l’UE", "da-DK": "Sælger til forbrugere i EU", "cs-CZ": "Prodává spotřebitelům v EU", "ar-EG": "يبيع للمستهلكين في الاتحاد الأوروبي", "zh-CN": "向欧盟消费者销售", "zh-TW": "向歐盟消費者銷售" },
  "Some items": { "de-DE": "Einige Artikel", "fr-FR": "Certains articles", "da-DK": "Nogle varer", "cs-CZ": "Některé položky", "ar-EG": "بعض السلع", "zh-CN": "部分商品", "zh-TW": "部分商品" },
  "Surface": { "de-DE": "Oberfläche", "fr-FR": "Surface", "da-DK": "Overflade", "cs-CZ": "Rozhraní", "ar-EG": "الواجهة", "zh-CN": "页面", "zh-TW": "頁面" },
  "The whole order": { "de-DE": "Die ganze Bestellung", "fr-FR": "Toute la commande", "da-DK": "Hele bestillingen", "cs-CZ": "Celá objednávka", "ar-EG": "الطلب بالكامل", "zh-CN": "整个订单", "zh-TW": "整筆訂單" },
  "What is cancelled": { "de-DE": "Was widerrufen wird", "fr-FR": "Ce qui est rétracté", "da-DK": "Hvad der fortrydes", "cs-CZ": "Od čeho se odstupuje", "ar-EG": "ما يُنسحب منه", "zh-CN": "撤销内容", "zh-TW": "撤銷內容" },
  "Which items, as typed": { "de-DE": "Welche Artikel, wie eingegeben", "fr-FR": "Quels articles, tel que saisi", "da-DK": "Hvilke varer, som skrevet", "cs-CZ": "Které položky, jak bylo napsáno", "ar-EG": "أي السلع كما كُتب", "zh-CN": "哪些商品（按填写原样）", "zh-TW": "哪些商品（依填寫原樣）" },
  "Withdrawal information": { "de-DE": "Widerrufsbelehrung", "fr-FR": "Informations sur la rétractation", "da-DK": "Oplysninger om fortrydelsesret", "cs-CZ": "Poučení o odstoupení od smlouvy", "ar-EG": "معلومات الانسحاب", "zh-CN": "撤销须知", "zh-TW": "撤銷須知" },
  // Prices with VAT.
  "Goods": { "de-DE": "Waren", "fr-FR": "Marchandises", "da-DK": "Varer", "cs-CZ": "Zboží", "ar-EG": "البضائع", "zh-CN": "商品", "zh-TW": "商品" },
  "Subtotal": { "de-DE": "Zwischensumme", "fr-FR": "Sous-total", "da-DK": "Subtotal", "cs-CZ": "Mezisoučet", "ar-EG": "المجموع الفرعي", "zh-CN": "小计", "zh-TW": "小計" },
  "Prices and VAT": { "de-DE": "Preise und MwSt.", "fr-FR": "Prix et TVA", "da-DK": "Priser og moms", "cs-CZ": "Ceny a DPH", "ar-EG": "الأسعار وضريبة القيمة المضافة", "zh-CN": "价格与增值税", "zh-TW": "價格與增值稅" },
  "Prices include VAT": { "de-DE": "Preise enthalten die MwSt.", "fr-FR": "Prix TTC", "da-DK": "Priserne er inkl. moms", "cs-CZ": "Ceny jsou včetně DPH", "ar-EG": "الأسعار شاملة ضريبة القيمة المضافة", "zh-CN": "价格含增值税", "zh-TW": "價格含增值稅" },
  "Tax added on top": { "de-DE": "Steuer wird aufgeschlagen", "fr-FR": "Taxe ajoutée en plus", "da-DK": "Moms lægges oveni", "cs-CZ": "Daň se připočítává", "ar-EG": "تُضاف الضريبة على السعر", "zh-CN": "税费另计", "zh-TW": "稅費另計" },
  "Set up": { "de-DE": "Eingerichtet", "fr-FR": "Configuré le", "da-DK": "Oprettet", "cs-CZ": "Nastaveno", "ar-EG": "تاريخ الإعداد", "zh-CN": "设立时间", "zh-TW": "設立時間" },
  "Shown with tax on top": { "de-DE": "Mit aufgeschlagener Steuer gezeigt", "fr-FR": "Affiché avec la taxe en plus", "da-DK": "Vist med moms oveni", "cs-CZ": "Zobrazeno s připočtenou daní", "ar-EG": "يُعرض مع إضافة الضريبة", "zh-CN": "按另计税费显示", "zh-TW": "按另計稅費顯示" },
  "Shown with tax on top, delivery to quote": { "de-DE": "Mit aufgeschlagener Steuer gezeigt, Lieferung nach Angebot", "fr-FR": "Affiché avec la taxe en plus, livraison sur devis", "da-DK": "Vist med moms oveni, levering efter tilbud", "cs-CZ": "Zobrazeno s připočtenou daní, doručení podle nabídky", "ar-EG": "يُعرض مع إضافة الضريبة، والتوصيل بعرض سعر", "zh-CN": "按另计税费显示，配送待报价", "zh-TW": "按另計稅費顯示，配送待報價" },
  "Shown with VAT inside": { "de-DE": "Mit enthaltener MwSt. gezeigt", "fr-FR": "Affiché TTC", "da-DK": "Vist inkl. moms", "cs-CZ": "Zobrazeno včetně DPH", "ar-EG": "يُعرض شاملًا الضريبة", "zh-CN": "按含增值税显示", "zh-TW": "按含增值稅顯示" },
  "Shown with VAT inside, delivery to quote": { "de-DE": "Mit enthaltener MwSt. gezeigt, Lieferung nach Angebot", "fr-FR": "Affiché TTC, livraison sur devis", "da-DK": "Vist inkl. moms, levering efter tilbud", "cs-CZ": "Zobrazeno včetně DPH, doručení podle nabídky", "ar-EG": "يُعرض شاملًا الضريبة، والتوصيل بعرض سعر", "zh-CN": "按含增值税显示，配送待报价", "zh-TW": "按含增值稅顯示，配送待報價" },
  "Price conversion in progress": { "de-DE": "Preisumrechnung läuft", "fr-FR": "Conversion des prix en cours", "da-DK": "Prisomregning i gang", "cs-CZ": "Probíhá přepočet cen", "ar-EG": "تحويل الأسعار قيد التنفيذ", "zh-CN": "价格换算进行中", "zh-TW": "價格換算進行中" },
  "Subtotal before tax": { "de-DE": "Zwischensumme ohne Steuer", "fr-FR": "Sous-total HT", "da-DK": "Subtotal ekskl. moms", "cs-CZ": "Mezisoučet bez daně", "ar-EG": "المجموع الفرعي قبل الضريبة", "zh-CN": "税前小计", "zh-TW": "稅前小計" },
  // Adminium's legal texts (0.3.86): the order's version, its acceptance, whether it was assumed, the EU answer, a held receipt.
  "Legal texts version": { "de-DE": "Version der Rechtstexte", "fr-FR": "Version des textes juridiques", "da-DK": "Version af de juridiske tekster", "cs-CZ": "Verze právních textů", "ar-EG": "إصدار النصوص القانونية", "zh-CN": "法律文本版本", "zh-TW": "法律文本版本" },
  "Terms accepted": { "de-DE": "AGB akzeptiert", "fr-FR": "Conditions acceptées", "da-DK": "Betingelser accepteret", "cs-CZ": "Podmínky přijaty", "ar-EG": "تم قبول الشروط", "zh-CN": "已接受条款", "zh-TW": "已接受條款" },
  "Legal texts version assumed": { "de-DE": "Version der Rechtstexte angenommen", "fr-FR": "Version des textes juridiques supposée", "da-DK": "Version af de juridiske tekster antaget", "cs-CZ": "Verze právních textů předpokládána", "ar-EG": "إصدار النصوص القانونية مفترض", "zh-CN": "法律文本版本为推定", "zh-TW": "法律文本版本為推定" },
  "Sells to consumers in the EU (1 yes, 0 no)": { "de-DE": "Verkauft an Verbraucher in der EU (1 ja, 0 nein)", "fr-FR": "Vend à des consommateurs dans l’UE (1 oui, 0 non)", "da-DK": "Sælger til forbrugere i EU (1 ja, 0 nej)", "cs-CZ": "Prodává spotřebitelům v EU (1 ano, 0 ne)", "ar-EG": "يبيع للمستهلكين في الاتحاد الأوروبي (1 نعم، 0 لا)", "zh-CN": "向欧盟消费者销售（1 是，0 否）", "zh-TW": "向歐盟消費者銷售（1 是，0 否）" },
  "Held: today's limit reached": { "de-DE": "Zurückgehalten: Tageslimit erreicht", "fr-FR": "Retenu : limite du jour atteinte", "da-DK": "Holdt tilbage: dagens grænse nået", "cs-CZ": "Pozdrženo: denní limit dosažen", "ar-EG": "محتجز: تم بلوغ حد اليوم", "zh-CN": "已暂缓：已达今日上限", "zh-TW": "已暫緩：已達今日上限" },
};
