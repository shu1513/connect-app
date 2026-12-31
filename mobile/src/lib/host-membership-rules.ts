/**
 * The plain logic of a host's membership screens in the app
 * (plans/45-phone-apps/13b-a-hosts-memberships.md): checking the server's answers before a screen
 * reads them, telling what became of a step from the answer to it, and the address that asks what
 * a change would do. Plain logic with no phone in it, so it can be tested on its own.
 *
 * No rule about money or time is here: no lowest price, no highest, no step of time. The app
 * shows what it is sent, and hands back what it was shown.
 */
import type { AppHostAsk, AppHostMember, AppHostMembership, AppHostOfferChange, AppPart, RefusalCode } from "../../../src/lib/app-door/types";
import { isLanguage, type Language } from "../../../src/lib/home/languages";
import type { MonthTotalWords } from "../../../src/lib/home/membership-total";
import type { Answer } from "./api-rules";
import { isId, isIdNeeded } from "./book-rules";
import { isSure } from "./membership-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
const isMoment = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value));
const isWhole = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;
// (A part is drawn by what it carries: stressed words where it has "bold", else a moment. Each is checked as the one it will be drawn as.)
const isPart = (value: unknown): value is AppPart => isText(value) || (isThing(value) && ("bold" in value ? isText(value.bold) : isMoment(value.time)));
const isSentence = (value: unknown): value is AppPart[] => Array.isArray(value) && value.every(isPart);
const isSentences = (value: unknown): value is AppPart[][] => Array.isArray(value) && value.every(isSentence);
const isLabel = (value: unknown): value is string => isText(value) && value.trim() !== "";

/** What goes back with "Pause": the month the screen showed, and which of the two things the press does. */
const isPauseFor = (value: Record<string, unknown>): boolean => isId(value.month) && (value.effect === "now" || value.effect === "after_month") && (value.offer === null || isId(value.offer));

/** One member's row, with the parts the screen reads. */
export function isMemberRow(row: unknown): row is AppHostMember {
  if (!isThing(row) || !isId(row.id) || !isLabel(row.name) || !isTextOrNull(row.paused) || !(row.terms === null || isSentence(row.terms)) || !isSentences(row.lines)) return false;
  const { pause, undo, offer, end } = row;
  if (pause !== null) {
    // A pause never comes without the month and the effect it is for: the press could be held to nothing.
    if (!isThing(pause) || !isLabel(pause.button) || !isPauseFor(pause) || !(pause.sure === null || isSure(pause.sure))) return false;
    // "Pause now" cancels a payment and cannot be undone: it never comes without its question.
    if (pause.effect === "now" && pause.sure === null) return false;
  }
  if (undo !== null && !(isThing(undo) && isLabel(undo.button) && isTextOrNull(undo.small) && typeof undo.stopped === "string" && !Number.isNaN(Date.parse(undo.stopped)))) return false;
  if (offer !== null && !(isThing(offer) && isLabel(offer.offerId) && isLabel(offer.keep) && isLabel(offer.pause))) return false;
  // The offer of more time (an older server sends neither part).
  const { more, offerMore } = row;
  if (more !== undefined && more !== null && !(isThing(more) && isId(more.offerId) && isLabel(more.cancel))) return false;
  if (offerMore !== undefined && offerMore !== null) {
    if (!isThing(offerMore) || !isLabel(offerMore.button) || !isLabel(offerMore.label) || !isLabel(offerMore.send) || !isText(offerMore.what) || !isTextOrNull(offerMore.none)) return false;
    if (!Array.isArray(offerMore.choices) || !offerMore.choices.every((one) => isThing(one) && isWhole(one.value) && isLabel(one.words))) return false;
    // Either a list to choose from, or the sentence that says why there is none.
    if (offerMore.choices.length === 0 && offerMore.none === null) return false;
  }
  // "Offer less time" (an older server sends no such part). It never comes without a time to choose.
  const { offerLess } = row;
  if (offerLess !== undefined && offerLess !== null) {
    if (!isThing(offerLess) || !isLabel(offerLess.button) || !isLabel(offerLess.label) || !isLabel(offerLess.send) || !isLabel(offerLess.what)) return false;
    if (!Array.isArray(offerLess.choices) || offerLess.choices.length === 0 || !offerLess.choices.every((one) => isThing(one) && isWhole(one.value) && isLabel(one.words))) return false;
  }
  // "End membership" cannot be undone: it never comes without its question.
  return end === null || (isThing(end) && isLabel(end.button) && isSure(end.sure));
}

