// @vitest-environment jsdom
/**
 * AN ORDER WITH THE WORKS' OWN VAN: what its card says of every state Deliveries tells, what each person may do about
 * it, the money its driver brought, where it stands on Today and in the carrier's queue, how the van is set up, and
 * that nothing changes for a works without Deliveries.
 */
import { describe, expect, it } from "vitest";

import type { PaymentsFacts } from "./door.ts";
import { addOnWords } from "./env.tsx";
import { dispatchQueue, driverToCount, vanRun, vanToDecide } from "./facts.ts";
import { priceLines } from "./screens/Legal.tsx";
import { FakeDoor } from "./testing/fakeDoor.ts";
import { WEDNESDAY } from "./testing/fixture.ts";
import { button, click, freshPage, mount, settle, sweep, text, toasts, type } from "./testing/render.tsx";
import { ApiError } from "./wire.ts";

freshPage();

const $ = (selector: string) => document.querySelector<HTMLElement>(selector);
const card = () => $("[data-van]")?.textContent ?? "";
const chip = () => $("[data-van] .wk-van-chip")?.textContent;
const money = () => $("[data-testid=driver-money]");
const field = (key: string) => $(`[data-testid=driver-${key}]`);
const ON: PaymentsFacts = { on: true, online: true, test: false, refund: true };

const HEARD = { van_receipt: 7, address_open: 1 };
/** 14:00–16:00 in Marlow on Friday 7 August. */
const WINDOW = { delivery_day: "2026-08-07", window_from: "2026-08-07T13:00:00.000Z", window_to: "2026-08-07T15:00:00.000Z" };
const FAILED = { ...HEARD, status: "dispatched", delivery_state: "failed", delivery_stage: 5, delivered_at: "2026-08-04T14:20:00.000Z", delivery_note: "refused" };
/** Handed over on Tuesday, its customer paying at the door, and nobody at the works counted the money yet. */
const BROUGHT = { ...HEARD, status: "dispatched", delivery_state: "delivered", delivery_stage: 4, delivery_note: "door", delivery_how: 1, delivered_at: "2026-08-04T14:20:00.000Z", driver_takes: "cash", pay_driver: true, pays_driver: 1, driver_due: "42.00", driver_amount: "42.00", driver_brings: 1, due: "42.00", total: "42.00", pay_open: 1, paid: "0", paid_in: "0" };

/** MP-4119, ready, as one the van takes, as Deliveries last told it. */
function door(more: Record<string, unknown> = {}, options: { role?: string; addOns?: string[]; payments?: PaymentsFacts | null } = {}): FakeDoor {
  const d = new FakeDoor({ roles: [options.role ?? "owner"], facts: { addOns: options.addOns ?? ["customiser", "deliveries"], payments: options.payments === undefined ? null : options.payments } });
  d.data.vanAreas = [{ id: 1, name: "Marlow", postcodes: "SL7, SL8", price: "6.00", max_kg: null, active: true }];
  Object.assign(d.data.orders.find((o) => o.id === 4119)!, { by_van: 1, van_area_id: 1, van_day: "2026-08-07", ...more });
  if (options.payments != null) d.paying = { panel: () => ({ payable: { kind: "profile", connectionId: "conn-1", tableName: "printing_orders", rowKey: "4119" }, due: "42.00", mayChange: true, mayRefund: true, waiting: false, payments: [] }), link: "https://pay.example/p/tok", kit: false };
  return d;
}
const ticket = (d: FakeDoor, jobId = 6) => mount(d, "ticket", { jobId });

