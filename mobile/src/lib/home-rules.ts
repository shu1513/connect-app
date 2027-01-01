/**
 * The home page's plain logic in the app (plans/45-phone-apps/04-the-home-page.md): checking the
 * server's answer, laying the calendar out, and the words for times. The laying out itself is the
 * website's own (src/lib/home/calendar.ts and rules.ts, read as they are); this only puts its
 * pieces together the way the website's calendar does, for three days on a phone.
 *
 * The server does not know the phone's time zone. It sends moments on the world's clock, and
 * everything here turns them into days and hours in the phone's own zone.
 */
import type { AppAsk, AppCall, AppDayNote, AppHome, AppLatestNote, AppKeptBlock, AppMemberTime, AppOwnAsk, AppPart, AppReminder, AppReminderPeople } from "../../../src/lib/app-door/types";
import { CALENDAR, daysInView, hostedTotal, hoursToDraw, inLanes, parseDay, segmentsOf, type HostedTotal } from "../../../src/lib/home/calendar";
import { HOME_WORDS, minutesSaid, type HomeWords } from "../../../src/lib/home/home-words";
import { ENGLISH, type Language } from "../../../src/lib/home/languages";
import { agoWords, dayOf } from "../../../src/lib/home/rules";
import { say } from "../../../src/lib/home/say";
import { averageSaid, type SMALL_WORDS } from "../../../src/lib/home/small-words";
import { isAcceptSetup } from "./book-rules";
import { dateLocaleNow, momentTogether } from "./date-locale";
import { isHeading } from "./host-rules";
import { isDisputeId, isUuid } from "./phone-notice-rules";
import { isFeed, isWriteBox } from "./post-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const isMoment = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value));

const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
/** Her latest note about a customer (plans/164): its text, and the start of the call it is of (null: her lasting note). */
export const isLatestNote = (value: unknown): value is AppLatestNote => isThing(value) && isText(value.text) && value.text !== "" && (value.callAt === null || isMoment(value.callAt));
// (A part of a sentence is drawn by what it carries: stressed words where it has "bold", else a moment.)
const isSentence = (value: unknown): boolean => Array.isArray(value) && value.length > 0 && value.every((part) => isText(part) || (isThing(part) && ("bold" in part ? isText(part.bold) : isMoment(part.time))));
const isListOf = (value: unknown, each: (item: Record<string, unknown>) => boolean): boolean => Array.isArray(value) && value.every((item) => isThing(item) && each(item));

/** One person on the row "Haven't called lately": the mark the server names them by, a photo or none, and four words. */
const isNotLately = (one: Record<string, unknown>): boolean => isText(one.key) && /^[A-Za-z0-9_-]{20,100}$/.test(one.key) && isTextOrNull(one.photoId) && [one.name, one.last, one.says, one.hide].every((word) => isText(word) && word !== "") && (one.label === undefined || (isText(one.label) && one.label !== ""));

/**
 * The box of a host who is not taking calls after missed calls (plans/99-host-misses-calls.md, part 2): absent
 * from a server from before it, null for everyone it is not for. A box that is there has a title, at least one
 * sentence, and a button's label or none.
 */
export function isCallsPauseOrNone(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  return isThing(value) && isText(value.title) && value.title !== "" && Array.isArray(value.paragraphs) && value.paragraphs.length > 0 && value.paragraphs.every(isSentence) && (value.button === null || (isText(value.button) && value.button !== ""));
}

/**
 * The box of a host who is on hold (plans/179, part 3): absent from a server from before it, null for everyone it
 * is not for. A box that is there has its sentence, its button's label, and the one page the button opens.
 */
export function isHoldOrNone(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  return isThing(value) && isText(value.sentence) && value.sentence !== "" && isText(value.button) && value.button !== "" && value.page === "/face-check";
}

const isCents = (value: unknown): boolean => typeof value === "number" && Number.isInteger(value) && value >= 0;

/**
 * A call's length as a row says it: its minutes, or the server's own words for a call now that is still running
 * and has no length (plans/152, part 3; a server from before it sends none, and the minutes stand).
 *
 * `words`: the area "home" in the language in effect (plans/171, part 2, pieces 2c and 2d). Without them the
 * minutes are said in English.
 */
export function lengthOf(call: Pick<AppCall, "minutes" | "noLength">, words: Pick<HomeWords, "minutes"> = HOME_WORDS, language: Language = ENGLISH): string {
  return typeof call.noLength === "string" && call.noLength !== "" ? call.noLength : minutesSaid(words, call.minutes, language);
}

