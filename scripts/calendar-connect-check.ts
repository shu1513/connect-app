/**
 * Testing tool: "Connect Google Calendar" (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md),
 * against a database made for checking. GOOGLE IS NEVER ASKED: a small server on this computer stands in for it
 * and writes down everything it was asked. The code reaches it through a setting only a check sets
 * (`GOOGLE_CALENDAR_STAND_IN`), which is taken only for an address of this computer and a database whose name ends
 * in "_check" (src/lib/calendar/google.ts). No real Google key is used, and no email leaves.
 *
 * What it proves.
 *   - The switch: with `GOOGLE_CALENDAR` off and no named test person, connecting is open for nobody and the
 *     helper's round asks Google nothing; a named test person can connect while the switch is off; the switch
 *     opens it for everybody; without the secret that locks the keys nothing is offered and the round does nothing;
 *     a stand-in address that is not this computer's switches everything off.
 *   - Connecting from the website: where the person is sent; a return is stopped by our own checks (the note, the
 *     value, the person, a "no" at Google) before Google is asked anything; a good return makes our own calendar
 *     and keeps the lasting key locked: it cannot be read from the database without the secret.
 *   - The round: a booked call makes one entry; a second round makes no second one and asks nothing; a move moves
 *     it; a cancellation removes it; a waiting request, a "call now" and a call a check script made get none; a
 *     call whose invitation was already written by email gets no entry and its "moved" and "cancelled" emails still
 *     carry the file; connected, a newly booked call's email carries no file and the host gets no short email; the
 *     entry has no guest and no address of the other person, and says nothing about money; a request repeated
 *     after a lost answer makes no second entry; an entry the person deleted is not put back; a Google that fails
 *     changes nothing and is asked again; one person's failure does not stop the others.
 *   - A refused key marks the connection, the next email carries a file again, and a call booked in between shows
 *     the button; any other failure marks nothing; our calendar gone at Google marks it too.
 *   - "Unlink" removes the coming entries and our copy of the key, leaves the entries of past calls, and asks
 *     Google to cancel nothing; it deletes our rows also when Google does not answer. Connecting again makes a
 *     fresh calendar and takes the coming entries out of the earlier one.
 *   - From the phone app: the try connects without the website's sign-in; it cannot be used a second time, nor
 *     after its ten minutes, nor asked about by another person; a try nobody came back for is ended by asking.
 *   - A wiped account leaves nothing in the three tables.
 *   - With `--app`, the same through the running website: the Account page and the app's answer show nothing to a
 *     person connecting is not open for, and the button to a named test person; the start address sends to
 *     Google's page with the note in a cookie; the return address connects once; the app's three steps; and the
 *     call's page says "In your Google Calendar." in the button's place.
 *   - Outlook (part 4 of the plan), against a stand-in for Microsoft on the same small server: the same switch,
 *     connecting, round, "Unlink" and phone-app try; the new lasting key Microsoft hands out at every use is kept
 *     in place of the old; a key that rested for a month is used once; a lost answer makes no second event,
 *     whichever of two answers Microsoft gives to a repeated request; connecting one service replaces the other
 *     and takes the coming entries out of the earlier one; a try for one service is none for the other.
 *   - "Subscribe in Apple Calendar" (part 5): the press changes nothing, and neither does Apple's first fetch of
 *     the secret address (its preview, before the person says yes); the next fetch makes the subscription; the list holds only the person's own booked calls, none whose invitation went out
 *     by email, a moved call at its new time, no cancelled call; no address of anybody and
 *     nothing about money; a wrong, late or ended secret gets "not found"; a subscription Apple stopped fetching
 *     counts as no longer connected, and the emails carry the file again.
 *
 * It makes its own people, removes the bookings and the calendar rows it made, and leaves people and calls as test
 * data, as the booking check does. No Stripe: every call here is free.
 *
 * Usage (the library alone):
 *   DATABASE_URL=…/something_check npx tsx scripts/calendar-connect-check.ts
 * Usage (also through the running website; start it with exactly these settings, and stop it afterwards):
 *   GOOGLE_CLIENT_ID=pretend-client GOOGLE_CLIENT_SECRET=pretend-client-secret \
 *   CALENDAR_KEY_SECRET=check-secret-that-locks-the-calendar-keys GOOGLE_CALENDAR= \
 *   GOOGLE_CALENDAR_TESTERS=calendar-check-tester@example.test GOOGLE_CALENDAR_STAND_IN=http://127.0.0.1:3451 \
 *   MICROSOFT_CLIENT_ID=pretend-outlook-client MICROSOFT_CLIENT_SECRET=pretend-outlook-secret OUTLOOK_CALENDAR= \
 *   OUTLOOK_CALENDAR_TESTERS=calendar-check-tester@example.test OUTLOOK_CALENDAR_STAND_IN=http://127.0.0.1:3451 \
 *   APPLE_CALENDAR= APPLE_CALENDAR_TESTERS=calendar-check-tester@example.test \
 *     npx next dev --port 3450
 *   … npx tsx scripts/calendar-connect-check.ts --app=http://localhost:3450
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { Temporal } from "@js-temporal/polyfill";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppAccount, AppCallPage, Refusal } from "../src/lib/app-door/types";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_NAME } from "../src/lib/home/app-name";
import { TERMS_VERSION } from "../src/lib/terms";
import { readCalendarFile } from "./calendar-file-facts";
import { requireLocalDatabase } from "./local-only";

const APP = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? null;
const PORT = Number(process.argv.find((arg) => arg.startsWith("--google-port="))?.slice("--google-port=".length) ?? 3451);
const STAND_IN = `http://127.0.0.1:${PORT}`;
const CHECK_SECRET = "check-secret-that-locks-the-calendar-keys";
const TESTER = "calendar-check-tester@example.test";
const RUN = randomUUID().slice(0, 8);

// The settings of this run, whatever the settings file holds. Nothing here is a real key.
const SITE = (process.env.PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "http://localhost:3450").replace(/\/$/, "");
Object.assign(process.env, { GOOGLE_CLIENT_ID: "pretend-client", GOOGLE_CLIENT_SECRET: "pretend-client-secret", CALENDAR_KEY_SECRET: CHECK_SECRET, GOOGLE_CALENDAR_STAND_IN: STAND_IN, MICROSOFT_CLIENT_ID: "pretend-outlook-client", MICROSOFT_CLIENT_SECRET: "pretend-outlook-secret", OUTLOOK_CALENDAR_STAND_IN: STAND_IN, PUBLIC_APP_URL: SITE });
process.env.BETTER_AUTH_SECRET ||= "pretend-signing-secret";
delete process.env.GOOGLE_CALENDAR;
delete process.env.GOOGLE_CALENDAR_TESTERS;
delete process.env.OUTLOOK_CALENDAR;
delete process.env.OUTLOOK_CALENDAR_TESTERS;
delete process.env.APPLE_CALENDAR;
delete process.env.APPLE_CALENDAR_TESTERS;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

// ---------------------------------------------------------------------------
// The stand-in for Google
// ---------------------------------------------------------------------------

const SCOPE = "https://www.googleapis.com/auth/calendar.app.created";
type Entry = { id: string; summary: string; description: string; location: string; start: { dateTime: string }; end: { dateTime: string }; [more: string]: unknown };
/** One request the stand-in got. `key`: the short key in its header. Never printed. */
type Asked = { method: string; path: string; key: string | null; form: URLSearchParams | null; json: Record<string, unknown> | null };
const google = {
  asked: [] as Asked[],
  /** Our calendars at "Google", each with its entries by their number. */
  calendars: new Map<string, Map<string, Entry>>(),
  shortKeys: new Set<string>(),
  /** Lasting keys "Google" no longer takes: answered with 400 and "invalid_grant". */
  refused: new Set<string>(),
  /** Lasting keys whose request for a short key fails for a reason that is not about the key. */
  failing: new Set<string>(),
  /** When set: every request about an entry is answered with this status. */
  entriesDown: null as number | null,
  /** The next so many entries added to this calendar are taken, and the answer "gets lost" (a 500 instead). */
  lose: null as { calendar: string; times: number } | null,
  /** Entries "Google" will not remove: answered with 403. */
  wontRemove: new Set<string>(),
  /** Run once while the next entry is being added to this calendar, before it is taken and answered. */
  duringWrite: null as { calendar: string; run: () => Promise<unknown> } | null,
  made: 0,
};
/**
 * The stand-in for Microsoft, on the same small server (every request is written down in `google.asked` too). An
 * account is named by the code it connected with, and has one main calendar. A lasting key is replaced at every
 * use, and here the older one is no longer taken: so the round has to keep the new one.
 */
const OUTLOOK_SCOPE = "offline_access Calendars.ReadWrite";
type OutlookEvent = { id: string; subject: string; body: { contentType: string; content: string }; location: { displayName: string }; start: { dateTime: string; timeZone: string }; end: { dateTime: string; timeZone: string }; transactionId: string; [more: string]: unknown };
const microsoft = {
  accounts: new Map<string, Map<string, OutlookEvent>>(),
  /** Which account a short key is for, and which account a lasting key (the newest one only) is for. */
  shortKeys: new Map<string, string>(),
  lasting: new Map<string, string>(),
  /** Accounts whose lasting key "Microsoft" no longer takes: answered with 400 and "invalid_grant". */
  refused: new Set<string>(),
  /** When set: every request about an event is answered with this status. */
  eventsDown: null as number | null,
  /** The next so many events are taken, and the answer "gets lost" (a 500 instead). */
  lose: 0,
  /**
   * What a request repeated with the same `transactionId` is answered: the event it made before ("same"), or
   * "this exists already" ("conflict"). Microsoft's pages do not say which, so the code is tried against both.
   */
  onRepeat: "same" as "same" | "conflict",
};
const eventsOf = (account: string) => [...(microsoft.accounts.get(account)?.values() ?? [])];
const lastingOf = (account: string) => [...microsoft.lasting].find(([, of]) => of === account)?.[0] ?? "";
const atMicrosoft = (asked: Asked[]) => asked.filter((one) => one.path.startsWith("/v1.0/") || one.path.startsWith("/common/"));
const sinceMark = () => google.asked.length;
const askedSince = (mark: number) => google.asked.slice(mark);
const entriesIn = (calendarId: string) => [...(google.calendars.get(calendarId)?.values() ?? [])];

function standIn(): Promise<http.Server> {
  const server = http.createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      const body = Buffer.concat(chunks).toString("utf8");
      const url = new URL(request.url ?? "/", STAND_IN);
      const kind = request.headers["content-type"] ?? "";
      let json: Record<string, unknown> | null = null;
      try {
        json = kind.includes("json") && body ? (JSON.parse(body) as Record<string, unknown>) : null;
      } catch {
        json = null;
      }
      const form = kind.includes("x-www-form-urlencoded") ? new URLSearchParams(body) : null;
      const key = (request.headers.authorization ?? "").startsWith("Bearer ") ? (request.headers.authorization ?? "").slice(7) : null;
      google.asked.push({ method: request.method ?? "", path: url.pathname, key, form, json });
      const answer = (status: number, value?: unknown) => {
        response.writeHead(status, { "content-type": "application/json" });
        response.end(value === undefined ? "" : JSON.stringify(value));
      };

      if (request.method === "POST" && url.pathname === "/token" && form) {
        if (form.get("grant_type") === "authorization_code") {
          const code = form.get("code") ?? "";
          if (code.startsWith("bad")) return answer(400, { error: "invalid_grant", error_description: "Bad Request" });
          const shortKey = `short-${++google.made}-${randomUUID()}`;
          google.shortKeys.add(shortKey);
          return answer(200, { access_token: shortKey, expires_in: 3599, token_type: "Bearer", scope: code.startsWith("unticked") ? "openid" : SCOPE, ...(code.startsWith("no-lasting") ? {} : { refresh_token: `lasting-${code}-${randomUUID()}` }) });
        }
        const lasting = form.get("refresh_token") ?? "";
        if (google.refused.has(lasting)) return answer(400, { error: "invalid_grant", error_description: "Token has been expired or revoked." });
        if (google.failing.has(lasting)) return answer(500, { error: "internal_failure" });
        const shortKey = `short-${++google.made}-${randomUUID()}`;
        google.shortKeys.add(shortKey);
        return answer(200, { access_token: shortKey, expires_in: 3599, token_type: "Bearer", scope: SCOPE });
      }

      if (request.method === "POST" && url.pathname === "/common/oauth2/v2.0/token" && form) {
        const fresh = (account: string) => {
          const shortKey = `ms-short-${++google.made}-${randomUUID()}`;
          microsoft.shortKeys.set(shortKey, account);
          for (const [older, of] of microsoft.lasting) if (of === account) microsoft.lasting.delete(older);
          const lastingKey = `ms-lasting-${account}-${randomUUID()}`;
          microsoft.lasting.set(lastingKey, account);
          return { access_token: shortKey, refresh_token: lastingKey, expires_in: 3599, token_type: "Bearer", scope: "https://graph.microsoft.com/Calendars.ReadWrite" };
        };
        if (form.get("grant_type") === "authorization_code") {
          const code = form.get("code") ?? "";
          if (code.startsWith("bad")) return answer(400, { error: "invalid_grant" });
          if (!microsoft.accounts.has(code)) microsoft.accounts.set(code, new Map());
          return answer(200, { ...fresh(code), ...(code.startsWith("unticked") ? { scope: "openid" } : {}), ...(code.startsWith("no-lasting") ? { refresh_token: undefined } : {}) });
        }
        const account = microsoft.lasting.get(form.get("refresh_token") ?? "");
        if (!account || microsoft.refused.has(account)) return answer(400, { error: "invalid_grant" });
        return answer(200, fresh(account));
      }

      const path = url.pathname.split("/").map(decodeURIComponent);
      // /v1.0/me/events[/<event>]
      if (path[1] === "v1.0" && path[2] === "me" && path[3] === "events") {
        const calendar = key ? microsoft.accounts.get(microsoft.shortKeys.get(key) ?? "") : undefined;
        if (!calendar) return answer(401, { error: { code: "InvalidAuthenticationToken" } });
        if (microsoft.eventsDown) return answer(microsoft.eventsDown, { error: { code: "down" } });
        if (request.method === "POST" && path.length === 4) {
          const sent = json as Omit<OutlookEvent, "id">;
          const before = [...calendar.values()].find((one) => one.transactionId === sent.transactionId);
          if (before) return microsoft.onRepeat === "same" ? answer(201, before) : answer(409, { error: { code: "ErrorDuplicateTransactionId" } });
          const event = { ...sent, id: `ms-event-${++google.made}-${randomUUID()}` } as OutlookEvent;
          calendar.set(event.id, event);
          if (microsoft.lose > 0) {
            microsoft.lose--;
            return answer(500, { error: { code: "lost" } });
          }
          return answer(201, event);
        }
        const event = calendar.get(path[4]);
        if (request.method === "PATCH" && path.length === 5) {
          if (!event) return answer(404, { error: { code: "ErrorItemNotFound" } });
          Object.assign(event, json);
          return answer(200, event);
        }
        if (request.method === "DELETE" && path.length === 5) {
          if (!event) return answer(404, { error: { code: "ErrorItemNotFound" } });
          calendar.delete(path[4]);
          return answer(204);
        }
      }
      // /calendar/v3/calendars[/<calendar>/events[/<entry>]]
      if (path[1] === "calendar" && path[2] === "v3" && path[3] === "calendars") {
        if (!key || !google.shortKeys.has(key)) return answer(401, { error: { code: 401 } });
        if (request.method === "POST" && path.length === 4) {
          const id = `calendar-${++google.made}@group.calendar.google.com`;
          google.calendars.set(id, new Map());
          return answer(200, { id, summary: json?.summary });
        }
        if (path[5] === "events") {
          if (google.entriesDown) return answer(google.entriesDown, { error: { code: google.entriesDown } });
          const calendar = google.calendars.get(path[4]);
          if (request.method === "POST" && path.length === 6) {
            if (!calendar) return answer(404, { error: { code: 404 } });
            const entry = json as Entry;
            if (calendar.has(entry.id)) return answer(409, { error: { code: 409 } });
            const hook = google.duringWrite?.calendar === path[4] ? google.duringWrite : null;
            if (hook) {
              google.duringWrite = null;
              void hook.run().then(() => {
                calendar.set(entry.id, entry);
                answer(200, entry);
              });
              return;
            }
            calendar.set(entry.id, entry);
            if (google.lose?.calendar === path[4] && google.lose.times > 0) {
              google.lose.times--;
              return answer(500, { error: { code: 500 } });
            }
            return answer(200, entry);
          }
          const entry = calendar?.get(path[6]);
          if (request.method === "PATCH" && path.length === 7) {
            if (!calendar || !entry) return answer(404, { error: { code: 404 } });
            Object.assign(entry, json);
            return answer(200, entry);
          }
          if (request.method === "DELETE" && path.length === 7) {
            if (google.wontRemove.has(path[6])) return answer(403, { error: { code: 403 } });
            if (!calendar || !entry) return answer(410, { error: { code: 410 } });
            calendar.delete(path[6]);
            return answer(204);
          }
        }
      }
      return answer(404, { error: "not an address of the stand-in" });
    });
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(PORT, "127.0.0.1", () => resolve(server));
  });
}

// ---------------------------------------------------------------------------
// Asking the running website (only with --app)
// ---------------------------------------------------------------------------

type Jar = Map<string, string>;
type Reply = { status: number; json: unknown; text: string; headers: http.IncomingHttpHeaders };

