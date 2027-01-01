/**
 * The plain logic of the screen after a call in the app
 * (plans/45-phone-apps/10-after-a-call.md): checking the server's answers before the screen reads
 * them. Every sentence, figure and label on that screen is the server's, so an answer is shown
 * only when it is whole: a receipt with a figure missing is not drawn. Plain logic with no phone
 * in it, so it can be tested on its own.
 */
import type { AppInvitedAfterCall, AppPart, AppRated, AppReceipt, AppResults } from "../../../src/lib/app-door/types";
import { isDatedNotes, isId } from "./book-rules";
import { localSpan, localTime } from "./home-rules";
import { inviteAskOf } from "./invite-ask-rules";
import { inviteHoursOf } from "./people-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const said = (value: unknown): value is string => isText(value) && value.trim() !== "";
const saidOrNull = (value: unknown): value is string | null => value === null || said(value);
const isMoment = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value));
const isPart = (value: unknown): value is AppPart => isText(value) || (isThing(value) && (isText(value.bold) || isMoment(value.time)));
const isSentence = (value: unknown): value is AppPart[] => Array.isArray(value) && value.length > 0 && value.every(isPart);
const allSaid = (value: unknown): value is string[] => Array.isArray(value) && value.every(said);
const labelled = (value: unknown): boolean => isThing(value) && said(value.label);
/** A host's handle, as it stands in an address: short, and nothing but letters, digits, "-" and "_". */
const isHandle = (value: unknown): value is string => isText(value) && /^[A-Za-z0-9_-]{1,80}$/.test(value);

function isReceipt(value: unknown): value is AppReceipt {
  if (!isThing(value) || !said(value.title) || !said(value.headline) || !(value.toBe === null || isSentence(value.toBe))) return false;
  if (!allSaid(value.small) || !allSaid(value.warnings) || !allSaid(value.givenBack) || !Array.isArray(value.rows)) return false;
  return value.rows.every((row) => isThing(row) && said(row.label) && isSentence(row.value));
}

export function isRating(value: unknown): boolean {
  if (value === null) return true;
  if (!isThing(value)) return false;
  // One sentence and nothing to press: rated already, not yet, no longer, or never.
  // ("Not yet" may say that the stars are seconds away, plans/125; a server from before it says nothing.)
  if (value.state === "not_yet" && !(value.soon === undefined || typeof value.soon === "boolean")) return false;
  if (value.state === "given" || value.state === "not_yet" || value.state === "too_late" || value.state === "never") return said(value.words);
  if (value.state !== "open" || !said(value.title) || !said(value.hint) || !said(value.send) || !said(value.no) || !Array.isArray(value.choices) || value.choices.length === 0) return false;
  // Each choice is a whole number of stars from 1 to 5, with its own words and its own question.
  return value.choices.every((choice) => isThing(choice) && typeof choice.stars === "number" && Number.isInteger(choice.stars) && choice.stars >= 1 && choice.stars <= 5 && said(choice.label) && said(choice.sure));
}

function isFollow(value: unknown): boolean {
  if (value === null) return true;
  if (!isThing(value) || !isHandle(value.handle) || !(value.box === "following" || value.box === "to-come" || value.box === "offer")) return false;
  if (!saidOrNull(value.words) || !saidOrNull(value.standing) || !said(value.button)) return false;
  return value.online === null || (isThing(value.online) && said(value.online.label) && said(value.online.small));
}

/** The one page after a call (plans/153): whole, or left out by a server from before it. */
function isSummary(value: unknown): boolean {
  if (value === undefined) return true;
  if (!isThing(value) || !isThing(value.when) || !isMoment(value.when.at) || typeof value.when.minutes !== "number" || !(value.when.minutes > 0)) return false;
  if (!saidOrNull(value.money) || !said(value.details) || typeof value.open !== "boolean" || !said(value.more)) return false;
  const { actions } = value;
  if (actions === null) return true;
  if (!isThing(actions) || typeof actions.front !== "boolean" || !said(actions.report)) return false;
  const { block } = actions;
  return isThing(block) && said(block.label) && said(block.sure) && said(block.yes) && said(block.no);
}

