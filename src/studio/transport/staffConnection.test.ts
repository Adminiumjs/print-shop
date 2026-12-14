/**
 * The works' own part of the staff config: the wrapper asks nothing outside a
 * hosted staff build, and one app installed on two databases reads each
 * install's own config, every call saying that install. Reading the document
 * is the kit's, and tested there.
 */
import { configBase, createSessionTransport, INSTALL_HEADER, loadStaffConfig as loadServed, withInstall } from "@adminiumjs/app-kit/staff";
import { afterEach, describe, expect, it, vi } from "vitest";

import { loadStaffConfig, onStaffDocument } from "./staffConnection.ts";

const ok = (doc: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(doc), { status: 200, headers: { "content-type": "application/json" } })) as unknown as typeof fetch;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the staff config", () => {
  it("is null outside a hosted staff build, and asks nothing", async () => {
    const fetchImpl = ok({});
    vi.stubGlobal("fetch", fetchImpl);
    vi.stubGlobal("location", { pathname: "/apps/printing/staff/jobs" });
    expect(await loadStaffConfig()).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("says nothing of payments or the kit when the server said nothing, so the screens read as before", async () => {
    const config = await loadServed({ hosted: true, base: "/apps/printing/staff/", pathname: null, fetch: ok({ connectionId: "con_42", kit: { contract: 1 } }), onDocument: onStaffDocument });
    expect(config?.payments).toBeNull();
    expect(config?.kit).toBeNull();
    expect(config?.access).toBeNull();
    expect(config?.installId).toBeNull();
  });
});

describe("one app installed on two databases", () => {
  /** Adminium as two installs answer it: the bare one on db-1, `kiln` on db-2, each with its own add-ons. */
  const served: Record<string, unknown> = {
    "/apps/printing/staff/surface-config.json": { connectionId: "db-1", installId: "inst-1", csrfToken: "tok-1", addOns: { "holiday-calendars": { version: "1.0.0", settings: {} } } },
    "/apps/printing/kiln/staff/surface-config.json": { connectionId: "db-2", installId: "inst-2", csrfToken: "tok-2", addOns: {} },
  };
  const adminium = (calls: { url: string; headers: Record<string, string> }[]) =>
    (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, headers: { ...(init?.headers as Record<string, string> | undefined) } });
      const doc = served[url] ?? { data: [] };
      return new Response(JSON.stringify(doc), { status: 200, headers: { "content-type": "application/json" } });
    }) as typeof fetch;

  it("reads the second install's own config, and every call it makes says that install", async () => {
    const calls: { url: string; headers: Record<string, string> }[] = [];
    expect(configBase("/apps/printing/staff/", "/apps/printing/kiln/staff/orders")).toBe("/apps/printing/kiln/staff/");
    const cfg = (await loadServed({ hosted: true, base: "/apps/printing/staff/", pathname: "/apps/printing/kiln/staff/orders", fetch: adminium(calls), onDocument: onStaffDocument }))!;
    expect(cfg.installId).toBe("inst-2");
    expect(cfg.connectionId).toBe("db-2");
    // Its add-ons are its own: the first install's are not listed here.
    expect(cfg.addOns).toEqual({});

    calls.length = 0;
    const t = createSessionTransport({ tableOfRef: {}, connectionId: cfg.connectionId ?? undefined, installId: cfg.installId, staff: { csrfToken: cfg.csrfToken }, fetchImpl: adminium(calls) });
    await t.get("/api/v1/data/db-2/printing_orders");
    await t.mutate("/api/v1/add-ons/holiday-calendars", "PATCH", { attachedTo: "printing", enabled: false });
    // And round the transport: a file's bytes, a panel's code.
    await withInstall(adminium(calls), cfg.installId)("/api/v1/files?filename=a.pdf", { method: "POST", headers: new Headers({ "x-adminium-csrf": "tok-2" }) });
    expect(calls).toHaveLength(3);
    for (const call of calls) expect(call.headers[INSTALL_HEADER]).toBe("inst-2");
    expect(calls[2]!.headers["x-adminium-csrf"]).toBe("tok-2");
  });

  it("the first install's config names the first install", async () => {
    const cfg = (await loadServed({ hosted: true, base: "/apps/printing/staff/", pathname: "/apps/printing/staff/", fetch: adminium([]), onDocument: onStaffDocument }))!;
    expect(cfg.installId).toBe("inst-1");
    expect(Object.keys(cfg.addOns)).toEqual(["holiday-calendars"]);
  });
});
