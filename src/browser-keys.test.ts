// @vitest-environment jsdom
/**
 * TWO SHOPS ON ONE HOST NEVER SHARE A BASKET, A LANGUAGE OR A THEME.
 *
 * Served for one install at `/apps/printing/<name>/customer/`, every name the
 * shop keeps in the browser carries `@<name>`; on the bare mount, a domain of
 * its own and the demo, the names stay as they always were. A scan holds
 * every module to the one list in `browser-keys.ts`.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { browserKey, instanceOf, KEYS } from "./browser-keys.ts";

const MOUNT = "/apps/printing/customer/";
const at = (path: string) => window.history.replaceState(null, "", path);

afterEach(() => at("/"));

describe("which install a page is for", () => {
  it("names the install on a shared host, and nothing on the bare mount, a domain, the demo or the works' side", () => {
    expect(instanceOf("/apps/printing/marlow/customer/", MOUNT)).toBe("marlow");
    expect(instanceOf("/apps/printing/marlow/customer/product/business-cards", MOUNT)).toBe("marlow");
    expect(instanceOf("/apps/printing/marlow/customer", MOUNT)).toBe("marlow");
    expect(instanceOf("/apps/printing/customer/", MOUNT)).toBeNull();
    expect(instanceOf("/apps/printing/customer/basket", MOUNT)).toBeNull();
    expect(instanceOf("/", "/")).toBeNull();
    expect(instanceOf("/demo/print-shop/app/", "/demo/print-shop/app/")).toBeNull();
    expect(instanceOf("/apps/printing/marlow/staff/", "/apps/printing/staff/")).toBeNull();
  });

  it("keeps two installs' names apart, and the bare mount's as they were", () => {
    at("/apps/printing/marlow/customer/");
    const a = browserKey(KEYS.basket);
    at("/apps/printing/quayside/customer/");
    const b = browserKey(KEYS.basket);
    at("/apps/printing/customer/");
    expect(a).toBe("printing.shop.basket@marlow");
    expect(b).toBe("printing.shop.basket@quayside");
    expect(browserKey(KEYS.basket)).toBe("printing.shop.basket");
    expect(browserKey(KEYS.theme)).toBe("print-shop-theme");
  });
});

describe("the shop's own code", () => {
  const SRC = join(__dirname);
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return name === "testing" || name === "demo" || name === "studio" ? [] : files(path);
      return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
    });

  it("names a browser key only through browser-keys.ts", () => {
    const literal = new RegExp(Object.values(KEYS).map((k) => k.replace(/\./g, "\\.")).join("|"));
    const stray = files(SRC)
      .filter((f) => !f.endsWith("browser-keys.ts"))
      .filter((f) => literal.test(readFileSync(f, "utf8")))
      .map((f) => relative(SRC, f));
    expect(stray).toEqual([]);
  });
});
