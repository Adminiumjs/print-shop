/**
 * The works' legal texts as Adminium keeps them (0.3.86): its answer read,
 * its texts in place of the settings' once a version is published (the
 * settings' own while none is), and where an order sends the version it
 * showed: only where the install's own config says it takes one.
 */
import { describe, expect, it } from "vitest";

import { legalAnswerOf, legalColumnOf, servedLegalOf, withLegal } from "./legal-texts.ts";
import { sampleCatalogue } from "./testing.ts";

const works = { ...sampleCatalogue().works, legalNotice: "Settings' notice", terms: "Settings' terms", privacy: null, withdrawalInfo: "Settings' withdrawal" };

describe("Adminium's answer", () => {
  it("reads the version, the written texts and the business; anything else is no answer", () => {
    expect(legalAnswerOf({ data: { version: 4, texts: { terms: { body: "T" }, legal_notice: { body: "" }, bogus: { body: "x" } }, identity: { name: "Marlow Press Ltd", email: "a@b.example" } } })).toEqual({
      version: 4,
      texts: { terms: "T" },
      identity: { name: "Marlow Press Ltd", address: null, email: "a@b.example", phone: null },
    });
    expect(legalAnswerOf({ data: { version: null, texts: {}, identity: null } })).toEqual({ version: null, texts: {}, identity: null });
    expect(legalAnswerOf({ error: { code: "PUBLIC_REF_NOT_FOUND" } })).toBeNull();
    expect(legalAnswerOf(null)).toBeNull();
  });
});

describe("the texts the shop shows", () => {
  it("are Adminium's once a version is published, a kind it leaves empty empty", () => {
    const shown = withLegal(works, { version: 2, texts: { terms: "Version 2 terms", legal_notice: "Version 2 notice" }, identity: null });
    expect([shown.legalNotice, shown.terms, shown.privacy, shown.withdrawalInfo]).toEqual(["Version 2 notice", "Version 2 terms", null, null]);
    expect(shown.legal).toEqual({ version: 2, identity: null });
  });

  it("are the works' own settings texts while Adminium has none published, or keeps none", () => {
    for (const answer of [{ version: null, texts: {}, identity: null }, null]) {
      const shown = withLegal(works, answer);
      expect([shown.legalNotice, shown.terms, shown.withdrawalInfo]).toEqual(["Settings' notice", "Settings' terms", "Settings' withdrawal"]);
      expect(shown.legal?.version).toBeNull();
    }
  });
});

describe("where an order sends the version it showed", () => {
  it("is the column the key's own config names for the door's ref, else the mount's by table", () => {
    expect(legalColumnOf({ legal: { scope: "i", version: 1, legalVersion: { printing_orders_verified_2: "legal_version" } } }, "printing_orders_verified_2", null)).toBe("legal_version");
    expect(legalColumnOf({ refs: {} }, "printing_orders_verified_2", { orders: "legal_version" })).toBe("legal_version");
  });

  it("is nowhere for an install that takes none, a ref it does not name, or a column no table could have", () => {
    expect(legalColumnOf({ refs: {} }, "printing_orders_verified_2", null)).toBeNull();
    expect(legalColumnOf({ legal: { scope: "i", version: 1 } }, "printing_orders_verified_2", { orders: "legal_version" })).toBeNull();
    expect(legalColumnOf({ legal: { scope: "i", version: 1, legalVersion: { other_ref: "legal_version" } } }, "printing_orders_verified_2", null)).toBeNull();
    expect(legalColumnOf({ legal: { scope: "i", version: 1, legalVersion: { printing_orders_verified_2: "x; drop" } } }, "printing_orders_verified_2", null)).toBeNull();
  });

  it("reads the mount's config by table, and nothing from an install that takes none", () => {
    expect(servedLegalOf({ scope: "i", version: 2, legalVersion: { orders: "legal_version" } })).toEqual({ orders: "legal_version" });
    expect(servedLegalOf({ scope: "i", version: 2 })).toBeNull();
    expect(servedLegalOf(undefined)).toBeNull();
  });
});
