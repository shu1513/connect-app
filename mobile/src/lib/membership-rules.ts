/**
 * The plain logic of memberships in the app (plans/45-phone-apps/13-memberships.md): checking the
 * server's answers before a screen reads them, what a tick of the agreement's box was given for,
 * and the address the card sheet comes back to. Plain logic with no phone in it, so it can be
 * tested on its own.
 *
 * No rule about money or time is here, and no copy of an agreement: the app shows what it is
 * sent and hands back what it was shown.
 */
import type { AppMemberBook, AppMemberBooked, AppMembership, AppMembershipAgree, AppMembershipAsk, AppMembershipList, AppMembershipPay, AppPart, AppSure } from "../../../src/lib/app-door/types";
import { isId } from "./book-rules";
import { isHeading } from "./host-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
const isMoment = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value));
const isWhole = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;
const isPart = (value: unknown): value is AppPart => isText(value) || (isThing(value) && (isText(value.bold) || isMoment(value.time)));
const isSentence = (value: unknown): value is AppPart[] => Array.isArray(value) && value.every(isPart);
const isSentences = (value: unknown): value is AppPart[][] => Array.isArray(value) && value.every(isSentence);
const isLabel = (value: unknown): value is string => isText(value) && value.trim() !== "";

const STATUSES = ["invited", "joining", "active", "unpaid", "paused", "ended"];
const PAY_BACK_STATES = ["owed", "on_its_way", "paid", "waiting"];

/** A question to ask once more before a step: its heading, what the step does, and the two answers. */
export function isSure(value: unknown): value is AppSure {
  return isThing(value) && isLabel(value.title) && isSentence(value.words) && isLabel(value.yes) && isLabel(value.no);
}

/** Whether an answer really is a person's list of memberships, with the parts the screen reads. */
export function isMembershipList(data: unknown): data is AppMembershipList {
  if (!isThing(data) || !isText(data.title) || !isTextOrNull(data.empty) || !Array.isArray(data.memberships)) return false;
  return data.memberships.every((one) => isThing(one) && isId(one.id) && isText(one.title) && isText(one.standing));
}

/** What a person agrees to: the terms, the agreement's sentences, the box with its wording version, and the key of the press. */
function isAgree(value: unknown): value is AppMembershipAgree {
  if (!isThing(value) || !isText(value.title) || !isSentences(value.lines)) return false;
  if (!isThing(value.terms) || !isText(value.terms.headline) || !isText(value.terms.prices)) return false;
  // An agreement with no sentence, no box or no version is no agreement: nothing can be ticked for it.
  if (!Array.isArray(value.sentences) || value.sentences.length === 0 || !value.sentences.every(isLabel)) return false;
  return isLabel(value.box) && isLabel(value.wording) && isId(value.requestId) && isLabel(value.button) && isText(value.small);
}

