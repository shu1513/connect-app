/**
 * What "Connect Google Calendar" and "Connect Outlook" share when they talk to the outside service
 * (plans/145-calls-in-your-own-calendar, parts 3 and 4): one plain web request with a time limit, what a request
 * about one entry came to, the stand-in a check script uses, the site's own address, and the switch.
 *
 * No key is ever logged, and nothing the outside service wrote is logged either.
 */

/** How long one request may take, waiting for the answer and reading it: a slow service never holds anything up for longer. */
const TIME_LIMIT_MS = 8_000;

export type Answer = { status: number; body: Record<string, unknown> };

/** One request and its answer, or null when there was none. Never throws, follows no redirect, and is not tried again. */
export async function send(url: string, request: { method: "POST" | "PATCH" | "DELETE"; headers: Record<string, string>; body?: string }): Promise<Answer | null> {
  try {
    const answer = await fetch(url, { ...request, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(TIME_LIMIT_MS) });
    const text = await answer.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      // An answer that is no JSON has nothing we read.
    }
    return { status: answer.status, body: body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {} };
  } catch {
    return null;
  }
}

export const form = { "content-type": "application/x-www-form-urlencoded" };
export const withKey = (shortKey: string) => ({ authorization: `Bearer ${shortKey}`, "content-type": "application/json" });
export const text = (value: unknown): string | null => (typeof value === "string" && value.length > 0 ? value : null);

/**
 * What a request about one entry came to when the answer was not a yes. "failed": the service could not be asked
 * (no answer, a fault of its own, too many requests, a short key it did not take), so the rest of this person's
 * work waits for the next round. "refused": the service answered and will not do this one thing, so the round
 * goes on to the person's next entry instead of waiting behind this one.
 */
export const notDone = (answer: Answer | null): "refused" | "failed" => (!answer || answer.status >= 500 || answer.status === 429 || answer.status === 401 ? "failed" : "refused");

/**
 * ONLY FOR A CHECK SCRIPT: a small server on this computer that stands in for the outside service, so that no
 * check ever asks Google or Microsoft. `setting` is the value of the service's own stand-in setting. It is taken
 * only when it is an address of this very computer AND the database is one made for checking (its name ends in
 * "_check"), which no real database's does. Gives the stand-in's address; "none" when the setting is empty (the
 * real service is asked); null when it is set to anything else: then the whole feature is off, so a key is never
 * sent to an address somebody typed by mistake.
 */
export function standInOf(setting: string | undefined): string | "none" | null {
  const standIn = setting?.trim();
  if (!standIn) return "none";
  try {
    const address = new URL(standIn);
    const ownComputer = address.protocol === "http:" && (address.hostname === "127.0.0.1" || address.hostname === "localhost");
    // The database's name is in the address's path, unless the address names another one after a question mark
    // (the driver takes that one first). Such an address is never one for checking.
    const database = new URL(process.env.DATABASE_URL ?? "");
    const forChecking = database.pathname.endsWith("_check") && !database.searchParams.has("database") && !database.searchParams.has("db");
    return ownComputer && forChecking ? address.origin : null;
  } catch {
    return null;
  }
}

/**
 * The site's own address as a plain https address (http only for "localhost", for a try on one's own computer),
 * or null. Read from the site's own setting and never from a request: the return address registered with the
 * outside service is built from it.
 */
export function siteOrigin(): string | null {
  const site = (process.env.PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "").trim().replace(/\/$/, "");
  if (!site) return null;
  let address: URL;
  try {
    address = new URL(site);
  } catch {
    return null;
  }
  const ownComputer = address.protocol === "http:" && (address.hostname === "localhost" || address.hostname === "127.0.0.1");
  if ((address.protocol !== "https:" && !ownComputer) || address.username || address.password || address.pathname !== "/" || address.search || address.hash) return null;
  return address.origin;
}

/**
 * The switch of one service: open for everybody when its setting is "on"; otherwise only for the account email
 * addresses named in its list of test people, separated by commas.
 */
export function switchedOnFor(email: string, on: string | undefined, testers: string | undefined): boolean {
  if (on?.trim().toLowerCase() === "on") return true;
  const named = (testers ?? "").split(",").map((one) => one.trim().toLowerCase());
  const own = email.trim().toLowerCase();
  return own !== "" && named.includes(own);
}
