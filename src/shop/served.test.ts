/**
 * The customer side's served config, as Adminium answers it beside the
 * bundle: the key, the tables, the install's own skin package when it wears
 * one, and, for someone who manages payments and is rehearsing on this
 * address alone, the token their writes carry.
 */
import { describe, expect, it } from "vitest";

import { resolveShop } from "./served.ts";

const answering = (doc: unknown) => (async () => new Response(JSON.stringify(doc), { status: 200 })) as typeof fetch;

describe("the served config", () => {
  it("hands a rehearsing manager's write token to the shop's clients", async () => {
    const served = await resolveShop({ baked: {}, base: "/apps/printing/customer/", origin: "https://works.example", fetchImpl: answering({ publishableKey: "adm_pub_shop", rehearsal: { until: "2026-08-05T13:20:00Z", csrfToken: "csrf-r" } }) });
    expect(served).toEqual({ baseUrl: "https://works.example", publishableKey: "adm_pub_shop", rehearsalToken: "csrf-r" });
  });

  it("carries none for anyone else", async () => {
    const served = await resolveShop({ baked: {}, base: "/apps/printing/customer/", origin: "https://works.example", fetchImpl: answering({ publishableKey: "adm_pub_shop", rehearsal: { csrfToken: "" } }) });
    expect(served?.rehearsalToken).toBeUndefined();
  });

  it("hands the install's own skin entry to the start-up as it came, and none when it wears none", async () => {
    const entry = { key: "local-fernlight-skin", version: "1.0.0", contract: "1.0", kit: "1.1", base: "/apps/printing/customer/_skin/1.0.0-abc/", files: {}, data: { path: "skin.json", integrity: "sha256-x" } };
    const worn = await resolveShop({ baked: {}, base: "/apps/printing/customer/", origin: "https://works.example", fetchImpl: answering({ publishableKey: "adm_pub_shop", skin: entry }) });
    expect(worn?.skin).toEqual(entry);
    for (const skin of [undefined, null]) {
      const bare = await resolveShop({ baked: {}, base: "/apps/printing/customer/", origin: "https://works.example", fetchImpl: answering({ publishableKey: "adm_pub_shop", skin }) });
      expect(bare !== null && "skin" in bare).toBe(false);
    }
  });

  it("says where this install takes an order's legal texts version, and nothing for an install not updated yet", async () => {
    const taking = await resolveShop({ baked: {}, base: "/apps/printing/customer/", origin: "https://works.example", fetchImpl: answering({ publishableKey: "adm_pub_shop", legal: { scope: "ins_1", version: 2, legalVersion: { orders: "legal_version" } } }) });
    expect(taking?.legalVersion).toEqual({ orders: "legal_version" });
    for (const legal of [undefined, { scope: "ins_1", version: null }]) {
      const before = await resolveShop({ baked: {}, base: "/apps/printing/customer/", origin: "https://works.example", fetchImpl: answering({ publishableKey: "adm_pub_shop", legal }) });
      expect(before !== null && "legalVersion" in before).toBe(false);
    }
  });
});
