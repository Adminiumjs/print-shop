/**
 * MARLOW PRESS'S OWN VAN: an order that Deliveries brings, from the checkout to the door, and the money its driver takes.
 *
 * On each engine, the app installed with the Customiser, Forms & surveys and Deliveries, its sample added at 10:20 on
 * Wednesday 5 August 2026 in Marlow. Each person signed in as themselves: a customer at the checkout, the owner, the
 * press and the counter of the works, the planner and the driver of the van.
 *
 *   - the owner SETS IT UP, and the shop offers it by postcode; at the CHECKOUT its price holds at any weight, its likely
 *     day is told, and it never goes abroad or to somebody who collects;
 *   - READY, with its last job and not with the first, the order is a stop: where to, and what each parcel is; a job
 *     whose PROOF nobody approved holds it back; a REPRINT takes it back, and ready again it is a second stop;
 *   - a CORRECTED ADDRESS reaches the stop until the driver is at the door, and again after a failed try;
 *   - the order LEARNS that the driver set off, and is dispatched by itself with its jobs, and no second e-mail; that a
 *     neighbour took it; that only some of it was handed over; that nobody was there, and nothing else of it moves;
 *   - MONEY AT THE DOOR: only a customer who chose it is asked, and only for what is still open, a payment that came in
 *     on the way taken off; what the driver brought is one payment of the order, less than all of it leaves the rest
 *     open, and a delivery that failed collects nothing;
 *   - what its customer reads, and what is kept from them; when they are asked for a review;
 *   - REMOVING a customer, by themselves or by the works, empties their stops too, while Deliveries is off as well;
 *   - Deliveries SWITCHED OFF: every order is made ready as before, and the van's is caught up with later.
 *
 * It runs with `CONTRACT=1` where a built Adminium and the add-ons, Deliveries among them, are, and says why it skipped
 * otherwise. Its ports start at `CONTRACT_PORT_BASE` (5640), three an engine.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { sinkMail } from "./mail.ts";
import { VAN_DAYS, SETTINGS } from "../manifest/settings.ts";
import { DELIVERIES } from "../manifest/van.ts";
import type { Row } from "../shop/port.ts";
import { countDriver, markHandedOver } from "../studio/actions.ts";
import { ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Caller, type Engine } from "../testing/contract-harness.ts";
import { approve, day, finish, heard, iso, jobsOf, mailsOf, makeReady, num, office, placeOrder, staged, standUp, stopsOf, thisApp, WEDNESDAY, type Stand } from "../testing/van-stand.ts";
import { MANIFEST_TEXT } from "./release.ts";
import { removedStillInVan, stopNamesNobody } from "../studio/facts.ts";

const ADD_ONS = ["customiser", "forms", DELIVERIES] as const;
const base = missing() ?? ["customiser", "forms"].map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (base !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the van's contract must run here, and cannot: ${base}`);
/** Deliveries may be later than the add-ons at hand. */
const why = base ?? missingAddOn(DELIVERIES);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5640);
const DAY = 86_400_000;
const WEEK = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const DRIVES = new Set(String(SETTINGS.find((s) => s.key === VAN_DAYS)!.default).split(","));
const yes = (value: unknown): boolean => value === true || num(value) === 1;