function isCall(value: unknown): value is AppCall {
  if (!isThing(value) || !isText(value.id) || !isMoment(value.startsAt) || !isMoment(value.endsAt) || typeof value.minutes !== "number" || !isText(value.name)) return false;
  if (!isTextOrNull(value.photoId) || typeof value.hosting !== "boolean" || typeof value.open !== "boolean" || typeof value.finished !== "boolean" || !isText(value.payment)) return false;
  const earned = value.earned;
  // (Its sentence for the row, "You earned $38.04", came with plans/171, piece 3s: a server from before sends none.)
  if (earned !== undefined && !(isThing(earned) && isText(earned.text) && typeof earned.cents === "number" && typeof earned.soFar === "boolean" && (earned.line === undefined || (isText(earned.line) && earned.line !== "")))) return false;
  // (An amount of cents is a whole number, zero or more: anything else is not this server's answer.)
  const scheduled = value.scheduled;
  if (scheduled !== undefined && !(isThing(scheduled) && isCents(scheduled.cents))) return false;
  // The money of those cents (plans/182, part 12): named only where it is not US dollars, and then by its letters.
  if (![earned, scheduled].every((one) => !isThing(one) || one.currency === undefined || (isText(one.currency) && one.currency !== ""))) return false;
  const about = value.about;
  if (about === undefined) return true;
  if (!(isThing(about) && isText(about.words) && typeof about.idConfirmed === "boolean" && typeof about.member === "boolean" && typeof about.callsBefore === "number" && isTextOrNull(about.lastCallAt) && isTextOrNull(about.note))) return false;
  // "We talked 7 times" (plans/164; an older server sends none of the four): each is whole, or the answer is not read.
  const { firstCallAt, ownPhotoId, person, latestNote } = about;
  // The four come together, or none of them does.
  if (latestNote === undefined) return firstCallAt === undefined && ownPhotoId === undefined && person === undefined;
  const momentOrNull = (value: unknown) => value === null || isMoment(value);
  // (The day of the last call is drawn as a day with them: it must be one.)
  return momentOrNull(firstCallAt) && momentOrNull(about.lastCallAt) && isTextOrNull(ownPhotoId) && isTextOrNull(person) && (latestNote === null || isLatestNote(latestNote));
}

/**
 * Whether an answer really is the home page, with the parts the screen reads. Half an answer, or
 * another site's page, is treated as not reaching Connect.
 */
/** The answer of "Add a person" in the box of a new reminder (plans/159, part 3): the people it can be about, each with their mark and a name. */
export function isReminderPeople(data: unknown): data is AppReminderPeople {
  return isThing(data) && isListOf(data.people, (one) => isText(one.key) && one.key !== "" && isText(one.name));
}

/** A reminder as the server sends it whole: a number, a real day, her words (or none), and people with a mark and a name. */
function isReminder(one: Record<string, unknown>): boolean {
  return isText(one.id) && /^[0-9a-f-]{36}$/i.test(one.id) && isText(one.day) && parseDay(one.day) === one.day && typeof one.text === "string" && isListOf(one.people, (who) => isText(who.key) && who.key !== "" && isText(who.name));
}

