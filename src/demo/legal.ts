/**
 * The demo's legal texts, as Adminium keeps them for an install (Studio ›
 * Legal texts, 0.3.86): Marlow Press's version 1, in its own language, and the
 * business named on them from the works' settings. Short sample texts that
 * say they are samples: the demo's works is made up, and no real shop should
 * copy them. The card's "New terms published" publishes the next version, so
 * an order the page placed under the one before is refused and the basket
 * shows the texts again, as Adminium answers it.
 */
import type { LegalAnswer } from "../shop/legal-texts.ts";
import type { Row } from "../shop/port.ts";

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() !== "" ? value : null);

/** Marlow Press's texts at a version: the terms of version 2 and later say what changed. */
export function demoLegal(version: number, settings: Row): LegalAnswer {
  const name = text(settings["works_name"]) ?? "Marlow Press";
  const address = text(settings["address"]);
  const email = text(settings["email"]);
  const phone = text(settings["phone"]);
  const terms = [
    "This is a demo shop: Marlow Press is made up, and these terms are a sample.",
    "## Orders\nAn order is made when you press the order button. We confirm it by e-mail, with these terms.",
    "## Proofs\nWe print a job once you have approved its proof.",
    "## Payment\nYou pay once your proofs are approved, online or when you collect.",
    ...(version > 1 ? [`## What changed in version ${String(version)}\nA sample change, to show a new version published while an order was being placed.`] : []),
  ].join("\n\n");
  return {
    version,
    texts: {
      legal_notice: [`## ${name}`, [address, email === null ? null : `E-mail: ${email}`, phone === null ? null : `Phone: ${phone}`].filter((line) => line !== null).join("\n"), "This is a demo shop: Marlow Press is made up, and this notice is a sample."].join("\n\n"),
      privacy: "This is a demo shop: Marlow Press is made up, and this notice is a sample.\n\nNothing you type here leaves your browser: the demo keeps it in this page only.\n\nAfter an order is collected or sent we may e-mail you to ask for a review of what we printed, with one reminder (our legitimate interest). You can say no at checkout, with the link in that e-mail, or by writing to us. A review you send shows the first word of your name, or your business's, and the last word's initial if we publish it.",
      terms,
      withdrawal_info: "This is a demo shop: Marlow Press is made up, and this text is a sample.\n\nEvery job is printed to your own design, so there is no right of withdrawal for it.",
    },
    identity: { name, address, email, phone },
  };
}
