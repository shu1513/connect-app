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

/** The ways an address can be asked. */
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];
/** Settings a route file may export beside its ways of being asked. Nothing else is expected there. */
const SETTINGS = ["dynamic", "dynamicParams", "revalidate", "fetchCache", "runtime", "preferredRegion", "maxDuration", "generateStaticParams"];

/** Every file under the folder, with its path. */
function filesIn(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? filesIn(join(folder, entry.name)) : [join(folder, entry.name)]));
}
/** A route file, whatever kind of file it is written as: route.ts, route.js, route.tsx and so on. */
const isRouteFile = (file: string) => /^route\.[cm]?[jt]sx?$/.test(file.split(sep).at(-1) ?? "");
/**
 * What one route file exports, read from its text: the ways it can be asked, and anything exported
 * in a form this test cannot read for certain. Two forms are read: `export function GET` (with or
 * without `async`) and `export const GET`. Every other `export` (a list in braces, a star, a
 * default, a name that is neither a way of asking nor a known setting) is "unread", and fails the
 * test below: a way of asking must never be missed in silence.
 */
function exportsOf(text: string): { methods: string[]; unread: string[] } {
  const methods: string[] = [];
  const unread: string[] = [];
  for (const found of text.matchAll(/^[ \t]*export\b[^\n]*/gm)) {
    const line = found[0].trim();
    const name = line.match(/^export\s+(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/)?.[1] ?? line.match(/^export\s+(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*[=:]/)?.[1];
    if (name && METHODS.includes(name)) methods.push(name);
    else if (!name || !SETTINGS.includes(name)) unread.push(line.slice(0, 80));
  }
  return { methods, unread };
}
/** Every operation the folder really answers, and every export in it that could not be read. */
function folderAsItIs(): { operations: string[]; unread: string[] } {
  const operations: string[] = [];
  const unread: string[] = [];
  for (const file of filesIn(FOLDER).filter(isRouteFile)) {
    const path = relative(FOLDER, file).split(sep).slice(0, -1).join("/");
    const found = exportsOf(readFileSync(file, "utf8"));
    operations.push(...found.methods.map((method) => `${method} ${path}`));
    unread.push(...found.unread.map((line) => `${path}: ${line}`));
  }
  return { operations, unread };
}

describe("the list of what the phone app can ask", () => {
  const listed = APP_OPERATIONS.map(operationName);

  it("reads every export of every route file: none is in a form it cannot read", () => {
    expect(folderAsItIs().unread).toEqual([]);
  });

  it("reads the forms a route can be written in, and says so when it cannot", () => {
    expect(exportsOf("export async function GET() {}\nexport function POST() {}").methods).toEqual(["GET", "POST"]);
    expect(exportsOf("export const GET = async () => new Response();\nexport const dynamic = \"force-dynamic\";")).toEqual({ methods: ["GET"], unread: [] });
    // Forms that could hide a way of asking: each is reported, never passed over.
    expect(exportsOf("const GET = handler;\nexport { GET };").unread).toHaveLength(1);
    expect(exportsOf("export { POST } from \"./other\";").unread).toHaveLength(1);
    expect(exportsOf("export * from \"./other\";").unread).toHaveLength(1);
    expect(exportsOf("export default function handler() {}").unread).toHaveLength(1);
    expect(exportsOf("export const helper = 1;").unread).toHaveLength(1);
  });

  it("names every operation the folder answers, and none that it does not", () => {
    const there = folderAsItIs().operations;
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