describe("the card on an order with the works' own van", () => {
  it("still on the floor: all its jobs go together, once they are ready", async () => {
    const d = door({ status: "placed", van_day: null, est_van_day: "2026-08-11" });
    Object.assign(d.data.jobs.find((j) => j.id === 6)!, { stage: "finishing", on_floor: 1 });
    await ticket(d);
    expect(chip()).toBeUndefined();
    expect(card()).toContain("for Tue, Aug 11");
    expect(card()).toContain("once all its jobs are ready");
  });

  it("ready: it waits in Deliveries, and there is nothing to book and nothing to mark", async () => {
    await ticket(door({ ...HEARD, delivery_state: "waiting", delivery_stage: 1 }));
    expect(chip()).toBe("Needs a day");
    expect(card()).toContain("Ready. It is waiting in Deliveries for its round.");
    expect($("[data-testid=van-day]")?.textContent).toContain("Aug 7");
    expect(button("Mark dispatched")).toBeUndefined();
    // No panel of actions either: its heading would stand over nothing.
    expect([...document.querySelectorAll(".wk-panel-head")].map((h) => h.textContent)).not.toContain("Actions");
    expect(text()).not.toContain("The rest of the order isn't ready yet");
    await sweep("van order");
  });

  it("one job ready and one not: the ready one waits for the other", async () => {
    const d = door({ status: "placed", van_day: null });
    d.data.jobs.push({ ...d.data.jobs.find((j) => j.id === 6)!, id: 60, position: 2, stage: "prepress", proof_state: "sent", proof_ok: 0, on_floor: 1 });
    await ticket(d);
    expect(card()).toContain("once all its jobs are ready");
    expect(text()).toContain("The rest of the order isn't ready yet");
  });

  it("planned: its day and window; and a round that is over without it waits for a new day", async () => {
    await ticket(door({ ...HEARD, ...WINDOW, delivery_state: "planned", delivery_stage: 1 }));
    expect(chip()).toBe("Day set");
    expect(card()).toContain("Fri, Aug 7, 14:00–16:00");
    await ticket(door({ ...HEARD, ...WINDOW, delivery_day: "2026-08-04", delivery_state: "planned", delivery_stage: 1 }));
    expect(chip()).toBe("Waits for a new day");
    expect(card()).toContain("The round of Tue, Aug 4 is over and it did not go. Set a new day in Deliveries.");
    expect(card()).not.toContain("14:00–16:00");
  });

  it("on the van, then on its way: the order turns to Dispatched by itself, and the address is held", async () => {
    await ticket(door({ ...HEARD, ...WINDOW, delivery_state: "planned", delivery_stage: 2 }));
    expect(chip()).toBe("On the van");
    expect(card()).toContain("The order turns to “Dispatched” by itself when the driver sets off for this door.");
    await ticket(door({ ...HEARD, ...WINDOW, status: "dispatched", address_open: 0, delivery_state: "on_way", delivery_stage: 3 }));
    expect(chip()).toBe("On its way");
    expect(card()).toContain("It cannot be called back any more.");
    expect(card()).toContain("The address cannot be changed now.");
    expect(button("Correct the address")).toBeUndefined();
  });

  it("somebody who had their details removed: the stop names nobody, the driver is to be told, and no address is put back onto it", async () => {
    const removed = (at: string, more: Record<string, unknown> = {}): FakeDoor => {
      const d = door({ ...HEARD, customer_id: 77, last_made_at: "2026-08-04T10:00:00.000Z", delivery_state: "waiting", delivery_stage: 1, ...more });
      d.data.removed = [{ id: 77, name: null, email: null, forgotten_at: at }];
      return d;
    };
    await ticket(removed("2026-08-05T08:00:00.000Z"));
    expect(card()).toContain("the stop in Deliveries names nobody any more");
    expect(button("Correct the address")).toBeUndefined();
    // Delivered: there is no driver to tell.
    await ticket(removed("2026-08-05T08:00:00.000Z", { status: "dispatched", delivery_state: "delivered", delivery_stage: 4, delivery_how: 1, delivery_note: "door" }));
    expect(card()).not.toContain("names nobody");
    // Ready after the removal: the stop has the order's address.
    await ticket(removed("2026-08-03T08:00:00.000Z"));
    expect(card()).not.toContain("names nobody");
    expect(button("Correct the address")).toBeDefined();
    expect(card()).not.toContain("Remove this person’s details");
    // …and once the van is done with it, the owner is asked to remove it there, on the order and on Today.
    const ended = { status: "dispatched", delivery_state: "delivered", delivery_stage: 4, delivery_how: 1, delivery_note: "door", delivered_at: "2026-08-04T14:20:00.000Z" };
    await ticket(removed("2026-08-03T08:00:00.000Z", ended));
    expect(card()).toContain("please use “Remove this person’s details” on the stop there");
    await mount(removed("2026-08-03T08:00:00.000Z", ended), "today");
    expect($("[data-van-note=removed]")?.textContent).toContain("MP-4119");
  });

  it("being checked is neither delivered nor not delivered", async () => {
    await ticket(door({ ...HEARD, status: "dispatched", address_open: 0, delivery_state: "in_doubt", delivery_stage: 3 }));
    expect(chip()).toBe("Being checked");
    expect(card()).toContain("neither delivered nor not delivered");
    expect(card()).not.toContain("You decide");
  });

  it("delivered: with a neighbour, and where the name is; in part, how many of how many", async () => {
    const delivered = { ...HEARD, status: "dispatched", delivery_state: "delivered", delivery_stage: 4, delivered_at: "2026-08-04T14:20:00.000Z" };
    await ticket(door({ ...delivered, delivery_note: "neighbour", delivery_how: 2 }, { role: "counter" }));
    expect(chip()).toBe("Delivered");
    expect(card()).toContain("Handed to a neighbour, 15:20");
    expect(card()).toContain("The name is on the stop in Deliveries.");
    await ticket(door({ ...delivered, delivery_note: "3/6", delivery_how: 6 }));
    expect(chip()).toBe("Delivered in part");
    expect(card()).toContain("3 of 6 handed over, 15:20");
    expect(card()).not.toContain("3/6");
  });

  it("not delivered: with a new day there is nothing to do; without one the works decides, and nothing moved by itself", async () => {
    await ticket(door({ ...FAILED, again_on: "2026-08-07" }));
    expect(card()).toContain("The van comes again on Fri, Aug 7");
    expect(card()).toContain("Nothing to do here.");
    const d = door({ ...FAILED, again_on: null, paid: "42.00" });
    await ticket(d);
    expect(card()).toContain("Refused at the door, 15:20");
    expect(card()).toContain("You decide:");
    expect(card()).toContain("Or give the money back, under Payment.");
    expect(d.calls.filter((c) => /move|update/i.test(c.method))).toEqual([]);
    await ticket(door({ ...FAILED, again_on: null, paid: "42.00" }, { role: "counter" }));
    expect(card()).toContain("Money back is for the owner.");
    // Nothing was paid: there is nothing to give back.
    await ticket(door({ ...FAILED, again_on: null, paid: "0", pays_driver: 1 }));
    expect(card()).toContain("Nothing was collected at the door.");
    expect(card()).not.toContain("money back");
  });

  it("a reason of the works' own stands in quotes, as it was written", async () => {
    await ticket(door({ ...FAILED, delivery_note: "Schranke zu" }));
    expect($("[data-van] .wk-van-big")?.textContent).toContain("“Schranke zu”");
  });

  it("taken back while the van is out: it may still be handed over, and then the owner says so", async () => {
    const reprinted = (d: FakeDoor) => {
      Object.assign(d.data.jobs.find((j) => j.id === 6)!, { stage: "finishing", on_floor: 1 });
      return d;
    };
    await ticket(reprinted(door({ ...HEARD, status: "placed", delivery_state: "planned", delivery_stage: 0 })));
    expect(chip()).toBe("Taken back");
    expect(card()).toContain("Until then it may still be handed over.");
    const handed = { ...HEARD, status: "placed", delivery_state: "delivered", delivery_stage: 4, delivery_note: "door", delivery_how: 1, in_person: 1 };
    await ticket(reprinted(door(handed, { role: "counter" })));
    expect(button("Mark dispatched")).toBeUndefined();
    const d = reprinted(door(handed));
    await ticket(d);
    expect(card()).toContain("It was handed over before it could be called back.");
    await click(button("Mark dispatched"));
    expect(d.calls.filter((c) => c.method.startsWith("move")).map((c) => [c.method, c.args["to"]])).toEqual([
      ["moveJob", "ready"],
      ["moveJob", "dispatched"],
      ["moveOrder", "dispatched"],
    ]);
  });

  it("the owner and the counter correct the address, and only what changed is written; nobody else is offered it", async () => {
    for (const role of ["owner", "counter"]) {
      const d = door({ ...HEARD, delivery_state: "waiting", delivery_stage: 1 }, { role });
      await ticket(d);
      await click(button("Correct the address"));
      const line1 = () => $("[data-part=address_line1] input");
      await type(line1(), "");
      await click(button("Save the address"));
      expect(d.calls.filter((c) => c.method === "updateOrder")).toEqual([]);
      expect($("[data-part=address_line1] .wk-error")?.textContent).toBe("This is needed.");
      await type(line1(), "12 Fir Lane");
      await click(button("Save the address"));
      expect(d.calls.filter((c) => c.method === "updateOrder")).toEqual([{ method: "updateOrder", args: { id: 4119, values: { address_line1: "12 Fir Lane" } } }]);
    }
    for (const role of ["prepress", "press"]) {
      await ticket(door({ ...HEARD, delivery_stage: 1, phone: "01628 555 0142" }, { role }));
      expect(button("Correct the address"), role).toBeUndefined();
      expect(card(), role).not.toContain("01628");
    }
  });

  it("an address the van does not go to is said, and holds nothing", async () => {
    await ticket(door({ ...HEARD, postcode: "YO1 7HH", delivery_state: "waiting", delivery_stage: 1 }));
    expect(card()).toContain("This postcode is not one the van goes to.");
  });
});

