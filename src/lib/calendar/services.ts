/**
 * The outside calendars a person can connect (plans/145-calls-in-your-own-calendar, parts 3 and 4): Google
 * Calendar and Outlook, each in one shape, so that connecting, "Unlink" and the helper's round are written once.
 * What each service really asks is in its own file (google.ts, microsoft.ts); this file only puts the two side
 * by side.
 *
 * One connection for each person: connecting one service replaces the other.
 */
import { ACCOUNT_WORDS } from "@/lib/account/account-words";
import * as G from "./google";
import { calendarKeySecret } from "./key-lock";
import * as M from "./microsoft";

export type ServiceName = "google" | "microsoft";

/** One call's entry for one person, as the round hands it to a service. The title and the one sentence are in that person's language (./entry-words.ts). */
export type EntryFacts = { callId: string; userId: string; title: string; sentence: string; startsAt: Date; endsAt: Date; /** The web address of the call's page. */ page: string };

type Keys = { kind: "keys"; lastingKey: string; shortKey: string } | { kind: "failed"; reason: string };
/** `lastingKey`: a new lasting key the service handed out with the short one, to be kept in place of the old (Microsoft). */
type Fresh = { kind: "key"; shortKey: string; lastingKey: string | null } | { kind: "refused" } | { kind: "failed" };
type NotDone = "refused" | "failed";

export type CalendarService = {
  name: ServiceName;
  /** The label of the signed note that remembers who started on the website, and the cookie it is kept in. */
  note: "google-calendar" | "microsoft-calendar";
  cookie: { name: string; path: string };
  /** The words of this service on the Account page, in the app and on a call's page. */
  words: { connect: string; connected: string; unlinkAsk: string; stopped: string; saidNo: string; notConnected: string; notOpened: string };
  /** Whether the settings are there. NOT the switch: a connected person is served whatever the switch says. */
  ready(): boolean;
  /** Whether connecting is offered to this person (the switch, or a named test person). */
  openFor(email: string): boolean;
  /** The service's own page a person is sent to; null without the settings. */
  loginUrl(state: string): string | null;
  swapCode(code: string): Promise<Keys>;
  freshKey(lastingKey: string): Promise<Fresh>;
  /** The calendar we write into, made or named at connecting; null when it could not be made. */
  calendarFor(shortKey: string): Promise<string | null>;
  /** The entry's number when we choose it ourselves (Google); "" when the service chooses it (Microsoft). */
  entryIdBefore(entry: Pick<EntryFacts, "callId" | "userId">): string;
  /**
   * Adds the entry, or, when the service has it already from a request whose answer got lost, sets it to the
   * call's time as it is now. `entryId`: the entry's number; "" when the service has the entry and did not say
   * its number. `again`: this entry was asked for before and the answer is not known. `startKnown`: the entry
   * has the call's start as it is now; false when it may still have the start it was first asked with.
   */
  write(shortKey: string, connection: { calendarId: string; connectedAt: Date }, entry: EntryFacts, again: boolean): Promise<{ said: "written"; entryId: string; startKnown: boolean } | { said: "no_calendar" | NotDone }>;
  move(shortKey: string, calendarId: string, entry: { id: string; startsAt: Date; endsAt: Date }): Promise<"moved" | "gone" | NotDone>;
  remove(shortKey: string, calendarId: string, entryId: string): Promise<"removed" | NotDone>;
};

const failedKeys: Keys = { kind: "failed", reason: "no settings" };

const google: CalendarService = {
  name: "google",
  note: "google-calendar",
  cookie: { name: G.GOOGLE_CALENDAR_COOKIE, path: G.GOOGLE_CALENDAR_COOKIE_PATH },
  words: { connect: ACCOUNT_WORDS.calendarConnect, connected: ACCOUNT_WORDS.calendarConnected, unlinkAsk: ACCOUNT_WORDS.calendarUnlinkAsk, stopped: ACCOUNT_WORDS.calendarStopped, saidNo: ACCOUNT_WORDS.calendarSaidNo, notConnected: ACCOUNT_WORDS.calendarNotConnected, notOpened: ACCOUNT_WORDS.calendarNotOpened },
  ready: () => G.googleCalendarSettings() !== null,
  openFor: (email) => G.calendarConnectOpenFor(email),
  loginUrl(state) {
    const settings = G.googleCalendarSettings();
    return settings ? G.googleCalendarLoginUrl({ settings, state }) : null;
  },
  async swapCode(code) {
    const settings = G.googleCalendarSettings();
    return settings ? G.swapGoogleCode(code, settings) : failedKeys;
  },
  async freshKey(lastingKey) {
    const settings = G.googleCalendarSettings();
    if (!settings) return { kind: "failed" };
    const fresh = await G.freshGoogleKey(lastingKey, settings);
    // Google's lasting key stays the same one.
    return fresh.kind === "key" ? { ...fresh, lastingKey: null } : fresh;
  },
  async calendarFor(shortKey) {
    const settings = G.googleCalendarSettings();
    return settings ? G.makeGoogleCalendar(shortKey, settings) : null;
  },
  entryIdBefore: (entry) => G.googleEntryId(entry.callId, entry.userId),
  async write(shortKey, connection, entry) {
    const settings = G.googleCalendarSettings();
    if (!settings) return { said: "failed" };
    const id = G.googleEntryId(entry.callId, entry.userId);
    const said = await G.writeGoogleEntry(shortKey, settings, connection.calendarId, { id, title: entry.title, sentence: entry.sentence, startsAt: entry.startsAt, endsAt: entry.endsAt, page: entry.page });
    if (said === "written") return { said, entryId: id, startKnown: true };
    if (said !== "exists") return { said };
    // Google has that number already: an earlier request went through and its answer was lost. The call may
    // have been moved since, so the entry is set to the time the call has now. ("gone" cannot well be; it counts
    // as written and is not put back.)
    const moved = await G.moveGoogleEntry(shortKey, settings, connection.calendarId, { id, startsAt: entry.startsAt, endsAt: entry.endsAt });
    return moved === "moved" || moved === "gone" ? { said: "written", entryId: id, startKnown: true } : { said: moved };
  },
  async move(shortKey, calendarId, entry) {
    const settings = G.googleCalendarSettings();
    return settings ? G.moveGoogleEntry(shortKey, settings, calendarId, entry) : "failed";
  },
  async remove(shortKey, calendarId, entryId) {
    const settings = G.googleCalendarSettings();
    return settings ? G.removeGoogleEntry(shortKey, settings, calendarId, entryId) : "failed";
  },
};