export function isHome(data: unknown): data is AppHome {
  if (!isThing(data) || !isMoment(data.serverNow) || !isText(data.firstName) || typeof data.takeCalls !== "boolean" || typeof data.refreshSeconds !== "number") return false;
  if (!Array.isArray(data.calls) || !data.calls.every(isCall)) return false;
  if (data.next !== null && !(isThing(data.next) && isText(data.next.id) && isMoment(data.next.opensAt) && typeof data.next.notPaid === "boolean" && typeof data.next.urgent === "boolean")) return false;
  if (data.noCall !== null && !isText(data.noCall)) return false;
  // The line about a bank dispute that waits for her choice: its sentence, and the dispute's number to open its screen.
  if (data.dispute !== null && !(isThing(data.dispute) && isDisputeId(data.dispute.id) && isSentence(data.dispute.words))) return false;
  // Her reminders to check in whose day has come (plans/158, part 2; an older server sends none): each with its number, the person's mark and its two words.
  if (data.checkIns !== undefined && !isListOf(data.checkIns, (one) => isText(one.id) && /^[0-9a-f-]{36}$/i.test(one.id) && [one.key, one.words, one.done].every((word) => isText(word) && word !== ""))) return false;
  // Her reminders whole (plans/159, part 3): each on a real day, with her words and the people by their marks. Left out by a server from before it.
  if (data.reminders !== undefined && !isListOf(data.reminders, isReminder)) return false;
  // "Maya Chen is available now" (plans/160, part 2; an older server sends none): her name, her page, her photo or none, and the row's words.
  if (data.nowForYou !== undefined && !isListOf(data.nowForYou, (one) => isText(one.name) && isText(one.handle) && /^[A-Za-z0-9_-]+$/.test(one.handle) && (one.photoId === null || isText(one.photoId)) && isText(one.words) && one.words !== "" && (one.hide === undefined || (isText(one.hide) && one.hide !== "")))) return false;
  // "Sam asked for a refund" (24 December 2026; an older server sends none): each with its call's number, its words
  // and its moments. "Answer by" is there with its time, or not at all.
  if (data.refundRequests !== undefined && !isListOf(data.refundRequests, (one) => isUuid(one.callId) && isText(one.lead) && one.lead !== "" && isMoment(one.callAt) && isText(one.call) && (one.answerBy === null || (isThing(one.answerBy) && isText(one.answerBy.words) && one.answerBy.words !== "" && isMoment(one.answerBy.at))))) return false;
  // "Sam requested and got an automatic refund" (plans/177, part 1; an older server sends none): each with its call's
  // number, its words, the call's moment and what its "×" is called.
  if (data.autoRefunds !== undefined && !isListOf(data.autoRefunds, (one) => isUuid(one.callId) && isText(one.lead) && one.lead !== "" && isMoment(one.callAt) && isText(one.call) && isText(one.away) && one.away !== "")) return false;
  // "Haven't called lately" (plans/158, part 4; an older server sends none, and null means nobody): a title and at
  // least one person, each with their mark and all their words.
  if (data.followUp !== undefined && data.followUp !== null && !(isThing(data.followUp) && isText(data.followUp.title) && data.followUp.title !== "" && isText(data.followUp.button) && data.followUp.button !== "" && Array.isArray(data.followUp.people) && data.followUp.people.length > 0 && isListOf(data.followUp.people, isNotLately))) return false;
  // The two as one box (the founder, 23 December 2026; an older server sends none, and null means nobody): a title, and what the "i" says.
  if (data.followUpRow !== undefined && data.followUpRow !== null && !(isThing(data.followUpRow) && isText(data.followUpRow.title) && data.followUpRow.title !== "" && isThing(data.followUpRow.about) && isText(data.followUpRow.about.label) && data.followUpRow.about.label !== "" && Array.isArray(data.followUpRow.about.lines) && data.followUpRow.about.lines.length > 0 && data.followUpRow.about.lines.every((line: unknown) => isText(line) && line !== "") && (data.followUpRow.about.lead === undefined || (isText(data.followUpRow.about.lead) && data.followUpRow.about.lead !== "")))) return false;
  if (data.lately !== undefined && data.lately !== null && !(isThing(data.lately) && isText(data.lately.title) && data.lately.title !== "" && (data.lately.button === undefined || isText(data.lately.button)) && Array.isArray(data.lately.people) && data.lately.people.length > 0 && isListOf(data.lately.people, isNotLately))) return false;
  const calendar = data.calendar;
  if (!isThing(calendar) || typeof calendar.shown !== "boolean" || typeof calendar.cut !== "boolean" || typeof calendar.most !== "number") return false;
  // "All time" in the line over the calendar (plans/95). A server from before that plan does not send it: the line then leaves it out.
  if (calendar.allTimeCents !== undefined && !isCents(calendar.allTimeCents)) return false;
  // The same already written, and the money of her price today (plans/182, part 12): each only for a host with another money than US dollars, and then never empty.
  if (![calendar.allTimeText, calendar.currency].every((one) => one === undefined || (isText(one) && one !== ""))) return false;
  // The day in view is a real calendar day, or none (today): anything else would break the laying out.
  if (calendar.day !== null && (!isText(calendar.day) || parseDay(calendar.day) !== calendar.day)) return false;
  if (!isListOf(calendar.asks, (ask) => isMoment(ask.startsAt) && isMoment(ask.endsAt) && typeof ask.count === "number")) return false;
  // Her own requests that are still alive (plans/69-home-page-in-order.md, choice F).
  // How each stands, by name (plans/171, piece 2d): a server from before it sends none; none, null and a name this copy does not know are all said in the server's own words.
  if (!isListOf(calendar.own, (ask) => isText(ask.id) && isText(ask.name) && isMoment(ask.startsAt) && isMoment(ask.endsAt) && isText(ask.words) && (ask.standing === undefined || ask.standing === null || isText(ask.standing)) && (ask.line === undefined || isText(ask.line)) && (ask.said === undefined || isText(ask.said)))) return false;
  // A host's dated notes, each on a real calendar day, and the times she is keeping for one person (plans/69, part 6).
  if (!isListOf(calendar.notes, (note) => isText(note.id) && isText(note.day) && parseDay(note.day) === note.day && isText(note.name) && isText(note.text) && isText(note.key) && note.key !== "")) return false;
  if (calendar.reminders !== undefined && !isListOf(calendar.reminders, isReminder)) return false;
  if (calendar.remind !== undefined && typeof calendar.remind !== "boolean") return false;
  if (!isListOf(calendar.kept, (kept) => isText(kept.id) && isText(kept.name) && isMoment(kept.startsAt) && isMoment(kept.endsAt))) return false;
  const toAnswer = data.toAnswer;
  if (!isThing(toAnswer) || typeof toAnswer.count !== "number" || typeof toAnswer.times !== "number") return false;
  if (!isListOf(toAnswer.shown, (r) => isText(r.id) && isMoment(r.startsAt) && typeof r.minutes === "number" && isText(r.price) && isText(r.name) && (r.respondBy === null || isMoment(r.respondBy)) && Number.isInteger(r.callsBefore) && (r.callsBefore as number) >= 0 && (r.lastCallAt === null || isMoment(r.lastCallAt)) && !(r.callsBefore === 0 && r.lastCallAt !== null))) return false;
  // (`line`, `bookSaid`, and the box's heading: the server's own sentences, plans/171, part 4, piece 4c. A server from before it sends none.)
  if (!isListOf(data.memberTime, (line) => isText(line.name) && isText(line.handle) && isText(line.left) && isMoment(line.until) && typeof line.book === "boolean" && (line.photoId === undefined || isTextOrNull(line.photoId)) && (line.line === undefined || isSentence(line.line)) && (line.bookSaid === undefined || isText(line.bookSaid)))) return false;
  if (data.memberTimeTitle !== undefined && !isText(data.memberTimeTitle)) return false;
  // "New from my hosts" (plans/103, part 3): a server from before it sends none; none is also "nothing to show".
  if (data.feed !== undefined && data.feed !== null && !isFeed(data.feed)) return false;
  // The line a host writes a post in (plans/144, part 4): a server from before it sends none; none is also "not for this person".
  if (data.write !== undefined && data.write !== null && !isWriteBox(data.write)) return false;
  const followed = data.followed;
  if (!isThing(followed) || typeof followed.total !== "number") return false;
  // `week` (plans/154): a server from before it sends none; none and null are both "no bars".
  const isWeek = (week: unknown) => week === undefined || week === null || (isThing(week) && isText(week.label) && isListOf(week.days, (day) => isText(day.letter) && typeof day.open === "boolean"));
  if (!isListOf(followed.hosts, (h) => isText(h.name) && isTextOrNull(h.handle) && typeof h.available === "boolean" && isTextOrNull(h.photoId) && isWeek(h.week))) return false;
  const suggested = data.suggested;
  if (suggested !== null) {
    if (!isThing(suggested) || !isText(suggested.day) || typeof suggested.made !== "boolean" || typeof suggested.shownFirst !== "number" || !isText(suggested.why)) return false;
    const isHost = (h: Record<string, unknown>) =>
      typeof h.place === "number" && isText(h.handle) && isText(h.name) && isHeading(h.heading) && isText(h.price) && Array.isArray(h.languages) && h.languages.every(isText) && typeof h.seen === "boolean" && isTextOrNull(h.photoId) && typeof h.availableNow === "boolean" && (h.nextOpen === null || isMoment(h.nextOpen)) && (h.rating === null || (isThing(h.rating) && typeof h.rating.average === "number" && typeof h.rating.count === "number"));
    if (!isListOf(suggested.hosts, isHost)) return false;
  }
  // (`shareUrl` came with "Share my link", plans/70: a server from before it sends none, and its answer is still taken. The screen then draws no button.)
  // (`visits`, the lines about visits to her page, came with plans/72: the same. The screen then draws no lines.)
  const hosting = data.hosting;
  if (hosting === null) return true;
  if (!isThing(hosting) || !isTextOrNull(hosting.page) || !(hosting.shareUrl === undefined || isTextOrNull(hosting.shareUrl))) return false;
  // (`followers`, "5 followers", came with plans/98: the same. The screen then draws no link.)
  if (!(hosting.followers === undefined || isTextOrNull(hosting.followers))) return false;
  // "4 people are waiting for a time with you" (plans/149, part 3; plans/162): a sentence or nothing; an older server sends none.
  if (!(hosting.waiting === undefined || isTextOrNull(hosting.waiting))) return false;
  // (`waitingLead`, "4 people", how that sentence begins: the same. The row then draws nothing in bold.)
  if (!(hosting.waitingLead === undefined || isTextOrNull(hosting.waitingLead))) return false;
  // (`waitingParts`, the same sentence in parts with the count marked for bold: the same. Plain words and bold words only, and never empty.)
  if (!(hosting.waitingParts === undefined || hosting.waitingParts === null || (Array.isArray(hosting.waitingParts) && hosting.waitingParts.length > 0 && hosting.waitingParts.every((part: unknown) => isText(part) || (isThing(part) && isText(part.bold)))))) return false;
  // (`insights`, "Insights", came with plans/161: the same. The screen then draws no link.)
  if (!(hosting.insights === undefined || isTextOrNull(hosting.insights))) return false;
  // (`callsPause`, the box of a host who is not taking calls, came with plans/99: the same. The screen then draws no box.)
  if (!isCallsPauseOrNone(hosting.callsPause)) return false;
  // (`hold`, the box of a host who is on hold, came with plans/179: the same.)
  if (!isHoldOrNone(hosting.hold)) return false;
  // (`accept`, the button for what she still needs to accept a call, came on 29 December 2026: the same. The screen then draws no button.)
  if (!(hosting.accept === undefined || hosting.accept === null || isAcceptSetup(hosting.accept))) return false;
  return hosting.visits === undefined || hosting.visits === null || (Array.isArray(hosting.visits) && hosting.visits.every(isText));
}

