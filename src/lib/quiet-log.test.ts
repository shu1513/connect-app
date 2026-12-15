import { describe, expect, it } from "vitest";
import { isDatabaseError, keepValuesOutOfLog, withoutValues } from "./quiet-log";

const NOTE = "I want to talk about my divorce";

/** As the driver answers: Postgres's refusal, with the value in its text and in its detail. */
function refusal(): Error {
  return Object.assign(new Error(`invalid input syntax for type uuid: "${NOTE}"`), {
    name: "PostgresError",
    severity: "ERROR",
    code: "23505",
    detail: `Key (note)=(${NOTE}) already exists.`,
    table_name: "bookings",
    constraint_name: "bookings_request_key_unique",
  });
}

/** As Drizzle wraps it: the query and every value in the text. */
function failedQuery(): Error {
  const query = 'insert into "bookings" ("note", "last4") values ($1, $2)';
  return Object.assign(new Error(`Failed query: ${query}\nparams: ${NOTE},4242`), { query, params: [NOTE, "4242"], cause: refusal() });
}

describe("an error from the database on its way to the log", () => {
  it("is written without the query, its values, or the database's own text", () => {
    const line = String(withoutValues(failedQuery()));
    expect(line).not.toContain(NOTE);
    expect(line).not.toContain("4242");
    expect(line).not.toContain("insert into");
    expect(line.startsWith("Database error: code 23505")).toBe(true);
    expect(line).toContain("table bookings");
    expect(line).toContain("rule bookings_request_key_unique");
    expect(line).toContain("left out of the log");
  });

  it("still says where in the code it happened", () => {
    expect(String(withoutValues(failedQuery()))).toMatch(/\n\s+at /);
  });

  it("is found by what the driver's error carries, whatever its name is (the built website shortens it)", () => {
    const short = Object.assign(refusal(), { name: "r" });
    expect(isDatabaseError(short)).toBe(true);
    expect(String(withoutValues(short))).not.toContain(NOTE);
  });

  it("is found when it is the cause of another error, and when the driver's error comes alone", () => {
    const outer = new Error("could not save the request", { cause: failedQuery() });
    expect(isDatabaseError(outer)).toBe(true);
    expect(String(withoutValues(outer))).not.toContain(NOTE);
    expect(String(withoutValues(refusal()))).not.toContain(NOTE);
  });

  it("leaves out a name that is not a plain word", () => {
    const odd = Object.assign(refusal(), { constraint_name: `x" ${NOTE}` });
    expect(String(withoutValues(odd))).not.toContain(NOTE);
  });

  it("does not loop on an error that is its own cause", () => {
    const loop = failedQuery() as Error & { cause?: unknown };
    loop.cause = loop;
    expect(String(withoutValues(loop))).not.toContain(NOTE);
  });
});

describe("everything else on its way to the log", () => {
  it("is the very same value: another error, a sentence, a number", () => {
    const plain = new TypeError("cannot read the length of nothing");
    expect(withoutValues(plain)).toBe(plain);
    expect(isDatabaseError(plain)).toBe(false);
    expect(withoutValues("[bookings] request failed")).toBe("[bookings] request failed");
    expect(withoutValues(7)).toBe(7);
    expect(withoutValues(null)).toBe(null);
  });
});

describe("the wrapped log", () => {
  function fakeLog() {
    const lines: unknown[][] = [];
    const log = { error: (...parts: unknown[]) => lines.push(parts), warn: (...parts: unknown[]) => lines.push(parts), log: (...parts: unknown[]) => lines.push(parts) };
    return { log, lines };
  }

  it("writes a database error safely on every level, and other parts as they are", () => {
    const { log, lines } = fakeLog();
    keepValuesOutOfLog(log);
    log.error("[bookings] request failed", failedQuery());
    log.warn(failedQuery());
    log.log("fine", 3);
    expect(lines).toHaveLength(3);
    expect(lines[0][0]).toBe("[bookings] request failed");
    expect(JSON.stringify(lines)).not.toContain(NOTE);
    expect(lines[2]).toEqual(["fine", 3]);
  });

  it("is wrapped once, however often it is asked", () => {
    const { log, lines } = fakeLog();
    keepValuesOutOfLog(log);
    const once = log.error;
    keepValuesOutOfLog(log);
    expect(log.error).toBe(once);
    log.error("one line");
    expect(lines).toHaveLength(1);
  });
});
