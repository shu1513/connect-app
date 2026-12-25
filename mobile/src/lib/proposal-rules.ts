/**
 * "Propose another time" with every time that works, in the app (plans/131-propose-all-free-times.md, part 3): the
 * plain logic of its screens, kept apart from them so that it can be tested on its own. The app decides nothing
 * here; it only makes sure an answer of the server's is whole before a screen is drawn from it.
 */
import type { AppCallPage, AppHostNote, AppMoveForm, AppMoveSent, AppNoteField, AppProposal, AppProposeTimes, AppRequests } from "../../../src/lib/app-door/types";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isMoment = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value));
const hasTexts = (value: unknown, keys: string[]): value is Record<string, unknown> => isThing(value) && keys.every((key) => isText(value[key]));
const isId = (value: unknown): value is string => isText(value) && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
/** What follows a moment in a sentence (plans/171, piece 3p): a text, or absent from a server before it, which means a full stop. */
const isAfter = (value: unknown): boolean => value === undefined || isText(value);
const isSpans = (value: unknown): boolean => Array.isArray(value) && value.every((one) => isThing(one) && isMoment(one.startsAt) && isMoment(one.endsAt));

/**
 * The calendar a person marks times on, as the server sent it: null when it cannot be read. With `zone` (a form that
 * names its clock elsewhere): null also when the numbers are for another clock, since a time marked on such a
 * calendar would be read as another hour.
 */
export function timesOf(value: unknown, zone?: string): AppProposeTimes | null {
  if (!hasTexts(value, ["timeZone", "today"]) || !isNumber(value.minutes) || value.minutes <= 0) return null;
  if (!isMoment(value.opensOn) || !isMoment(value.earliest) || !isMoment(value.latest) || !isSpans(value.taken) || !isSpans(value.open)) return null;
  if (!hasTexts(value.words, ["included", "how", "keyOpen", "keyExtra", "noExtra", "remove", "hint", "tooShort", "send"])) return null;
  // (`words.typed` still comes, for apps installed before the typed way to add a time was removed; this app does not read it.)
  const times = value as unknown as AppProposeTimes;
  return zone === undefined || times.timeZone === zone ? times : null;
}

/** The form of "Propose another time" for a booked call: a refusal with no calendar, or a calendar with no refusal. */
export function isMoveForm(value: unknown): value is AppMoveForm {
  if (!hasTexts(value, ["title", "back"]) || !isThing(value.nowAt) || !isText(value.nowAt.words) || !isMoment(value.nowAt.startsAt) || !isNumber(value.nowAt.minutes) || !isAfter(value.nowAt.after)) return false;
  if (isText(value.refused)) return value.times === null && value.until === null;
  return value.refused === null && timesOf(value.times) !== null && isThing(value.until) && isText(value.until.words) && isMoment(value.until.at) && isAfter(value.until.after);
}

export function isMoveSent(value: unknown): value is AppMoveSent {
  return isThing(value) && isId(value.proposal) && isText(value.notice);
}

const STATES = ["open", "chosen", "none", "taken_back", "ran_out", "replaced"];

/** One proposal, for its screen. */
export function isProposal(value: unknown): value is AppProposal {
  if (!isThing(value) || !isId(value.id) || !isText(value.title) || !isNumber(value.minutes) || !isTextOrNull(value.noStarts) || !isTextOrNull(value.notice)) return false;
  if ((value.about !== "request" && value.about !== "call") || (value.role !== "sender" && value.role !== "chooser") || !STATES.includes(value.state as string)) return false;
  if (!Array.isArray(value.lines) || !value.lines.every((one) => isThing(one) && isText(one.words) && (one.at === undefined || isMoment(one.at)) && (one.minutes === undefined || isNumber(one.minutes)) && (one.after === undefined || isText(one.after)))) return false;
  if (!Array.isArray(value.starts) || !value.starts.every(isMoment)) return false;
  if (!(value.move === null || (hasTexts(value.move, ["line", "same", "button"]) && isAfter(value.move.after)))) return false;
  if (!(value.book === null || (isThing(value.book) && isText(value.book.handle) && /^[A-Za-z0-9_-]{1,60}$/.test(value.book.handle)))) return false;
  if (!(value.none === null || hasTexts(value.none, ["button"])) || !(value.takeBack === null || hasTexts(value.takeBack, ["button"]))) return false;
  // Times to choose from need a way to choose them: a box for a call, or the host whose booking box takes a request's.
  if (value.starts.length > 0 && value.move === null && value.book === null) return false;
  const link = value.link;
  return link === null || (isThing(link) && isText(link.label) && (isId(link.call) || isId(link.booking) || (isText(link.handle) && /^[A-Za-z0-9_-]{1,60}$/.test(link.handle))));
}

