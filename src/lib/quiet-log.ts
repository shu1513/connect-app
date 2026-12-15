/**
 * Keeps what people typed, and their card details, out of the log.
 *
 * A query that fails at the database comes back as an error whose text quotes the whole query and every
 * value in it: the note of a request, an email address, a card's last four digits. Many places log the
 * error they caught as it is, and some put its text into a sentence first. So, once at start-up
 * (`src/instrumentation.ts` for the website, the top of `worker/closer.ts` for the helper), the log's own
 * functions are wrapped: an error that came from the database, alone or as the cause of another, is
 * written as "Database error", the database's code, the table and the rule that refused, and where in
 * the code it happened. A sentence that carries such an error's text is cut where that text begins.
 * Nothing a person typed. Everything else is written whole, as before.
 *
 * This file imports nothing, so it can be loaded before anything else.
 */

type Loose = Record<string, unknown>;

const LEFT_OUT = "(the query and its values are left out of the log)";
/** How the text of every failed query begins (Drizzle's own words; a test holds them to the installed version). */
export const FAILED_QUERY = "Failed query:";

/** The error, what caused it, and what an error of several is made of: every one once, and never without end. */
function chainOf(error: unknown): Loose[] {
  const chain: Loose[] = [];
  const waiting: unknown[] = [error];
  while (waiting.length > 0 && chain.length < 50) {
    const one = waiting.shift();
    if (one === null || typeof one !== "object" || chain.includes(one as Loose)) continue;
    chain.push(one as Loose);
    waiting.push((one as Loose).cause);
    if (Array.isArray((one as Loose).errors)) waiting.push(...((one as Loose).errors as unknown[]));
  }
  return chain;
}

/** An error made by the database's driver, or by the layer that writes our queries for it. */
function fromDatabase(one: Loose): boolean {
  // The query and its values travel with it: Drizzle's "Failed query" (`params`), and whatever the driver itself
  // gives up on, a timeout too (`parameters`).
  if (typeof one.query === "string" && (Array.isArray(one.params) || Array.isArray(one.parameters))) return true;
  // Postgres's own answer, with its five-character code. (Told by what it carries, not only by its name: in the
  // built website that name is shortened to a letter.)
  return one.name === "PostgresError" || (typeof one.severity === "string" && typeof one.code === "string");
}

/** Whether this error, or one it was caused by or is made of, came from the database. */
export function isDatabaseError(error: unknown): boolean {
  return chainOf(error).some(fromDatabase);
}

function word(value: unknown): string | null {
  // Names of our own tables and rules, and Postgres's codes: letters, digits and underscores, nothing typed by a person.
  return typeof value === "string" && /^[A-Za-z0-9_]{1,80}$/.test(value) ? value : null;
}

/** The line a database error becomes. */
function safeLine(error: Error): string {
  const answer = chainOf(error).find((one) => word(one.code) !== null && fromDatabase(one));
  const facts = answer
    ? [
        ["code", answer.code],
        ["table", answer.table_name],
        ["column", answer.column_name],
        ["rule", answer.constraint_name],
      ]
        .map(([label, fact]) => (word(fact) ? `${label} ${word(fact)}` : null))
        .filter(Boolean)
    : [];
  // Where it happened: the trace, without the error's own text that it begins with. That text can be many lines
  // long and is cut off whole first; a line counts only if it is shaped like a place in the code.
  const trace = String(error.stack ?? "");
  const text = String(error.message ?? "");
  const cut = text !== "" ? trace.indexOf(text) : -1;
  const places = (cut >= 0 ? trace.slice(cut + text.length) : trace)
    .split("\n")
    .filter((line) => /^\s+at .*(:\d+:\d+\)?|\(native\)|<anonymous>\)?)$/.test(line))
    .slice(0, 12);
  // Not the errors' own names: in the built website the driver's is shortened to a letter.
  return [`Database error${facts.length > 0 ? `: ${facts.join(", ")}` : ""} ${LEFT_OUT}`, ...places].join("\n");
}

/**
 * One value on its way to the log. An error from the database becomes a line without its text; a sentence
 * that carries such an error's text is cut where that text begins; a list or a plain record is looked
 * through. Anything else comes back untouched (the very same value).
 */
export function withoutValues(value: unknown, depth = 0): unknown {
  if (typeof value === "string") {
    const at = value.indexOf(FAILED_QUERY);
    return at < 0 ? value : `${value.slice(0, at)}Database error ${LEFT_OUT}`;
  }
  if (value === null || typeof value !== "object") return value;
  if (value instanceof Error) return isDatabaseError(value) ? safeLine(value) : value;
  if (depth >= 3) return value;
  if (Array.isArray(value)) {
    const safe = value.map((one) => withoutValues(one, depth + 1));
    return safe.some((one, i) => one !== value[i]) ? safe : value;
  }
  const kind = Object.getPrototypeOf(value);
  if (kind !== Object.prototype && kind !== null) return value;
  const entries = Object.entries(value).map(([key, one]) => [key, withoutValues(one, depth + 1)] as const);
  return entries.some(([key, one]) => one !== (value as Loose)[key]) ? Object.fromEntries(entries) : value;
}

const WRAPPED = Symbol.for("connect.quiet-log");

/** Wraps the log's functions, once. Safe to call again. */
export function keepValuesOutOfLog(log: Pick<Console, "error" | "warn" | "log"> = console): void {
  for (const level of ["error", "warn", "log"] as const) {
    const plain = log[level] as ((...parts: unknown[]) => void) & { [WRAPPED]?: true };
    if (plain[WRAPPED]) continue;
    const quiet = (...parts: unknown[]) => {
      let safe: unknown[];
      try {
        safe = parts.map((part) => withoutValues(part));
      } catch {
        // Never the parts as they came: one of them may be what this file is here to keep out.
        safe = ["[log] a line could not be made safe for the log, and was left out"];
      }
      plain.apply(log, safe);
    };
    (quiet as typeof plain)[WRAPPED] = true;
    log[level] = quiet;
  }
}
