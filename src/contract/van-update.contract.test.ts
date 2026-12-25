/**
 * THE UPDATE CONTRACT: 0.2.17 WITH ORDERS ON THE FLOOR, UPDATED IN PLACE, FIRST WITHOUT THE VAN AND THEN WITH IT.
 *
 * On SQLite, Postgres and MySQL, the released package of 0.2.17 (`CONTRACT_FROM_0217`: the bytes from
 * downloads.adminium.dev) with its add-ons and its sample, and an order at each step before the update: placed, on the
 * press, ready, dispatched, and one to collect.
 *
 *   - THIS build, as an operator updates it, no Deliveries on the server: every order keeps what it said, and goes on as
 *     it did — made ready, back to the floor, dispatched with one e-mail, collected; the shop offers no van;
 *   - Deliveries installed and connected afterwards: nothing from before becomes a stop, and an order placed before goes
 *     out as it was bought; the works says where its van goes, and the next one goes with it.
 *
 * It runs with `CONTRACT=1` where a built Adminium, the add-ons and that package are, and says why it skipped
 * otherwise. Its ports start at `CONTRACT_PORT_BASE` (5650), three an engine.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DELIVERIES } from "../manifest/van.ts";
import type { Row } from "../shop/port.ts";
import { addOnBundle, appBundle, earlierBundle, earlierMissing, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "../testing/contract-harness.ts";
import { finish, jobsOf, mailsOf, makeReady, num, placeOrder, standUp, stopsOf, type Stand } from "../testing/van-stand.ts";
import { MANIFEST_TEXT } from "./release.ts";

const base = missing() ?? ["customiser", "forms"].map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (base !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the van's update contract must run here, and cannot: ${base}`);
const why = base ?? earlierMissing("CONTRACT_FROM_0217");
/** The first half needs no Deliveries; the second waits for an add-ons checkout that has it. */
const noVan = missingAddOn(DELIVERIES);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5650);
/** This checkout under a version later than 0.2.17, whatever it says today. */
const THIS = JSON.stringify({ ...(JSON.parse(MANIFEST_TEXT) as Record<string, unknown>), version: "0.2.99" });