/** Her page's address as it is written out at the top of her Home: without "https://", as on the website. */
export const addressShown = (url: string): string => url.replace(/^https?:\/\//, "");

/**
 * "My member time" from a server from before plans/171, part 4, piece 4c. Such a server sends none of the box's
 * whole sentences (the heading, each row's line, the word "Book"), only the fields the box was drawn from until
 * then. The app then draws the box as it did before that piece, in English, which is the only language such a
 * server says: the time without its " left" in bold, then " left until " and the day the month ends. One fallback
 * beside each new field; a field that was sent is always what is drawn.
 */
export const memberTimeTitle = (title: AppHome["memberTimeTitle"]): string => title || "My member time";
export function memberTimeRow(line: AppMemberTime): { line: AppPart[]; bookSaid: string } {
  const bookSaid = line.bookSaid || "Book";
  if (line.line) return { line: line.line, bookSaid };
  const time = line.left.endsWith(" left") ? line.left.slice(0, -" left".length) : line.left;
  return { line: [{ bold: time }, `${line.left.slice(time.length)} until `, { time: line.until }], bookSaid };
}

export type Piece = { key: string; day: string; from: number; to: number; lane: number; lanes: number; call: AppCall | null; ask: AppAsk | null; own: AppOwnAsk | null; kept: AppKeptBlock | null };

export type CalendarView = {
  /** The three days in view, as "2026-11-20". */
  days: string[];
  today: string;
  /** The hours drawn, on the clock. */
  hours: { from: number; to: number };
  /** Calls, asked-for times, her own requests and the times she is keeping, each with its place in its day; two that would cover each other stand side by side. */
  pieces: Piece[];
  /** Her dated notes of the days in view. A note's day is a plain day: it is matched as it is, never through a time zone. */
  notesInView: AppDayNote[];
  /** Her reminders of the days in view (plans/159), plain days too. */
  remindersInView: AppReminder[];
  /** Nothing of anything the calendar shows is in these days (no call, no request either way, no kept time, no note): then the screen draws the short grid (plans/76-empty-week-grid.md). */
  empty: boolean;
  /** The calls with a part in these days, and the first of the days each has a part in (where the list puts it). */
  inView: AppCall[];
  firstDayOf: Map<string, string>;
  /** Her own requests the same way; and the ones with no part in these days, which are named under the calendar. */
  ownInView: AppOwnAsk[];
  firstDayOfOwn: Map<string, string>;
  ownElsewhere: AppOwnAsk[];
  /** What the calls she hosts in these days earned and are still to bring (plans/95-calendar-week-line.md), each money added up by itself (plans/182, part 12); null when she hosts none of them. */
  total: HostedTotal | null;
};

/**
 * The calendar of three days from `day` (today when null), in the phone's time zone. `first`: the money of her
 * price today, which stands first where her calls of these days are in two moneys (US dollars when none is named).
 */
export function calendarView(input: { calls: AppCall[]; asks: AppAsk[]; own: AppOwnAsk[]; notes?: AppDayNote[]; reminders?: AppReminder[]; kept?: AppKeptBlock[]; day: string | null; serverNow: string; zone: string; first?: string | null }): CalendarView {
  const now = new Date(input.serverNow);
  const today = dayOf(now, input.zone);
  const days = daysInView(input.day ?? today, 3, 0);
  const callSegments = segmentsOf(
    input.calls.map((call) => ({ call, startsAt: new Date(call.startsAt), endsAt: new Date(call.endsAt) })),
    days,
    input.zone,
  );
  const askSegments = segmentsOf(
    input.asks.map((ask) => ({ ask, startsAt: new Date(ask.startsAt), endsAt: new Date(ask.endsAt) })),
    days,
    input.zone,
  );
  // The requests she sent herself that are still alive: a block each.
  const ownSegments = segmentsOf(
    input.own.map((ask) => ({ ask, startsAt: new Date(ask.startsAt), endsAt: new Date(ask.endsAt) })),
    days,
    input.zone,
  );
  // The times she is keeping for one person each, so a slot she holds never looks free (plans/69, choice H).
  const keptSegments = segmentsOf(
    (input.kept ?? []).map((kept) => ({ kept, startsAt: new Date(kept.startsAt), endsAt: new Date(kept.endsAt) })),
    days,
    input.zone,
  );
  const loose: Omit<Piece, "key" | "lane" | "lanes">[] = [
    ...callSegments.map((segment) => ({ day: segment.day, from: segment.from, to: segment.to, call: segment.call.call, ask: null, own: null, kept: null })),
    ...askSegments.map((segment) => ({ day: segment.day, from: segment.from, to: segment.to, call: null, ask: segment.call.ask, own: null, kept: null })),
    ...ownSegments.map((segment) => ({ day: segment.day, from: segment.from, to: segment.to, call: null, ask: null, own: segment.call.ask, kept: null })),
    ...keptSegments.map((segment) => ({ day: segment.day, from: segment.from, to: segment.to, call: null, ask: null, own: null, kept: segment.call.kept })),
  ];
  const hours = hoursToDraw(loose);
  const pieces: Piece[] = days.flatMap((day) =>
    inLanes(loose.filter((piece) => piece.day === day)).map((piece) => ({ ...piece, key: `${piece.call ? piece.call.id : piece.own ? `own-${piece.own.id}` : piece.kept ? `kept-${piece.kept.id}` : `ask-${piece.ask!.startsAt}`}-${day}` })),
  );
  const byDay = (a: { day: string }, b: { day: string }) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0);
  const firstDayOf = new Map<string, string>();
  for (const segment of [...callSegments].sort(byDay)) if (!firstDayOf.has(segment.call.call.id)) firstDayOf.set(segment.call.call.id, segment.day);
  const inView = input.calls.filter((call) => firstDayOf.has(call.id));
  const firstDayOfOwn = new Map<string, string>();
  for (const segment of [...ownSegments].sort(byDay)) if (!firstDayOfOwn.has(segment.call.ask.id)) firstDayOfOwn.set(segment.call.ask.id, segment.day);
  const notesInView = (input.notes ?? []).filter((note) => days.includes(note.day));
  const remindersInView = (input.reminders ?? []).filter((reminder) => days.includes(reminder.day));
  return {
    days,
    today,
    hours,
    pieces,
    notesInView,
    remindersInView,
    empty: pieces.length === 0 && notesInView.length === 0 && remindersInView.length === 0,
    inView,
    firstDayOf,
    ownInView: input.own.filter((ask) => firstDayOfOwn.has(ask.id)),
    firstDayOfOwn,
    ownElsewhere: input.own.filter((ask) => !firstDayOfOwn.has(ask.id)),
    total: hostedTotal(inView, input.first),
  };
}