/** What a Microsoft connection has in the place of a calendar's number: events go into the person's main calendar. */
const MAIN_CALENDAR = "main";

const microsoft: CalendarService = {
  name: "microsoft",
  note: "microsoft-calendar",
  cookie: { name: M.MICROSOFT_CALENDAR_COOKIE, path: M.MICROSOFT_CALENDAR_COOKIE_PATH },
  words: { connect: ACCOUNT_WORDS.outlookConnect, connected: ACCOUNT_WORDS.outlookConnected, unlinkAsk: ACCOUNT_WORDS.outlookUnlinkAsk, stopped: ACCOUNT_WORDS.outlookStopped, saidNo: ACCOUNT_WORDS.outlookSaidNo, notConnected: ACCOUNT_WORDS.outlookNotConnected, notOpened: ACCOUNT_WORDS.outlookNotOpened },
  ready: () => M.microsoftCalendarSettings() !== null,
  openFor: (email) => M.outlookConnectOpenFor(email),
  loginUrl(state) {
    const settings = M.microsoftCalendarSettings();
    return settings ? M.microsoftCalendarLoginUrl({ settings, state }) : null;
  },
  async swapCode(code) {
    const settings = M.microsoftCalendarSettings();
    return settings ? M.swapMicrosoftCode(code, settings) : failedKeys;
  },
  async freshKey(lastingKey) {
    const settings = M.microsoftCalendarSettings();
    return settings ? M.freshMicrosoftKey(lastingKey, settings) : { kind: "failed" };
  },
  calendarFor: async () => MAIN_CALENDAR,
  entryIdBefore: () => "",
  async write(shortKey, connection, entry, again) {
    const settings = M.microsoftCalendarSettings();
    if (!settings) return { said: "failed" };
    const written = await M.writeMicrosoftEvent(shortKey, settings, { transactionId: M.microsoftTransactionId(entry.callId, entry.userId, connection.connectedAt), title: entry.title, sentence: entry.sentence, startsAt: entry.startsAt, endsAt: entry.endsAt, page: entry.page });
    // Asked before, answer lost: the event Microsoft answers with may be the first request's, with an older
    // start. Its number is what matters here; the round moves it afterwards if the call has moved.
    return written.said === "written" ? { said: "written", entryId: written.eventId, startKnown: !again } : written;
  },
  async move(shortKey, _calendarId, entry) {
    const settings = M.microsoftCalendarSettings();
    return settings ? M.moveMicrosoftEvent(shortKey, settings, entry) : "failed";
  },
  async remove(shortKey, _calendarId, entryId) {
    const settings = M.microsoftCalendarSettings();
    return settings ? M.removeMicrosoftEvent(shortKey, settings, entryId) : "failed";
  },
};

export const CALENDAR_SERVICES: readonly CalendarService[] = [google, microsoft];

/** The service of this name; null for a name that is none. */
export const serviceOf = (name: string): CalendarService | null => CALENDAR_SERVICES.find((one) => one.name === name) ?? null;

/**
 * Whether a person can connect a calendar from any device right now: Google or Outlook is open for them. Asked by
 * the host's short email before it points to the Account page. Apple's Calendar alone does not count: its button
 * shows only on an iPhone, an iPad or a Mac.
 */
export const anyCalendarOpenFor = (email: string): boolean => CALENDAR_SERVICES.some((one) => one.openFor(email));

/** The two secrets both services share: the one that locks the stored keys, and the one that signs the note of who started. Null while one is missing. */
export function calendarSecrets(): { keySecret: string; signingSecret: string } | null {
  const keySecret = calendarKeySecret();
  const signingSecret = process.env.BETTER_AUTH_SECRET;
  return keySecret && signingSecret ? { keySecret, signingSecret } : null;
}