describe.skipIf(why !== null)(`0.2.17 updated to the works' own van${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      const before = new Map<string, Row>();
      const jobsBefore = new Map<string, Row[]>();

      const get = (order: Row) => stand.row("orders", order["id"]);
      const buy = async (who: string, more: Row = {}, jobs = 1) => (await placeOrder(stand, who, more, jobs)).order;
      const collect = { delivery_method: "collect", address_line1: undefined, town: undefined, postcode: undefined };
      const leaves = async (order: Row, to: "dispatched" | "collected"): Promise<Row> => {
        for (const job of await jobsOf(stand, order)) await stand.set(stand.admin, "jobs", job["id"], { stage: to });
        return stand.set(stand.admin, "orders", order["id"], { status: to });
      };
      const told = async (order: Row) => (await mailsOf(stand, order, "order-dispatched")).length;
      const toldOnce = (order: Row) => until(async () => ((await told(order)) === 1 ? true : undefined), "its dispatched e-mail", 90_000);

      beforeAll(async () => {
        const earlier = earlierBundle(process.env["CONTRACT_FROM_0217"]!);
        expect(earlier.version).toBe("0.2.17");
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "van_update", earlier, ["customiser", "forms"]);
        const press = await buy("Bea", {}, 2);
        await finish(stand, stand.admin, (await jobsOf(stand, press))[0]!);
        const orders = {
          placed: await buy("Ada"),
          press,
          ready: await makeReady(stand, stand.admin, await buy("Cy")),
          back: await makeReady(stand, stand.admin, await buy("Dora")),
          counter: await makeReady(stand, stand.admin, await buy("Hal", collect)),
          gone: await leaves(await makeReady(stand, stand.admin, await buy("Eli")), "dispatched"),
        };
        await toldOnce(orders.gone);
        for (const [name, order] of Object.entries(orders)) {
          before.set(name, await get(order));
          jobsBefore.set(name, await jobsOf(stand, order));
        }

        const app = appBundle({ manifest: THIS });
        const staged = await stand.admin.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 800)).toContain(staged.status);
        const plan = ok(await stand.admin.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>(`/api/v1/apps/plan?connectionId=${encodeURIComponent(stand.connectionId)}`, { key: app.key, version: app.version, connectionId: stand.connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const reply = await stand.admin.post<{ to: string; app: { rules?: { skipped: unknown[] } } }>(`/api/v1/apps/printing/update?connectionId=${encodeURIComponent(stand.connectionId)}`, { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleGrants: true, roleTables: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect(JSON.stringify(reply.body.app.rules?.skipped ?? [])).toBe("[]");
        expect(reply.body.to).toBe(app.version);
        // Ten orders an hour from one address.
        await stand.nextHour();
      }, 900_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("keeps every order and its jobs as they were, and works the new figures out for them", async () => {
        for (const [name, was] of before) {
          const now = await get(was);
          expect(Object.fromEntries(Object.keys(was).map((key) => [key, now[key]])), name).toEqual(was);
          expect([num(now["by_van"]), now["van_receipt"] ?? null, now["delivery_stage"] ?? null, now["van_tells"] ?? null, now["van_order"] ?? null, now["pays_driver"] ?? null], name).toEqual([0, null, null, null, null, null]);
          expect([num(now["address_open"]), num(now["in_person"]), num(now["driver_brings"])], name).toEqual([name === "gone" ? 0 : 1, 0, 0]);
          const jobs = await jobsOf(stand, was);
          jobsBefore.get(name)!.forEach((job, i) => expect(Object.fromEntries(Object.keys(job).map((key) => [key, jobs[i]![key]])), `${name}, job ${String(i)}`).toEqual(job));
        }
        expect(await stand.rows("van_areas")).toEqual([]);
        expect((await stand.rows("settings"))[0]!["driver_takes"]).toBe("none");
        expect((await stand.shop()).catalogue.van).toEqual([]);
      });

      it("goes on with them as before: made, back to the floor, collected, dispatched once and told once", async () => {
        expect((await makeReady(stand, stand.admin, before.get("placed")!))["status"]).toBe("ready");
        const back = ok(await stand.change(stand.admin, "orders", before.get("back")!["id"], { status: "placed" }, "ready"));
        expect((back as { data: Row }).data["status"]).toBe("placed");
        expect((await leaves(before.get("counter")!, "collected"))["status"]).toBe("collected");
        const gone = await leaves(before.get("ready")!, "dispatched");
        await toldOnce(gone);
        expect(await told(before.get("gone")!)).toBe(1);
        // And one bought after the update.
        await toldOnce(await leaves(await makeReady(stand, stand.admin, await buy("Fay")), "dispatched"));
      }, 300_000);

      it.skipIf(noVan !== null)("Deliveries comes later: nothing from before is a stop, and only what is bought from then on goes with the van", async () => {
        const addOn = addOnBundle(DELIVERIES);
        const staged = await stand.admin.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(addOn.integrity)}`, addOn.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 600)).toContain(staged.status);
        const installed = await stand.admin.post("/api/v1/add-ons", { key: addOn.key, version: addOn.version, attachTo: ["printing"], connectionId: stand.connectionId });
        expect([200, 201], JSON.stringify(installed.body).slice(0, 1500)).toContain(installed.status);
        expect(await stand.rows("deliveries_stops")).toEqual([]);

        const area = await stand.create(stand.admin, "van_areas", { name: "Our own van", postcodes: "SL7", price: "6.00", position: 1 });
        // The two still on the floor are finished now: they go out as they were bought.
        const [, second] = await jobsOf(stand, before.get("press")!);
        await finish(stand, stand.admin, second!);
        const pressed = await stand.set(stand.admin, "orders", before.get("press")!["id"], { status: "ready" });
        const again = await stand.set(stand.admin, "orders", before.get("back")!["id"], { status: "ready" });
        expect([pressed, again].map((order) => [order["status"], num(order["by_van"])])).toEqual([["ready", 0], ["ready", 0]]);
        expect(await stand.rows("deliveries_stops")).toEqual([]);

        const next = await makeReady(stand, stand.admin, await buy("Gus", { van_area_id: area["id"] }));
        expect([num(next["by_van"]), num(next["delivery"])]).toEqual([1, 6]);
        expect((await stopsOf(stand, next)).map((s) => [s["reference"], s["line1"]])).toEqual([[next["number"], "12 Quay Street"]]);
        expect(await stand.rows("deliveries_stops")).toHaveLength(1);
      }, 300_000);
    });
  });
});