/** Calls and her own requests as one list of rows, by start time, as the website's list has them. (Both carry their start as the server wrote it, so the words compare as the moments do.) */
export function rowsInOrder(calls: AppCall[], asks: AppOwnAsk[]): ({ at: string; call: AppCall; ask: null } | { at: string; call: null; ask: AppOwnAsk })[] {
  return [...calls.map((call) => ({ at: call.startsAt, call, ask: null })), ...asks.map((ask) => ({ at: ask.startsAt, call: null, ask }))].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
}

/** The stars a person gave a call, in words, as the website's "Past calls" writes them: "1 star", "5 stars". */
export function starsWords(stars: number): string {
  return `${stars} ${stars === 1 ? "star" : "stars"}`;
}

/** Where a piece sits in its day's column, in points from the top, and how tall it is drawn. */
export function placeOf(piece: { from: number; to: number }, hours: { from: number }): { top: number; height: number } {
  return {
    top: ((piece.from - hours.from * 60) / 60) * CALENDAR.hourPixels,
    height: (Math.max(piece.to - piece.from, CALENDAR.leastMinutes) / 60) * CALENDAR.hourPixels - 1,
  };
}

/**
 * A time as a block of the calendar says it on the day its call begins: "2:00", without "AM" or "PM", as on the
 * website. The hours at the side say which half of the day it is, and a narrow block has room for the name.
 * (`timeZone` only for the tests: the phone's own otherwise.)
 */