/** Whether an answer really is a host's membership and her members, with the parts the screen reads. */
export function isHostMembership(data: unknown): data is AppHostMembership {
  if (!isThing(data) || !isLabel(data.title) || !isTextOrNull(data.closed) || !isText(data.notKnown) || !isLabel(data.lookAgain) || !isTextOrNull(data.notice)) return false;
  if (!Array.isArray(data.lines) || !data.lines.every((line) => isThing(line) && isSentence(line.words) && (line.contacts === undefined || isLabel(line.contacts)))) return false;
  const { change, members } = data;
  if (!isIdNeeded(data.idNeeded)) return false;
  if (change !== null) {
    if (!isThing(change) || !isLabel(change.button) || !isText(change.small)) return false;
    const { on, price, time } = change;
    if (!isThing(on) || !isLabel(on.label) || typeof on.value !== "boolean") return false;
    // ("Switch off": only while her membership is on. A server from before it sends none.)
    if (change.switchOff !== undefined && change.switchOff !== null && !isLabel(change.switchOff)) return false;
    if (!isThing(price) || !isLabel(price.label) || !isText(price.value)) return false;
    // (The short label, the money's sign and "per hour", plans/193 and plans/194. A server from before sends none: the whole label is drawn.)
    if (![price.short, price.sign, price.per].every((one) => one === undefined || isText(one))) return false;
    // ("Switch off membership", with its question and what its "yes" hands back, plans/193. A server from before sends none.)
    const off = change.switchOffAsk;
    if (off !== undefined && off !== null) {
      if (!isThing(off) || !isLabel(off.button) || !isSure(off.sure) || !isThing(off.save)) return false;
      if (off.save.on !== false || !isWhole(off.save.priceCents) || !isWhole(off.save.minutes) || !isLabel(off.save.mark)) return false;
    }
    if (!isThing(time) || !isLabel(time.label) || !isWhole(time.value) || !Array.isArray(time.choices) || time.choices.length === 0) return false;
    // (`said`: the time as the asker's language writes it, plans/171, part 4. A server from before it, and one answering in English, sends none.)
    if (!time.choices.every((choice) => isThing(choice) && isWhole(choice.minutes) && isLabel(choice.words) && (choice.said === undefined || isLabel(choice.said)))) return false;
    // Her regular price, for the line that says what a month costs (plans/123). A server from before this sends none: the line then leaves it out.
    if (change.regularPricePer15Cents !== undefined && change.regularPricePer15Cents !== null && !isWhole(change.regularPricePer15Cents)) return false;
  }
  // The way to hours for members only (plans/123). A server from before this sends none: no button then.
  const { memberHours } = data;
  if (memberHours !== undefined && memberHours !== null && !(isThing(memberHours) && isLabel(memberHours.button) && isTextOrNull(memberHours.line))) return false;
  const before = data.memberHoursBefore;
  if (before !== undefined && before !== null && !(isThing(before) && isLabel(before.button) && isTextOrNull(before.line))) return false;
  if (members !== null) {
    if (!isThing(members) || !isLabel(members.title) || !isTextOrNull(members.none) || !isTextOrNull(members.small)) return false;
    if (!Array.isArray(members.rows) || !members.rows.every(isMemberRow)) return false;
  }
  return true;
}

/** Whether an answer is "ask this first": nothing was done. For "Pause" it says what the question is about. */
export function isHostAsk(data: unknown): data is AppHostAsk {
  return isThing(data) && isSure(data.ask) && (data.pause === null || (isThing(data.pause) && isPauseFor(data.pause)));
}

/** Whether an answer really is what a change to her membership would do, with the parts the screen reads. */
export function isHostOfferChange(data: unknown): data is AppHostOfferChange {
  if (!isThing(data) || !isLabel(data.title) || !isText(data.notKnown) || !isLabel(data.lookAgain)) return false;
  if (data.kind === "cannot_save") return isLabel(data.problem) && isText(data.small);
  if (data.kind === "nothing") return isLabel(data.words);
  if (data.kind !== "ok") return false;
  if (!isTextOrNull(data.takenAs) || !isSentences(data.points) || data.points.length === 0 || !isLabel(data.back)) return false;
  // What "Save this change" hands back: all of it, in its own kinds, or there is nothing to save with.
  const { save } = data;
  // (`atOnce`: the server says the change touches nobody, plans/193. A server from before sends none: the points are shown.)
  if (data.atOnce !== undefined && typeof data.atOnce !== "boolean") return false;
  return isThing(save) && typeof save.on === "boolean" && isWhole(save.priceCents) && isWhole(save.minutes) && isLabel(save.mark) && isLabel(save.button);
}

/**
 * What became of a step, as far as the phone can tell from the answer to it:
 * - "done": the server answered with her membership as it stands afterwards;
 * - "ask": nothing was done, and the server asks its question first;
 * - "refused": nothing was done, and the server says why, in one of the door's refusals;
 * - "not_known": no answer came, or one that cannot be read. The step may well have been carried
 *   out. It is never taken for done and never for refused: the screen says so, reads how things
 *   stand, and does not send the step again by itself.
 */
