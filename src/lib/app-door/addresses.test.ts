import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_OPERATIONS, operationName } from "./addresses";

/**
 * The list of everything the phone app can ask (addresses.ts), held against the folder the
 * addresses live in (plans/45-phone-apps/20-the-whole-journey.md). It runs on GitHub with the
 * other unit tests: an address added to the folder without a line in the list fails here, and so
 * the sweep (scripts/app-sweep-check.ts) cannot be left behind.
 */
const ROOT = process.cwd();
const FOLDER = join(ROOT, "src", "app", "api", "app");

/** Every route file under the folder. */
function routeFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? routeFiles(join(folder, entry.name)) : entry.name === "route.ts" ? [join(folder, entry.name)] : []));
}
/** Every operation the folder really answers: each route file, with each way it can be asked. */
function operationsInFolder(): string[] {
  return routeFiles(FOLDER).flatMap((file) => {
    const path = relative(FOLDER, file).split(sep).slice(0, -1).join("/");
    const methods = [...readFileSync(file, "utf8").matchAll(/^export (?:async )?function (GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/gm)].map((found) => found[1]);
    return methods.map((method) => `${method} ${path}`);
  });
}

describe("the list of what the phone app can ask", () => {
  const listed = APP_OPERATIONS.map(operationName);

  it("names every operation the folder answers, and none that it does not", () => {
    const there = operationsInFolder();
    // The folder must have been found: an empty folder would agree with an empty list.
    expect(there.length).toBeGreaterThan(50);
    expect(there.filter((one) => !listed.includes(one))).toEqual([]);
    expect(listed.filter((one) => !there.includes(one))).toEqual([]);
  });

  it("names each operation once", () => {
    expect(listed.filter((one, at) => listed.indexOf(one) !== at)).toEqual([]);
  });

  it("gives every read a reader of the app's that exists, or says it is a picture", () => {
    const missing = APP_OPERATIONS.filter((operation) => operation.does === "read").filter((operation) => {
      if (operation.reader === "picture") return false;
      const [file, name] = (operation.reader ?? "").split(":");
      const source = join(ROOT, "mobile", "src", "lib", `${file}.ts`);
      return !file || !name || !existsSync(source) || !new RegExp(`^export function ${name}\\(`, "m").test(readFileSync(source, "utf8"));
    });
    expect(missing.map(operationName)).toEqual([]);
  });

  it("gives every change a check script that exists, and no reader", () => {
    const wrong = APP_OPERATIONS.filter((operation) => operation.does === "change").filter((operation) => operation.reader !== undefined || !operation.playedBy || !existsSync(join(ROOT, "scripts", `${operation.playedBy}.ts`)));
    expect(wrong.map(operationName)).toEqual([]);
  });

  it("asks nothing that changes something with a GET", () => {
    expect(APP_OPERATIONS.filter((operation) => operation.does === "change" && operation.method === "GET").map(operationName)).toEqual([]);
  });
});