describe.skipIf(why !== null)(`Marlow Press's own van${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let owner: Caller;
      let press: Caller;
      let counter: Caller;
      let planner: Caller;
      let driver: Caller;
      let works: Awaited<ReturnType<Stand["works"]>>;
      let desk: Awaited<ReturnType<Stand["works"]>>;
      let van: ReturnType<typeof office>;
      let areaId: unknown;

      const get = (order: Row) => stand.row("orders", order["id"]);
      const stops = (order: Row) => stopsOf(stand, order);
      const hears = (order: Row, what: string, is: (row: Row) => boolean) => heard(stand, order, what, is);
      const buy = async (who: string, more: Row = {}, jobs = 1, qty?: number) => (await placeOrder(stand, who, { van_area_id: areaId, ...more }, jobs, qty)).order;
      const ready = async (who: string, more: Row = {}, jobs = 1) => makeReady(stand, press, await buy(who, more, jobs));
      /** An order whose customer pays the driver, ready, and Deliveries told of it. */
      const atTheDoor = async (who: string, more: Row = {}): Promise<{ order: Row; stop: Row }> => {
        const order = await ready(who, { pay_driver: true, ...more });
        const [stop] = await stops(order);
        return { order, stop: stop! };
      };
      const asked = async (order: Row): Promise<number | null> => {
        const amount = (await stops(order)).at(-1)?.["amount_open"];
        // Nothing to collect is 0, or never said; the driver's page shows neither.
        return num(amount) === 0 ? null : num(amount);
      };
      const payments = async (order: Row) => (await stand.rows("payments")).filter((p) => String(p["order_id"]) === String(order["id"]));
      const pay = async (order: Row, amount: number, key: string) => works.payments()!.record((await get(order)) as never, { amount: amount.toFixed(2), way: "cash", approvalCode: null, last4: null, paidOn: iso(stand.now()).slice(0, 10), key });
      /** The van's first day after `from`, the works' closures left out. */
      const drivesAfter = async (from: string): Promise<string> => {
        const closures = (await stand.rows("closures")).filter((c) => yes(c["active"]));
        for (let at = Date.parse(`${from}T12:00:00Z`) + DAY; ; at += DAY) {
          const on = iso(at).slice(0, 10);
          if (DRIVES.has(WEEK[new Date(at).getUTCDay()]!) && !closures.some((c) => day(c["from_date"])! <= on && on <= (day(c["to_date"]) ?? day(c["from_date"]))!)) return on;
        }
      };

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "van", thisApp(MANIFEST_TEXT), ADD_ONS);
        owner = (await stand.hire(/^owner$/i, "Rosa", true)).caller;
        press = (await stand.hire(/^press$/i, "Tom", true)).caller;
        counter = (await stand.hire(/^counter$/i, "Jo", true)).caller;
        planner = (await stand.hire(/^delivery planner$/i, "Paula", false)).caller;
        const hired = await stand.hire(/^driver$/i, "Dario", false);
        driver = hired.caller;
        van = office(stand, planner, driver, hired.id);
        ok(await stand.admin.post("/api/v1/payments/apps/switch", { connectionId: stand.connectionId, appKey: "printing", enabled: true }));
        works = await stand.works(owner);
        desk = await stand.works(counter);
      }, 900_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("is set up by the owner, for the postcodes it goes to, and by nobody else at the works", async () => {
        await works.van().save({ id: null, name: "Marlow and around", postcodes: "SL7, SL8", price: "6.00", maxKg: null, offered: true });
        const [kept] = (await works.load()).vanAreas;
        expect(kept).toMatchObject({ name: "Marlow and around", postcodes: "SL7, SL8", active: true });
        expect([num(kept!["price"]), kept!["max_kg"] ?? null]).toEqual([6, null]);
        areaId = kept!.id;
        await expect(desk.van().save({ id: kept!.id, name: "Marlow", postcodes: "", price: "1.00", maxKg: null, offered: true })).rejects.toBeDefined();
        await stand.set(owner, "settings", (await stand.rows("settings"))[0]!["id"], { driver_takes: "cash" });
      });

      it("is bought at the checkout at its own price, whatever the order weighs, and its likely day told", async () => {
        const order = await buy("Vera", { phone: "01628 555 0142" });
        expect([num(order["by_van"]), num(order["delivery"]), order["phone"], order["driver_takes"]]).toEqual([1, 6, "01628 555 0142", "cash"]);
        expect(day(order["est_van_day"])).toBe(await drivesAfter(day(order["ready_by"])!));
        expect(await stops(order)).toEqual([]);
        // Over every band the usual carrier is quoted by hand; the van's price stands.
        const heavy = await buy("Hugo", {}, 1, 50_000);
        expect([num(heavy["weight_kg"]) > 30, num(heavy["delivery"]), num(heavy["delivery_to_quote"])]).toEqual([true, 6, 0]);
        // Beside it, one that goes with the usual carrier, and one collected, are as they were.
        const post = (await placeOrder(stand, "Pia")).order;
        expect([num(post["by_van"]), post["van_order"] ?? null, num(post["address_open"]), post["pays_driver"] ?? null]).toEqual([0, null, 1, null]);
        const collected = await buy("Colin", { delivery_method: "collect", address_line1: undefined, town: undefined, postcode: undefined, pay_driver: true });
        expect([num(collected["by_van"]), num(collected["delivery"]), collected["pays_driver"] ?? null]).toEqual([0, 0, null]);
      });

      it("goes to the office with its last job, once every proof is approved: where to, and what each parcel is", async () => {
        const order = await buy("Ada", {}, 3);
        const jobs = await jobsOf(stand, order);
        expect(jobs).toHaveLength(3);
        await stand.set(stand.admin, "jobs", jobs[0]!["id"], { stage: "cancelled" });
        await finish(stand, press, jobs[1]!);
        // One job on the shelf is no delivery yet, and the other waits for its proof: no press, and no van, before the yes.
        expect((await stand.change(stand.admin, "jobs", jobs[2]!["id"], { stage: "printing" }, "prepress")).status).toBeGreaterThanOrEqual(400);
        expect((await stand.change(press, "orders", order["id"], { status: "ready" }, "placed")).status).toBeGreaterThanOrEqual(400);
        expect(await stops(order)).toEqual([]);
        await finish(stand, press, jobs[2]!);
        const row = await stand.set(press, "orders", order["id"], { status: "ready" });
        expect(day(row["van_day"])).toBe(await drivesAfter(day(iso(WEDNESDAY))!));
        const made = await stops(order);
        expect(made).toHaveLength(1);
        expect(made[0]).toMatchObject({ reference: order["number"], state: "waiting", name: "Ada Shah", line1: "12 Quay Street", postcode: order["postcode"], town: "Marlow", email: order["email"] });
        expect([day(made[0]!["wanted_day"]), made[0]!["amount_open"] ?? null]).toEqual([day(row["van_day"]), null]);
        const items = (await stand.rows("deliveries_stop_items")).filter((i) => String(i["stop_id"]) === String(made[0]!["id"]));
        expect(items.map((i) => [i["name"], num(i["quantity"]), i["item_note"]])).toEqual([jobs[1]!, jobs[2]!].map((j) => [`${String(j["qty"])} × ${String(j["product_name"])}`, 1, j["code"]]));
        const told = await hears(order, "that it waits for a round", staged(1));
        expect([told["delivery_state"], told["status"], num(told["van_tells"])]).toEqual(["waiting", "ready", 1]);
      });

      it("leaves an order that goes with a carrier, or is collected, as it always was", async () => {
        const order = await makeReady(stand, press, (await placeOrder(stand, "Rosa")).order);
        expect(await stops(order)).toEqual([]);
        for (const job of await jobsOf(stand, order)) await stand.set(counter, "jobs", job["id"], { stage: "dispatched" });
        const sent = await stand.set(counter, "orders", order["id"], { status: "dispatched" });
        expect([sent["van_receipt"] ?? null, sent["van_tells"] ?? null, sent["van_left_at"] ?? null, num(sent["address_open"])]).toEqual([null, null, null, 0]);
        await until(async () => ((await mailsOf(stand, order, "order-dispatched")).length === 1 ? true : undefined), "its dispatched e-mail", 60_000);
        for (const who of [owner, stand.admin]) expect((await stand.change(who, "orders", order["id"], { address_line1: "1 Other St" })).status).toBeGreaterThanOrEqual(400);
      });

      it("comes back when a job is printed again, and is a second stop when it is ready again", async () => {
        const order = await ready("Bea");
        await hears(order, "the stop", staged(1));
        const [job] = await jobsOf(stand, order);
        await stand.set(owner, "orders", order["id"], { status: "placed" }, "ready");
        await stand.set(owner, "jobs", job!["id"], { stage: "finishing" }, "ready");
        expect((await stops(order)).map((s) => s["state"])).toEqual(["withdrawn"]);
        const back = await hears(order, "that it was taken back", staged(0));
        expect([back["delivery_state"], back["van_tells"] ?? null]).toEqual(["withdrawn", null]);
        await stand.set(press, "jobs", job!["id"], { stage: "ready" });
        await stand.set(press, "orders", order["id"], { status: "ready" });
        expect((await stops(order)).map((s) => s["state"])).toEqual(["withdrawn", "waiting"]);
        expect((await hears(order, "the second stop", staged(1)))["delivery_state"]).toBe("waiting");
      });

      it("lets nobody type what only Deliveries and Adminium say", async () => {
        const order = await buy("Cy");
        for (const who of [owner, press, counter])
          for (const values of [{ delivery_state: "delivered" }, { delivery_stage: 4 }, { van_receipt: 1 }, { delivery_note: "door" }, { by_van: 0 }, { van_left_at: iso(stand.now()) }, { driver_amount: "1.00" }, { driver_takes: "cash_card" }]) {
            expect((await stand.change(who, "orders", order["id"], values as Row)).status, JSON.stringify(values)).toBeGreaterThanOrEqual(400);
          }
      });

      it("is dispatched by itself when the driver sets off for its door, its jobs after it, and nobody is told twice", async () => {
        const order = await ready("Dora", {}, 2);
        const [stop] = await stops(order);
        await hears(order, "the stop", staged(1));
        const run = await van.letOut([stop!]);
        const onVan = await hears(order, "that it is on the van", staged(2));
        expect([onVan["status"], num(onVan["address_open"])]).toEqual(["ready", 1]);
        // Corrected while the van is out, before the driver sets off for it: at the counter, on the order's card.
        await desk.updateOrder(onVan as never, { address_line1: "2 Quay Street" });
        expect((await stops(order)).map((s) => [s["line1"], s["state"]])).toEqual([["2 Quay Street", "planned"]]);
        await stand.set(driver, "deliveries_stops", stop!["id"], { state: "on_way", on_way_said_at: iso(stand.now()) });
        const sent = await hears(order, "dispatched by itself", (row) => row["status"] === "dispatched");
        expect([num(sent["delivery_stage"]), num(sent["address_open"]), sent["dispatched_at"] !== null, sent["van_left_at"] !== null]).toEqual([3, 0, true, true]);
        // Too late for the address.
        expect((await stand.change(owner, "orders", order["id"], { address_line1: "3 Quay Street" })).status).toBeGreaterThanOrEqual(400);
        await van.handOver(stop!, { kind: "neighbour", to_name: "Kolbe" });
        const delivered = await hears(order, "delivered", staged(4));
        expect([delivered["delivery_state"], delivered["delivery_note"], num(delivered["delivery_how"]), delivered["delivered_at"] !== null, num(delivered["driver_brings"])]).toEqual(["delivered", "neighbour", 2, true, 0]);
        await van.home(run);
        await until(async () => ((await jobsOf(stand, order)).every((j) => j["stage"] === "dispatched") ? true : undefined), "its jobs dispatched after it", 400_000);
        expect((await stops(order)).length).toBe(1);
        expect(await mailsOf(stand, order, "order-dispatched")).toEqual([]);
      }, 600_000);

      it("learns that only some of it was handed over, and that it was not delivered, and decides nothing", async () => {
        await stand.nextHour();
        const [some, none] = [await ready("Fay", {}, 2), await ready("Gus")];
        const [one, two] = [(await stops(some))[0]!, (await stops(none))[0]!];
        const run = await van.letOut([one, two]);
        const [item] = (await stand.rows("deliveries_stop_items")).filter((i) => String(i["stop_id"]) === String(one["id"]));
        await stand.set(driver, "deliveries_stop_items", item!["id"], { short: 1 });
        await van.handOver(one, { kind: "door" });
        const first = await hears(some, "that only some of it came", (o) => o["status"] === "dispatched" && staged(4)(o));
        expect([first["delivery_state"], first["delivery_note"], num(first["delivery_how"])]).toEqual(["delivered", "1/2", 6]);
        const before = await get(none);
        await van.failed(two, "nobody_there");
        const row = await hears(none, "not delivered", (o) => o["status"] === "dispatched" && staged(5)(o));
        expect([row["delivery_state"], row["delivery_note"], num(row["delivery_how"]), num(row["address_open"])]).toEqual(["failed", "nobody_there", 5, 1]);
        for (const kept of ["paid", "due", "refunded", "total"]) expect(num(row[kept]), kept).toBe(num(before[kept]));
        // The office brings it again, to the address the customer corrects.
        await works.updateOrder(row as never, { address_line1: "9 Hill Road", postcode: "SL8 5PQ" });
        expect((await stops(none)).at(-1)).toMatchObject({ line1: "9 Hill Road", postcode: "SL8 5PQ" });
        await van.home(run);
      }, 300_000);

      // ── money at the door ──────────────────────────────────────────────────

      it("tells the driver what is open, takes off what was paid on the way, and books what they brought once", async () => {
        const { order, stop } = await atTheDoor("Ned");
        const due = num(order["due"]);
        expect([num(order["pays_driver"]), num(order["driver_due"]), due > 10]).toEqual([1, due, true]);
        await hears(order, "the stop", staged(1));
        await until(async () => ((await asked(order)) === due ? true : undefined), "the driver told the amount", 90_000);
        // Some of it is paid while the van waits.
        await pay(order, 4, `before-the-van-${engine}-0001`);
        await until(async () => ((await asked(order)) === num((due - 4).toFixed(2)) ? true : undefined), "the driver told the rest", 90_000);
        const run = await van.letOut([stop]);
        await van.handOver(stop, { kind: "door" });
        const row = await hears(order, "delivered, and its money to count", (o) => staged(4)(o) && num(o["driver_brings"]) === 1);
        expect(num(row["driver_amount"]).toFixed(2)).toBe((due - 4).toFixed(2));
        // Nothing is booked before somebody at the works counted it.
        expect(await payments(order)).toHaveLength(1);
        const brought = { amount: (due - 4).toFixed(2), way: "cash" as const, approvalCode: null, last4: null, paidOn: iso(stand.now()).slice(0, 10) };
        // The press has no part in it: its screens do not ask, and it cannot say that it was counted.
        expect((await stand.change(press, "orders", order["id"], { driver_counted_at: iso(stand.now()) })).status).toBe(403);
        expect([num((await get(order))["driver_brings"]), (await payments(order)).length]).toEqual([1, 1]);
        // The counter has only the works' own screens, and counts it there.
        const counted = await countDriver(desk, row as never, brought);
        // Pressed again from a screen that had not heard: one payment all the same.
        await countDriver(works, row as never, brought).catch(() => undefined);
        const paid = await payments(order);
        expect(paid.map((p) => [num(p["amount"]).toFixed(2), p["method"]])).toEqual([["4.00", "cash"], [(due - 4).toFixed(2), "cash"]]);
        expect(counted["driver_counted_at"]).not.toBeNull();
        const after = await get(order);
        expect([num(after["due"]), num(after["driver_brings"])]).toEqual([0, 0]);
        // What the driver knew stays as they knew it, and the stop with it.
        expect(num(after["driver_amount"]).toFixed(2)).toBe((due - 4).toFixed(2));
        await van.home(run);
      }, 600_000);

      it("leaves the rest open when not all of the money came, and books nothing when none did", async () => {
        const [short, nothing] = [await atTheDoor("Olga"), await atTheDoor("Pete")];
        const run = await van.letOut([short.stop, nothing.stop]);
        await van.handOver(short.stop, { kind: "door", short_paid: true });
        await van.handOver(nothing.stop, { kind: "neighbour", to_name: "Kolbe", short_paid: true });
        const first = await hears(short.order, "its money to count", (o) => num(o["driver_brings"]) === 1);
        const due = num(first["due"]);
        await countDriver(works, first as never, { amount: "5.00", way: "cash", approvalCode: null, last4: null, paidOn: iso(stand.now()).slice(0, 10) });
        const rest = await get(short.order);
        expect([num(rest["due"]).toFixed(2), num(rest["driver_brings"]), num(rest["pay_open"])]).toEqual([(due - 5).toFixed(2), 0, 1]);
        const second = await hears(nothing.order, "its money to count", (o) => num(o["driver_brings"]) === 1);
        await countDriver(desk, second as never, null);
        const open = await get(nothing.order);
        expect([num(open["due"]), num(open["driver_brings"]), await payments(nothing.order)]).toEqual([num(second["due"]), 0, []]);
        await van.home(run);
      }, 600_000);

      it("collects nothing for a delivery that failed, and from a customer who pays by the invoice, or paid online", async () => {
        await stand.nextHour();
        const refused = await atTheDoor("Quin");
        const invoiced = await ready("Tara Trading Ltd".replace(/ /g, "-"));
        const paid = await atTheDoor("Una");
        await until(async () => ((await asked(paid.order)) !== null ? true : undefined), "the driver told the amount", 90_000);
        await pay(paid.order, num(paid.order["due"]), `all-of-it-online-${engine}-01`);
        await until(async () => ((await asked(paid.order)) === null ? true : undefined), "the driver told there is nothing to collect", 90_000);
        expect(await asked(invoiced)).toBeNull();
        const run = await van.letOut([refused.stop, (await stops(invoiced))[0]!, paid.stop]);
        await van.failed(refused.stop, "refused");
        await van.handOver((await stops(invoiced))[0]!, { kind: "door" });
        await van.handOver(paid.stop, { kind: "door" });
        const row = await hears(refused.order, "refused", staged(5));
        expect([row["delivery_note"], num(row["driver_brings"]), num(row["due"]) > 0, await payments(refused.order)]).toEqual(["refused", 0, true, []]);
        for (const order of [invoiced, paid.order]) expect(num((await hears(order, "delivered", staged(4)))["driver_brings"])).toBe(0);
        await van.home(run);
      }, 600_000);

      it("shows its customer where the van is, and never the works' own words for it", async () => {
        const { order, door, token } = await placeOrder(stand, "Ivy", { van_area_id: areaId, pay_driver: true });
        await makeReady(stand, press, order);
        const [stop] = await stops(order);
        const run = await van.letOut([stop!]);
        await hears(order, "on the van", staged(2));
        const after = door.after();
        expect(await after.openShared(token!)).toBe("opened");
        const mine = async () => (await after.readShared())!.order;
        const seen = await mine();
        expect([num(seen["by_van"]), num(seen["delivery_stage"]), day(seen["van_day"]) !== null, num(seen["pays_driver"]), seen["driver_takes"]]).toEqual([1, 2, true, 1, "cash"]);
        for (const kept of ["delivery_note", "delivery_state", "van_receipt", "address_open", "van_left_at", "driver_amount", "driver_counted_at"]) expect(kept in seen, kept).toBe(false);
        // A reason the works wrote for itself: the customer reads that it was not delivered, not why.
        const own = await stand.create(planner, "deliveries_fail_reasons", { name: "Dog in the yard", again: true });
        await van.failed(stop!, String(own["name"]));
        expect((await hears(order, "not delivered", staged(5)))["delivery_note"]).toBe("Dog in the yard");
        const told = await mine();
        expect([num(told["delivery_stage"]), told["delivery_how"] ?? null, JSON.stringify(told).includes("Dog")]).toEqual([5, null, false]);
        await van.home(run);
      }, 300_000);

      it("handed over all the same after it went back to the floor, is the works' to mark, and no second stop", async () => {
        const order = await ready("Jan");
        const [stop] = await stops(order);
        const run = await van.letOut([stop!]);
        await hears(order, "on the van", staged(2));
        await stand.set(owner, "orders", order["id"], { status: "placed" }, "ready");
        await hears(order, "that it is stopped", staged(0));
        // Still on the floor, it cannot be dispatched.
        expect((await stand.change(owner, "orders", order["id"], { status: "dispatched" }, "placed")).status).toBeGreaterThanOrEqual(400);
        await van.handOver(stop!, { kind: "door" });
        const row = await hears(order, "handed over all the same", staged(4));
        expect([row["status"], num(row["in_person"])]).toEqual(["placed", 1]);
        await markHandedOver(works, await works.load(), row as never);
        expect((await get(order))["status"]).toBe("dispatched");
        expect(await jobsOf(stand, order)).toMatchObject([{ stage: "dispatched" }]);
        expect((await stops(order)).length).toBe(1);
        await van.home(run);
      }, 300_000);

      it("asks for a review the day after it was delivered, never after it only left", async () => {
        await stand.nextHour();
        const settings = (await stand.rows("settings"))[0]!;
        await stand.set(owner, "settings", settings["id"], { reviews_on: true });
        const order = await ready("Kay");
        const [stop] = await stops(order);
        const run = await van.letOut([stop!]);
        await stand.set(driver, "deliveries_stops", stop!["id"], { state: "on_way", on_way_said_at: iso(stand.now()) });
        await hears(order, "dispatched by itself", (row) => row["status"] === "dispatched");
        await new Promise((done) => setTimeout(done, 5_000));
        expect(await mailsOf(stand, order, "review-request")).toEqual([]);
        await van.handOver(stop!, { kind: "door" });
        const row = await hears(order, "delivered", staged(4));
        const mail = await until(async () => (await mailsOf(stand, order, "review-request"))[0], "the review request", 60_000);
        const tenOn = Date.parse(`${day(iso(Date.parse(String(row["delivered_at"])) + 3_600_000))!}T09:00:00Z`) + DAY;
        expect([Date.parse(String(mail["due"])), mail["status"]]).toEqual([tenOn, "queued"]);
        await van.home(run);
      }, 300_000);

      it("removes a customer from Deliveries too: by themselves, by staff, and while it is switched off", async () => {
        const toggle = async (enabled: boolean) => void ok(await stand.admin.patch(`/api/v1/add-ons/${DELIVERIES}`, { enabled, attachedTo: "printing" }));
        const TABLES = ["deliveries_stops", "deliveries_stop_items", "deliveries_handovers", "deliveries_tries"];
        /** Every word Deliveries still has of somebody, over the tables a stop writes to. */
        const kept = async (words: string[]): Promise<string[]> => {
          const all = JSON.stringify(await Promise.all(TABLES.map((table) => stand.rows(table))));
          return words.filter((word) => all.includes(word));
        };
        const erase = async (by: Caller, address: unknown) => void ok(await by.post("/api/v1/privacy/erase", { address, confirm: address }));
        type End = "waiting" | "planned" | "door" | "neighbour" | "failed";
        const cases: ["self" | "owner" | "admin" | "off", End, string][] = [
          ["self", "waiting", "Lea"], ["self", "planned", "Mara"], ["self", "neighbour", "Nils"], ["owner", "door", "Vera"], ["owner", "failed", "Piet"], ["admin", "neighbour", "Wim"], ["admin", "planned", "Rolf"], ["off", "door", "Svea"],
        ];
        for (const [at, [way, end, who]] of cases.entries()) {
          const said = `${way}, ${end}`;
          const street = `${String(11 + at)} Birch Way`;
          await stand.nextHour();
          const { order, door } = await placeOrder(stand, who, { van_area_id: areaId, address_line1: street });
          await makeReady(stand, press, order);
          const words = [String(order["name"]), String(order["email"]), street];
          await hears(order, "its stop", staged(1));
          const [stop] = await stops(order);
          if (end === "planned") {
            // On a round the office has not let out yet.
            const later = await stand.create(planner, "deliveries_runs", { day: iso(stand.now() + DAY).slice(0, 10), starts_at: iso(stand.now() + DAY), ends_at: iso(stand.now() + DAY + 3_600_000) });
            await stand.set(planner, "deliveries_stops", stop!["id"], { run_id: later["id"], position: 1, state: "planned" });
          } else if (end !== "waiting") {
            const run = await van.letOut([stop!]);
            if (end === "door") await van.handOver(stop!, { kind: "door", to_name: String(order["name"]) });
            if (end === "neighbour") {
              await van.handOver(stop!, { kind: "neighbour", to_name: `Nora Nextdoor${String(at)}x`, left_where: `Flat ${String(900 + at)}x` });
              words.push(`Nora Nextdoor${String(at)}x`, `Flat ${String(900 + at)}x`);
            }
            if (end === "failed") await van.failed(stop!, "nobody_there");
            await hears(order, end, (row) => staged(end === "failed" ? 5 : 4)(row) && row["status"] === "dispatched");
            await van.home(run);
          }
          const [before, stood] = [await get(order), (await stops(order))[0]!];
          expect(await kept(words), said).toEqual(words);
          if (way === "off") await toggle(false);
          try {
            if (way === "self") {
              const email = String(order["email"]);
              await door.after().requestCode(email, "en-US");
              const code = await until(async () => (await sinkMail(stand.server.sink)).filter((m) => m.to.includes(email)).map((m) => /\b(\d{6})\b/.exec(m.text)?.[1]).filter((found) => found !== undefined).at(-1), "the code to sign in with", 60_000);
              expect(await door.after().verifyCode(email, code)).toEqual({ ok: true });
              await door.client.forgetMe();
            } else await erase(way === "owner" ? owner : stand.admin, order["email"]);
          } finally {
            if (way === "off") await toggle(true);
          }
          await until(async () => ((await kept(words)).length === 0 ? true : undefined), `${said}: nothing of them left in Deliveries`, 30_000);
          // That there was a stop, its number and how it ended stay, and the order as the law has it kept.
          const [stop2] = await stops(order);
          expect([stop2!["id"], stop2!["state"], stop2!["reference"], stop2!["run_id"] ?? null], said).toEqual([stood["id"], stood["state"], order["number"], stood["run_id"] ?? null]);
          const after = await get(order);
          for (const column of ["number", "status", "total", "name", "address_line1", "delivery_stage"]) expect(after[column], `${said}: ${column}`).toEqual(before[column]);
          // The order's card knows it, as the owner reads it: its stop names nobody.
          const data = await works.load();
          const read = data.orders.find((o) => String(o.id) === String(order["id"]))!;
          expect([stopNamesNobody(data, read), removedStillInVan(data, read)], said).toEqual([true, false]);
        }

        // Ready only after the removal: a new stop, with the address the order keeps. The owner is reminded once it is over.
        await stand.nextHour();
        const { order: late } = await placeOrder(stand, "Tove", { van_area_id: areaId, address_line1: "31 Birch Way" });
        await erase(owner, late["email"]);
        // MySQL keeps whole seconds.
        await new Promise((resolve) => setTimeout(resolve, 2_100));
        await makeReady(stand, press, late);
        await hears(late, "its stop", staged(1));
        const [named] = await stops(late);
        expect(named!["line1"]).toBe("31 Birch Way");
        const reminded = async () => {
          const data = await works.load();
          const read = data.orders.find((o) => String(o.id) === String(late["id"]))!;
          return [stopNamesNobody(data, read), removedStillInVan(data, read)];
        };
        expect(await reminded()).toEqual([false, false]);
        const last = await van.letOut([named!]);
        await van.handOver(named!, { kind: "door", to_name: String(late["name"]) });
        await hears(late, "delivered", staged(4));
        await van.home(last);
        expect(await reminded()).toEqual([false, true]);
      }, 900_000);

      it("makes every order ready while Deliveries is switched off, and catches up when it is back", async () => {
        const toggle = async (enabled: boolean) => void ok(await stand.admin.patch(`/api/v1/add-ons/${DELIVERIES}`, { enabled, attachedTo: "printing" }));
        const [mine, post] = [await buy("Moe", { pay_driver: true }), (await placeOrder(stand, "Nan")).order];
        const stands = await ready("Ola");
        await hears(stands, "its stop", staged(1));
        await toggle(false);
        try {
          await makeReady(stand, press, post);
          await makeReady(stand, press, mine);
          expect(await stops(mine)).toEqual([]);
          expect((await get(mine))["delivery_stage"] ?? null).toBeNull();
          // An address is put right where Deliveries has nothing of the order; a stop would leave the driver at the old door.
          await desk.updateOrder((await get(mine)) as never, { address_line1: "9 Elm St" });
          const held = await stand.change(owner, "orders", stands["id"], { address_line1: "9 Elm St" });
          expect([held.status, held.body]).toMatchObject([409, { error: { details: { reason: "add-on-holds", name: "Deliveries" } } }]);
          expect((await get(stands))["address_line1"]).toBe("12 Quay Street");
        } finally {
          await toggle(true);
        }
        ok(await stand.admin.post(`/api/v1/ledgers/${DELIVERIES}/stops/catch-up`, { connectionId: stand.connectionId }));
        await hears(mine, "the stop that was missed", staged(1));
        expect((await stops(mine)).map((s) => s["line1"])).toEqual(["9 Elm St"]);
        expect(await stops(post)).toEqual([]);
      }, 300_000);

      it("holds the van back while a proof waits, however long, and tells nobody a day it cannot keep", async () => {
        const order = await buy("Zoe", {}, 2);
        const [first] = await jobsOf(stand, order);
        await approve(stand, first!);
        expect([day((await get(order))["van_day"]), await stops(order)]).toEqual([null, []]);
      });
    });
  });
});
