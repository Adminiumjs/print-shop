/**
 * Our own van: what the manifest says of Deliveries, what an order and its jobs hand over, what comes back and who
 * may read it.
 */
import { describe, expect, it } from "vitest";

import { AUTOMATIONS } from "./automations.ts";
import { buildManifest } from "./build.ts";
import { DELIVERY_SELECT } from "./public.ts";
import { DELIVERIES, DRIVER_AMOUNT, HEARD, HEARS, VAN_ADDRESS, VAN_FEATURE } from "./van.ts";

type Json = Record<string, unknown>;
type Table = { ref: string; columns: (Json & { ref: string; rules?: Json })[]; postings?: Json[]; states?: Json };
type Shipped = Json & {
  addOns: { suggests: { key: string; range: string; checked?: boolean }[]; features: { id: string; requires: string[] }[] };
  requiredSchema: { tables: Table[] };
  publicAccess: (Json & { table: string; select?: string[]; writable?: string[] })[];
  roles: { key: string; limits?: Record<string, { readable?: string[]; writable?: string[]; creatable?: string[] }> }[];
  outbox: { producers: (Json & { kind: string; onChange?: Json })[] };
};
const shipped = buildManifest() as unknown as Shipped;
const table = (ref: string) => shipped.requiredSchema.tables.find((t) => t.ref === ref)!;
const vanPostings = (ref: string) => (table(ref).postings ?? []).filter((p) => p["needs"] === VAN_FEATURE);

describe("Deliveries in the manifest", () => {
  it("is suggested, never required and never ticked, from the release that answers an order", () => {
    expect(shipped.addOns.suggests.find((s) => s.key === DELIVERIES)).toMatchObject({ range: "^1.0.59" });
    expect(shipped.addOns.suggests.find((s) => s.key === DELIVERIES)!.checked ?? false).toBe(false);
    expect(shipped.addOns.features).toContainEqual(expect.objectContaining({ id: VAN_FEATURE, requires: [DELIVERIES] }));
  });

  it("is handed an order once, when it is ready, and never as it moves on to dispatched", () => {
    const [stop, address] = vanPostings("orders");
    const [line] = vanPostings("jobs");
    expect([stop!["post"], line!["post"]]).toEqual([{ on: { to: ["ready"] } }, { on: { to: ["ready"] } }]);
    expect(address!["onChange"]).toBe("repost");
    for (const posting of [stop!, address!, line!]) expect(posting["reverse"]).toEqual({ on: { to: ["placed"], from: ["ready"] } });
    // A cancelled job is not in the parcel.
    expect(line!["unlessSet"]).toBe("cancelled_at");
  });

  it("never hands the van the works' notes, a price, or what an order comes to", () => {
    const told = [...vanPostings("orders"), ...vanPostings("jobs")].flatMap((p) => Object.values(p["map"] as Json));
    for (const kept of ["works_note", "cancel_reason", "price", "total", "due", "design_code"]) expect(told, kept).not.toContain(kept);
    expect(table("jobs").columns.find((c) => c.ref === "parcel_name")!.rules!["formula"]).toEqual({ join: ["qty", " × ", "product_name"] });
  });
});

describe("removing a customer", () => {
  it("reaches the stops made of their orders, from the works and from their own page", () => {
    const people = (shipped["people"] as { table: string; copies: Json[] }[]).find((p) => p.table === "customers")!;
    expect(people.copies).toContainEqual({ posting: "van" });
    expect(table("orders").postings!.map((p) => p["id"])).toContain("van");
    expect(shipped.publicAccess.find((e) => e.table === "customers")!["forget"]).toMatchObject({ copies: true });
  });
});

describe("what Deliveries answers", () => {
  const orders = table("orders");
  it("has a column for each thing it hears: empty until an answer comes, and nobody's to type", () => {
    for (const ref of HEARD) {
      const column = orders.columns.find((c) => c.ref === ref)!;
      expect(column["nullable"], ref).toBe(true);
      expect(column["default"], ref).toBeUndefined();
      expect(Object.keys(column.rules!).filter((word) => word !== "personal" && word !== "enumLabels"), ref).toEqual([]);
    }
    for (const entry of shipped.publicAccess) for (const ref of HEARD) expect(entry.writable ?? [], ref).not.toContain(ref);
    for (const role of shipped.roles) {
      const limit = role.limits?.["orders"];
      if (limit === undefined) continue;
      expect(limit.writable, role.key).toBeDefined();
      for (const ref of [...HEARD, "van_left_at", DRIVER_AMOUNT, "driver_takes"]) expect([...(limit.writable ?? []), ...(limit.creatable ?? [])], `${role.key} ${ref}`).not.toContain(ref);
    }
  });

  it("reaches the customer as days, times and a figure: never a reason in the works' own words, nor the stop's state", () => {
    const shown = new Set(shipped.publicAccess.filter((e) => e.table === "orders").flatMap((e) => e.select ?? []));
    for (const ref of DELIVERY_SELECT) expect(shown.has(ref), ref).toBe(true);
    for (const kept of ["delivery_note", "delivery_state", "van_receipt", DRIVER_AMOUNT, "driver_counted_at"]) expect(shown.has(kept), kept).toBe(false);
    expect(Object.keys(HEARS)).toContain("delivery_note");
  });
});