describe("the money its driver takes", () => {
  it("is said while the van still has to come, and only where the customer pays the driver", async () => {
    const waits = { ...HEARD, delivery_state: "waiting", delivery_stage: 1 };
    await ticket(door({ ...waits, pays_driver: 1, driver_due: "42.00", driver_takes: "cash" }));
    expect($("[data-testid=van-collects]")?.textContent).toBe("The driver collects £42.00 at the door.");
    // A try that failed collected nothing; the driver asks again only once there is a day to come again.
    const refused = { ...HEARD, status: "dispatched", delivery_state: "failed", delivery_stage: 5, delivery_note: "refused", pays_driver: 1, driver_due: "42.00", driver_takes: "cash" };
    await ticket(door(refused));
    expect(card()).toContain("Nothing was collected at the door.");
    expect($("[data-testid=van-collects]")).toBeNull();
    await ticket(door({ ...refused, again_on: "2099-01-05" }));
    expect($("[data-testid=van-collects]")).not.toBeNull();
    await ticket(door({ ...waits, pays_driver: null, driver_due: null }));
    expect($("[data-testid=van-collects]")).toBeNull();
    expect(money()).toBeNull();
  });

  it("is counted once: all of it, as a payment of the day at the door, and the order is asked about no more", async () => {
    const d = door(BROUGHT, { payments: ON });
    await ticket(d);
    expect(money()!.textContent).toContain("£42.00 was to be collected");
    // Nobody is asked for it again meanwhile.
    expect(button("Copy pay link")).toBeUndefined();
    await sweep("driver's money");
    await click(field("record"));
    expect(d.calls.filter((c) => ["recordPayment", "updateOrder"].includes(c.method)).map((c) => c.args)).toEqual([
      expect.objectContaining({ id: 4119, amount: "42.00", way: "cash", approvalCode: null, paidOn: "2026-08-04", key: `driver-order-4119-${String(Date.parse(BROUGHT.delivered_at))}` }),
      { id: 4119, values: { driver_counted_at: expect.any(String) as string } },
    ]);
    expect(toasts()).toContain("£42.00 recorded on MP-4119");
    expect(money()).toBeNull();
  });

  it("not all of it: the rest stays open and it says so; more than is owed is refused", async () => {
    const d = door(BROUGHT, { payments: ON });
    await ticket(d);
    await type(field("amount"), "43");
    await click(field("record"));
    expect(money()!.textContent).toContain("Only £42.00 is still open.");
    expect(d.calls.some((c) => c.method === "recordPayment")).toBe(false);
    await type(field("amount"), "30,50");
    expect(field("less")?.textContent).toContain("Not all of the money. The rest stays open");
    await click(field("record"));
    expect(d.data.orders.find((o) => o.id === 4119)!["due"]).toBe("11.50");
    expect(toasts()).toContain("£30.50 recorded on MP-4119. The rest stays open.");
    expect(button("Copy pay link")).toBeDefined();
  });

  it("nothing at all: nothing is recorded, and the order is still to be paid", async () => {
    const d = door(BROUGHT, { payments: ON, role: "counter" });
    await ticket(d);
    await click(field("none"));
    expect(d.calls.some((c) => c.method === "recordPayment")).toBe(false);
    expect(d.data.orders.find((o) => o.id === 4119)).toMatchObject({ due: "42.00", driver_brings: 0 });
    expect(toasts()).toContain("Nothing was recorded. MP-4119 is still to be paid.");
  });

  it("by card only where the driver takes cards, with what the terminal printed", async () => {
    await ticket(door(BROUGHT, { payments: ON }));
    expect(button("Card on the terminal")).toBeUndefined();
    const d = door({ ...BROUGHT, driver_takes: "cash_card" }, { payments: ON });
    await ticket(d);
    await click(button("Card on the terminal"));
    await click(field("record"));
    expect(d.calls.some((c) => c.method === "recordPayment")).toBe(false);
    await type(field("approval"), "084213");
    await type(field("last4"), "4417");
    await click(field("record"));
    expect(d.calls.find((c) => c.method === "recordPayment")?.args).toMatchObject({ way: "card", approvalCode: "084213", last4: "4417" });
  });

  it("an account Adminium does not let record is told who can, and nothing is marked as counted", async () => {
    const d = door(BROUGHT, { payments: ON, role: "counter" });
    d.refuse("recordPayment", new ApiError(404, "NOT_FOUND", "Not found."));
    await ticket(d);
    await click(field("record"));
    expect(toasts()).toEqual(["Your account cannot record a payment here. Please ask the owner to do it."]);
    expect(d.calls.some((c) => c.method === "updateOrder")).toBe(false);
    expect(money()).not.toBeNull();
  });

  it("with payments off it says where to switch them on, and still takes “nothing was paid”", async () => {
    await ticket(door(BROUGHT));
    expect(field("record")).toBeNull();
    expect(money()!.textContent).toContain("Payments are switched off");
    expect(field("none")).not.toBeNull();
  });

  it("waits on Today for whoever hands work over, and for nobody else", async () => {
    expect(driverToCount(door(BROUGHT).data).map((o) => o.id)).toEqual([4119]);
    await mount(door(BROUGHT, { role: "counter" }), "today");
    expect($("[data-van-note=money]")?.textContent).toContain("MP-4119");
    await mount(door(BROUGHT, { role: "press" }), "today");
    expect($("[data-van-note=money]")).toBeNull();
    await ticket(door(BROUGHT, { role: "press" }));
    expect(money()).toBeNull();
  });
});