/**
 * Whether "Report" and "Block" also stand right under the stars (plans/203-after-a-bad-call.md, part A): after 1
 * or 2 stars, by the server's word. `block`: false for someone who has blocked already, who gets "Report" alone.
 * Null for a server from before it, and whenever the word is not whole.
 */
export function underStars(actions: NonNullable<NonNullable<AppResults["summary"]>["actions"]>): { block: boolean } | null {
  const under: unknown = (actions as { under?: unknown }).under;
  return isThing(under) && typeof under.block === "boolean" ? { block: under.block } : null;
}

/** Whether an answer really is the results of a call, with every part the screen reads. */
export function isResults(data: unknown): data is AppResults {
  if (!isThing(data) || !isId(data.id) || !(data.role === "customer" || data.role === "host") || !said(data.title) || !said(data.who) || !said(data.roleWords) || !isSentence(data.booked)) return false;
  if (!isRating(data.rating) || !isFollow(data.follow)) return false;
  const { note, bookAgain, afterEnd, report, block, record, periods } = data;
  if (note !== null && !(isThing(note) && said(note.title) && said(note.hint) && (note.text === null || isText(note.text)) && typeof note.max === "number" && note.max > 0 && said(note.save) && said(note.notSaved))) return false;
  // Her notes with a date stand beside the notepad: with it, or not at all.
  if (note === null ? data.datedNotes !== null : !isDatedNotes(data.datedNotes)) return false;
  // The call's start, for the date line in her notes (plans/139; an older server sends none): a moment, or the answer is not read.
  if (data.callAt !== undefined && (typeof data.callAt !== "string" || Number.isNaN(Date.parse(data.callAt)))) return false;
  // Inviting the customer to her membership (plans/124): the host's only. A server from before it sends none.
  const { invite } = data;
  if (!(invite === undefined || invite === null || (isThing(invite) && ((invite.kind === "invite" && said(invite.button)) || (invite.kind === "invited" && isSentence(invite.words)))))) return false;
  if (invite && data.role !== "host") return false;
  // The calendar before the invitation (plans/163; an older server sends none): whole, or the answer is not read.
  if (isThing(invite) && invite.kind === "invite" && invite.hours !== undefined && invite.hours !== null && inviteHoursOf(invite.hours) === null) return false;
  // What the button asks first (plans/195-invite-with-a-message.md; an older server sends none): whole, or the answer is not read.
  if (isThing(invite) && invite.kind === "invite" && invite.ask !== undefined && invite.ask !== null && inviteAskOf(invite.ask) === null) return false;
  // The way to a first membership (plans/199; sent only where there is such a box): the host's, and whole, or the answer is not read.
  const first = data.createMembership;
  if (first !== undefined && first !== null && !(isThing(first) && said(first.button) && said(first.title) && said(first.notNow) && (first.above === undefined || typeof first.above === "boolean") && data.role === "host")) return false;
  // The host's note is the host's, and the follow box and "Book another call" the customer's: never the other way round.
  if ((note !== null && data.role !== "host") || ((data.follow !== null || bookAgain !== null) && data.role !== "customer")) return false;
  if (!(data.ended === null || isSentence(data.ended)) || !(data.cancelled === null || isSentence(data.cancelled))) return false;
  if (bookAgain !== null && !(isThing(bookAgain) && said(bookAgain.label) && isHandle(bookAgain.handle))) return false;
  if (!(afterEnd === null || labelled(afterEnd)) || !(report === null || labelled(report))) return false;
  if (block !== null && !(isThing(block) && said(block.label) && said(block.sure) && said(block.yes) && said(block.no))) return false;
  // "Report" and "Block" are either the screen of three choices, or the report form and the block step: never both
  // ways. Neither is offered for someone whose details have been removed (plans/61-walk-findings.md).
  if ((afterEnd !== null && report !== null) || (report !== null) !== (block !== null)) return false;
  if (!Array.isArray(data.receipts) || !data.receipts.every(isReceipt) || !saidOrNull(data.free)) return false;
  if (!isThing(record) || !saidOrNull(record.label) || !saidOrNull(record.note) || !saidOrNull(record.byHand) || !saidOrNull(record.small)) return false;
  if (!Array.isArray(record.totals) || !record.totals.every((total) => isThing(total) && said(total.label) && said(total.value))) return false;
  if (!isSummary(data.summary)) return false;
  // (When each was connected is no longer sent: null. A server from before still sends it.)
  if (periods === null) return true;
  if (!isThing(periods) || !said(periods.title) || !said(periods.none) || !Array.isArray(periods.groups)) return false;
  return periods.groups.every((group) => isThing(group) && said(group.title) && Array.isArray(group.stretches) && group.stretches.every(isSentence));
}