export function clockAlone(iso: string, timeZone?: string, locale?: string): string {
  return new Intl.DateTimeFormat(locale ?? dateLocaleNow(), { hour: "numeric", minute: "2-digit", timeZone })
    .formatToParts(new Date(iso))
    .filter((part) => part.type !== "dayPeriod")
    .map((part) => part.value)
    .join("")
    .trim();
}

/** The phone's own time zone; the world's clock if the phone will not say. */
export function phoneZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/**
 * A moment as the website writes one: "Nov 20, 5:00 PM PST", in the phone's own zone. With `seconds`, to the second,
 * for a call's record. Written the phone's own way while the app speaks English or the phone's own language, and in
 * the language in effect otherwise (date-locale.ts), like every date and clock time below.
 */
/**
 * A short time for a line of the Messages list (plans/202, rule B2), as the website writes it: "1:30 AM" for today,
 * "Dec 30" for a day of the last months, "Dec 30, 2025" for one longer ago. (`now`, `zone` and `locale` only for the
 * tests: this moment, the phone's own zone and the language in effect otherwise.)
 */
export function shortMoment(iso: string, now: Date = new Date(), zone?: string, locale?: string): string {
  const at = new Date(iso);
  const how = locale ?? dateLocaleNow();
  const day = (moment: Date) => moment.toLocaleDateString("en-CA", { timeZone: zone });
  if (day(at) === day(now)) return momentTogether(at.toLocaleTimeString(how, { hour: "numeric", minute: "2-digit", timeZone: zone }));
  // The year only for what is long ago: a line of last week says "Dec 27" in January too.
  return momentTogether(at.toLocaleDateString(how, { ...(now.getTime() - at.getTime() < 300 * 86_400_000 ? {} : { year: "numeric" as const }), month: "short", day: "numeric", timeZone: zone }));
}