describe("an order that goes with the van", () => {
  it("is dispatched by Adminium, once, when the driver set off, and by the works only where the van had handed it over", () => {
    expect(AUTOMATIONS).toHaveLength(2);
    const { trigger, graph } = AUTOMATIONS[0]!;
    expect(trigger).toMatchObject({ table: "orders", changedColumn: "delivery_stage", when: [{ op: "gt", right: 2 }, { op: "is", right: "ready" }] });
    expect(graph.nodes[1]).toMatchObject({ action: { kind: "record.update", values: { status: "dispatched" } } });
    const moves = (table("orders").states as { moves: Record<string, unknown[]> }).moves;
    expect(moves["placed"]).toContainEqual({ to: "dispatched", requires: { where: [{ column: "in_person", eq: 1 }] } });
  });

  it("gets no dispatched e-mail while Deliveries tells its customer, and is asked for a review only once delivered", () => {
    const on = (kind: string) => shipped.outbox.producers.filter((p) => p.kind === kind);
    expect(on("order-dispatched").map((p) => JSON.stringify(p.onChange?.["where"]))).toEqual([expect.stringContaining('"van_tells"')]);
    for (const kind of ["review-request", "review-reminder"]) {
      expect(on(kind).some((p) => p.onChange?.["column"] === "delivery_state" && p.onChange["to"] === "delivered"), kind).toBe(true);
    }
  });

  it("is never one that goes abroad, or is collected, and nothing is quoted for it by hand", () => {
    const formula = JSON.stringify(table("orders").columns.find((c) => c.ref === "by_van")!.rules!["formula"]);
    expect(formula).toContain('{"isNull":"delivery_country_id"}');
    expect(formula).toContain('{"eq":["delivery_method","deliver"]}');
    expect(table("orders").columns.find((c) => c.ref === "delivery_to_quote")!.rules!["formula"]).toMatchObject({ if: [{ eq: ["by_van", 1] }, 0, expect.anything()] });
    // A saved quote knows no van.
    expect(table("saved_quotes").columns.some((c) => c.ref === "by_van")).toBe(false);
  });

  it("has its address held by one figure alone, for every writer", () => {
    const { lock } = table("orders").states as { lock: { except: string[] } };
    for (const ref of VAN_ADDRESS) {
      expect(lock.except, ref).toContain(ref);
      expect(table("orders").columns.find((c) => c.ref === ref)!.rules!["changes"], ref).toEqual([{ while: { column: "address_open", in: [1] } }]);
    }
  });
});

describe("money at the door", () => {
  const column = (ref: string) => table("orders").columns.find((c) => c.ref === ref)!;
  const formula = (ref: string) => JSON.stringify(column(ref).rules!["formula"]);

  it("is told to the driver only for a customer who pays there, of a works whose driver takes money, from when the order is ready", () => {
    for (const word of ['"by_van",1', '"pay_driver",true', '"driver_takes","cash"', '"driver_takes","cash_card"']) expect(formula("pays_driver"), word).toContain(word);
    for (const ref of ["driver_due", "driver_mark"]) {
      expect(formula(ref), ref).toContain('{"eq":["pays_driver",1]}');
      expect(formula(ref), ref).toContain('{"or":[{"eq":["status","ready"]},{"eq":["status","dispatched"]}]}');
    }
    expect(column("driver_mark").rules!["announce"]).toBe(true);
    // An amount, 0 when there is nothing to collect: an empty one would leave the driver with what stood there before.
    expect((column("driver_due").rules!["formula"] as { if: unknown[] }).if.slice(1)).toEqual(["due", 0]);
    // Off until the owner says otherwise, on a new works and an updated one.
    expect(table("settings").columns.find((c) => c.ref === "driver_takes")!["default"]).toBe("none");
    expect(column("pay_driver")["default"]).toBe(false);
  });

  it("is written by one rule, beside the address, and no more once the order was handed over", () => {
    const address = vanPostings("orders").find((p) => p["id"] === "van-address")!;
    expect((address["map"] as Json)["amount_open"]).toBe(DRIVER_AMOUNT);
    const rule = AUTOMATIONS.find((a) => a.key === "van-driver-amount")!;
    expect(rule.trigger).toMatchObject({ changedColumn: "driver_mark", when: [{ left: { field: "by_van" }, op: "is", right: 1 }, { left: { field: "delivery_stage" }, op: "is_not", right: 4 }] });
    expect(rule.graph.nodes[1]).toMatchObject({ action: { kind: "record.update", values: { [DRIVER_AMOUNT]: "{{record.driver_due}}" } } });
  });

  it("is asked about at the works once, by whoever takes payments there, and never from the customer's side", () => {
    expect(formula("driver_brings")).toContain('{"isNull":"driver_counted_at"}');
    const writes = (key: string) => shipped.roles.find((r) => r.key === key)!.limits?.["orders"]?.writable ?? [];
    for (const key of ["owner", "counter"]) expect(writes(key), key).toContain("driver_counted_at");
    for (const key of ["prepress", "press"]) expect(writes(key), key).not.toContain("driver_counted_at");
    const placing = shipped.publicAccess.filter((e) => e.table === "orders").flatMap((e) => e.writable ?? []);
    expect(placing).toContain("pay_driver");
    expect(placing).not.toContain("driver_counted_at");
  });

  it("shows a field of the orders' form by another field of the same form, or Adminium takes neither the app nor its update", () => {
    for (const page of (shipped as unknown as { pages: unknown }).pages as unknown as { ref: string; config?: { form?: { sections: { fields: { column?: string; showWhen?: { field: string } }[] }[] } } }[]) {
      const fields = (page.config?.form?.sections ?? []).flatMap((section) => section.fields);
      for (const field of fields) if (field.showWhen !== undefined) expect(fields.map((f) => f.column), `${page.ref}: ${String(field.column)}`).toContain(field.showWhen.field);
    }
  });
});
