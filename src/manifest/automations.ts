/**
 * What Adminium does by itself for the works: two rules, and only for an order that goes with the works' own van.
 *
 * Nobody presses "Dispatched" for the van's: the order is dispatched when Deliveries says the driver has set off for its
 * door, or, where nobody pressed that, when it was handed over or could not be. Its jobs follow within minutes
 * (`jobs.states.timed`), by the moment this writes.
 *
 * And the driver is told what to collect, for a customer who chose to pay at the door: when the order is ready, and again
 * when a payment changes what is owed while it waits or is on its way. Not in the save itself: Deliveries is told, and a
 * payment or an order made ready never waits for it. Once it was handed over the amount stays as the driver knew it.
 */
import { l } from "./labels.ts";
import { STAGES } from "../van.ts";
import { DRIVER_AMOUNT } from "./van.ts";

export const AUTOMATIONS = [
  {
    key: "van-order-dispatched",
    name: l("Our own van set off with an order: it is dispatched"),
    description: l("Moves an order that is ready to Dispatched when Deliveries says the driver has set off for it, handed it over or could not. A failed delivery changes nothing else: the works decides."),
    enabled: true,
    trigger: {
      kind: "record",
      event: "updated",
      table: "orders",
      changedColumn: "delivery_stage",
      when: [
        { left: { field: "delivery_stage" }, op: "gt", right: STAGES.onVan },
        { left: { field: "status" }, op: "is", right: "ready" },
      ],
    },
    graph: {
      version: 1,
      nodes: [
        { id: "t", kind: "trigger", title: l("The van set off with an order") },
        { id: "dispatched", kind: "action", title: l("Mark it dispatched"), action: { kind: "record.update", values: { status: "dispatched", van_left_at: { now: true } } } },
      ],
    },
  },
  {
    key: "van-driver-amount",
    name: l("Our own van: what the driver collects"),
    description: l("Tells the driver what is still to pay on an order whose customer pays at the door: when it is ready, and again when a payment changes it. An order whose customer pays online or by invoice tells the driver nothing."),
    enabled: true,
    trigger: {
      kind: "record",
      event: "updated",
      table: "orders",
      changedColumn: "driver_mark",
      when: [
        { left: { field: "by_van" }, op: "is", right: 1 },
        { left: { field: "delivery_stage" }, op: "is_not", right: STAGES.delivered },
      ],
    },
    graph: {
      version: 1,
      nodes: [
        { id: "t", kind: "trigger", title: l("What is to pay at the door changed") },
        { id: "told", kind: "action", title: l("Tell the driver"), action: { kind: "record.update", values: { [DRIVER_AMOUNT]: "{{record.driver_due}}" } } },
      ],
    },
  },
];