/** What a call's screen says about moving the call, or null: absent from an older server, and anything that cannot be read is left out. */
export function moveOf(value: unknown): NonNullable<AppCallPage["move"]> | null {
  if (!isThing(value)) return null;
  const propose = hasTexts(value.propose, ["label"]) ? { label: value.propose.label as string } : null;
  const theirs = hasTexts(value.theirs, ["words", "label"]) && isId(value.theirs.proposal) ? (value.theirs as unknown as NonNullable<NonNullable<AppCallPage["move"]>["theirs"]>) : null;
  const mine = hasTexts(value.mine, ["words", "label"]) && isMoment(value.mine.until) && isAfter(value.mine.after) && isId(value.mine.proposal) ? (value.mine as unknown as NonNullable<NonNullable<AppCallPage["move"]>["mine"]>) : null;
  return propose || theirs || mine ? { propose, theirs, mine } : null;
}

/** "Times I proposed" on a host's list of requests, or null. */
export function proposedOf(value: unknown): NonNullable<AppRequests["proposed"]> | null {
  if (!isThing(value) || !isText(value.title) || !Array.isArray(value.rows) || value.rows.length === 0) return null;
  return value.rows.every((one) => hasTexts(one, ["words", "open"]) && isId(one.id) && isMoment(one.until) && isAfter(one.after)) ? (value as unknown as NonNullable<AppRequests["proposed"]>) : null;
}

/**
 * "Earlier requests" on a host's list of requests (plans/155, part 3), or null: absent from an older server, and
 * anything that is not the whole list is not drawn. Each person with his request's id, his name, what he asked
 * for, and either the words of "Invite" or none.
 */
export function earlierOf(value: unknown): NonNullable<AppRequests["earlier"]> | null {
  if (!isThing(value) || !isText(value.title) || !Array.isArray(value.rows) || value.rows.length === 0) return null;
  const whole = value.rows.every(
    (one) =>
      hasTexts(one, ["name", "askedWords", "words"]) &&
      // What follows the moment he asked for (plans/171, piece 3o): absent from a server before it.
      isAfter(one.askedAfter) &&
      isId(one.id) &&
      isMoment(one.askedFor) &&
      isNumber(one.minutes) &&
      isNumber(one.callsBefore) &&
      (one.lastCallAt === null || isMoment(one.lastCallAt)) &&
      (one.photoId === null || isText(one.photoId)) &&
      (one.ratingWords === null || isText(one.ratingWords)) &&
      (one.rating === null || (isThing(one.rating) && isNumber(one.rating.average) && isNumber(one.rating.count))) &&
      (one.invite === null || hasTexts(one.invite, ["label", "start", "zone", "send", "hint"])),
  );
  return whole ? (value as unknown as NonNullable<AppRequests["earlier"]>) : null;
}

/** A host's own words under a message or above proposed times (plans/155, part 4), or null: the line, and "Report" with the request it opens the report form of. */
export function hostNoteOf(value: unknown): AppHostNote | null {
  if (!isThing(value) || !isText(value.words) || value.words === "" || !isThing(value.report) || !isText(value.report.label) || !isId(value.report.booking)) return null;
  return { words: value.words, report: { label: value.report.label, booking: value.report.booking } };
}

/** The field in which a host adds such a note, or null: absent from an older server, and null for a call asked for right now. */
export function noteFieldOf(value: unknown): AppNoteField | null {
  return hasTexts(value, ["add", "field"]) && isNumber(value.max) && value.max > 0 ? { add: value.add as string, field: value.field as string, max: value.max } : null;
}

/** What goes with a step as her note: the words she typed, when there are any. */
export function noteToSend(text: string | null): { note?: string } {
  const typed = (text ?? "").trim();
  return typed === "" ? {} : { note: typed };
}

/** For a customer's request that was answered with other times: the way to choose one, or null. */
export function chooseTimeOf(value: unknown): { proposal: string; words: string; label: string } | null {
  return hasTexts(value, ["words", "label"]) && isId(value.proposal) ? { proposal: value.proposal, words: value.words as string, label: value.label as string } : null;
}

/** The id of a proposal as a screen's address carries it, or null. */
export function proposalIdOf(value: unknown): string | null {
  const one = Array.isArray(value) ? value[0] : value;
  return isId(one) ? one.toLowerCase() : null;
}