/**
 * The call a customer already has with the host, still to come (plans/157, part 3): the server's words, the start
 * for the phone to write in its own time, and the call to open. Anything else, and nothing is shown.
 * `parts`: the whole sentence cut at the moment, with its own spaces, from a server that sends it (plans/171, piece
 * 2n): a language may put words after the moment, or none before it. Without it, `words` and a space stand before.
 */
export function comingCall(value: unknown): { words: string; parts?: { before: string; after: string }; at: string; call: string } | null {
  if (!isThing(value)) return null;
  if (!said(value.words) || typeof value.at !== "string" || Number.isNaN(Date.parse(value.at)) || typeof value.call !== "string" || !/^[0-9a-f-]{36}$/i.test(value.call)) return null;
  const parts = isThing(value.parts) && typeof value.parts.before === "string" && typeof value.parts.after === "string" && (value.parts.before + value.parts.after).trim() !== "" ? { before: value.parts.before, after: value.parts.after } : null;
  return { words: value.words, ...(parts ? { parts } : {}), at: value.at, call: value.call };
}

/**
 * "Next call with …" (plans/157-next-call-first.md), as the answer after a call says it to an app that comes from
 * the call screen: her page to open with her calendar alone, with the screen's words; "wait" while it is not known
 * yet; null for straight to the call's own screen. Anything that cannot be read, and a server from before it, is null:
 * the call's own screen is always a safe place to be.
 */
export function nextStep(value: unknown): { handle: string; title: string; skip: string; sent: string; length?: number; mlength?: number } | "wait" | null {
  if (!isThing(value)) return null;
  if (value.wait === true) return "wait";
  if (!isHandle(value.handle) || !said(value.title) || !said(value.skip) || !said(value.sent)) return null;
  const minutes = (given: unknown) => (typeof given === "number" && Number.isInteger(given) && given > 0 ? given : undefined);
  return { handle: value.handle, title: value.title, skip: value.skip, sent: value.sent, length: minutes(value.length), mlength: minutes(value.mlength) };
}

/** Whether an answer really says that a rating was saved. */
/** The answer to "invite this customer to my membership": what the server said was done. */
export function isInvitedAfterCall(data: unknown): data is AppInvitedAfterCall {
  return isThing(data) && said(data.notice);
}
export function isRated(data: unknown): data is AppRated {
  return isThing(data) && said(data.notice);
}

/**
 * When the call was, on the one page after it: its start and its end. A call now that is still running has no end
 * yet (plans/152, part 3): its start, and the server's words for that.
 */
export function whenWords(when: { at: string; minutes: number; noLength?: string }): string {
  return typeof when.noLength === "string" && when.noLength !== "" ? `${localTime(when.at)} · ${when.noLength}` : localSpan(when.at, when.minutes);
}