export type StepOutcome = { kind: "done"; page: AppHostMembership } | { kind: "ask"; ask: AppHostAsk } | { kind: "refused"; code: RefusalCode; message: string } | { kind: "not_known" };

export function afterStep(answer: Answer<unknown>): StepOutcome {
  if (answer.ok) {
    if (isHostAsk(answer.data)) return { kind: "ask", ask: answer.data };
    return isHostMembership(answer.data) ? { kind: "done", page: answer.data } : { kind: "not_known" };
  }
  return answer.code === "unreachable" ? { kind: "not_known" } : { kind: "refused", code: answer.code, message: answer.message };
}

/** Whether a refusal is one the screen shows in the server's sentence and stays for (the others lead the person elsewhere, as everywhere in the app). */
export function staysAfter(code: RefusalCode): boolean {
  return code === "not_valid" || code === "paused" || code === "switched_off" || code === "not_found";
}

/** What a host has typed into the form: the tick, the price as she typed it, and the time chosen from the server's list. */
export type Typed = { on: boolean; price: string; minutes: number };

/** The form as the server says it stands. */
export function typedFrom(change: NonNullable<AppHostMembership["change"]>): Typed {
  return { on: change.on.value, price: change.price.value, minutes: change.time.value };
}

/**
 * What the server's form stands at. What a host typed is kept for as long as this stays the same
 * (the screen is read again whenever it comes to the front); when it changes (she saved a change,
 * here or on the website), the form starts from the server's values again.
 */
export function formKey(change: NonNullable<AppHostMembership["change"]>): string {
  return JSON.stringify([change.on.value, change.price.value, change.time.value]);
}

type Choices = NonNullable<AppHostMembership["change"]>["time"]["choices"];

/**
 * The two sentences of the line that says what a month costs a member, as the server sent them with the form, and
 * the language they are said in (plans/171, part 4, piece 4d). Null where the server sent none (an older one), or
 * something that is not two sentences and a language the app knows: the line is then said in English, as before.
 */
export function totalSaidOf(change: NonNullable<AppHostMembership["change"]>): { words: MonthTotalWords; language: Language } | null {
  const total: unknown = change.total;
  if (!isThing(total) || !isThing(total.words) || !isLanguage(total.language)) return null;
  const { membersPay, membersPayRegular } = total.words;
  return isLabel(membersPay) && isLabel(membersPayRegular) ? { words: { membersPay, membersPayRegular }, language: total.language } : null;
}

/**
 * The money of that line's amounts, as the server sent it with the form: the money of her price
 * (plans/182-a-hosts-own-currency.md, part 7). Undefined where the server sent none (an older one), or something
 * that is no money's three letters: the amounts are then US dollars, as before.
 */
export function totalCurrencyOf(change: NonNullable<AppHostMembership["change"]>): string | undefined {
  const total: unknown = change.total;
  return isThing(total) && isText(total.currency) && /^[a-z]{3}$/.test(total.currency) ? total.currency : undefined;
}

/** One time of the server's list as this screen says it: in the asker's language where the server sent that (`said`), else its English `words` (a server from before plans/171, part 4, and every answer in English). */
export const timeSaid = (choice: Choices[number]): string => choice.said ?? choice.words;

/** The words of the time that is chosen, from the server's list; null for a time the list does not have. */
export function timeChosen(choices: Choices, minutes: number): string | null {
  const choice = choices.find((one) => one.minutes === minutes);
  return choice ? timeSaid(choice) : null;
}

/**
 * The time before (`by` -1) or after (`by` 1) the chosen one in the server's list, or the same
 * one at either end. The app holds no step of its own: it only moves along the list it was sent.
 * A time the list does not have becomes the list's first.
 */
export function timeBeside(choices: Choices, minutes: number, by: -1 | 1): number {
  const at = choices.findIndex((choice) => choice.minutes === minutes);
  if (at === -1) return choices[0]?.minutes ?? minutes;
  return choices[Math.min(choices.length - 1, Math.max(0, at + by))].minutes;
}

/** The longest price text the app sends on: far more than any price needs, and short enough for an address. */
const PRICE_MAX = 24;

/**
 * The address that asks what a change would do, with what the host typed exactly as she typed it:
 * the server turns the price into cents and judges all of it. Null for something that is no tick,
 * no text or no number of minutes at all, and then nothing is asked.
 */
export function changePath(typed: { on: unknown; price: unknown; minutes: unknown }): string | null {
  const on = typed.on === "1" ? "1" : typed.on === "0" ? "0" : null;
  if (on === null || !isText(typed.price) || typed.price.length > PRICE_MAX || !isText(typed.minutes) || !/^\d{1,6}$/.test(typed.minutes)) return null;
  try {
    return `/api/app/host/membership/change?on=${on}&price=${encodeURIComponent(typed.price)}&minutes=${typed.minutes}`;
  } catch {
    // Half a character that no address can carry.
    return null;
  }
}