/** Whether an answer really is a membership's screen, with the parts the screen reads. */
export function isMembership(data: unknown): data is AppMembership {
  if (!isThing(data) || !isId(data.id) || !isText(data.title) || !isText(data.status) || !STATUSES.includes(data.status)) return false;
  if (!Array.isArray(data.lines) || !data.lines.every((line) => isThing(line) && isSentence(line.words))) return false;
  if (!isText(data.notKnown) || !isLabel(data.lookAgain) || !isTextOrNull(data.notice)) return false;
  if (!(data.refreshSeconds === null || (typeof data.refreshSeconds === "number" && data.refreshSeconds > 0))) return false;
  const { book, renewal, keep, cancel, offer, pay, check, join, resume, receipts } = data;
  if (book !== null && !(isThing(book) && isLabel(book.label) && isText(book.handle) && /^[A-Za-z0-9_-]+$/.test(book.handle))) return false;
  if (renewal !== null && !(isThing(renewal) && isText(renewal.title) && isSentences(renewal.lines))) return false;
  // (`amount` goes back with the press; an older server sends none.)
  if (keep !== null && !(isThing(keep) && isLabel(keep.button) && isSentence(keep.words) && (keep.amount === undefined || isWhole(keep.amount)))) return false;
  if (cancel !== null) {
    if (!isThing(cancel) || !isLabel(cancel.title) || !isTextOrNull(cancel.intro)) return false;
    const { atEnd, now, fourteen } = cancel;
    if (atEnd !== null && !(isThing(atEnd) && isLabel(atEnd.button) && isSentence(atEnd.words) && (atEnd.sure === null || isSure(atEnd.sure)))) return false;
    // "Cancel now" lets a hold go for good: it never comes without its question, nor without the month it is for.
    if (now !== null && !(isThing(now) && isLabel(now.button) && isSentence(now.words) && isId(now.month) && isSure(now.sure))) return false;
    // "Cancel within 14 days" ends a membership for good: it never comes without its question, nor without the month it is for.
    if (fourteen !== null && !(isThing(fourteen) && isLabel(fourteen.button) && isSentence(fourteen.words) && isId(fourteen.month) && isSure(fourteen.sure))) return false;
    // A way to cancel that offers none of the three ways is no way to cancel.
    if (atEnd === null && now === null && fourteen === null) return false;
  }
  if (offer !== null) {
    if (!isThing(offer) || !isText(offer.title) || !isSentence(offer.words) || !isText(offer.small) || !isId(offer.offerId)) return false;
    // Neither answer to an offer can be taken back: each comes with its question.
    for (const answer of [offer.accept, offer.decline]) if (answer !== null && !(isThing(answer) && isLabel(answer.button) && isSure(answer.sure))) return false;
  }
  // A host's offer of more time (an older server sends none). Accepting is a bigger promise to pay: it never comes
  // without its question, nor without the amount it is for. "No thanks" changes nothing and asks nothing.
  const bigger = data.more;
  if (bigger !== undefined && bigger !== null) {
    if (!isThing(bigger) || !isText(bigger.title) || !isSentence(bigger.words) || !isId(bigger.offerId) || !isWhole(bigger.amount)) return false;
    if (bigger.accept !== null && !(isThing(bigger.accept) && isLabel(bigger.accept.button) && isSure(bigger.accept.sure))) return false;
    if (bigger.decline !== null && !(isThing(bigger.decline) && isLabel(bigger.decline.button))) return false;
  }
  if (pay !== null && !(isThing(pay) && isTextOrNull(pay.title) && isSentences(pay.lines) && isText(pay.small) && isLabel(pay.button) && isId(pay.month) && isText(pay.givenUp) && isText(pay.failed) && isText(pay.notConfirmed) && isLabel(pay.checkAgain))) return false;
  if (check !== null && !(isThing(check) && isLabel(check.button) && isId(check.month))) return false;
  if (join !== null) {
    if (!isAgree(join) || !isId((join as Record<string, unknown>).invite)) return false;
    const times = (join as Record<string, unknown>).times;
    if (!isThing(times) || !isText(times.title) || !isTextOrNull(times.none) || !Array.isArray(times.starts) || !times.starts.every(isMoment)) return false;
  }
  if (resume !== null) {
    const more = resume as Record<string, unknown>;
    if (!isAgree(resume) || !isWhole(more.offerVersion) || !isThing(more.shown) || !isWhole(more.shown.price) || !isWhole(more.shown.minutes)) return false;
  }
  // What only one state has comes with that state, and with no other.
  if (join !== null && data.status !== "invited") return false;
  if (resume !== null && data.status !== "paused") return false;
  if (pay !== null && data.status !== "joining" && data.status !== "unpaid") return false;
  if (!isThing(receipts) || !isText(receipts.title) || !isTextOrNull(receipts.none) || !Array.isArray(receipts.months)) return false;
  return receipts.months.every(
    (month) =>
      isThing(month) &&
      isSentence(month.head) &&
      isSentences(month.lines) &&
      Array.isArray(month.payBacks) &&
      month.payBacks.every((line) => isThing(line) && isText(line.state) && PAY_BACK_STATES.includes(line.state) && isSentence(line.words)),
  );
}

/** Whether an answer is "ask this first": nothing was done. */
export function isMembershipAsk(data: unknown): data is AppMembershipAsk {
  return isThing(data) && isSure(data.ask);
}

/**
 * Whether an answer really is what Stripe's sheet needs to hold a month's amount: a secret of a
 * payment the server made (never one for saving a card), one of Stripe's keys that may be shown
 * (never a secret key), and the membership and the month it is for.
 */
export function isMembershipPay(data: unknown): data is AppMembershipPay {
  return (
    isThing(data) &&
    isId(data.membershipId) &&
    isId(data.month) &&
    isText(data.clientSecret) &&
    /^pi_[A-Za-z0-9]+_secret_[A-Za-z0-9]+$/.test(data.clientSecret) &&
    isText(data.publishableKey) &&
    /^pk_(test|live)_[A-Za-z0-9]+$/.test(data.publishableKey) &&
    isText(data.merchant) &&
    data.merchant.trim() !== ""
  );
}

/**
 * What the screen says at its top about the step that was just tried: a refusal in the server's
 * sentence, or what the server said was done. `untilRead`: the next reading of the membership
 * that succeeds replaces it.
 */
export type Said = { words: string; untilRead: boolean };