describe("the lists", () => {
  it("the carrier's queue has no order of the van's; the van's part names it, and says nobody has to do anything", async () => {
    const d = door({ ...HEARD, ...WINDOW, delivery_state: "planned", delivery_stage: 1 });
    expect(dispatchQueue(d.data, d.facts().addOns).map((o) => o.id)).not.toContain(4119);
    expect(vanRun(d.data, d.facts().addOns)).toMatchObject({ rows: [{ id: 4119 }], onBoard: 0 });
    await mount(d, "today");
    expect($(".wk-van-row")?.textContent).toContain("MP-4119");
    expect($(".wk-van-row")?.textContent).toContain("Fri, Aug 7, 14:00–16:00");
    expect(text()).toContain("They turn to “Dispatched” by themselves.");
    await sweep("today with the van");
    await click($(".wk-van-row"));
    expect(card()).toContain("Own van");
  });

  it("one that is on the van already is counted, not listed; one that left is off the board", async () => {
    const d = door({ ...HEARD, delivery_stage: 2 });
    expect(vanRun(d.data, d.facts().addOns)).toEqual({ rows: [], onBoard: 1 });
    await mount(door({ ...HEARD, delivery_stage: 3, status: "dispatched" }), "today");
    expect($(".wk-board")?.textContent).not.toContain("MP-4119");
  });

  it("taken off its round in Deliveries, it goes out like any other", async () => {
    const d = door({ ...HEARD, delivery_state: "withdrawn", delivery_stage: 0 });
    expect(dispatchQueue(d.data, d.facts().addOns).map((o) => o.id)).toContain(4119);
    await ticket(d);
    expect(card()).toContain("Send it like any other order.");
    expect(button("Mark dispatched")).toBeDefined();
  });

  it("a delivery nobody has decided about is on Today, until its money went back or a month passed", async () => {
    await mount(door(FAILED), "today");
    expect($("[data-van-note=decide]")?.textContent).toContain("MP-4119");
    const ids = (more: Record<string, unknown>) => vanToDecide(door({ ...FAILED, ...more }).data, WEDNESDAY).map((o) => o.id);
    expect(ids({ paid_in: "41.95", refunded: "20.00" })).toEqual([4119]);
    expect(ids({ paid_in: "41.95", refunded: "41.95" })).toEqual([]);
    expect(ids({ delivered_at: "2026-07-01T14:20:00.000Z" })).toEqual([]);
    // Handed over only in part: until some money went back, or a month passed.
    const part = { delivery_state: "delivered", delivery_stage: 4, delivery_note: "2/3", delivery_how: 6 };
    expect(ids(part)).toEqual([4119]);
    expect(ids({ ...part, paid_in: "41.95", refunded: "9.00" })).toEqual([]);
    expect(ids({ ...part, delivered_at: "2026-07-01T14:20:00.000Z" })).toEqual([]);
    expect(ids({ ...part, delivery_note: "door", delivery_how: 1 })).toEqual([]);
  });
});