export function localTime(iso: string, options: { seconds?: boolean; /** Another zone than the phone's own (a visitor picked it on a host's page). */ zone?: string; /** How to write it, for a moment whose sentence names its own language (the home line about a bank dispute); left out: the app's way. */ locale?: string } = {}): string {
  const moment = new Date(iso);
  const locale = options.locale ?? dateLocaleNow();
  // The day and the time are written apart and joined with a comma. Asked for both at once, an iPhone puts "at"
  // between them ("Dec 1 at 6:55 PM"), which reads badly after "opens at" (plans/61-walk-findings.md).
  const day = moment.toLocaleDateString(locale, { month: "short", day: "numeric", timeZone: options.zone });
  const time = moment.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit", ...(options.seconds ? { second: "2-digit" as const } : {}), timeZoneName: "short", timeZone: options.zone });
  // (Kept together on a screen read from the right, like every moment below that can stand inside a sentence.)
  return momentTogether(`${day}, ${time}`);
}
/**
 * A call's start and end: "Dec 15, 1:55 PM – 2:25 PM PST" (the founder, 14 December 2026: a person sees at once
 * when the call is over). The zone stands once, after the end. Without a length, the start alone.
 */
export function localSpan(iso: string, minutes: number | null | undefined): string {
  if (typeof minutes !== "number" || !(minutes > 0)) return localTime(iso);
  const start = new Date(iso);
  const end = new Date(start.getTime() + minutes * 60_000);
  const day = start.toLocaleDateString(dateLocaleNow(), { month: "short", day: "numeric" });
  // On the night the clocks change, the start and the end carry different zone names: then each has its own.
  const zoneOf = (moment: Date) => new Intl.DateTimeFormat(dateLocaleNow(), { timeZoneName: "short" }).formatToParts(moment).find((part) => part.type === "timeZoneName")?.value;
  const from = start.toLocaleTimeString(dateLocaleNow(), { hour: "numeric", minute: "2-digit", ...(zoneOf(start) === zoneOf(end) ? {} : { timeZoneName: "short" as const }) });
  const to = end.toLocaleTimeString(dateLocaleNow(), { hour: "numeric", minute: "2-digit", timeZoneName: "short" });
  return momentTogether(`${day}, ${from} – ${to}`);
}
/** Only the time of day: "5:00 PM PST". */
export function timeOnly(iso: string): string {
  return momentTogether(new Date(iso).toLocaleTimeString(dateLocaleNow(), { hour: "numeric", minute: "2-digit", timeZoneName: "short" }));
}
/** Only the day, with its year: "Nov 12, 2026". */
/** Only the day, without its year: beside a call of the last days ("Dec 24 call"). */
export function shortDay(iso: string, zone?: string): string {
  return momentTogether(new Date(iso).toLocaleDateString(dateLocaleNow(), { month: "short", day: "numeric", timeZone: zone }));
}