/**
 * What is said about the last step once an answer with the membership's screen has been taken.
 * `step` is the step this answer is the answer to; null for a plain reading of the membership.
 *
 * What an answer says was just done (its `notice`) is said. An answer without one leaves what was
 * said standing until the next step: a refusal's sentence stays through the reading that follows
 * it at once. The one exception is "Cancel within 14 days"
 * (plans/45-phone-apps/13c-cancelling-within-14-days.md): its answer can say "not cancelled yet,
 * the request is on record", and the server then finishes the request by itself. So what that
 * step's answer said is replaced by the next reading that succeeds. Otherwise the screen would
 * say "not cancelled yet" above a membership that has ended.
 */
export function saidAfter(was: Said | null, notice: string | null, step: string | null): Said | null {
  if (notice) return { words: notice, untilRead: step === "cancel-14-days" };
  return was?.untilRead ? null : was;
}

/**
 * What a tick of the agreement's box was given for: the box's own words and their version, every
 * sentence of the agreement, and the terms shown. A tick counts only for exactly these. When any
 * of them changes on the screen (the words changed, the host changed her membership), the box is
 * empty again, and the new words are there to be read and ticked.
 */
export function agreedFor(agree: AppMembershipAgree | null): string | null {
  if (!agree) return null;
  return JSON.stringify([agree.box, agree.wording, agree.sentences, agree.terms.headline, agree.terms.prices]);
}

/**
 * The key that makes "Join" or "Resume" sent twice count once. It belongs to one agreement being
 * on the screen, for one of the two steps: `for` is what a tick of that agreement would be given
 * for (`agreedFor`), `id` the key the server sent when that agreement first came.
 */
export type PressKey = { step: "join" | "resume"; for: string; id: string };

/**
 * The key to keep after an answer with the membership's screen. The same key for as long as the
 * same agreement stays on the screen for the same step, so a press sent again is the same press.
 * Forgotten when the answer brings no agreement (the membership runs, say): an agreement that
 * comes later is a new one, also when its words are the same (resuming at the same terms). And a
 * key taken for joining is never kept for resuming, nor the other way round.
 */
export function keyAfter(kept: PressKey | null, page: Pick<AppMembership, "join" | "resume">): PressKey | null {
  const step = page.join ? "join" : page.resume ? "resume" : null;
  const agree = page.join ?? page.resume;
  const now = agreedFor(agree);
  if (!step || !agree || !now) return null;
  return kept && kept.step === step && kept.for === now ? kept : { step, for: now, id: agree.requestId };
}

/** The key that goes with a press of "Join" or "Resume": the one kept for exactly this step and this agreement, or else the one the agreement on the screen came with. */
export function keyToSend(kept: PressKey | null, step: PressKey["step"], agree: AppMembershipAgree): string {
  return kept && kept.step === step && kept.for === agreedFor(agree) ? kept.id : agree.requestId;
}

/** Whether an answer really is what a member reads before booking from their membership's time. */
export function isMemberBook(data: unknown): data is AppMemberBook {
  if (!isThing(data) || !isText(data.title)) return false;
  if (data.kind === "gone") return isText(data.button);
  if (data.kind === "confirm_id") return isText(data.words) && isText(data.small) && isText(data.button);
  if (data.kind !== "ok") return false;
  if (!isMoment(data.startsAt) || !isWhole(data.minutes) || !isTextOrNull(data.membersOnly) || !isText(data.hostTime) || !isText(data.pointsTitle) || !isTextOrNull(data.seller) || !isHeading(data.heading)) return false;
  if (!isThing(data.paid) || !isText(data.paid.label) || !isText(data.paid.words) || !isSentences(data.points) || data.points.length === 0) return false;
  // The words about the call's charge always come with their version: a booking is only ever held to words that have one.
  return isLabel(data.button) && isLabel(data.wordsVersion) && isId(data.requestKey) && isThing(data.seen) && isWhole(data.seen.price) && isWhole(data.seen.freeCancel);
}

/** Whether an answer really is what became of a member's booking: the booking to open, and what to say there. */
export function isMemberBooked(data: unknown): data is AppMemberBooked {
  return isThing(data) && isId(data.id) && (data.outcome === "booked" || data.outcome === "paying" || data.outcome === "not_booked") && isTextOrNull(data.notice);
}

/** The address of the app's own screen for a membership: where the card sheet comes back to after a bank's approval. */
export function membershipScreen(scheme: string, membershipId: string): string | null {
  return isId(membershipId) && /^[a-z][a-z0-9+.-]*$/.test(scheme) ? `${scheme}://memberships/${membershipId}` : null;
}