describe("without Deliveries", () => {
  it("an order the van was to take goes out like any other, and its card says so", async () => {
    const d = door({ address_open: 1 }, { addOns: ["customiser"] });
    expect(dispatchQueue(d.data, d.facts().addOns).map((o) => o.id)).toContain(4119);
    await ticket(d);
    expect(card()).toContain("no van takes it. Send it like any other order.");
    expect(button("Mark dispatched")).toBeDefined();
    // Deliveries has no stop of it, so its address can still be put right.
    expect(button("Correct the address")).toBeDefined();
  });

  it("an order Deliveries has a stop of keeps its address until Deliveries is back", async () => {
    await ticket(door({ ...HEARD, delivery_stage: 1 }, { addOns: ["customiser"] }));
    expect(button("Correct the address")).toBeUndefined();
  });

  it("a refusal for an add-on that is switched off, or away, says which part waits", () => {
    const t = ((key: string, vars?: Record<string, string>) => [key, vars?.["name"]].filter(Boolean).join(" ")) as never;
    const said = (params: Record<string, unknown>) => addOnWords(t, new ApiError(409, "REFUSED", "", params));
    expect(said({ reason: "add-on-off" })).toBe("works.addOn.off");
    expect(said({ reason: "add-on-keeps" })).toBe("works.addOn.keeps");
    expect(said({ reason: "add-on-holds", name: "Deliveries" })).toBe("works.addOn.holds Deliveries");
    expect(said({ reason: "add-on-unavailable" })).toBe("works.addOn.away");
    expect(said({ reason: "limit" })).toBeNull();
  });

  it("no screen says a word of a van", async () => {
    for (const view of ["today", "jobs", "prices", "ticket", "materials"] as const) {
      await mount(new FakeDoor(), view, view === "ticket" ? { jobId: 6 } : {});
      expect(text(), view).not.toMatch(/\bvan\b/i);
    }
  });
});