export function dateOnly(iso: string, zone?: string): string {
  return momentTogether(new Date(iso).toLocaleDateString(dateLocaleNow(), { year: "numeric", month: "short", day: "numeric", timeZone: zone }));
}
/** Noon of a calendar day, read as a plain date: its name never slips to a neighbour. */
const plainDay = (day: string) => new Date(`${day}T12:00:00Z`);
/** A day's name: "Fri 20", or "Friday, November 20" when long. */
export function dayName(day: string, long = false): string {
  return plainDay(day).toLocaleDateString(dateLocaleNow(), { weekday: long ? "long" : "short", day: "numeric", ...(long ? { month: "long" } : {}), timeZone: "UTC" });
}
/** The month, or the two months, the days in view lie in: "November 2026". */
export function monthsOf(days: string[]): string {
  return [...new Set([days[0], days[days.length - 1]].map((one) => plainDay(one).toLocaleDateString(dateLocaleNow(), { month: "long", year: "numeric", timeZone: "UTC" })))].join(" – ");
}
/** The first and the last of the days in view, "Nov 29 – Dec 5, 2026": the heading over days that hold nothing, which have no day names of their own (plans/75-easier-to-use.md, part 4). */
export function datesOf(days: string[]): string {
  const last = days[days.length - 1];
  return `${plainDay(days[0]).toLocaleDateString(dateLocaleNow(), { month: "short", day: "numeric", timeZone: "UTC" })} – ${plainDay(last).toLocaleDateString(dateLocaleNow(), { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}`;
}
export const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] ?? name;
/** A person's average, written out as the website writes it: "★ 4.8 from 21 ratings". `words` is the area "small" in the language in effect. */
export function ratingWords(words: typeof SMALL_WORDS, rating: { average: number; count: number } | null, newText: string, language: Language): string {
  return rating ? `★ ${averageSaid(words, rating, language)}` : newText;
}
/** How long, as a running clock: "4:32", or "1:04:32". */
export function clockWords(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const pad = (n: number) => String(n).padStart(2, "0");
  return s >= 3600 ? `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}` : `${Math.floor(s / 60)}:${pad(s % 60)}`;
}

/**
 * The line under "The room is open": how long until the booked start, or how long ago it was
 * (plans/61-walk-findings.md). All three are moments in milliseconds: the booked start, the
 * server's own time when it made the answer on the screen, and "now" as the phone has counted on
 * from there. "The booked start was …" is said only once the server's own time has reached the
 * start: the phone's count alone is not believed for it. In between it says that the call starts
 * now, and the screen asks the server again.
 *
 * `said`: the three sentences, of the area "home"; `words`: the small words for "3 minutes ago".
 */
export function startLine(said: Pick<HomeWords, "startsIn" | "startWas" | "startsNow">, words: typeof SMALL_WORDS, startsAt: number, serverNow: number, now: number, language: Language): string {
  const untilStart = (startsAt - now) / 1000;
  if (untilStart > 0) return say(said.startsIn, { clock: clockWords(untilStart) }, language);
  return serverNow >= startsAt ? say(said.startWas, { ago: agoWords(words, -untilStart, language) }, language) : said.startsNow;
}

// The website's own words for a countdown, for "how long ago", and for the calls before: read as they are.
export { agoWords, countdownWords, notHeldWords } from "../../../src/lib/home/rules";
export { dollars } from "../../../src/lib/home/calendar";
