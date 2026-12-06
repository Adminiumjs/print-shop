/**
 * "HOW YOUR CONTRACT IS MADE" (legal-kit's `contractSteps`; § 312i(1) Nr. 2 BGB with Art. 246c EGBGB): folded to its
 * title above the total of each press that makes a duty to pay (the order, the delivery quote accepted), and open on
 * the terms page after the works' own terms (owner ruling 2026-12-04). The words are the kit's, locked like the
 * button's; the works gives facts only, and nothing it cannot stand behind. Product research, not legal advice.
 *
 * The facts:
 *   - the steps: the kit's own for the kind (choose, give the details, check the summary; read the quote, check the
 *     details), then the press in the button's own words;
 *   - the works keeps every order (`stored`);
 *   - an order's confirmation e-mail carries its terms (the order's legal texts version, `emails-legal.ts`), so the
 *     order's block says so and names the confirmation as its last step; the delivery quote's acceptance mail
 *     carries none, so its block says nothing about an e-mail;
 *   - the languages: the shop speaks each customer's own of the eight;
 *   - no code of conduct.
 *
 * It is the shop's own block, drawn outside every skin slot like the rest of the legal lines.
 */
import { contractSteps, localeOf, type ContractKind, type ContractSteps } from "@adminiumjs/legal-kit";
import { useId } from "react";

import { useI18n } from "../../i18n/index.tsx";
import { LOCALES, type LocaleTag } from "../../i18n/locales.ts";
import { Blocks } from "./LegalBlocks.tsx";

/** The languages a contract can be made in: every one the shop speaks. */
export const CONTRACT_LANGUAGES = Object.keys(LOCALES) as LocaleTag[];

/** The block for a press: an order (`order`) or a delivery quote accepted (`acceptQuote`), in the reader's language. */
export function stepsOf(kind: Extract<ContractKind, "order" | "acceptQuote">, locale: string): ContractSteps {
  return contractSteps(kind, localeOf(locale), {
    stored: true,
    ...(kind === "order" ? { email: true } : {}),
    languages: CONTRACT_LANGUAGES.map((tag) => localeOf(tag)),
    codes: [],
  });
}

/** Open, with its title as a heading: the terms page, after the works' own terms. */
export function ContractStepsBlock() {
  const { locale } = useI18n();
  const steps = stepsOf("order", locale);
  const id = useId();
  return (
    <section className="lg-steps lg-text" data-legal="contract-steps" aria-labelledby={id}>
      <h2 id={id}>{steps.title}</h2>
      <Blocks blocks={steps.blocks} />
    </section>
  );
}

/** Folded to its title above the total of a contract button, opened with one press. */
export function ContractStepsFold({ kind }: { kind: Extract<ContractKind, "order" | "acceptQuote"> }) {
  const { locale } = useI18n();
  const steps = stepsOf(kind, locale);
  return (
    <details className="lg-steps lg-steps--fold" data-legal="contract-steps">
      <summary className="lg-steps-sum">{steps.title}</summary>
      <div className="lg-steps-body">
        <Blocks blocks={steps.blocks} />
      </div>
    </details>
  );
}
