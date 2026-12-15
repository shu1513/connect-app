/**
 * Keeps what people typed, and their card details, out of the log.
 *
 * A query that fails at the database comes back as an error whose text quotes the whole query and every
 * value in it: the note of a request, an email address, a card's last four digits. Many places log the
 * error they caught as it is. So, once at start-up (`src/instrumentation.ts` for the website, the top of
 * `worker/closer.ts` for the helper), the log's own functions are wrapped: an error that came from the
 * database, alone or as the cause of another, is written as its name, the database's code, the table and
 * the rule that refused, and where in the code it happened. Nothing a person typed. Every other error
 * is written whole, as before.
 *
 * This file imports nothing, so it can be loaded before anything else.
 */

type Loose = Record<string, unknown>;

const LEFT_OUT = "(the query and its values are left out of the log)";

function chainOf(error: unknown): Loose[] {
  const chain: Loose[] = [];
  let one: unknown = error;
  // A cause can name itself: never more than a handful of steps.
  while (one !== null && typeof one === "object" && chain.length < 6 && !chain.includes(one as Loose)) {
    chain.push(one as Loose);
    one = (one as Loose).cause;
  }
  return chain;
}

/** An error made by the database's driver, or by the layer that writes our queries for it. */
function fromDatabase(one: Loose): boolean {
  // Drizzle's "Failed query": it carries the query and its values.
  if ("query" in one && "params" in one) return true;
  // The driver's own: Postgres's answer, with its five-character code. (Told by what it carries, not only by its
  // name: in the built website that name is shortened to a letter.)
  return one.name === "PostgresError" || (typeof one.severity === "string" && typeof one.code === "string");
}

/** Whether this error, or one it was caused by, came from the database. */
export function isDatabaseError(error: unknown): boolean {
  return chainOf(error).some(fromDatabase);
}

function word(value: unknown): string | null {
  // Names of our own tables and rules, and Postgres's codes: letters, digits and underscores, nothing typed by a person.
  return typeof value === "string" && /^[A-Za-z0-9_]{1,80}$/.test(value) ? value : null;
}

/**
 * One value on its way to the log. An error from the database becomes a line without its text; anything
 * else comes back untouched (the very same value).
 */
export function withoutValues(value: unknown): unknown {
  if (!(value instanceof Error) || !isDatabaseError(value)) return value;
  const chain = chainOf(value);
  const answer = chain.find((one) => word(one.code) !== null && fromDatabase(one));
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
  // Where it happened: only the lines of the trace that name a place in the code. Its first lines repeat the error's text.
  const places = String(value.stack ?? "")
    .split("\n")
    .filter((line) => /^\s+at /.test(line))
    .slice(0, 12);
  // Not the errors' own names: in the built website the driver's is shortened to a letter.
  return [`Database error${facts.length > 0 ? `: ${facts.join(", ")}` : ""} ${LEFT_OUT}`, ...places].join("\n");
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
        safe = parts.map(withoutValues);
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