/** One request sent exactly as given, following no redirect. */
function plain(path: string, options: { method?: string; body?: unknown; headers?: Record<string, string>; jar?: Jar } = {}): Promise<Reply> {
  const url = new URL(path.startsWith("http") ? path : `${APP}${path}`);
  const payload = options.body !== undefined ? JSON.stringify(options.body) : undefined;
  const headers: Record<string, string> = { ...options.headers };
  if (payload !== undefined) headers["content-type"] = "application/json";
  if (payload !== undefined || options.method === "POST") headers["content-length"] = String(Buffer.byteLength(payload ?? ""));
  return new Promise((resolve, reject) => {
    const request = http.request(url, { method: options.method ?? (payload !== undefined ? "POST" : "GET"), headers }, (response) => {
      const chunks: Buffer[] = [];
      response.on("data", (chunk: Buffer) => chunks.push(chunk));
      response.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        for (const cookie of response.headers["set-cookie"] ?? []) {
          const [pair, ...attributes] = cookie.split(";");
          const at = pair.indexOf("=");
          const name = pair.slice(0, at).trim();
          const value = pair.slice(at + 1);
          if (!value || attributes.some((a) => /^\s*max-age=0\s*$/i.test(a)) || attributes.some((a) => /^\s*expires=Thu, 01 Jan 1970/i.test(a))) options.jar?.delete(name);
          else options.jar?.set(name, value);
        }
        let json: unknown = null;
        try {
          json = JSON.parse(text);
        } catch {
          // not JSON
        }
        resolve({ status: response.statusCode ?? 0, json, text, headers: response.headers });
      });
    });
    request.on("error", reject);
    if (payload !== undefined) request.write(payload);
    request.end();
  });
}
const asCookie = (jar: Jar) => [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
/** A request the way the phone app sends it: to the door with its sign-in in the app's own header, to the login tool as the kit does. */
function asApp(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<Reply> {
  const kept = options.jar?.size ? asCookie(options.jar) : null;
  const headers: Record<string, string> = { [APP_HEADER]: "android 1.0.0" };
  if (path.startsWith("/api/app/")) {
    if (kept) headers[SIGN_IN_HEADER] = kept;
  } else {
    headers["expo-origin"] = APP_ORIGIN;
    if (kept) headers.cookie = kept;
  }
  return plain(path, { ...options, headers });
}
/** A request the way a browser sends it: from one of our own pages, or (`from: "elsewhere"`) from another website. */
function asBrowser(path: string, options: { method?: string; body?: unknown; jar?: Jar; from?: "elsewhere"; top?: boolean; /** What the browser calls itself. */ agent?: string } = {}): Promise<Reply> {
  const headers: Record<string, string> = options.top ? { "sec-fetch-site": "cross-site", "sec-fetch-mode": "navigate", "sec-fetch-dest": "document" } : options.from ? { origin: "https://elsewhere.example", "sec-fetch-site": "cross-site" } : { origin: APP ?? "", "sec-fetch-site": "same-origin" };
  if (options.jar?.size) headers.cookie = asCookie(options.jar);
  if (options.agent) headers["user-agent"] = options.agent;
  return plain(path, { ...options, headers });
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const refusal = (reply: Reply) => (reply.json as Refusal | null)?.error?.code ?? `no code, status ${reply.status}`;
/** The words a person reads in a piece of a page: no tags, no comments, one space between words. */
const wordsOf = (html: string) => html.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();
const calendarPart = (html: string) => html.match(/<section id="calendar"[\s\S]*?<\/section>/)?.[0] ?? null;

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script stands in for Google and makes people and calls, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);

  const G = await import("../src/lib/calendar/google");
  const C = await import("../src/lib/calendar/connections");
  const K = await import("../src/lib/calendar/key-lock");
  const W = await import("../src/lib/calendar/way");
  const { runCalendarRound } = await import("../src/lib/calendar/round");
  const { calendarEntryOf } = W;
  const B = await import("../src/lib/booking/bookings");
  const M = await import("../src/lib/booking/move-call");
  const { cancelCall } = await import("../src/lib/payments/cancel");
  const { otherNameOf } = await import("../src/lib/call-page/other-name");
  const { ACCOUNT_WORDS } = await import("../src/lib/account/account-words");
  const { CALL_WORDS } = await import("../src/lib/call-page/words");
  const { CALENDAR_SENTENCE } = await import("../src/lib/calendar/ics");
  const Wiping = await import("../src/lib/profiles/wiping");
  const { writeNote } = await import("../src/lib/profiles/login-note");
  const Ms = await import("../src/lib/calendar/microsoft");
  const S = await import("../src/lib/calendar/services");
  const googleService = S.serviceOf("google")!;
  const outlookService = S.serviceOf("microsoft")!;
  const A = await import("../src/lib/calendar/apple");
  const F = await import("../src/lib/calendar/feed");

  const connections = schema.calendarConnections;
  const entries = schema.calendarEntries;
  const tries = schema.calendarConnectTries;
  const MIN = 60_000;
  const DAY = 24 * 60 * MIN;
  const ZONE = "America/New_York";
  const now = new Date();
  type Person = { id: string; name: string; email: string };
  const made: string[] = [];
  let count = 0;

  /** A ready-to-use person: confirmed, welcomed, ID checked (a first free call needs it). */
  async function person(kind: string): Promise<Person> {
    const id = `cc-${RUN}-${++count}-${kind}`;
    const row = { id, name: `${kind[0].toUpperCase()}${kind.slice(1)} ${RUN}${count}`, email: `calcheck-${RUN}-${count}@example.test` };
    await db.insert(schema.user).values({ ...row, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE });
    await db.insert(schema.identityChecks).values({ userId: id, stripeSessionId: `vs_calcheck_${randomUUID()}`, status: "verified", adult: true, verifiedName: row.name, checkedAt: now });
    made.push(id);
    return row;
  }
  /** A free host with calls of 30 minutes and weekly hours from 9 to 12 every day (New York time). */
  async function makeHost(p: Person, display: string): Promise<void> {
    const handle = `cc${RUN}${++count}`;
    await db.insert(schema.hostProfiles).values({ userId: p.id, handle, handleKey: handle, displayName: display, pricePer15Cents: 0, status: "approved", usConfirmedAt: now });
    await db.insert(schema.hostSettings).values({ userId: p.id, payoutsReady: true, freeCancelMinutes: 0 });
    await db.insert(schema.hostCalendars).values({ userId: p.id, timeZone: ZONE, lengths: "30", noticeHours: 24, horizonWeeks: 2, breakMinutes: 5 });
    for (let weekday = 1; weekday <= 7; weekday++) await db.insert(schema.weeklyHours).values({ hostId: p.id, weekday, startMinute: 540, endMinute: 720 });
  }
  const today = Temporal.Now.zonedDateTimeISO(ZONE).toPlainDate();
  /** A moment so many days from today, at this time of day in New York. */
  const at = (days: number, hour: number, minute = 0) => new Date(today.add({ days }).toPlainDateTime({ hour, minute }).toZonedDateTime(ZONE).epochMilliseconds);
  /** The same moment as it is typed into the form: "2027-01-06T20:00". */
  const typed = (days: number, hour: number, minute = 0) => today.add({ days }).toPlainDateTime({ hour, minute }).toString().slice(0, 16);

  /** A request for a call, as the booking page sends it. Free, so no card step. */
  async function request(customer: Person, hostPerson: Person, startsAt: Date) {
    const offer = (await B.offerOf(hostPerson.id))!;
    const asked = await B.askForCall({ customer, hostId: hostPerson.id, startsAt, lengthMinutes: 30, note: "", requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: offer.pricePer15Cents, freeCancelMinutes: offer.freeCancelMinutes }, now });
    // A person may send a host three requests a day. This script sends more, so each is dated two days back at once.
    await db.update(schema.bookings).set({ requestedAt: new Date(now.getTime() - 2 * DAY) }).where(eq(schema.bookings.id, asked.booking.id));
    return asked.booking;
  }
  /** A booked call: the request, and the host's yes. */
  async function bookedCall(customer: Person, hostPerson: Person, startsAt: Date) {
    const booking = await request(customer, hostPerson, startsAt);
    const { callId } = await B.accept({ bookingId: booking.id, hostId: hostPerson.id, now });
    return { callId, bookingId: booking.id };
  }
  /** One person proposes another time, the other chooses it: the same call moves. */
  async function move(callId: string, proposer: Person, chooser: Person, days: number, hour: number) {
    const proposal = await M.proposeForCall({ personId: proposer.id, callId, stretches: [{ start: typed(days, hour), end: typed(days, hour + 2) }], zone: ZONE, now });
    await M.chooseMovedTime({ proposalId: proposal.id, personId: chooser.id, startsAt: at(days, hour), now });
    return proposal.id;
  }
  const callRow = async (id: string) => (await db.select().from(schema.calls).where(eq(schema.calls.id, id)))[0];
  const cancel = async (callId: string, by: "host" | "customer") => cancelCall({ call: await callRow(callId), payment: null, by, now });
  const emailOf = async (key: string) => (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, key)))[0];
  const connectionOf = async (who: { id: string }) => (await db.select().from(connections).where(eq(connections.userId, who.id)))[0];
  const entryRows = (who: { id: string }) => db.select().from(entries).where(eq(entries.userId, who.id));
  const entryRow = async (who: { id: string }, callId: string) => (await entryRows(who)).find((row) => row.callId === callId);
  const round = () => runCalendarRound(new Date());
  /** What the call's page shows about the calendar, for one of its two people (as gather.ts asks it). */
  const onPage = async (who: Person, callId: string) => {
    const call = await callRow(callId);
    const role = call.hostId === who.id ? "host" : "customer";
    return W.calendarOnPage(await calendarEntryOf(call, role, await otherNameOf(call, role), new Date()), callId, who.id);
  };

  /** One connecting from the website, from the press to the return, as the two addresses run it. `change` alters what comes back. */
  type Back = Parameters<typeof C.finishConnect>[0];
  const connectOnWebsite = async (who: Person, code: string, change: (back: Back) => void = () => undefined, service = googleService) => {
    const started = C.startConnect({ userId: who.id, now: new Date(), service })!;
    const back: Back = { service, code, state: new URL(started.url).searchParams.get("state"), refused: false, now: new Date(), note: started.note, userId: who.id };
    change(back);
    return { said: await C.finishConnect(back), url: started.url };
  };

  const server = await standIn();
  try {
    // ----------------------------------------------------------------------
    console.log("\n1. The switch, the named test people, and the secret");
    const tom = await person("tom");
    const ana = await person("ana");
    const maya = await person("maya");
    await makeHost(maya, `Maya Lopez ${RUN}`);
    const mayaShown = `Maya Lopez ${RUN}`;
    {
      const settings = G.googleCalendarSettings();
      check("the settings are there, and Google is reached at the stand-in on this computer", settings !== null && settings.at.keys === STAND_IN && settings.at.calendar === STAND_IN && settings.at.screen === STAND_IN);
      check("the return address is the site's own address with the fixed path", settings?.returnUrl === `${SITE}/api/calendar/google/return`, settings?.returnUrl);
      check("with the switch off and no named test person, connecting is open for nobody", !G.calendarConnectOpenFor(tom.email) && !G.calendarConnectOpenFor(maya.email));
      const mark = sinceMark();
      await round();
      check("and the round asks Google nothing", askedSince(mark).length === 0);

      process.env.GOOGLE_CALENDAR_TESTERS = ` ${tom.email.toUpperCase()} , someone-else@example.test,`;
      check("a named test person can connect while the switch is off, however the address is written; nobody else can", G.calendarConnectOpenFor(tom.email) && !G.calendarConnectOpenFor(ana.email) && !G.calendarConnectOpenFor("") && !G.calendarConnectOpenFor("example.test"));
      process.env.GOOGLE_CALENDAR = "on";
      check("the switch opens it for everybody", G.calendarConnectOpenFor(ana.email) && G.calendarConnectOpenFor(maya.email));
      process.env.GOOGLE_CALENDAR = "yes";
      check("only the word \"on\" switches it on", !G.calendarConnectOpenFor(ana.email) && G.calendarConnectOpenFor(tom.email));
      delete process.env.GOOGLE_CALENDAR;

      process.env.CALENDAR_KEY_SECRET = "";
      check("without the secret that locks the keys, connecting is open for nobody, a named test person included", G.googleCalendarSettings() === null && !G.calendarConnectOpenFor(tom.email));
      process.env.CALENDAR_KEY_SECRET = "too-short";
      check("a secret that is too short to be one counts as none", G.googleCalendarSettings() === null);
      process.env.CALENDAR_KEY_SECRET = CHECK_SECRET;

      process.env.GOOGLE_CALENDAR_STAND_IN = "https://google.example";
      const elsewhere = G.googleCalendarSettings();
      process.env.GOOGLE_CALENDAR_STAND_IN = "http://10.0.0.5:3451";
      const otherComputer = G.googleCalendarSettings();
      process.env.GOOGLE_CALENDAR_STAND_IN = STAND_IN;
      check("a stand-in that is not an address of this computer switches the whole feature off: no key is sent to an address typed by mistake", elsewhere === null && otherComputer === null && G.googleCalendarSettings() !== null);
      const real = process.env.DATABASE_URL;
      process.env.DATABASE_URL = (real ?? "").replace(/_check(\?|$)/, "_live$1");
      const notForChecking = G.googleCalendarSettings();
      process.env.DATABASE_URL = real;
      check("and so does a stand-in beside a database that is not one made for checking", notForChecking === null);
    }

    // ----------------------------------------------------------------------
    console.log("\n2. Connecting from the website: leaving for Google and coming back");
    // Booked before Tom connects, with his switch for calendar emails on: this call's invitation goes by email.
    const before = await bookedCall(tom, maya, at(5, 9));
    {
      const started = C.startConnect({ userId: tom.id, now: new Date(), service: googleService })!;
      const url = new URL(started.url);
      const sent = url.searchParams;
      check("the person is sent to Google's screen", `${url.origin}${url.pathname}` === `${STAND_IN}/o/oauth2/v2/auth`, started.url.split("?")[0]);
      check("with our key, the fixed return address, and the one narrow permission", sent.get("client_id") === "pretend-client" && sent.get("redirect_uri") === `${SITE}/api/calendar/google/return` && sent.get("response_type") === "code" && sent.get("scope") === SCOPE && G.GOOGLE_CALENDAR_SCOPE === SCOPE);
      check("asking for a lasting key, with Google's screen shown each time, and for nothing a person allowed before", sent.get("access_type") === "offline" && sent.get("prompt") === "consent" && !sent.has("include_granted_scopes") && [...sent.keys()].sort().join(",") === "access_type,client_id,prompt,redirect_uri,response_type,scope,state");
      check("the value Google hands back is random, and the note holds no key of ours", (sent.get("state") ?? "").length >= 32 && !(sent.get("state") ?? "").includes(".") && !started.note.includes("pretend-client-secret") && started.maxAgeSeconds === 600);

      const mark = sinceMark();
      const stopped = [
        ["no note", await connectOnWebsite(tom, "web-1", (back) => (back.note = undefined))],
        ["a changed note", await connectOnWebsite(tom, "web-1", (back) => (back.note = `${back.note}x`))],
        ["another value than the one Google was sent", await connectOnWebsite(tom, "web-1", (back) => (back.state = "another-value"))],
        ["no value at all", await connectOnWebsite(tom, "web-1", (back) => (back.state = null))],
        ["another person signed in", await connectOnWebsite(tom, "web-1", (back) => (back.userId = ana.id))],
        ["a note that is ten minutes old", await connectOnWebsite(tom, "web-1", (back) => (back.now = new Date(Date.now() + 10 * MIN + 1000)))],
        ["a note written for another kind of sign-in", await connectOnWebsite(tom, "web-1", (back) => (back.note = writeNote("youtube-login", { state: back.state ?? "", userId: tom.id, expiresAt: new Date(Date.now() + 10 * MIN) }, process.env.BETTER_AUTH_SECRET!)))],
      ] as const;
      check("a return is stopped by our own checks, with one sentence: " + stopped.map(([why]) => why).join("; "), stopped.every(([, result]) => result.said === ACCOUNT_WORDS.calendarNotConnected), stopped.filter(([, result]) => result.said !== ACCOUNT_WORDS.calendarNotConnected).map(([why]) => why).join("; "));
      const saidNo = await connectOnWebsite(tom, "web-1", (back) => (back.refused = true));
      const noCode = await connectOnWebsite(tom, "web-1", (back) => (back.code = null));
      check("a \"no\" on Google's screen says so", saidNo.said === ACCOUNT_WORDS.calendarSaidNo && noCode.said === ACCOUNT_WORDS.calendarSaidNo && ACCOUNT_WORDS.calendarSaidNo === "You did not connect Google Calendar. Nothing was changed.");
      check("in none of these was Google asked anything, and nothing was saved", askedSince(mark).length === 0 && (await connectionOf(tom)) === undefined);

      const refusedCode = await connectOnWebsite(tom, "bad-code");
      const unticked = await connectOnWebsite(tom, "unticked-1");
      const noLasting = await connectOnWebsite(tom, "no-lasting-1");
      check("a code Google will not take, a key without our permission, and an answer with no lasting key each save nothing", [refusedCode, unticked, noLasting].every((one) => one.said === ACCOUNT_WORDS.calendarNotConnected) && (await connectionOf(tom)) === undefined && google.calendars.size === 0);

      const paused = await person("paused");
      await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, paused.id));
      check("an account paused meanwhile connects nothing, and Google is not asked for it", (await connectOnWebsite(paused, "web-paused")).said === ACCOUNT_WORDS.calendarNotConnected && (await connectionOf(paused)) === undefined && !google.asked.some((one) => one.form?.get("code") === "web-paused"));

      const good = sinceMark();
      const connected = await connectOnWebsite(tom, "web-tom");
      const row = await connectionOf(tom);
      const swap = askedSince(good).find((one) => one.path === "/token");
      const calendarMade = askedSince(good).find((one) => one.path === "/calendar/v3/calendars");
      check("a good return says nothing (the page's own line says it) and saves the connection", connected.said === "" && row?.service === "google" && row.stoppedAt === null);
      check("Google was asked twice: to swap the code, with our secret in the body, and to make one calendar named as the app is", askedSince(good).length === 2 && swap?.form?.get("grant_type") === "authorization_code" && swap.form.get("code") === "web-tom" && swap.form.get("client_secret") === "pretend-client-secret" && swap.form.get("redirect_uri") === `${SITE}/api/calendar/google/return` && calendarMade?.method === "POST" && JSON.stringify(calendarMade.json) === JSON.stringify({ summary: APP_NAME }));
      check("the calendar we write into is the one Google made for us", row !== undefined && google.calendars.has(row.calendarId) && google.calendars.size === 1);
      const lasting = K.unlockKey(row?.lockedKey ?? "", CHECK_SECRET);
      check("the lasting key is kept locked: with the secret it opens, and it is the key Google gave", lasting !== null && lasting.startsWith("lasting-web-tom-"));
      check("without the secret it cannot be read: not from the row as it is, not with another secret, and its text is nowhere in the row", !JSON.stringify(row).includes("lasting-web-tom") && K.unlockKey(row?.lockedKey ?? "", `${CHECK_SECRET}x`) === null && (row?.lockedKey ?? "").split(".").every((part) => !Buffer.from(part, "base64url").toString("latin1").includes("lasting-web-tom")));
      check("no short key and no secret of ours is kept in the row", !JSON.stringify(row).includes("short-") && !JSON.stringify(row).includes("pretend-client-secret"));
      check("the address of the Google account is not kept: the row has no such field", Object.keys(row ?? {}).sort().join(",") === "calendarId,connectedAt,keyUsedAt,lockedKey,service,stoppedAt,userId");
      check("the Account page's question now says \"working\", and the way is the connected calendar", (await C.connectionStateOf(db, tom.id)) === "working" && (await W.calendarWayOf(db, tom.id)) === "connected" && (await W.calendarWayOf(db, ana.id)) === "email");
    }
    const tomCalendar = (await connectionOf(tom))!.calendarId;

    // ----------------------------------------------------------------------
    console.log("\n3. The round: a booked call is written, moved and removed");
    {
      const first = sinceMark();
      await round();
      check("a call whose invitation was already written for him by email gets no entry: it stays with the email, and Google is asked nothing", (await emailOf(`accepted:${before.bookingId}:customer`))?.calendarFile != null && askedSince(first).length === 0 && entriesIn(tomCalendar).length === 0 && (await entryRows(tom)).length === 0);

      // A request that still waits, and a call a check script made: neither is a booked call.
      const waiting = await request(tom, maya, at(6, 9));
      // (In these two he is the one who is called: a person may have three free calls coming up as a customer.)
      const testCall = await B.createTestCall({ hostId: tom.id, customerId: ana.id, startsAt: at(7, 9), endsAt: at(7, 9, 30), pricePer15Cents: 0, freeCancelMinutes: 0 });
      // A "call now": a call with a booking of that kind, as it stands once the host has said yes.
      const [nowCall] = await db.insert(schema.calls).values({ hostId: tom.id, customerId: ana.id, startsAt: at(8, 9), endsAt: at(8, 9, 30), roomName: `calcheck-${randomUUID()}`, pricePer15Cents: 0 }).returning();
      const [waitingRow] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, waiting.id));
      await db.insert(schema.bookings).values({ ...waitingRow, id: randomUUID(), requestKey: randomUUID(), hostId: tom.id, customerId: ana.id, source: "now", stage: "accepted", callId: nowCall.id, startsAt: nowCall.startsAt, endsAt: nowCall.endsAt, createdAt: now });
      const none = sinceMark();
      await round();
      check("a request that waits, a \"call now\" and a call a check script made get no entry, and Google is asked nothing", askedSince(none).length === 0 && entriesIn(tomCalendar).length === 0, `${askedSince(none).length} requests; made ${testCall.callId.slice(0, 8)}`);

      // Booked while connected.
      const booked = await bookedCall(tom, maya, at(5, 9, 35));
      const yes = await emailOf(`accepted:${booked.bookingId}:customer`);
      const forHost = await emailOf(`accepted:${booked.bookingId}:host`);
      check("connected, the email about his newly booked call carries no file", yes !== undefined && yes.calendarFile === null);
      check("the host is not connected: her short email still carries her own file", readCalendarFile(forHost?.calendarFile)?.title === `Call with ${tom.name} (${APP_NAME})`);
      check("no connecting is open for her, so her short email has no line about it", forHost !== undefined && !forHost.body.includes("Connect your calendar"));
      check("before the round has run, his call's page shows neither the button nor the line", JSON.stringify(await onPage(tom, booked.callId)) === JSON.stringify({ button: null, inCalendar: null }));

      const write = sinceMark();
      await round();
      const asked = askedSince(write);
      const posted = asked.find((one) => one.method === "POST" && one.path.endsWith("/events"));
      const entry = entriesIn(tomCalendar)[0];
      check("the round asks Google twice: for a fresh short key from the lasting one, then to add the entry with that short key", asked.length === 2 && asked[0].path === "/token" && asked[0].form?.get("grant_type") === "refresh_token" && (asked[0].form?.get("refresh_token") ?? "").startsWith("lasting-web-tom-") && posted?.path === `/calendar/v3/calendars/${encodeURIComponent(tomCalendar)}/events` && (posted.key ?? "").startsWith("short-"));
      check("one entry, in our own calendar", entriesIn(tomCalendar).length === 1 && google.calendars.size === 1);
      check("its title names the other person; its place is the call's page; its text is the one sentence and the address", entry?.summary === `Call with ${mayaShown} (${APP_NAME})` && entry.location === `${SITE}/calls/${booked.callId}` && entry.description === `${CALENDAR_SENTENCE}\n${SITE}/calls/${booked.callId}`, JSON.stringify(entry));
      check("its start and end are the call's own moments in world time", entry?.start.dateTime === at(5, 9, 35).toISOString() && entry.end.dateTime === at(5, 10, 5).toISOString() && Object.keys(entry.start).join() === "dateTime");
      check("it has no guest, no address of anybody, and nothing about money: only these six fields", Object.keys(entry ?? {}).sort().join(",") === "description,end,id,location,start,summary" && !/@/.test(JSON.stringify({ ...entry, id: "" })) && !JSON.stringify(entry).includes(maya.email) && !/\$|held|pay|charge|price/i.test(JSON.stringify(entry)));
      check("its number is ours, made from the call and the person, in the letters Google takes", entry?.id === G.googleEntryId(booked.callId, tom.id) && /^[0-9a-v]{5,1024}$/.test(entry.id) && G.googleEntryId(booked.callId, tom.id) !== G.googleEntryId(booked.callId, maya.id));
      const rowOfIt = await entryRow(tom, booked.callId);
      check("we wrote down the entry's number and the start we wrote", rowOfIt?.entryId === entry?.id && rowOfIt?.startsAt.getTime() === at(5, 9, 35).getTime());
      check("his call's page now says \"In your Google Calendar.\" in the button's place", JSON.stringify(await onPage(tom, booked.callId)) === JSON.stringify({ button: null, inCalendar: "google" }) && CALL_WORDS.inGoogleCalendar === "In your Google Calendar.");
      check("the host, who has no connection, has the button as before", (await onPage(maya, booked.callId)).button !== null && !(await onPage(maya, booked.callId)).inCalendar);

      const again = sinceMark();
      await round();
      await round();
      check("a second and a third round make no second entry, and ask Google nothing at all", askedSince(again).length === 0 && entriesIn(tomCalendar).length === 1);

      console.log("   …a request that is repeated after a lost answer");
      await db.delete(entries).where(and(eq(entries.userId, tom.id), eq(entries.callId, booked.callId)));
      const repeat = sinceMark();
      await round();
      check("Google refuses the number it already has, which counts as written: still one entry, and our row is back", askedSince(repeat).filter((one) => one.method === "POST" && one.path.endsWith("/events")).length === 1 && entriesIn(tomCalendar).length === 1 && (await entryRow(tom, booked.callId))?.entryId === entry?.id);

      console.log("   …the call is moved");
      await move(booked.callId, maya, tom, 6, 20);
      const moving = sinceMark();
      await round();
      const patched = askedSince(moving).find((one) => one.method === "PATCH");
      check("the entry is moved: one request for the same entry, with the new start and end and nothing else", askedSince(moving).length === 2 && patched?.path === `/calendar/v3/calendars/${encodeURIComponent(tomCalendar)}/events/${entry?.id}` && JSON.stringify(patched.json) === JSON.stringify({ start: { dateTime: at(6, 20).toISOString() }, end: { dateTime: at(6, 20, 30).toISOString() } }));
      check("it is the same entry at the new time, and we wrote the new start down", entriesIn(tomCalendar).length === 1 && entriesIn(tomCalendar)[0].start.dateTime === at(6, 20).toISOString() && entriesIn(tomCalendar)[0].summary === `Call with ${mayaShown} (${APP_NAME})` && (await entryRow(tom, booked.callId))?.startsAt.getTime() === at(6, 20).getTime());
      const settled = sinceMark();
      await round();
      check("the next round asks nothing", askedSince(settled).length === 0);

      console.log("   …the call that stays with the email is moved too");
      const proposalId = await move(before.callId, maya, tom, 6, 21);
      const movedMail = await emailOf(`proposal:${proposalId}:moved:customer`);
      const stays = sinceMark();
      await round();
      check("its \"moved\" email still carries the file, for the new time, and the round leaves the call alone", readCalendarFile(movedMail?.calendarFile)?.startsAt.getTime() === at(6, 21).getTime() && readCalendarFile(movedMail?.calendarFile)?.count === 1 && askedSince(stays).length === 0 && entriesIn(tomCalendar).length === 1);
      const movedOther = await emailOf((await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, tom.email), like(schema.emailOutbox.dedupeKey, "proposal:%:moved:customer")))).find((row) => row.dedupeKey !== `proposal:${proposalId}:moved:customer`)?.dedupeKey ?? "none");
      check("the \"moved\" email of the call that is in his connected calendar carries no file", movedOther !== undefined && movedOther.calendarFile === null);

      console.log("   …a call is cancelled");
      await cancel(booked.callId, "customer");
      check("he cancelled a call that is in his connected calendar: no short email is written to take it out", (await emailOf(`cancelled_by_customer:${booked.bookingId}:customer`)) === undefined);
      const removing = sinceMark();
      await round();
      const removed = askedSince(removing).find((one) => one.method === "DELETE");
      check("the entry is removed: one request for that entry, and our row is gone", askedSince(removing).length === 2 && removed?.path === `/calendar/v3/calendars/${encodeURIComponent(tomCalendar)}/events/${entry?.id}` && entriesIn(tomCalendar).length === 0 && (await entryRow(tom, booked.callId)) === undefined);
      const quiet = sinceMark();
      await round();
      check("the next round asks nothing, and a cancelled call gets no new entry", askedSince(quiet).length === 0 && entriesIn(tomCalendar).length === 0);
      await cancel(before.callId, "host");
      check("the call that stays with the email is cancelled by the host: his email carries the cancellation file", readCalendarFile((await emailOf(`cancelled_by_host:${before.bookingId}:customer`))?.calendarFile)?.method === "CANCEL");
      const [waitingNow] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, waiting.id));
      check("nothing here changed a booking: the waiting request still waits", waitingNow.stage === "waiting");
    }

    // ----------------------------------------------------------------------
    console.log("\n4. Both people connected; an entry deleted at Google; a Google that fails");
    process.env.GOOGLE_CALENDAR = "on";
    const mayaSaid = await connectOnWebsite(maya, "web-maya");
    const mayaCalendar = (await connectionOf(maya))!.calendarId;
    const both = await bookedCall(tom, maya, at(7, 10, 10));
    {
      check("the host connected too, into a calendar of her own", mayaSaid.said === "" && mayaCalendar !== tomCalendar && google.calendars.size === 2);
      check("connected, the host gets no short email after \"Accept\", and the customer's carries no file", (await emailOf(`accepted:${both.bookingId}:host`)) === undefined && (await emailOf(`accepted:${both.bookingId}:customer`))?.calendarFile === null);
      await round();
      const his = entriesIn(tomCalendar).find((one) => one.location.endsWith(both.callId));
      const hers = entriesIn(mayaCalendar).find((one) => one.location.endsWith(both.callId));
      check("each has an entry of their own, with a number of their own, that names the other", his?.summary === `Call with ${mayaShown} (${APP_NAME})` && hers?.summary === `Call with ${tom.name} (${APP_NAME})` && his.id !== hers.id);
      check("neither entry holds an address of the other person, or a guest", [his, hers].every((one) => one !== undefined && !JSON.stringify(one).includes(tom.email) && !JSON.stringify(one).includes(maya.email) && !("attendees" in one)));
      check("both pages say it is in the calendar", (await onPage(tom, both.callId)).inCalendar === "google" && (await onPage(maya, both.callId)).inCalendar === "google");

      console.log("   …she deletes her entry at Google, and the call is then moved");
      google.calendars.get(mayaCalendar)!.delete(hers!.id);
      const idle = sinceMark();
      await round();
      check("deleting an entry changes nothing: the call stands, and the entry is not put back", askedSince(idle).length === 0 && (await callRow(both.callId)).cancelledAt === null && entriesIn(mayaCalendar).length === 0);
      await move(both.callId, tom, maya, 8, 20);
      const afterMove = sinceMark();
      await round();
      const forHer = askedSince(afterMove).filter((one) => one.path.includes(encodeURIComponent(mayaCalendar)));
      check("at the move his entry moves; hers is asked for once, is gone, and is not made again", entriesIn(tomCalendar).find((one) => one.id === his!.id)?.start.dateTime === at(8, 20).toISOString() && forHer.length === 1 && forHer[0].method === "PATCH" && entriesIn(mayaCalendar).length === 0);
      const afterGone = sinceMark();
      await round();
      check("and the next round asks nothing about it", askedSince(afterGone).length === 0 && (await entryRow(maya, both.callId))?.startsAt.getTime() === at(8, 20).getTime());

      console.log("   …Google fails, and one person's failure does not stop the others");
      const third = await bookedCall(await person("guest"), maya, at(9, 9));
      await move(both.callId, maya, tom, 9, 20);
      google.entriesDown = 500;
      // (Which of her two steps the round takes first is not fixed: her new call's row is either not there yet, or there as "asked, not known".)
      const down = sinceMark();
      await round();
      check("while Google fails nothing is written down as done, and nobody's connection is marked", askedSince(down).some((one) => one.method === "PATCH") && (await entryRow(tom, both.callId))?.startsAt.getTime() === at(8, 20).getTime() && (await entryRow(maya, third.callId))?.writtenAt == null && (await connectionOf(tom))?.stoppedAt === null && (await connectionOf(maya))?.stoppedAt === null);
      google.entriesDown = null;
      const tomLasting = K.unlockKey((await connectionOf(tom))!.lockedKey, CHECK_SECRET)!;
      google.failing.add(tomLasting);
      const oneDown = sinceMark();
      await round();
      check("with one person's key request failing, the other person's entry is still written", (await entryRow(maya, third.callId)) !== undefined && entriesIn(mayaCalendar).some((one) => one.location.endsWith(third.callId)) && askedSince(oneDown).length >= 3);
      check("a failure that is not Google's \"invalid_grant\" marks nothing: his connection still counts as working", (await connectionOf(tom))?.stoppedAt === null && (await entryRow(tom, both.callId))?.startsAt.getTime() === at(8, 20).getTime());
      google.failing.delete(tomLasting);
      await round();
      check("the next round does what was left: his entry is moved", (await entryRow(tom, both.callId))?.startsAt.getTime() === at(9, 20).getTime() && entriesIn(tomCalendar).find((one) => one.id === his!.id)?.start.dateTime === at(9, 20).toISOString());

      console.log("   …the round does not ask the switch, and stops without the secret");
      delete process.env.GOOGLE_CALENDAR;
      const fourth = await bookedCall(await person("guest"), maya, at(10, 9));
      await round();
      check("with the switch off again, a person who is connected is still served", !G.calendarConnectOpenFor(maya.email) && (await entryRow(maya, fourth.callId)) !== undefined);
      const fifth = await bookedCall(await person("guest"), maya, at(11, 9));
      process.env.CALENDAR_KEY_SECRET = "";
      const noSecret = sinceMark();
      await round();
      check("without the secret the round does nothing", askedSince(noSecret).length === 0 && (await entryRow(maya, fifth.callId)) === undefined);
      process.env.CALENDAR_KEY_SECRET = `${CHECK_SECRET}-another`;
      const wrongSecret = sinceMark();
      await round();
      check("with another secret no key can be unlocked: Google is asked nothing, and no connection is marked", askedSince(wrongSecret).length === 0 && (await connectionOf(maya))?.stoppedAt === null);
      process.env.CALENDAR_KEY_SECRET = CHECK_SECRET;
      await round();
      check("with the right secret back, the round goes on as before", (await entryRow(maya, fifth.callId)) !== undefined);
      process.env.GOOGLE_CALENDAR = "on";
    }

    // ----------------------------------------------------------------------
    console.log("\n5. When the connection stops working");
    {
      // Booked while Maya is still connected: her email carries no file. Only then does Google refuse her key.
      const between = await bookedCall(await person("guest"), maya, at(12, 9));
      check("booked while she is connected: no short email for her", (await emailOf(`accepted:${between.bookingId}:host`)) === undefined);
      const mayaLasting = K.unlockKey((await connectionOf(maya))!.lockedKey, CHECK_SECRET)!;
      google.refused.add(mayaLasting);
      const refusing = sinceMark();
      await round();
      const marked = await connectionOf(maya);
      check("Google refuses her key: the connection is marked as no longer working, and nothing else is asked for her", marked?.stoppedAt != null && askedSince(refusing).filter((one) => (one.form?.get("refresh_token") ?? "") === mayaLasting).length === 1 && !askedSince(refusing).some((one) => one.path.includes(encodeURIComponent(mayaCalendar))));
      check("the Account page's question now says \"stopped\", and her calls travel by email again", (await C.connectionStateOf(db, maya.id)) === "stopped" && (await W.calendarWayOf(db, maya.id)) === "email");
      check("no email was written about it", (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, maya.email), or(like(schema.emailOutbox.subject, "%Google%"), like(schema.emailOutbox.subject, "%calendar%"))))).length === 0);
      check("the call booked in between got no entry and no file: its page shows the button again", (await entryRow(maya, between.callId)) === undefined && (await onPage(maya, between.callId)).button !== null && (await onPage(maya, between.callId)).inCalendar === null);
      check("a call whose entry was written shows neither the button nor the line while the connection does not work", JSON.stringify(await onPage(maya, both.callId)) === JSON.stringify({ button: null, inCalendar: null }));
      const next = await bookedCall(await person("guest"), maya, at(13, 9));
      const short = await emailOf(`accepted:${next.bookingId}:host`);
      check("the next booking's email carries a file again, with the line about connecting (it is open for her)", readCalendarFile(short?.calendarFile)?.method === "REQUEST" && short?.body.includes("This email puts it into your calendar.\nConnect your calendar on your Account page and these emails stop.") === true, short?.body);
      const later = sinceMark();
      await round();
      check("the round asks Google nothing more for her", !askedSince(later).some((one) => (one.form?.get("refresh_token") ?? "") === mayaLasting || one.path.includes(encodeURIComponent(mayaCalendar))));

      console.log("   …our calendar is gone at Google");
      const gone = await person("gone");
      await connectOnWebsite(gone, "web-gone");
      const goneCalendar = (await connectionOf(gone))!.calendarId;
      const goneCall = await bookedCall(gone, maya, at(12, 9, 35));
      google.calendars.delete(goneCalendar);
      await round();
      check("the person removed our calendar on purpose: the connection is marked as no longer working, and no new calendar is made", (await connectionOf(gone))?.stoppedAt != null && (await entryRow(gone, goneCall.callId))?.writtenAt === null && !google.calendars.has(goneCalendar) && (await onPage(gone, goneCall.callId)).button !== null);

      console.log("   …she connects again");
      const comingOld = entriesIn(mayaCalendar).length;
      const reconnect = sinceMark();
      const againSaid = await connectOnWebsite(maya, "web-maya-again");
      const fresh = await connectionOf(maya);
      const deletes = askedSince(reconnect).filter((one) => one.method === "DELETE");
      check("connecting again makes a fresh calendar and a working connection, with our earlier rows gone", againSaid.said === "" && fresh?.stoppedAt === null && fresh.calendarId !== mayaCalendar && google.calendars.has(fresh.calendarId) && (await entryRows(maya)).length === 0);
      check("the coming entries are taken out of the earlier calendar, so that no call shows twice", comingOld > 0 && deletes.length >= comingOld && deletes.every((one) => one.path.includes(encodeURIComponent(mayaCalendar))) && entriesIn(mayaCalendar).length === 0, `${comingOld} entries, ${deletes.length} requests`);
      await round();
      const written = entriesIn(fresh!.calendarId);
      check("the round then writes the coming calls into the new calendar, the one booked in between included", written.some((one) => one.location.endsWith(between.callId)) && written.some((one) => one.location.endsWith(both.callId)) && (await onPage(maya, between.callId)).inCalendar === "google");
      check("but not the call whose invitation went to her by email meanwhile: it stays with the email", !written.some((one) => one.location.endsWith(next.callId)) && (await entryRow(maya, next.callId)) === undefined);
    }

    // ----------------------------------------------------------------------
    console.log("\n6. \"Unlink\"");
    {
      const connection = (await connectionOf(maya))!;
      // One call of hers is made to lie in the past, with its entry: a call that is over stays in the calendar.
      const [pastRow] = (await entryRows(maya)).slice(0, 1);
      await db.update(entries).set({ startsAt: new Date(Date.now() - DAY) }).where(and(eq(entries.userId, maya.id), eq(entries.callId, pastRow.callId)));
      const coming = (await entryRows(maya)).filter((row) => row.startsAt.getTime() > Date.now());
      const mark = sinceMark();
      await C.unlinkCalendar(maya.id, new Date());
      const asked = askedSince(mark);
      check("the coming entries are removed at Google, each by its own request, after one request for a short key", coming.length > 0 && asked.filter((one) => one.method === "DELETE").length === coming.length && asked.filter((one) => one.path === "/token").length === 1 && coming.every((row) => !google.calendars.get(connection.calendarId)!.has(row.entryId)));
      check("the entry of the call that is over stays in her calendar", google.calendars.get(connection.calendarId)!.has(pastRow.entryId));
      check("our rows and our copy of the key are deleted", (await connectionOf(maya)) === undefined && (await entryRows(maya)).length === 0);
      check("Google is asked to cancel nothing: no request to hand a key back, and none but the short key and the removals", asked.every((one) => (one.path === "/token" && one.form?.get("grant_type") === "refresh_token") || one.method === "DELETE") && !google.asked.some((one) => /revoke/i.test(one.path)));
      const after = await bookedCall(await person("guest"), maya, at(13, 9, 35));
      check("from then on her new calls travel in the email again, and the round writes nothing for her", readCalendarFile((await emailOf(`accepted:${after.bookingId}:host`))?.calendarFile)?.method === "REQUEST" && (await C.connectionStateOf(db, maya.id)) === "none" && (await onPage(maya, after.callId)).button !== null);
      const unlinked = sinceMark();
      await round();
      check("the round asks Google nothing for her", !askedSince(unlinked).some((one) => one.path.includes(encodeURIComponent(connection.calendarId))));

      console.log("   …while Google does not answer");
      const tomConnection = (await connectionOf(tom))!;
      const left = entriesIn(tomConnection.calendarId).length;
      google.failing.add(K.unlockKey(tomConnection.lockedKey, CHECK_SECRET)!);
      await C.unlinkCalendar(tom.id, new Date());
      check("our rows and our copy of the key are deleted all the same; what Google has stays there", (await connectionOf(tom)) === undefined && (await entryRows(tom)).length === 0 && left > 0 && entriesIn(tomConnection.calendarId).length === left);
      await C.unlinkCalendar(tom.id, new Date());
      check("unlinking with nothing connected does nothing", (await connectionOf(tom)) === undefined);
    }

    // ----------------------------------------------------------------------
    console.log("\n7. From the phone app: a try that says who it is for");
    {
      const started = (await C.startConnectFromApp({ userId: ana.id, now: new Date(), service: googleService }))!;
      const state = new URL(started.url).searchParams.get("state");
      const [tryRow] = await db.select().from(tries).where(eq(tries.id, started.tryId));
      check("the app is given Google's own page and the try's id; the value Google hands back is told apart by its shape", started.url.startsWith(`${STAND_IN}/o/oauth2/v2/auth?`) && C.isAppState(state) && !C.isAppState("a-website-value") && !C.isAppState(null));
      check("the try is written down for her, for ten minutes, and the value itself is kept nowhere", tryRow.userId === ana.id && Math.abs(tryRow.expiresAt.getTime() - Date.now() - 10 * MIN) < 5000 && tryRow.returnedAt === null && !JSON.stringify(tryRow).includes(state ?? "-"));

      const others = sinceMark();
      check("another person asking about her try is told nothing, and the try stays open", JSON.stringify(await C.connectTryState({ service: googleService, userId: tom.id, tryId: started.tryId, now: new Date() })) === JSON.stringify({ said: "", again: false }) && (await db.select().from(tries).where(eq(tries.id, started.tryId)))[0].returnedAt === null);
      await C.finishConnectFromApp({ service: googleService, code: "app-other", state: "app.a-value-nobody-was-given", refused: false, now: new Date() });
      await C.finishConnectFromApp({ service: googleService, code: "app-other", state: (state ?? "").replace(/^app\./, ""), refused: false, now: new Date() });
      check("a value nobody was given connects nothing, and Google is not asked", askedSince(others).length === 0 && (await connectionOf(ana)) === undefined);

      // The return: nobody is signed in to the website, and no cookie is read. The try says who it is for.
      const back = sinceMark();
      await C.finishConnectFromApp({ service: googleService, code: "app-ana", state, refused: false, now: new Date() });
      const row = await connectionOf(ana);
      check("the return connects her calendar with no sign-in of the website's: the try says who it is for", row?.service === "google" && row.stoppedAt === null && (K.unlockKey(row.lockedKey, CHECK_SECRET) ?? "").startsWith("lasting-app-ana-") && askedSince(back).length === 2);
      check("the app, asking as her, is told nothing: its screen's own line says it is connected", JSON.stringify(await C.connectTryState({ service: googleService, userId: ana.id, tryId: started.tryId, now: new Date() })) === JSON.stringify({ said: "", again: false }));
      const second = sinceMark();
      await C.finishConnectFromApp({ service: googleService, code: "app-ana-second", state, refused: false, now: new Date() });
      check("the same value a second time does nothing: Google is not asked again, and her connection is as it was", askedSince(second).length === 0 && (await connectionOf(ana))?.calendarId === row?.calendarId && (await connectionOf(ana))?.lockedKey === row?.lockedKey);
      check("nobody else got a connection from it", (await connectionOf(tom)) === undefined);

      console.log("   …tries that come to nothing");
      const late = (await C.startConnectFromApp({ userId: tom.id, now: new Date(Date.now() - 11 * MIN), service: googleService }))!;
      const lateMark = sinceMark();
      await C.finishConnectFromApp({ service: googleService, code: "app-late", state: new URL(late.url).searchParams.get("state"), refused: false, now: new Date() });
      check("a try that is more than ten minutes old connects nothing", askedSince(lateMark).length === 0 && (await connectionOf(tom)) === undefined);

      const closed = (await C.startConnectFromApp({ userId: tom.id, now: new Date(), service: googleService }))!;
      check("a try nobody came back for (he closed Google's page): asking about it ends it, with one sentence", JSON.stringify(await C.connectTryState({ service: googleService, userId: tom.id, tryId: closed.tryId, now: new Date() })) === JSON.stringify({ said: ACCOUNT_WORDS.calendarSaidNo, again: false }));
      const tooLate = sinceMark();
      await C.finishConnectFromApp({ service: googleService, code: "app-closed", state: new URL(closed.url).searchParams.get("state"), refused: false, now: new Date() });
      check("a return that comes after that connects nothing", askedSince(tooLate).length === 0 && (await connectionOf(tom)) === undefined);

      const no = (await C.startConnectFromApp({ userId: tom.id, now: new Date(), service: googleService }))!;
      await C.finishConnectFromApp({ service: googleService, code: null, state: new URL(no.url).searchParams.get("state"), refused: true, now: new Date() });
      check("a \"no\" on Google's screen: the app is told so, and nothing is connected", (await C.connectTryState({ service: googleService, userId: tom.id, tryId: no.tryId, now: new Date() })).said === ACCOUNT_WORDS.calendarSaidNo && (await connectionOf(tom)) === undefined);
      const failed = (await C.startConnectFromApp({ userId: tom.id, now: new Date(), service: googleService }))!;
      await C.finishConnectFromApp({ service: googleService, code: "bad-code", state: new URL(failed.url).searchParams.get("state"), refused: false, now: new Date() });
      check("a code Google will not take: the app is told that nothing was connected", JSON.stringify(await C.connectTryState({ service: googleService, userId: tom.id, tryId: failed.tryId, now: new Date() })) === JSON.stringify({ said: ACCOUNT_WORDS.calendarNotConnected, again: false }));
      const under = (await C.startConnectFromApp({ userId: tom.id, now: new Date(), service: googleService }))!;
      await db.update(tries).set({ returnedAt: new Date() }).where(eq(tries.id, under.tryId));
      check("while a return is still asking Google, the app is told to ask again in a moment", JSON.stringify(await C.connectTryState({ service: googleService, userId: tom.id, tryId: under.tryId, now: new Date() })) === JSON.stringify({ said: "", again: true }));
      check("and not for ever: after a minute it is told that nothing was connected", JSON.stringify(await C.connectTryState({ service: googleService, userId: tom.id, tryId: under.tryId, now: new Date(Date.now() + 61_000) })) === JSON.stringify({ said: ACCOUNT_WORDS.calendarNotConnected, again: false }));
      check("a try's id that is none, or no id at all, says nothing", JSON.stringify(await C.connectTryState({ service: googleService, userId: tom.id, tryId: randomUUID(), now: new Date() })) === JSON.stringify({ said: "", again: false }) && JSON.stringify(await C.connectTryState({ service: googleService, userId: tom.id, tryId: "not-an-id", now: new Date() })) === JSON.stringify({ said: "", again: false }));
    }

    // ----------------------------------------------------------------------
    console.log("\n7b. Answers that get lost, an unlink in between, and an entry Google will not remove");
    {
      // A host of their own, so that no time here meets a call from the steps above.
      const host = await person("second-host");
      await makeHost(host, "Second Host");
      const late = await person("late");
      await connectOnWebsite(late, "web-late");
      const lateCalendar = (await connectionOf(late))!.calendarId;
      const inLate = (callId: string) => entriesIn(lateCalendar).find((one) => one.location.endsWith(callId));

      const lost = await bookedCall(late, host, at(6, 9));
      google.lose = { calendar: lateCalendar, times: 1 };
      await round();
      check('Google takes an entry and its answer gets lost: our row says "asked, not known", and the page does not say the call is in the calendar', inLate(lost.callId) !== undefined && (await entryRow(late, lost.callId))?.writtenAt === null && (await onPage(late, lost.callId)).inCalendar === null);
      await move(lost.callId, host, late, 6, 10);
      await round();
      const lostRow = await entryRow(late, lost.callId);
      check("the call was moved before the next round: still one entry, now at the call's new time, and our row says it is written", entriesIn(lateCalendar).length === 1 && inLate(lost.callId)?.start.dateTime === at(6, 10).toISOString() && lostRow?.writtenAt != null && lostRow.startsAt.getTime() === at(6, 10).getTime() && (await onPage(late, lost.callId)).inCalendar === "google");

      const lostThenOff = await bookedCall(late, host, at(7, 9));
      google.lose = { calendar: lateCalendar, times: 1 };
      await round();
      const there = inLate(lostThenOff.callId) !== undefined;
      await cancel(lostThenOff.callId, "customer");
      await round();
      check("an answer got lost and the call was cancelled before the next round: the entry is taken out all the same", there && inLate(lostThenOff.callId) === undefined && (await entryRow(late, lostThenOff.callId)) === undefined);
      google.lose = null;

      const between = await bookedCall(late, host, at(8, 9));
      google.duringWrite = { calendar: lateCalendar, run: () => C.unlinkCalendar(late.id, new Date()) };
      await round();
      check("she unlinks while Google is being asked: the entry that was just written is taken out again, and nothing of hers is left with us", google.duringWrite === null && inLate(between.callId) === undefined && (await entryRows(late)).length === 0 && (await connectionOf(late)) === undefined);

      const stuck = await person("stuck");
      await connectOnWebsite(stuck, "web-stuck");
      const stuckCalendar = (await connectionOf(stuck))!.calendarId;
      const inStuck = (callId: string) => entriesIn(stuckCalendar).find((one) => one.location.endsWith(callId));
      const off = await bookedCall(stuck, host, at(10, 9));
      await round();
      const offId = inStuck(off.callId)?.id ?? "";
      await cancel(off.callId, "customer");
      const next = await bookedCall(stuck, host, at(11, 9));
      google.wontRemove.add(offId);
      await round();
      check("an entry Google will not remove does not hold up the person's other entries, and marks nothing", offId !== "" && inStuck(next.callId) !== undefined && (await entryRow(stuck, next.callId))?.writtenAt != null && (await entryRow(stuck, off.callId)) !== undefined && (await connectionOf(stuck))?.stoppedAt === null);
      const dayLater = sinceMark();
      await runCalendarRound(new Date(at(10, 9).getTime() + 25 * 60 * 60_000));
      check("a day after that call's time the round has stopped asking about it", !askedSince(dayLater).some((one) => one.path.includes(encodeURIComponent(stuckCalendar))));
      google.wontRemove.delete(offId);
      await round();
      check("once Google takes the removal, the entry of the cancelled call is gone", inStuck(off.callId) === undefined && (await entryRow(stuck, off.callId)) === undefined);
    }

    // ----------------------------------------------------------------------
    console.log("\n8. A wiped account");
    {
      const wiped = await person("wiped");
      await connectOnWebsite(wiped, "web-wiped");
      const call = await bookedCall(wiped, maya, at(12, 10, 10));
      await round();
      await C.startConnectFromApp({ userId: wiped.id, now: new Date(), service: googleService });
      check("before: the account has a connection, an entry and a try", (await connectionOf(wiped)) !== undefined && (await entryRow(wiped, call.callId)) !== undefined && (await db.select().from(tries).where(eq(tries.userId, wiped.id))).length === 1);
      // Deleted by its owner 30 days ago, with its coming call cancelled then, as the closing does.
      await cancel(call.callId, "customer");
      const deletedAt = new Date(Date.now() - 30 * DAY);
      await db.update(schema.user).set({ closedAt: deletedAt, deletedByOwnerAt: deletedAt }).where(eq(schema.user.id, wiped.id));
      const outcome = await Wiping.wipe(wiped.id, new Date(), { idCheckRemoved: async () => "removed", customerRemoved: async () => true });
      const left = [(await db.select().from(connections).where(eq(connections.userId, wiped.id))).length, (await db.select().from(entries).where(eq(entries.userId, wiped.id))).length, (await db.select().from(tries).where(eq(tries.userId, wiped.id))).length];
      check("after the wipe nothing of it is left in any of the three tables", outcome !== "not_due" && left.join(",") === "0,0,0", `${outcome}; ${left.join(",")}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n8b. Outlook (plans/145-calls-in-your-own-calendar/04-connect-outlook.md)");
    {
      const olive = await person("olive");
      await makeHost(olive, `Olive Stone ${RUN}`);
      const oliveShown = `Olive Stone ${RUN}`;
      const pat = await person("pat");
      const local = (moment: Date) => moment.toISOString().slice(0, 19);
      const outlookKey = async (who: Person) => K.unlockKey((await connectionOf(who))?.lockedKey ?? "", CHECK_SECRET) ?? "";

      // The switch.
      delete process.env.GOOGLE_CALENDAR;
      delete process.env.GOOGLE_CALENDAR_TESTERS;
      const settings = Ms.microsoftCalendarSettings();
      check("the settings are there, Microsoft is reached at the stand-in on this computer, and the return address is the site's own with the fixed path", settings !== null && settings.at.login === `${STAND_IN}/common/oauth2/v2.0` && settings.at.graph === `${STAND_IN}/v1.0` && settings.returnUrl === `${SITE}/api/calendar/microsoft/return`, settings?.returnUrl);
      check("with the switch off and no named test person, connecting Outlook is open for nobody", !outlookService.openFor(pat.email) && !S.anyCalendarOpenFor(pat.email));
      process.env.GOOGLE_CALENDAR = "on";
      check("Google's switch does not open Outlook", !outlookService.openFor(pat.email) && googleService.openFor(pat.email));
      delete process.env.GOOGLE_CALENDAR;
      process.env.OUTLOOK_CALENDAR_TESTERS = pat.email;
      check("a named test person can connect Outlook while the switch is off; nobody else can, and it opens no Google", outlookService.openFor(pat.email) && !outlookService.openFor(olive.email) && !googleService.openFor(pat.email) && S.anyCalendarOpenFor(pat.email));
      delete process.env.OUTLOOK_CALENDAR_TESTERS;
      process.env.OUTLOOK_CALENDAR = "on";
      check("the switch opens it for everybody", outlookService.openFor(olive.email));
      process.env.OUTLOOK_CALENDAR_STAND_IN = "http://example.test:3451";
      check("a stand-in address that is not this computer's switches Outlook off altogether", Ms.microsoftCalendarSettings() === null && !outlookService.openFor(pat.email) && !outlookService.ready());
      process.env.OUTLOOK_CALENDAR_STAND_IN = STAND_IN;

      // Connecting.
      const view = await C.yourCalendarOf(db, { ...pat, paused: false });
      check("with nothing connected, the part has a button for each service and no line", JSON.stringify(view?.buttons.map((one) => one.label)) === JSON.stringify(["Connect Outlook"]) && view?.line === null && view.state === "none", JSON.stringify(view));
      process.env.GOOGLE_CALENDAR = "on";
      check("with both switches on: \"Connect Google Calendar\", then \"Connect Outlook\"; a paused person gets no part", JSON.stringify((await C.yourCalendarOf(db, { ...pat, paused: false }))?.buttons.map((one) => `${one.service}:${one.label}`)) === JSON.stringify(["google:Connect Google Calendar", "microsoft:Connect Outlook"]) && (await C.yourCalendarOf(db, { ...pat, paused: true })) === null);

      const none = sinceMark();
      const crossed = await connectOnWebsite(pat, "ms-pat", (back) => (back.note = writeNote("google-calendar", { state: back.state ?? "", userId: pat.id, expiresAt: new Date(Date.now() + 5 * MIN) }, process.env.BETTER_AUTH_SECRET!)), outlookService);
      const sentTo = new URL(crossed.url);
      check("a person is sent to Microsoft's own screen, for the one permission, asked which account, and never with our secret", `${sentTo.origin}${sentTo.pathname}` === `${STAND_IN}/common/oauth2/v2.0/authorize` && sentTo.searchParams.get("scope") === OUTLOOK_SCOPE && sentTo.searchParams.get("prompt") === "select_account" && sentTo.searchParams.get("client_id") === "pretend-outlook-client" && sentTo.searchParams.get("redirect_uri") === `${SITE}/api/calendar/microsoft/return` && !crossed.url.includes("pretend-outlook-secret"));
      check("a note written for connecting Google Calendar is none for Outlook: nothing connected, Microsoft not asked", crossed.said === ACCOUNT_WORDS.outlookNotConnected && askedSince(none).length === 0 && (await connectionOf(pat)) === undefined);
      const stopped = [
        ["a \"no\" on Microsoft's screen", await connectOnWebsite(pat, "ms-pat", (back) => { back.refused = true; back.code = null; }, outlookService), ACCOUNT_WORDS.outlookSaidNo],
        ["another value than the one we gave", await connectOnWebsite(pat, "ms-pat", (back) => (back.state = "another-value"), outlookService), ACCOUNT_WORDS.outlookNotConnected],
        ["another person signed in", await connectOnWebsite(pat, "ms-pat", (back) => (back.userId = olive.id), outlookService), ACCOUNT_WORDS.outlookNotConnected],
      ] as const;
      for (const [label, got, words] of stopped) check(`${label}: nothing connected, in Outlook's own words`, got.said === words, got.said);
      check("and Microsoft was asked nothing for any of them", askedSince(none).length === 0 && (await connectionOf(pat)) === undefined && (await connectionOf(olive)) === undefined);
      for (const code of ["bad-code", "unticked-permission", "no-lasting-key"]) {
        const got = await connectOnWebsite(pat, code, undefined, outlookService);
        check(`a code that comes to nothing (${code}): nothing connected`, got.said === ACCOUNT_WORDS.outlookNotConnected && (await connectionOf(pat)) === undefined, got.said);
      }
      const connecting = sinceMark();
      const good = await connectOnWebsite(pat, "ms-pat", undefined, outlookService);
      const row = await connectionOf(pat);
      check("a good return connects Outlook with one request (the code for the keys): no calendar is made, the main one is used", good.said === "" && row?.service === "microsoft" && row.calendarId === "main" && row.stoppedAt === null && askedSince(connecting).length === 1 && askedSince(connecting)[0].path === "/common/oauth2/v2.0/token" && askedSince(connecting)[0].form?.get("client_secret") === "pretend-outlook-secret" && !askedSince(connecting)[0].path.includes("secret"));
      check("the lasting key is kept locked: it opens with the secret, and not without", (await outlookKey(pat)) === lastingOf("ms-pat") && (await outlookKey(pat)).startsWith("ms-lasting-ms-pat-") && K.unlockKey(row?.lockedKey ?? "", `${CHECK_SECRET}x`) === null && !(row?.lockedKey ?? "").includes("ms-lasting"));
      const shown = await C.yourCalendarOf(db, { ...pat, paused: false });
      check("the part now says \"Connected to Outlook.\" with \"Unlink Outlook?\", and has no button: one calendar for each person", shown?.line === "Connected to Outlook." && shown.unlinkAsk === "Unlink Outlook?" && shown.buttons.length === 0);

      // The round.
      const call = await bookedCall(pat, olive, at(3, 9));
      const yes = await emailOf(`accepted:${call.bookingId}:customer`);
      check("connected to Outlook, the email about his newly booked call carries no file", yes !== undefined && yes.calendarFile === null);
      const keyBefore = await outlookKey(pat);
      const write = sinceMark();
      await round();
      const asked = askedSince(write);
      const event = eventsOf("ms-pat")[0];
      check("the round asks Microsoft twice: for a fresh short key from the lasting one, then to add the event to his main calendar", asked.length === 2 && asked[0].path === "/common/oauth2/v2.0/token" && asked[0].form?.get("refresh_token") === keyBefore && asked[1].method === "POST" && asked[1].path === "/v1.0/me/events" && (asked[1].key ?? "").startsWith("ms-short-"));
      check("the new lasting key Microsoft handed out is kept in place of the old one, locked", (await outlookKey(pat)) === lastingOf("ms-pat") && (await outlookKey(pat)) !== keyBefore);
      check("one event: its title names the other person, its place is the call's page, its text is the one sentence and the address", eventsOf("ms-pat").length === 1 && event?.subject === `Call with ${oliveShown} (${APP_NAME})` && event.location.displayName === `${SITE}/calls/${call.callId}` && event.body.content === `${CALENDAR_SENTENCE}\n${SITE}/calls/${call.callId}` && event.body.contentType === "text", JSON.stringify(event));
      check("its start and end are the call's own moments, in world time", event?.start.dateTime === local(at(3, 9)) && event.start.timeZone === "UTC" && event.end.dateTime === local(at(3, 9, 30)) && event.end.timeZone === "UTC");
      check("it has no guest, no address of anybody, and nothing about money: only these fields", Object.keys(event ?? {}).sort().join(",") === "body,end,id,location,start,subject,transactionId" && !/@/.test(JSON.stringify(event)) && !/\$|held|pay|charge|price|attendee/i.test(JSON.stringify(event)));
      check("we wrote down the event's number as Microsoft chose it, and that it is written", (await entryRow(pat, call.callId))?.entryId === event?.id && (await entryRow(pat, call.callId))?.writtenAt != null);
      check("his call's page says it is in his Outlook calendar, in the button's place", JSON.stringify(await onPage(pat, call.callId)) === JSON.stringify({ button: null, inCalendar: "microsoft" }));
      const again = sinceMark();
      await round();
      check("a second round asks Microsoft nothing and makes no second event", askedSince(again).length === 0 && eventsOf("ms-pat").length === 1);

      await move(call.callId, pat, olive, 3, 10);
      const moving = sinceMark();
      await round();
      check("a moved call moves the same event", atMicrosoft(askedSince(moving)).some((one) => one.method === "PATCH" && one.path === `/v1.0/me/events/${encodeURIComponent(event?.id ?? "")}`) && eventsOf("ms-pat").length === 1 && eventsOf("ms-pat")[0].start.dateTime === local(at(3, 10)) && eventsOf("ms-pat")[0].end.dateTime === local(at(3, 10, 30)));
      await cancel(call.callId, "customer");
      await round();
      check("a cancelled call's event is removed, and our row with it", eventsOf("ms-pat").length === 0 && (await entryRow(pat, call.callId)) === undefined);

      // Answers that get lost.
      const lost = await bookedCall(pat, olive, at(4, 9));
      microsoft.lose = 1;
      await round();
      check("an answer that gets lost: Microsoft has the event, and our row says \"asked, not known\"", eventsOf("ms-pat").length === 1 && (await entryRow(pat, lost.callId))?.writtenAt === null && (await entryRow(pat, lost.callId))?.entryId === "");
      await move(lost.callId, pat, olive, 4, 10);
      await round();
      check("asked again (and the call moved in between): no second event, and its number is written down, with the start it was first asked with", eventsOf("ms-pat").length === 1 && (await entryRow(pat, lost.callId))?.entryId === eventsOf("ms-pat")[0].id && (await entryRow(pat, lost.callId))?.writtenAt != null && (await entryRow(pat, lost.callId))?.startsAt.getTime() === at(4, 9).getTime());
      await round();
      check("the next round moves that one event to the call's time as it is now", eventsOf("ms-pat").length === 1 && eventsOf("ms-pat")[0].start.dateTime === local(at(4, 10)) && (await entryRow(pat, lost.callId))?.startsAt.getTime() === at(4, 10).getTime());
      await cancel(lost.callId, "customer");
      await round();
      check("and it is removed when the call is cancelled", eventsOf("ms-pat").length === 0);

      const lostThenOff = await bookedCall(pat, olive, at(5, 9));
      microsoft.lose = 1;
      await round();
      await cancel(lostThenOff.callId, "customer");
      const takingOut = sinceMark();
      await round();
      check("an answer that gets lost, and the call cancelled before the next round: the event is found again and taken out, with no request to move it first", eventsOf("ms-pat").length === 0 && (await entryRow(pat, lostThenOff.callId)) === undefined && !atMicrosoft(askedSince(takingOut)).some((one) => one.method === "PATCH"));

      // The other answer Microsoft may give to a repeated request.
      microsoft.onRepeat = "conflict";
      const unknown = await bookedCall(pat, olive, at(6, 9));
      microsoft.lose = 1;
      await round();
      await round();
      check("if Microsoft answers a repeated request with \"this exists already\": still one event, written down without its number", eventsOf("ms-pat").length === 1 && (await entryRow(pat, unknown.callId))?.entryId === "" && (await entryRow(pat, unknown.callId))?.writtenAt != null);
      const quiet = sinceMark();
      await round();
      check("and the round does not ask about it again", askedSince(quiet).length === 0);
      await cancel(unknown.callId, "customer");
      const leaving = sinceMark();
      await round();
      check("such an event cannot be removed by us (the limit written in the plan): our row goes, nothing is asked, the event stays", (await entryRow(pat, unknown.callId)) === undefined && !atMicrosoft(askedSince(leaving)).some((one) => one.method === "DELETE") && eventsOf("ms-pat").length === 1);
      microsoft.onRepeat = "same";
      microsoft.accounts.get("ms-pat")?.clear();

      // A failing Microsoft, and a key that rests.
      const waits = await bookedCall(pat, olive, at(7, 9));
      microsoft.eventsDown = 503;
      await round();
      check("a Microsoft that fails changes nothing and marks nothing", eventsOf("ms-pat").length === 0 && (await connectionOf(pat))?.stoppedAt === null && (await entryRow(pat, waits.callId))?.writtenAt === null);
      microsoft.eventsDown = null;
      await round();
      check("and the event is written at the next round", eventsOf("ms-pat").length === 1 && (await entryRow(pat, waits.callId))?.writtenAt != null);

      const resting = sinceMark();
      await db.update(connections).set({ keyUsedAt: new Date(Date.now() - 10 * DAY) }).where(eq(connections.userId, pat.id));
      await round();
      check("a key used ten days ago, and nothing to write: Microsoft is asked nothing", askedSince(resting).length === 0);
      await db.update(connections).set({ keyUsedAt: new Date(Date.now() - 31 * DAY) }).where(eq(connections.userId, pat.id));
      const rested = await outlookKey(pat);
      await round();
      const renewed = await connectionOf(pat);
      check("a key that rested for a month is used once, with nothing to write: one request, a new key kept, and the day written down", askedSince(resting).length === 1 && askedSince(resting)[0].path === "/common/oauth2/v2.0/token" && (await outlookKey(pat)) === lastingOf("ms-pat") && (await outlookKey(pat)) !== rested && Date.now() - (renewed?.keyUsedAt?.getTime() ?? 0) < MIN);
      const gina = await person("gina");
      await connectOnWebsite(gina, "web-gina");
      await db.update(connections).set({ keyUsedAt: null, connectedAt: new Date(Date.now() - 40 * DAY) }).where(eq(connections.userId, gina.id));
      const googles = sinceMark();
      await round();
      check("Google's key does not run out so: a Google connection that rested is asked nothing", askedSince(googles).length === 0);
      await C.unlinkCalendar(gina.id, new Date());

      // One connection for each person: one service replaces the other.
      const sam = await person("sam");
      await connectOnWebsite(sam, "web-sam");
      const samGoogle = (await connectionOf(sam))!.calendarId;
      const both = await bookedCall(sam, olive, at(8, 9));
      await round();
      check("a person with Google Calendar connected has the call there", entriesIn(samGoogle).length === 1 && JSON.stringify(await onPage(sam, both.callId)) === JSON.stringify({ button: null, inCalendar: "google" }));
      const swap = sinceMark();
      const toOutlook = await connectOnWebsite(sam, "ms-sam", undefined, outlookService);
      check("connecting Outlook replaces Google Calendar: the coming entry is taken out of Google with Google's own key, and the connection is Outlook's", toOutlook.said === "" && (await connectionOf(sam))?.service === "microsoft" && entriesIn(samGoogle).length === 0 && askedSince(swap).some((one) => one.method === "DELETE" && one.path.startsWith("/calendar/v3/calendars/") && (one.key ?? "").startsWith("short-")) && (await entryRows(sam)).length === 0);
      await round();
      check("the round then writes the coming call into Outlook: the call is in one calendar, never in two", eventsOf("ms-sam").length === 1 && entriesIn(samGoogle).length === 0 && JSON.stringify(await onPage(sam, both.callId)) === JSON.stringify({ button: null, inCalendar: "microsoft" }));
      const swapBack = sinceMark();
      await connectOnWebsite(sam, "web-sam-2");
      check("and the other way round: connecting Google Calendar takes the event out of Outlook with Outlook's own key", (await connectionOf(sam))?.service === "google" && eventsOf("ms-sam").length === 0 && atMicrosoft(askedSince(swapBack)).some((one) => one.method === "DELETE" && (one.key ?? "").startsWith("ms-short-")));
      await round();
      check("the call is then in the new Google calendar alone", entriesIn((await connectionOf(sam))!.calendarId).length === 1 && eventsOf("ms-sam").length === 0);
      await C.unlinkCalendar(sam.id, new Date());

      // Replacing, when the earlier service cannot be asked; another account of the same service; a mark for a connection that is gone.
      const ruth = await person("ruth");
      await connectOnWebsite(ruth, "web-ruth");
      const ruthGoogle = (await connectionOf(ruth))!;
      const kept = await bookedCall(ruth, olive, at(12, 9));
      await round();
      const ruthLasting = K.unlockKey(ruthGoogle.lockedKey, CHECK_SECRET)!;
      google.failing.add(ruthLasting);
      const notNow = await connectOnWebsite(ruth, "ms-ruth", undefined, outlookService);
      check("while Google cannot be asked for its key, Outlook does not replace it: nothing is changed, and she is told to try again", notNow.said === ACCOUNT_WORDS.outlookNotConnected && (await connectionOf(ruth))?.service === "google" && (await connectionOf(ruth))?.lockedKey === ruthGoogle.lockedKey && entriesIn(ruthGoogle.calendarId).length === 1 && (await entryRow(ruth, kept.callId))?.writtenAt != null && eventsOf("ms-ruth").length === 0);
      google.failing.delete(ruthLasting);
      await connectOnWebsite(ruth, "ms-ruth", undefined, outlookService);
      await round();
      check("once Google answers again, Outlook replaces it and the call is in Outlook alone", entriesIn(ruthGoogle.calendarId).length === 0 && eventsOf("ms-ruth").length === 1);
      const firstAccount = (await connectionOf(ruth))!;
      await connectOnWebsite(ruth, "ms-ruth-other", undefined, outlookService);
      check("connecting another Outlook account takes the event out of the first account, with the first account's own key", eventsOf("ms-ruth").length === 0 && (await entryRows(ruth)).length === 0);
      await round();
      check("and the round writes the call into the new account alone", eventsOf("ms-ruth-other").length === 1 && eventsOf("ms-ruth").length === 0);
      await C.markStopped(firstAccount, new Date());
      check("a refusal that comes back for a connection she has since replaced does not mark her new one", (await connectionOf(ruth))?.stoppedAt === null);
      await C.unlinkCalendar(ruth.id, new Date());
      check("\"Unlink\" takes the event out of the account that is connected", eventsOf("ms-ruth-other").length === 0);

      const real = process.env.DATABASE_URL!;
      process.env.DATABASE_URL = `${real}${real.includes("?") ? "&" : "?"}database=another_database`;
      check("a database address that names another database after a question mark is never one for checking: the stand-in is refused", Ms.microsoftCalendarSettings() === null && G.googleCalendarSettings() === null);
      process.env.DATABASE_URL = real;
      check("with the address as it was, the settings are back", Ms.microsoftCalendarSettings() !== null && G.googleCalendarSettings() !== null);

      // From the phone app.
      const una = await person("una");
      const forGoogle = (await C.startConnectFromApp({ userId: una.id, now: new Date(), service: googleService }))!;
      const crossing = sinceMark();
      await C.finishConnectFromApp({ service: outlookService, code: "ms-una-crossed", state: new URL(forGoogle.url).searchParams.get("state"), refused: false, now: new Date() });
      check("a try started for Google Calendar is none at Microsoft's return: nothing asked, nothing connected, the try still open", askedSince(crossing).length === 0 && (await connectionOf(una)) === undefined && (await db.select().from(tries).where(eq(tries.id, forGoogle.tryId)))[0]?.returnedAt === null);
      const forOutlook = (await C.startConnectFromApp({ userId: una.id, now: new Date(), service: outlookService }))!;
      const appUrl = new URL(forOutlook.url);
      await C.finishConnectFromApp({ service: outlookService, code: "ms-una", state: appUrl.searchParams.get("state"), refused: false, now: new Date() });
      check("a try from the app connects Outlook without the website's sign-in, and the app is told nothing: its own line says it", `${appUrl.origin}${appUrl.pathname}` === `${STAND_IN}/common/oauth2/v2.0/authorize` && (await connectionOf(una))?.service === "microsoft" && JSON.stringify(await C.connectTryState({ service: outlookService, userId: una.id, tryId: forOutlook.tryId, now: new Date() })) === JSON.stringify({ said: "", again: false }));
      const closed = (await C.startConnectFromApp({ userId: una.id, now: new Date(), service: outlookService }))!;
      check("a try she closed Microsoft's page on: one sentence, in Outlook's words", JSON.stringify(await C.connectTryState({ service: outlookService, userId: una.id, tryId: closed.tryId, now: new Date() })) === JSON.stringify({ said: ACCOUNT_WORDS.outlookSaidNo, again: false }));

      // A key Microsoft no longer takes; "Unlink".
      const coming = await bookedCall(una, olive, at(9, 9));
      await round();
      check("her coming call is in her Outlook calendar", eventsOf("ms-una").length === 1);
      const unlinking = sinceMark();
      await C.unlinkCalendar(una.id, new Date());
      check("\"Unlink\" takes the coming event out of her Outlook calendar and deletes our rows and our copy of the key", eventsOf("ms-una").length === 0 && (await connectionOf(una)) === undefined && (await entryRows(una)).length === 0 && atMicrosoft(askedSince(unlinking)).some((one) => one.method === "DELETE"));
      check("the call stands, and its page has the button again", (await callRow(coming.callId)).cancelledAt === null && (await onPage(una, coming.callId)).button !== null);

      microsoft.refused.add("ms-pat");
      const after = await bookedCall(pat, olive, at(10, 9));
      await round();
      const stoppedView = await C.yourCalendarOf(db, { ...pat, paused: false });
      check("a key Microsoft no longer takes marks the connection, and nothing more is asked for him", (await connectionOf(pat))?.stoppedAt != null && (await entryRow(pat, after.callId)) === undefined);
      check("the part then says so, with Google's button and \"Connect again\" for Outlook", stoppedView?.line === "Your Outlook calendar is no longer connected." && stoppedView.unlinkAsk === null && JSON.stringify(stoppedView.buttons.map((one) => `${one.service}:${one.label}`)) === JSON.stringify(["google:Connect Google Calendar", "microsoft:Connect again"]), JSON.stringify(stoppedView));
      microsoft.refused.delete("ms-pat");
      const nextEmail = await bookedCall(pat, olive, at(11, 9));
      check("and his next email carries a file again", (await emailOf(`accepted:${nextEmail.bookingId}:customer`))?.calendarFile != null);
      microsoft.eventsDown = 500;
      await C.unlinkCalendar(pat.id, new Date());
      microsoft.eventsDown = null;
      check("\"Unlink\" deletes our rows also for a connection that no longer works", (await connectionOf(pat)) === undefined && (await entryRows(pat)).length === 0);
      const quietRound = sinceMark();
      await round();
      check("with everybody unlinked the round asks nobody anything", askedSince(quietRound).length === 0);
      delete process.env.GOOGLE_CALENDAR;
      delete process.env.OUTLOOK_CALENDAR;
    }

    // ----------------------------------------------------------------------
    console.log("\n8c. Subscribe in Apple Calendar (plans/145-calls-in-your-own-calendar/05-icloud.md)");
    {
      const ona = await person("ona");
      await makeHost(ona, `Ona Reed ${RUN}`);
      const onaShown = `Ona Reed ${RUN}`;
      const ava = await person("ava");
      const secretOf = (url: string | null) => (url ?? "").split("/").pop() ?? "";
      const stamp = (moment: Date) => moment.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
      // A long line of the file is folded; unfolded here before it is read.
      const eventsIn = (file: string | null) => (file ?? "").replace(/\r\n /g, "").split("BEGIN:VEVENT").slice(1);
      const eventOf = (file: string | null, callId: string) => eventsIn(file).find((one) => one.includes(`/calls/${callId}`));

      check("with the switch off and no named test person, subscribing is open for nobody", !A.appleCalendarOpenFor(ava.email) && !S.anyCalendarOpenFor(ava.email));
      process.env.APPLE_CALENDAR_TESTERS = ava.email;
      check("a named test person can subscribe while the switch is off; nobody else can", A.appleCalendarOpenFor(ava.email) && !A.appleCalendarOpenFor(ona.email));
      check("Apple's Calendar alone does not make the host's short email point to the Account page: its button is not on every device", !S.anyCalendarOpenFor(ava.email));
      delete process.env.APPLE_CALENDAR_TESTERS;
      process.env.APPLE_CALENDAR = "on";
      process.env.GOOGLE_CALENDAR = "on";
      process.env.OUTLOOK_CALENDAR = "on";
      check("the website shows Apple's button only to a browser on an Apple device", JSON.stringify((await C.yourCalendarOf(db, { ...ava, paused: false, appleDevice: false }))?.buttons.map((one) => one.service)) === JSON.stringify(["google", "microsoft"]));
      check("with every switch on, the part has three buttons, Apple's last", JSON.stringify((await C.yourCalendarOf(db, { ...ava, paused: false }))?.buttons.map((one) => `${one.service}:${one.label}`)) === JSON.stringify(["google:Connect Google Calendar", "microsoft:Connect Outlook", "apple:Subscribe in Apple Calendar"]));

      // The press, and Apple's first fetch.
      const nothing = sinceMark();
      const url = await F.startSubscription({ userId: ava.id, now: new Date() });
      const secret = secretOf(url);
      check("the press gives an address that begins with \"webcal\", on the site's own name, with a long secret at its end", url === `webcal://${new URL(SITE).host}/api/calendar/feed/${secret}` && A.isFeedSecret(secret));
      check("the press alone changes nothing: no connection, and her emails still carry the file", (await connectionOf(ava)) === undefined && (await W.calendarWayOf(db, ava.id)) === "email");
      const byEmail = await bookedCall(ava, ona, at(3, 9));
      check("a call booked before Apple has fetched travels by email, with its file", (await emailOf(`accepted:${byEmail.bookingId}:customer`))?.calendarFile != null);
      check("a secret that is none, or of the right shape and unknown, gets nothing", (await F.feedFor("short", new Date())) === null && (await F.feedFor("x".repeat(43), new Date())) === null && (await connectionOf(ava)) === undefined);
      const preview = await F.feedFor(secret, new Date());
      check("Apple's first fetch is its preview, before she has said yes: it gets the list, and nothing changes", preview !== null && preview.includes(`X-WR-CALNAME:${APP_NAME}\r\n`) && (await connectionOf(ava)) === undefined && (await W.calendarWayOf(db, ava.id)) === "email");
      const first = await F.feedFor(secret, new Date());
      const row = await connectionOf(ava);
      check("the next fetch makes the subscription: a connection of the service \"apple\", found by the secret's fingerprint", first !== null && row?.service === "apple" && row.calendarId === A.feedPrint(secret) && row.stoppedAt === null && row.keyUsedAt !== null);
      check("the secret itself is kept nowhere: not in the connection, and not in the note of the try", !JSON.stringify(row).includes(secret) && row?.lockedKey === "" && !(await db.select().from(tries).where(eq(tries.userId, ava.id))).some((one) => JSON.stringify(one).includes(secret)));
      check("neither Google nor Microsoft was asked anything", askedSince(nothing).length === 0);
      check("the list is a calendar named after the app", (first ?? "").startsWith("BEGIN:VCALENDAR\r\n") && (first ?? "").includes(`X-WR-CALNAME:${APP_NAME}\r\n`) && (first ?? "").endsWith("END:VCALENDAR\r\n"));
      check("the call that already travels by email is not on it: it stays with the email", eventsIn(first).length === 0 && JSON.stringify(await onPage(ava, byEmail.callId)) === JSON.stringify({ button: null, inCalendar: null }));
      const shown = await C.yourCalendarOf(db, { ...ava, paused: false });
      check("the part now says \"Subscribed in Apple Calendar.\" with \"Unlink Apple Calendar?\", and has no button", shown?.line === "Subscribed in Apple Calendar." && shown.unlinkAsk === "Unlink Apple Calendar?" && shown.buttons.length === 0);

      // What the list holds. (The host subscribes too, before the calls are booked: a call stays with the way that first delivered it.)
      const hostList = secretOf(await F.startSubscription({ userId: ona.id, now: new Date() }));
      await F.feedFor(hostList, new Date());
      await F.feedFor(hostList, new Date());
      const mine = await bookedCall(ava, ona, at(4, 9));
      const others = await bookedCall(await person("eve"), ona, at(4, 9, 35));
      const waiting = await request(ava, ona, at(5, 9));
      check("subscribed, the email about her newly booked call carries no file", (await emailOf(`accepted:${mine.bookingId}:customer`))?.calendarFile === null);
      const list = await F.feedFor(secret, new Date());
      const event = eventOf(list, mine.callId) ?? "";
      check("her newly booked call is on the list, and nobody else's call, and no request that still waits", eventsIn(list).length === 1 && event !== "" && eventOf(list, others.callId) === undefined && !(list ?? "").includes(waiting.id));
      check("the entry names the other person, the call's own moments and its page", event.includes(`SUMMARY:Call with ${onaShown} (${APP_NAME})\r\n`) && event.includes(`DTSTART:${stamp(at(4, 9))}\r\n`) && event.includes(`DTEND:${stamp(at(4, 9, 30))}\r\n`) && event.includes(`/calls/${mine.callId}`) && event.includes(`UID:call-${mine.callId}-customer`) && event.includes("STATUS:CONFIRMED\r\n"));
      check("the list has no guest, no sender, no address of anybody, and nothing about money", !/METHOD|ORGANIZER|ATTENDEE|mailto|@/.test(list ?? "") && !(list ?? "").includes(ona.email) && !/\$|held|pay|charge|price/i.test(list ?? ""));
      check("her call's page says it is in her Apple Calendar, in the button's place", JSON.stringify(await onPage(ava, mine.callId)) === JSON.stringify({ button: null, inCalendar: "apple" }));
      const forHost = await F.feedFor(hostList, new Date());
      check("the host's own list names her customers, each call under her own number", (eventOf(forHost, mine.callId) ?? "").includes(`SUMMARY:Call with ${ava.name} (${APP_NAME})\r\n`) && (eventOf(forHost, mine.callId) ?? "").includes(`UID:call-${mine.callId}-host`) && eventOf(forHost, others.callId) !== undefined && !(forHost ?? "").includes(ava.email));
      await C.unlinkCalendar(ona.id, new Date());
      const quiet = sinceMark();
      await round();
      check("the helper's round asks nobody anything for a subscription", askedSince(quiet).length === 0 && (await entryRows(ava)).length === 0);

      await move(mine.callId, ava, ona, 4, 11);
      const moved = eventOf(await F.feedFor(secret, new Date()), mine.callId) ?? "";
      check("a moved call is on the list at its new time, as a newer entry", moved.includes(`DTSTART:${stamp(at(4, 11))}\r\n`) && moved.includes("SEQUENCE:1\r\n"));
      check("a call that is over stays on the list, for twelve months", eventOf(await F.feedFor(secret, new Date(Date.now() + 300 * DAY)), mine.callId) !== undefined && eventOf(await F.feedFor(secret, new Date(Date.now() + 400 * DAY)), mine.callId) === undefined);
      await db.update(schema.user).set({ wipedAt: new Date() }).where(eq(schema.user.id, ona.id));
      check("a call with a person whose details were removed is not on the list", eventOf(await F.feedFor(secret, new Date()), mine.callId) === undefined);
      await db.update(schema.user).set({ wipedAt: null }).where(eq(schema.user.id, ona.id));
      await F.feedFor(secret, new Date());
      await cancel(mine.callId, "customer");
      const off = await F.feedFor(secret, new Date());
      check("a cancelled call is gone from the list at once, which takes it out of her calendar", off !== null && eventOf(off, mine.callId) === undefined && !off.includes("CANCELLED"));

      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, ava.id));
      const fetchedBefore = (await connectionOf(ava))?.keyUsedAt?.getTime();
      check("once her account is paused, her subscription gets no list and the fetch is not counted", (await F.feedFor(secret, new Date(Date.now() + 60_000))) === null && (await connectionOf(ava))?.keyUsedAt?.getTime() === fetchedBefore);
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, ava.id));
      check("and gets it again when the pause is over", (await F.feedFor(secret, new Date())) !== null);

      // A subscription Apple no longer fetches.
      await db.update(connections).set({ keyUsedAt: new Date(Date.now() - 15 * DAY) }).where(eq(connections.userId, ava.id));
      const stale = await C.yourCalendarOf(db, { ...ava, paused: false });
      check("after 14 days without a fetch it counts as no longer connected: the line says so, and the buttons are back", stale?.state === "stopped" && stale.line === "Your Apple Calendar is no longer connected." && stale.buttons.some((one) => one.service === "apple" && one.label === "Subscribe in Apple Calendar") && (await W.calendarWayOf(db, ava.id)) === "email");
      check("it keeps its \"Unlink\": the web address still answers until she ends it", stale?.unlinkAsk === "Unlink Apple Calendar?");
      const between = await bookedCall(ava, ona, at(6, 9));
      check("her next email carries a file again", (await emailOf(`accepted:${between.bookingId}:customer`))?.calendarFile != null);
      const again = await F.feedFor(secret, new Date());
      check("a fetch that comes after all makes it count again", again !== null && (await C.connectionStateOf(db, ava.id)) === "working");

      // "Unlink", and secrets that do not count.
      const second = secretOf(await F.startSubscription({ userId: ava.id, now: new Date() }));
      check("beside a subscription that works, a second address gets no list", (await F.feedFor(second, new Date())) === null);
      const was = await C.unlinkCalendar(ava.id, new Date());
      check("and \"Unlink\" ends that second address too: it never becomes a subscription", (await F.feedFor(second, new Date())) === null && (await F.feedFor(second, new Date())) === null && (await connectionOf(ava)) === undefined);
      check("\"Unlink\" ends the web address for good, and says once that she removes the subscription at Apple herself", was === "apple" && C.saidAfterUnlink(was, APP_NAME) === `Now remove "${APP_NAME}" in Apple's Calendar too.` && (await connectionOf(ava)) === undefined && (await F.feedFor(secret, new Date())) === null && (await connectionOf(ava)) === undefined);
      check("for Google and Outlook nothing is said after \"Unlink\"", C.saidAfterUnlink("google", APP_NAME) === "" && C.saidAfterUnlink("microsoft", APP_NAME) === "" && C.saidAfterUnlink(null, APP_NAME) === "");
      const late = secretOf(await F.startSubscription({ userId: ava.id, now: new Date(Date.now() - 25 * 60 * 60_000) }));
      check("a press Apple did not follow within a day counts for nothing", (await F.feedFor(late, new Date())) === null && (await F.feedFor(late, new Date())) === null && (await connectionOf(ava)) === undefined);
      const slow = secretOf(await F.startSubscription({ userId: ava.id, now: new Date() }));
      await F.feedFor(slow, new Date());
      check("after the preview, a calendar that looks only once a week still gets there; one that comes after 30 days does not", (await F.feedFor(slow, new Date(Date.now() + 31 * DAY))) === null && (await connectionOf(ava)) === undefined && (await F.feedFor(slow, new Date(Date.now() + 8 * DAY))) !== null && (await connectionOf(ava))?.service === "apple");
      await C.unlinkCalendar(ava.id, new Date());
      check("a secret whose subscription was unlinked never counts again", (await F.feedFor(slow, new Date())) === null && (await F.feedFor(slow, new Date())) === null && (await connectionOf(ava)) === undefined);
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, ava.id));
      const onlySeen = secretOf(await F.startSubscription({ userId: ava.id, now: new Date() }));
      await F.feedFor(onlySeen, new Date());
      check("\"Unlink\" with nothing connected still ends an address that was only previewed", (await C.unlinkCalendar(ava.id, new Date())) === null && (await F.feedFor(onlySeen, new Date())) === null && (await connectionOf(ava)) === undefined);
      const paused = secretOf(await F.startSubscription({ userId: ava.id, now: new Date() }));
      check("a paused account gets no list and no subscription", (await F.feedFor(paused, new Date())) === null && (await F.feedFor(paused, new Date())) === null && (await connectionOf(ava)) === undefined);
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, ava.id));

      // One calendar for each person.
      const early = secretOf(await F.startSubscription({ userId: ava.id, now: new Date() }));
      await connectOnWebsite(ava, "web-ava");
      check("an address handed out before she connected Google is dead once Google is connected", (await F.feedFor(early, new Date())) === null && (await F.feedFor(early, new Date())) === null && (await connectionOf(ava))?.service === "google");
      const beside = secretOf(await F.startSubscription({ userId: ava.id, now: new Date() }));
      await F.feedFor(beside, new Date());
      check("a fetch does not replace a calendar that is connected and works", (await F.feedFor(beside, new Date())) === null && (await connectionOf(ava))?.service === "google");
      await C.markStopped((await connectionOf(ava))!, new Date());
      const after = secretOf(await F.startSubscription({ userId: ava.id, now: new Date() }));
      await F.feedFor(after, new Date());
      check("it does replace one that no longer works", (await F.feedFor(after, new Date())) !== null && (await connectionOf(ava))?.service === "apple");
      await connectOnWebsite(ava, "ms-ava", undefined, outlookService);
      check("connecting Outlook replaces the subscription, and its web address ends", (await connectionOf(ava))?.service === "microsoft" && (await F.feedFor(after, new Date())) === null && (await connectionOf(ava))?.service === "microsoft");
      await C.unlinkCalendar(ava.id, new Date());
      delete process.env.APPLE_CALENDAR;
      delete process.env.GOOGLE_CALENDAR;
      delete process.env.OUTLOOK_CALENDAR;
    }

    // ----------------------------------------------------------------------
    if (APP) await throughTheWebsite();
    else console.log("\n(Not asked through a running website: run with --app=http://localhost:3450 for that. See the top of this file.)");

    /** The same through the running website: its pages, its two addresses and the app's door. */
    async function throughTheWebsite() {
      console.log(`\n9. Through the running website at ${APP}`);
      const up = await asBrowser("/login").catch(() => null);
      if (!up || up.status !== 200) throw new Error(`The website is not running at ${APP}. Start it first, with the settings at the top of this file.`);
      await db.delete(schema.rateLimit);
      // An earlier run that stopped half-way may have left the test person's address taken.
      await db.update(schema.user).set({ email: `calcheck-left-${randomUUID()}@example.test` }).where(eq(schema.user.email, TESTER));

      type Signed = Person & { app: Jar; web: Jar };
      /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in both ways. */
      async function signedUp(name: string, email: string): Promise<Signed> {
        await db.delete(schema.rateLimit);
        const password = randomBytes(12).toString("base64url");
        const full = `Calcheck ${name} ${RUN}`;
        await asApp("/api/auth/sign-up/email", { body: { name: full, email, password, callbackURL: `${APP}/welcome` } });
        let link = "";
        for (let i = 0; i < 25 && !link; i++) {
          const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
          link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
          if (!link) await pause(200);
        }
        if (!link) throw new Error(`No confirmation email for the person "${name}"`);
        await asBrowser(link, { jar: new Map() });
        const [row] = await db.select().from(schema.user).where(eq(schema.user.email, email));
        made.push(row.id);
        await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE }).where(eq(schema.user.id, row.id));
        await db.insert(schema.identityChecks).values({ userId: row.id, stripeSessionId: `vs_calcheck_${randomUUID()}`, status: "verified", adult: true, verifiedName: full, checkedAt: now });
        const app: Jar = new Map();
        const web: Jar = new Map();
        const one = await asApp("/api/auth/sign-in/email", { body: { email, password }, jar: app });
        const two = await asBrowser("/api/auth/sign-in/email", { body: { email, password }, jar: web });
        if (one.status !== 200 || two.status !== 200) throw new Error(`Could not sign in the person "${name}": ${one.status}, ${two.status}`);
        return { id: row.id, name: full, email, app, web };
      }
      const account = async (who: Signed): Promise<AppAccount> => (await asApp("/api/app/account", { jar: who.app })).json as AppAccount;
      const page = async (who: Signed) => (await asBrowser("/account", { jar: who.web })).text;
      const step = (who: Signed | null, name: string, body: unknown = {}) => asApp(`/api/app/account/google-calendar/${name}`, { jar: who?.app, body });
      const outlookStep = (who: Signed | null, name: string, body: unknown = {}) => asApp(`/api/app/account/outlook-calendar/${name}`, { jar: who?.app, body });

      const olga = await signedUp("olga", `calcheck-${RUN}-olga@example.test`); // connecting is not open for her
      const tess = await signedUp("tess", TESTER); // the named test person

      // Is the website really working on this same database, and with the stand-in for Google?
      {
        const html = await page(tess);
        if (!html.includes(tess.name)) throw new Error(`The website at ${APP} does not show the person this script just made: it is running against another database.`);
        if (calendarPart(html) === null) throw new Error(`The website at ${APP} does not offer connecting to ${TESTER}: start it with the settings at the top of this file.`);
      }

      console.log("   …a person connecting is not open for");
      {
        const html = await page(olga);
        const answer = await account(olga);
        check("her Account page has no part \"Your calendar\", and names Google Calendar nowhere", calendarPart(html) === null && !html.includes("Google Calendar") && !html.includes("Outlook") && html.includes(olga.name));
        check("the app's answer has no such part either", answer.details !== undefined && !("yourCalendar" in answer) && !JSON.stringify(answer).includes("Google Calendar") && !JSON.stringify(answer).includes("Outlook"));
        const mark = sinceMark();
        const pressed = await asBrowser("/api/calendar/google/start", { method: "POST", jar: olga.web });
        check("the start address does nothing for her: back to her Account page, no note, nothing of Google's", pressed.status === 303 && pressed.headers.location === "/account" && !olga.web.has("connect_calendar_google") && askedSince(mark).length === 0, `${pressed.status} ${pressed.headers.location}`);
        check("the app's step to start is refused, and no try is written", refusal(await step(olga, "start")) === "not_found" && (await db.select().from(tries).where(eq(tries.userId, olga.id))).length === 0);
      }

      console.log("   …the named test person, on the website");
      {
        const html = await page(tess);
        const part = calendarPart(html);
        check("her Account page has the part, with the two buttons and no sentence under them", part !== null && wordsOf(part) === "Your calendar Connect Google Calendar Connect Outlook" && /data-account-calendar="none"/.test(part), part ? wordsOf(part) : "no part");
        check("the button is a plain form to the start address", /<form[^>]*method="post"[^>]*action="\/api\/calendar\/google\/start"/.test(part ?? "") || /<form[^>]*action="\/api\/calendar\/google\/start"[^>]*method="post"/.test(part ?? ""));
        const elsewhere = await asBrowser("/api/calendar/google/start", { method: "POST", jar: tess.web, from: "elsewhere" });
        const nobody = await asBrowser("/api/calendar/google/start", { method: "POST", jar: new Map() });
        check("the start address refuses a press from another website, and sends someone who is not signed in to sign in", elsewhere.status === 403 && nobody.status === 303 && (nobody.headers.location ?? "").startsWith("/login?next=") && !tess.web.has("connect_calendar_google"));

        const pressed = await asBrowser("/api/calendar/google/start", { method: "POST", jar: tess.web });
        const sentTo = new URL(pressed.headers.location ?? "http://none.invalid/");
        const cookie = (pressed.headers["set-cookie"] ?? []).find((one) => one.startsWith("connect_calendar_google=")) ?? "";
        check("pressed, she is sent to Google's screen with a value of ours", pressed.status === 303 && `${sentTo.origin}${sentTo.pathname}` === `${STAND_IN}/o/oauth2/v2/auth` && sentTo.searchParams.get("scope") === SCOPE && sentTo.searchParams.get("redirect_uri") === `${APP}/api/calendar/google/return` && (sentTo.searchParams.get("state") ?? "").length >= 32, `${pressed.status} ${(pressed.headers.location ?? "").split("?")[0]}`);
        check("the note is in a cookie a page cannot read, sent only to this part's two addresses, for ten minutes", /;\s*HttpOnly/i.test(cookie) && /;\s*Path=\/api\/calendar\/google(;|$)/i.test(cookie) && /;\s*Max-Age=600/i.test(cookie) && /;\s*SameSite=lax/i.test(cookie) && /;\s*Secure/i.test(cookie));
        const state = sentTo.searchParams.get("state") ?? "";

        const wrong = await asBrowser(`/api/calendar/google/return?code=web-tess-wrong&state=another-value`, { jar: new Map(tess.web), top: true });
        check("a return with another value connects nothing, and says so on her Account page", wrong.status === 307 && (wrong.headers.location ?? "").startsWith("/account?notice=") && (wrong.headers.location ?? "").endsWith("#calendar") && decodeURIComponent(wrong.headers.location ?? "").includes(ACCOUNT_WORDS.calendarNotConnected) && (await connectionOf(tess)) === undefined, `${wrong.status} ${wrong.headers.location}`);
        const asOlga = await asBrowser(`/api/calendar/google/return?code=web-tess-olga&state=${encodeURIComponent(state)}`, { jar: new Map([...olga.web, ["connect_calendar_google", tess.web.get("connect_calendar_google") ?? ""]]), top: true });
        check("her note and value in another person's browser connect nothing, for either of them", asOlga.status === 307 && (await connectionOf(tess)) === undefined && (await connectionOf(olga)) === undefined);

        const mark = sinceMark();
        const back = await asBrowser(`/api/calendar/google/return?code=web-tess&state=${encodeURIComponent(state)}`, { jar: tess.web, top: true });
        const row = await connectionOf(tess);
        check("the return connects her calendar and sends her to her Account page with nothing to say", back.status === 307 && back.headers.location === "/account#calendar" && row?.stoppedAt === null && askedSince(mark).length === 2 && askedSince(mark)[0].form?.get("code") === "web-tess" && askedSince(mark)[0].form?.get("client_id") === "pretend-client", `${back.status} ${back.headers.location}`);
        check("the website locked the key with the secret: it opens with it, and not without", (K.unlockKey(row?.lockedKey ?? "", CHECK_SECRET) ?? "").startsWith("lasting-web-tess-") && K.unlockKey(row?.lockedKey ?? "", `${CHECK_SECRET}x`) === null);
        check("the return removed the note from her browser", !tess.web.has("connect_calendar_google"));
        const twice = sinceMark();
        const repeat = await asBrowser(`/api/calendar/google/return?code=web-tess-again&state=${encodeURIComponent(state)}`, { jar: tess.web, top: true });
        check("the same return a second time connects nothing more, and Google is not asked", repeat.status === 307 && (repeat.headers.location ?? "").startsWith("/account?notice=") && askedSince(twice).length === 0 && (await connectionOf(tess))?.lockedKey === row?.lockedKey);

        const after = calendarPart(await page(tess));
        check("her Account page now says \"Connected to Google Calendar.\" with the small \"Unlink\", and nothing else", after !== null && wordsOf(after) === "Your calendar Connected to Google Calendar. Unlink" && /data-account-calendar="working"/.test(after), after ? wordsOf(after) : "no part");
        const answer = await account(tess);
        check("the app's answer says the same: the line, \"Unlink\" with its question, and no button", JSON.stringify(answer.yourCalendar) === JSON.stringify({ title: "Your calendar", line: "Connected to Google Calendar.", connect: null, unlink: { label: "Unlink", ask: "Unlink Google Calendar?" }, notOpened: ACCOUNT_WORDS.calendarNotOpened, outlook: { connect: null, notOpened: ACCOUNT_WORDS.outlookNotOpened }, apple: { connect: null, notOpened: ACCOUNT_WORDS.appleNotOpened } }), JSON.stringify(answer.yourCalendar));
        check("neither holds the key, the calendar's number or the secret", [after ?? "", JSON.stringify(answer)].every((text) => !text.includes(row?.lockedKey ?? "-") && !text.includes(row?.calendarId ?? "-") && !text.includes("lasting-") && !text.includes(CHECK_SECRET)));
      }

      console.log("   …the call's page, on the website and in the app");
      {
        const call = await bookedCall(tess, maya, at(12, 10, 45));
        const callPage = async () => (await asApp(`/api/app/calls/${call.callId}`, { jar: tess.app })).json as AppCallPage;
        const html = async () => (await asBrowser(`/calls/${call.callId}`, { jar: tess.web })).text;
        const early = await callPage();
        check("before the round has run: neither the button nor the line, in the app and on the website", early.title !== undefined && early.calendar === undefined && early.inCalendar === undefined && !(await html()).includes("data-add-to-calendar") && !(await html()).includes("data-in-calendar"));
        await round();
        const written = await callPage();
        const shown = await html();
        check("once the round has written the entry, the app's answer says \"In your Google Calendar.\" and has no button", written.inCalendar === "In your Google Calendar." && written.calendar === undefined);
        check("and so does the website's page", /data-in-calendar[^>]*>In your Google Calendar\.</.test(shown) && !shown.includes("data-add-to-calendar"));
      }

      console.log("   …\"Unlink\" from the app, then connecting from inside the app");
      {
        const connection = (await connectionOf(tess))!;
        const mark = sinceMark();
        const unlinked = await step(tess, "unlink");
        check("the app's \"Unlink\" removes her coming entry at Google and deletes our rows, and says nothing", unlinked.status === 200 && JSON.stringify(unlinked.json) === JSON.stringify({ said: "" }) && (await connectionOf(tess)) === undefined && (await entryRows(tess)).length === 0 && entriesIn(connection.calendarId).length === 0 && askedSince(mark).some((one) => one.method === "DELETE") && !google.asked.some((one) => /revoke/i.test(one.path)));
        const answer = await account(tess);
        check("the app's answer has the two buttons again", JSON.stringify(answer.yourCalendar) === JSON.stringify({ title: "Your calendar", line: null, connect: "Connect Google Calendar", unlink: null, notOpened: ACCOUNT_WORDS.calendarNotOpened, outlook: { connect: "Connect Outlook", notOpened: ACCOUNT_WORDS.outlookNotOpened }, apple: { connect: "Subscribe in Apple Calendar", notOpened: ACCOUNT_WORDS.appleNotOpened } }), JSON.stringify(answer.yourCalendar));
        check("nobody who is not signed in to the app can start, ask or unlink", (await Promise.all([step(null, "start"), step(null, "done", { tryId: randomUUID() }), step(null, "unlink")])).every((reply) => reply.status === 401 || reply.status === 403) && refusal(await step(tess, "no-such-step")) === "not_found");

        const started = await step(tess, "start");
        const sent = started.json as { url?: string; tryId?: string } | null;
        const url = new URL(sent?.url ?? "http://none.invalid/");
        const state = url.searchParams.get("state") ?? "";
        check("the app's step to start answers with Google's own page and the try's id, and nothing else", started.status === 200 && Object.keys(sent ?? {}).sort().join(",") === "tryId,url" && `${url.origin}${url.pathname}` === `${STAND_IN}/o/oauth2/v2/auth` && state.startsWith("app.") && url.searchParams.get("redirect_uri") === `${APP}/api/calendar/google/return`);
        check("another person asking about her try is told nothing", JSON.stringify((await step(olga, "done", { tryId: sent?.tryId })).json) === JSON.stringify({ said: "", again: false }) && (await connectionOf(olga)) === undefined);

        // The phone's browser sheet: no cookie, no sign-in of ours. (And, a moment later, somebody else's browser.)
        const mark2 = sinceMark();
        const back = await asBrowser(`/api/calendar/google/return?code=app-tess&state=${encodeURIComponent(state)}`, { jar: new Map(), top: true });
        const row = await connectionOf(tess);
        check("the return, with no sign-in of the website's, connects her calendar and ends on the fixed page", back.status === 307 && back.headers.location === "/calendar/done" && row?.stoppedAt === null && (K.unlockKey(row.lockedKey, CHECK_SECRET) ?? "").startsWith("lasting-app-tess-") && askedSince(mark2).length === 2, `${back.status} ${back.headers.location}`);
        const done = await asBrowser("/calendar/done", { jar: new Map(), top: true });
        check("that page asks for no sign-in, says nothing about the result, and leads back into the app's Account screen", done.status === 200 && done.text.includes(`href="${APP_ORIGIN}account"`) && !done.text.includes("Connected") && !done.text.includes(tess.name));
        const mark3 = sinceMark();
        const inOlgas = await asBrowser(`/api/calendar/google/return?code=app-tess-olga&state=${encodeURIComponent(state)}`, { jar: olga.web, top: true });
        check("the same value a second time, from another person's signed-in browser: nothing more, for anybody", inOlgas.status === 307 && inOlgas.headers.location === "/calendar/done" && askedSince(mark3).length === 0 && (await connectionOf(olga)) === undefined && (await connectionOf(tess))?.lockedKey === row?.lockedKey);
        const told = await step(tess, "done", { tryId: sent?.tryId });
        check("the app asks what the try came to: nothing to say, and its screen's own line says it", told.status === 200 && JSON.stringify(told.json) === JSON.stringify({ said: "", again: false }) && (await account(tess)).yourCalendar?.line === "Connected to Google Calendar.");

        const closed = (await step(tess, "start")).json as { tryId: string };
        const said = (await step(tess, "done", { tryId: closed.tryId })).json;
        check("a try she closed Google's page on: one sentence, and her connection is as it was", JSON.stringify(said) === JSON.stringify({ said: ACCOUNT_WORDS.calendarSaidNo, again: false }) && (await connectionOf(tess))?.lockedKey === row?.lockedKey);
        check("a body that names no try says nothing", JSON.stringify((await step(tess, "done", { tryId: 7 })).json) === JSON.stringify({ said: "", again: false }) && JSON.stringify((await step(tess, "done")).json) === JSON.stringify({ said: "", again: false }));
      }

      console.log("   …Outlook: on the website, on the call's page, and from inside the app");
      {
        await step(tess, "unlink");
        const mark = sinceMark();
        const forOlga = await asBrowser("/api/calendar/microsoft/start", { method: "POST", jar: olga.web });
        check("Outlook's start address does nothing for a person it is not open for, and the app's step is refused", forOlga.status === 303 && forOlga.headers.location === "/account" && !olga.web.has("connect_calendar_microsoft") && askedSince(mark).length === 0 && refusal(await outlookStep(olga, "start")) === "not_found");
        const part = calendarPart(await page(tess)) ?? "";
        check("the second button is a plain form to Outlook's own start address", /<form[^>]*action="\/api\/calendar\/microsoft\/start"/.test(part) && /data-calendar-connect="microsoft"[^>]*>Connect Outlook</.test(part));
        const elsewhere = await asBrowser("/api/calendar/microsoft/start", { method: "POST", jar: tess.web, from: "elsewhere" });
        const pressed = await asBrowser("/api/calendar/microsoft/start", { method: "POST", jar: tess.web });
        const sentTo = new URL(pressed.headers.location ?? "http://none.invalid/");
        const cookie = (pressed.headers["set-cookie"] ?? []).find((one) => one.startsWith("connect_calendar_microsoft=")) ?? "";
        const state = sentTo.searchParams.get("state") ?? "";
        check("a press from another website is refused; pressed on our page, she is sent to Microsoft's screen with a value of ours", elsewhere.status === 403 && pressed.status === 303 && `${sentTo.origin}${sentTo.pathname}` === `${STAND_IN}/common/oauth2/v2.0/authorize` && sentTo.searchParams.get("scope") === OUTLOOK_SCOPE && sentTo.searchParams.get("redirect_uri") === `${APP}/api/calendar/microsoft/return` && state.length >= 32, `${pressed.status} ${(pressed.headers.location ?? "").split("?")[0]}`);
        check("the note is in a cookie a page cannot read, sent only to Outlook's two addresses, for ten minutes", /;\s*HttpOnly/i.test(cookie) && /;\s*Path=\/api\/calendar\/microsoft(;|$)/i.test(cookie) && /;\s*Max-Age=600/i.test(cookie) && /;\s*SameSite=lax/i.test(cookie) && /;\s*Secure/i.test(cookie));
        const atGoogles = await asBrowser(`/api/calendar/google/return?code=web-ms-tess-crossed&state=${encodeURIComponent(state)}`, { jar: new Map(tess.web), top: true });
        check("Outlook's value at Google's return address connects nothing", atGoogles.status === 307 && (await connectionOf(tess)) === undefined);
        const returned = sinceMark();
        const back = await asBrowser(`/api/calendar/microsoft/return?code=web-ms-tess&state=${encodeURIComponent(state)}`, { jar: tess.web, top: true });
        const row = await connectionOf(tess);
        check("Outlook's return connects her and sends her to her Account page with nothing to say", back.status === 307 && back.headers.location === "/account#calendar" && row?.service === "microsoft" && row.stoppedAt === null && askedSince(returned).length === 1 && askedSince(returned)[0].form?.get("client_id") === "pretend-outlook-client", `${back.status} ${back.headers.location}`);
        check("the website locked the key, and removed the note from her browser", (K.unlockKey(row?.lockedKey ?? "", CHECK_SECRET) ?? "").startsWith("ms-lasting-web-ms-tess-") && !tess.web.has("connect_calendar_microsoft"));
        const twice = sinceMark();
        const repeat = await asBrowser(`/api/calendar/microsoft/return?code=web-ms-tess-again&state=${encodeURIComponent(state)}`, { jar: tess.web, top: true });
        check("the same return a second time connects nothing more, and Microsoft is not asked", repeat.status === 307 && decodeURIComponent(repeat.headers.location ?? "").includes(ACCOUNT_WORDS.outlookNotConnected) && askedSince(twice).length === 0);

        const after = calendarPart(await page(tess));
        const answer = await account(tess);
        check("her Account page now says \"Connected to Outlook.\" with the small \"Unlink\", and nothing else", after !== null && wordsOf(after) === "Your calendar Connected to Outlook. Unlink" && /data-account-calendar="working"/.test(after), after ? wordsOf(after) : "no part");
        check("the app's answer says the same, and has no button", JSON.stringify(answer.yourCalendar) === JSON.stringify({ title: "Your calendar", line: "Connected to Outlook.", connect: null, unlink: { label: "Unlink", ask: "Unlink Outlook?" }, notOpened: ACCOUNT_WORDS.calendarNotOpened, outlook: { connect: null, notOpened: ACCOUNT_WORDS.outlookNotOpened }, apple: { connect: null, notOpened: ACCOUNT_WORDS.appleNotOpened } }), JSON.stringify(answer.yourCalendar));
        check("neither holds the key or the secret", [after ?? "", JSON.stringify(answer)].every((text) => !text.includes(row?.lockedKey ?? "-") && !text.includes("ms-lasting-") && !text.includes(CHECK_SECRET)));

        const call = await bookedCall(tess, maya, at(13, 10, 45));
        await round();
        const callPage = (await asApp(`/api/app/calls/${call.callId}`, { jar: tess.app })).json as AppCallPage;
        const shown = (await asBrowser(`/calls/${call.callId}`, { jar: tess.web })).text;
        check("once the round has written the event, her call's page says \"In your Outlook calendar.\", in the app and on the website, with no button", eventsOf("web-ms-tess").filter((one) => one.location.displayName.endsWith(call.callId)).length === 1 && callPage.inCalendar === "In your Outlook calendar." && callPage.calendar === undefined && /data-in-calendar[^>]*>In your Outlook calendar\.</.test(shown) && !shown.includes("data-add-to-calendar"), `${eventsOf("web-ms-tess").length} events; app: ${String(callPage.inCalendar)}, button ${callPage.calendar === undefined ? "none" : "there"}; page: ${/data-in-calendar/.test(shown) ? "line" : "no line"}`);

        const unlinked = await outlookStep(tess, "unlink");
        check("the app's \"Unlink\" takes her coming event out of Outlook and deletes our rows", unlinked.status === 200 && JSON.stringify(unlinked.json) === JSON.stringify({ said: "" }) && (await connectionOf(tess)) === undefined && eventsOf("web-ms-tess").length === 0);
        const started = await outlookStep(tess, "start");
        const sent = started.json as { url?: string; tryId?: string } | null;
        const url = new URL(sent?.url ?? "http://none.invalid/");
        const appState = url.searchParams.get("state") ?? "";
        check("the app's step to start answers with Microsoft's own page and the try's id, and nothing else", started.status === 200 && Object.keys(sent ?? {}).sort().join(",") === "tryId,url" && `${url.origin}${url.pathname}` === `${STAND_IN}/common/oauth2/v2.0/authorize` && appState.startsWith("app.") && url.searchParams.get("redirect_uri") === `${APP}/api/calendar/microsoft/return`);
        const crossed = sinceMark();
        const wrongDoor = await asBrowser(`/api/calendar/google/return?code=app-ms-tess-crossed&state=${encodeURIComponent(appState)}`, { jar: new Map(), top: true });
        check("that value at Google's return address connects nothing, and nobody is asked", wrongDoor.status === 307 && wrongDoor.headers.location === "/calendar/done" && askedSince(crossed).length === 0 && (await connectionOf(tess)) === undefined);
        const appBack = await asBrowser(`/api/calendar/microsoft/return?code=app-ms-tess&state=${encodeURIComponent(appState)}`, { jar: new Map(), top: true });
        const told = await outlookStep(tess, "done", { tryId: sent?.tryId });
        check("Microsoft's return, with no sign-in of the website's, connects her Outlook and ends on the fixed page; the app is told nothing and its line says it", appBack.status === 307 && appBack.headers.location === "/calendar/done" && (await connectionOf(tess))?.service === "microsoft" && JSON.stringify(told.json) === JSON.stringify({ said: "", again: false }) && (await account(tess)).yourCalendar?.line === "Connected to Outlook.");
        check("nobody who is not signed in to the app can start, ask or unlink at Outlook's address", (await Promise.all([outlookStep(null, "start"), outlookStep(null, "done", { tryId: randomUUID() }), outlookStep(null, "unlink")])).every((reply) => reply.status === 401 || reply.status === 403) && refusal(await outlookStep(tess, "no-such-step")) === "not_found");
      }

      console.log("   …a paused account");
      {
        await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: "calendar check" }).where(eq(schema.user.id, tess.id));
        const answer = await account(tess);
        check("paused, she is shown her connection and can unlink, but is offered no connecting", answer.yourCalendar?.line === "Connected to Outlook." && answer.yourCalendar.unlink !== null && refusal(await step(tess, "start")) === "not_found" && refusal(await outlookStep(tess, "start")) === "not_found");
        const unlinked = await step(tess, "unlink");
        const html = await page(tess);
        check("after \"Unlink\" a paused person has no part \"Your calendar\" at all, in the app or on the website", unlinked.status === 200 && (await connectionOf(tess)) === undefined && !("yourCalendar" in (await account(tess))) && calendarPart(html) === null);
        await db.update(schema.user).set({ pausedAt: null, pausedReason: null }).where(eq(schema.user.id, tess.id));
      }

      console.log("   …Apple's Calendar: on the website, on the call's page, and from inside the app");
      {
        const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1";
        const LIST = /^webcal:\/\/[^/]+(\/api\/calendar\/feed\/[A-Za-z0-9_-]{43})$/;
        const appleStep = (who: Signed | null, name: string) => asApp(`/api/app/account/apple-calendar/${name}`, { jar: who?.app, body: {} });
        const onIphone = calendarPart((await asBrowser("/account", { jar: tess.web, agent: IPHONE })).text) ?? "";
        const elsewhere = calendarPart(await page(tess)) ?? "";
        check("on an iPhone her Account page has a third button, a plain form to an address of its own; a browser on another device has two", wordsOf(onIphone) === "Your calendar Connect Google Calendar Connect Outlook Subscribe in Apple Calendar" && /<form[^>]*action="\/api\/calendar\/apple\/start"/.test(onIphone) && wordsOf(elsewhere) === "Your calendar Connect Google Calendar Connect Outlook", `iPhone: ${wordsOf(onIphone)}; elsewhere: ${wordsOf(elsewhere)}`);
        const forOlga = await asBrowser("/api/calendar/apple/start", { method: "POST", jar: olga.web });
        const fromElsewhere = await asBrowser("/api/calendar/apple/start", { method: "POST", jar: tess.web, from: "elsewhere" });
        const nobody = await asBrowser("/api/calendar/apple/start", { method: "POST" });
        check("the start address gives no list to a person it is not open for, to a press from another site, or to nobody", forOlga.status === 303 && forOlga.headers.location === "/account" && fromElsewhere.status === 403 && nobody.status === 303 && (nobody.headers.location ?? "").startsWith("/login"));
        const pressed = await asBrowser("/api/calendar/apple/start", { method: "POST", jar: tess.web });
        const list = LIST.exec(pressed.headers.location ?? "")?.[1] ?? "/no-list";
        check("her press is answered with the address of her own list, which begins with \"webcal\", and changes nothing else", pressed.status === 303 && list !== "/no-list" && (await connectionOf(tess)) === undefined);
        const looked = await asBrowser(list, { method: "HEAD" });
        check("a look at the address without fetching it (\"HEAD\") gets no list and counts for nothing", looked.status === 200 && looked.text === "");
        const preview = await asBrowser(list);
        const wrong = await asBrowser(`/api/calendar/feed/${"x".repeat(43)}`);
        check("Apple's first fetch gets a calendar file, kept by nobody on the way, and nothing is counted; a wrong address gets \"not found\"", preview.status === 200 && String(preview.headers["content-type"]).startsWith("text/calendar") && /no-store/.test(String(preview.headers["cache-control"])) && preview.text.startsWith("BEGIN:VCALENDAR") && (await connectionOf(tess)) === undefined && wrong.status === 404);
        await asBrowser(list);
        const after = calendarPart((await asBrowser("/account", { jar: tess.web, agent: IPHONE })).text);
        const answer = await account(tess);
        check("after the next fetch her Account page says \"Subscribed in Apple Calendar.\" with the small \"Unlink\", and nothing else", after !== null && wordsOf(after) === "Your calendar Subscribed in Apple Calendar. Unlink" && /data-account-calendar="working"/.test(after), after === null ? "no part" : wordsOf(after));
        check("the app's answer says the same, and has no button", JSON.stringify(answer.yourCalendar) === JSON.stringify({ title: "Your calendar", line: "Subscribed in Apple Calendar.", connect: null, unlink: { label: "Unlink", ask: "Unlink Apple Calendar?" }, notOpened: ACCOUNT_WORDS.calendarNotOpened, outlook: { connect: null, notOpened: ACCOUNT_WORDS.outlookNotOpened }, apple: { connect: null, notOpened: ACCOUNT_WORDS.appleNotOpened } }), JSON.stringify(answer.yourCalendar));
        check("subscribed, she gets no second list: neither the website's address nor the app's step gives one", (await asBrowser("/api/calendar/apple/start", { method: "POST", jar: tess.web })).headers.location === "/account" && refusal(await appleStep(tess, "start")) === "not_found");

        const call = await bookedCall(tess, maya, at(13, 11, 20));
        const fetched = (await asBrowser(list)).text.replace(/\r\n /g, "");
        const callPage = (await asApp(`/api/app/calls/${call.callId}`, { jar: tess.app })).json as AppCallPage;
        const shown = (await asBrowser(`/calls/${call.callId}`, { jar: tess.web })).text;
        check("a call booked now is on her list, and its page says \"In your Apple Calendar.\", in the app and on the website, with no button", fetched.includes(`/calls/${call.callId}`) && callPage.inCalendar === "In your Apple Calendar." && callPage.calendar === undefined && /data-in-calendar[^>]*>In your Apple Calendar\.</.test(shown) && !shown.includes("data-add-to-calendar"), `app: ${String(callPage.inCalendar)}, button ${callPage.calendar === undefined ? "none" : "there"}; page: ${/data-in-calendar/.test(shown) ? "line" : "no line"}`);

        const unlinked = await step(tess, "unlink");
        check("the app's \"Unlink\" ends the address for good, and says once that she removes the subscription at Apple herself", unlinked.status === 200 && JSON.stringify(unlinked.json) === JSON.stringify({ said: `Now remove "${APP_NAME}" in Apple's Calendar too.` }) && (await connectionOf(tess)) === undefined && (await asBrowser(list)).status === 404 && (await connectionOf(tess)) === undefined);
        const started = await appleStep(tess, "start");
        const fromApp = LIST.exec((started.json as { url?: string } | null)?.url ?? "")?.[1] ?? "/no-list";
        check("the app's own step answers with the address of a new list of hers", started.status === 200 && fromApp !== "/no-list" && fromApp !== list && (await asBrowser(fromApp)).status === 200 && (await asBrowser(fromApp)).status === 200 && (await connectionOf(tess))?.service === "apple");
        check("nobody who is not signed in to the app gets a list, a person it is not open for is refused, and there is no other step", [401, 403].includes((await appleStep(null, "start")).status) && refusal(await appleStep(olga, "start")) === "not_found" && refusal(await appleStep(tess, "done")) === "not_found");
        const viaWebsite = await asBrowser("/account", { jar: tess.web, agent: IPHONE });
        check("the website's \"Unlink\" is offered for it too", /Unlink/.test(calendarPart(viaWebsite.text) ?? ""));
        await step(tess, "unlink");
      }
    }
  } finally {
    server.close();
    const ids = made.length ? made : ["-"];
    const quietly = async (what: PromiseLike<unknown>) =>
      Promise.resolve(what).catch((error: Error) => {
        failures++;
        console.log(` FAIL  could not remove something of this run: ${error.message.slice(0, 120)}`);
      });
    // The calendar rows of this run, then its bookings, so the hosts' calendars are clear. People and calls are
    // left as test data, as the booking check leaves them; the test person's address is freed for the next run.
    await quietly(db.delete(entries).where(inArray(entries.userId, ids)));
    await quietly(db.delete(connections).where(inArray(connections.userId, ids)));
    await quietly(db.delete(tries).where(inArray(tries.userId, ids)));
    const mine = await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.customerId, ids), inArray(schema.bookings.hostId, ids)));
    const bookingIds = mine.map((row) => row.id);
    if (bookingIds.length) {
      for (const id of bookingIds) await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `%:${id}:%`)));
      await quietly(db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookingIds)));
      await quietly(db.delete(schema.bookings).where(inArray(schema.bookings.id, bookingIds)));
    }
    await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `calcheck-${RUN}-%`)));
    await quietly(db.delete(schema.emailOutbox).where(eq(schema.emailOutbox.to, TESTER)));
    await quietly(db.delete(schema.session).where(inArray(schema.session.userId, ids)));
    await quietly(db.update(schema.hostProfiles).set({ status: "suspended", hidden: true }).where(inArray(schema.hostProfiles.userId, ids)));
    await quietly(db.update(schema.user).set({ email: `calcheck-${RUN}-tester@example.test` }).where(eq(schema.user.email, TESTER)));
    if (APP) await quietly(db.delete(schema.rateLimit));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  // The error's own words, never the whole error: it can carry what was sent, or a line of the database's.
  console.error(error instanceof Error ? `${error.name}: ${error.message}` : "The script stopped on something that is not an error.");
  process.exit(1);
});