describe("setting the van up", () => {
  const input = (label: string) => [...document.querySelectorAll("[data-testid=van-setup] label")].find((l) => l.textContent?.startsWith(label))?.querySelector("input");
  const fresh = (payments: PaymentsFacts | null = null, role = "owner") => {
    const d = door({}, { payments, role });
    d.data.vanAreas = [];
    return d;
  };

  it("offers the van: a name, a price, where it goes and how much it carries, and the days it drives", async () => {
    const d = fresh();
    await mount(d, "prices");
    expect(text()).toContain("The van drives on Monday, Tuesday, Wednesday, Thursday, and Friday.");
    await click(button("Offer our own van"));
    await click(button("Save the van"));
    expect(d.calls.some((c) => c.method === "saveVanArea")).toBe(false);
    expect(text()).toContain("Write an amount, such as 4.50.");
    await type(input("Price"), "6,50");
    await type(input("Postcodes"), "SL7, SL8");
    await type(input("Heaviest"), "a lot");
    await click(button("Save the van"));
    expect(text()).toContain("Write a weight, such as 25.");
    await type(input("Heaviest"), "250");
    await click(button("Save the van"));
    expect(d.calls.filter((c) => c.method === "saveVanArea").map((c) => c.args)).toEqual([{ id: null, name: "Our own van", postcodes: "SL7, SL8", price: "6.50", maxKg: "250", offered: true }]);
    expect(button("Add another area")).toBeDefined();
    await sweep("the van's set-up");
  });

  it("lets the driver take money only once payments are on", async () => {
    const select = () => $("[data-testid=van-setup] select") as HTMLSelectElement;
    await mount(door(), "prices");
    expect(select().disabled).toBe(true);
    expect(text()).toContain("Switch payments on for this app in Adminium first");
    const d = door({}, { payments: ON });
    await mount(d, "prices");
    expect(select().disabled).toBe(false);
    select().value = "cash_card";
    select().dispatchEvent(new Event("change", { bubbles: true }));
    await settle();
    expect(d.calls.find((c) => c.method === "updateSettings")?.args["values"]).toEqual({ driver_takes: "cash_card" });
  });

  it("has its prices turned with all the others when the works puts VAT in them", () => {
    const lines = priceLines(door().data, {}, { t: ((key: string) => key) as never, locale: "en-US" });
    expect(lines.filter((l) => l.table === "van_areas")).toMatchObject([{ key: "van_areas:1:price", label: "Marlow", column: "price", now: "6.00" }]);
  });

  it("is the owner's alone", async () => {
    await mount(door({}, { role: "counter" }), "prices");
    expect($("[data-testid=van-setup]")).toBeNull();
  });
});
