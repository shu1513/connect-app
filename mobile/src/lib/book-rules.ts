/**
 * The plain logic of asking for a call in the app
 * (plans/45-phone-apps/06-asking-for-a-call.md): checking the server's answers before a screen
 * reads them, and deciding which addresses the app may open or hand to Stripe's kit. Plain logic
 * with no phone in it, so it can be tested on its own.
 */
import type { AppBookCard, AppBooking, AppBookSummary, AppCards, AppCardStep, AppDatedNoteDone, AppDatedNotes, AppIdentity, AppNoteSaved, AppPart, AppRequests, AppWaitingOne } from "../../../src/lib/app-door/types";
import { isHeading } from "./host-rules";
import { identityNoticePage, isIdentityNotice } from "./legal-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
const isMoment = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value));
const isWhole = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;

/** A piece of a sentence: plain words, words to stress, or an exact moment. */
function isPart(value: unknown): value is AppPart {
  if (isText(value)) return true;
  if (!isThing(value)) return false;
  return isText(value.bold) || isMoment(value.time);
}
const isSentence = (value: unknown): value is AppPart[] => Array.isArray(value) && value.every(isPart);

/** An id of the server's, as it may stand in an address: exactly the shape the server's database gives its ids, and nothing else. */
export function isId(value: unknown): value is string {
  return isText(value) && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/** An id as the server writes it (in small letters), or an empty text for anything that is no id. A link may carry it in capitals. */
export function sameId(value: unknown): string {
  return isId(value) ? value.toLowerCase() : "";
}

/**
 * What a tick of the box about the card was given for: the box's own words and their version, the
 * price and the cancelling rule shown, and the time and length. A tick counts only for exactly these. When any
 * of them changes on the screen (the host changed her price, say), the box is empty again.
 */
export function tickedFor(summary: AppBookSummary | null): string | null {
  if (!summary || (summary.kind !== "ok" && summary.kind !== "now") || summary.cardTerms === null) return null;
  // (A call right now has no time and no cancelling rule of the host's: the tick is for its words, its price and its length.)
  if (summary.kind === "now") return JSON.stringify([summary.cardTerms, summary.cardTermsVersion, summary.seen.price, "now", summary.minutes, summary.price]);
  return JSON.stringify([summary.cardTerms, summary.cardTermsVersion, summary.seen.price, summary.seen.freeCancel, summary.startsAt, summary.minutes, summary.price]);
}

/**
 * The points as the screen draws them (plans/75-easier-to-use.md, part 6): those in view from the start, and those
 * folded under "Full details". Each point is in exactly one of the two, in the order the server gave. A call right
 * now is not folded; and when the server does not say which points are in view (one from before the fold), every
 * point is in view.
 */
/**
 * The box about the card in two parts (plans/120-reserve-and-a-shorter-booking-step.md): the two sentences beside
 * the box, and the rest under "Card terms". Only when the two parts together are, word for word, the wording the tick
 * is recorded for; otherwise null, and the screen shows that wording whole. So the words shown and the words a tick
 * stands for can never differ, also with a server from before, which sends no parts.
 */
export function cardFold(summary: AppBookSummary | null): { beside: string; title: string; more: string } | null {
  if (!summary || summary.kind !== "ok" || summary.cardTerms === null) return null;
  const fold: unknown = summary.cardTermsFold;
  if (typeof fold !== "object" || fold === null) return null;
  const { beside, title, more } = fold as Record<string, unknown>;
  if (!isText(beside) || !isText(title) || !isText(more) || beside === "" || title === "" || more === "") return null;
  return summary.cardTerms === `${beside} ${more}` ? { beside, title, more } : null;
}

/**
 * The card part of a summary (plans/121-saved-cards.md, plans/122-book-on-the-calendar.md): the person's saved
 * cards, or the field for a new one, on the same screen as the request and with no box to tick. Null for a free
 * call, for an answer of a server from before, and for a part that cannot be read whole: the screen then does
 * not send a paid request from here.
 */
export function bookCard(summary: AppBookSummary | null): AppBookCard | null {
  if (!summary || summary.kind !== "ok" || summary.cardTerms === null) return null;
  return wholeCard(summary.card);
}
/**
 * The box of a call right now that is paid for afterwards (plans/151-call-now-starts-at-accept.md, part 5b): its
 * card part, the one line under the price, its button, and the wording a press agrees to. Null when it did not
 * come whole (a server from before, or an account the box cannot be used for): the screen with the box to tick
 * then asks for the card.
 */
export function nowBox(summary: AppBookSummary | null): { card: AppBookCard; nothing: string; button: string; version: string } | null {
  if (!summary || summary.kind !== "now" || summary.payAfter !== true || summary.cardTerms === null) return null;
  const box: unknown = summary.box;
  if (!isThing(box)) return null;
  const card = wholeCard(box.card);
  if (!card || ![box.nothing, box.button, box.version].every((one) => isText(one) && one.trim() !== "")) return null;
  return { card, nothing: box.nothing as string, button: box.button as string, version: box.version as string };
}
/**
 * The length of a call right now that has one, in words and in the reader's language, as the server wrote it
 * ("30 minutes"). Null when it did not come: a server from before plans/171, piece 2j.
 */
export function nowLength(summary: AppBookSummary | null): string | null {
  if (!summary || summary.kind !== "now") return null;
  const length: unknown = summary.length;
  return isText(length) && length.trim() !== "" ? length : null;
}
/**
 * What the app needs to show a bank's own step for a saved card, when the answer to a sending carries it: Stripe's
 * secret of a card set-up (never of a payment: nothing is held by it) and Stripe's public key. Null otherwise.
 */
export function approveOf(sent: unknown): { clientSecret: string; publishableKey: string } | null {
  if (!isThing(sent) || !isThing(sent.approve)) return null;
  const { clientSecret, publishableKey } = sent.approve;
  if (!isText(clientSecret) || !/^seti_[A-Za-z0-9]+_secret_[A-Za-z0-9]+$/.test(clientSecret)) return null;
  if (!isText(publishableKey) || !/^pk_(test|live)_[A-Za-z0-9]+$/.test(publishableKey)) return null;
  return { clientSecret, publishableKey };
}
function wholeCard(card: unknown): AppBookCard | null {
  if (!isThing(card)) return null;
  const words = [card.title, card.change, card.useNew, card.savedLine, card.termsTitle, card.termsNew, card.notSaved];
  if (!words.every((one) => isText(one) && one !== "")) return null;
  if (!isText(card.publishableKey) || !/^pk_(test|live)_[A-Za-z0-9]+$/.test(card.publishableKey)) return null;
  if (!Array.isArray(card.saved) || !card.saved.every((one) => isThing(one) && isId(one.id) && isText(one.label) && one.label !== "" && isText(one.terms) && one.terms !== "")) return null;
  if (!(card.full === null || (isText(card.full) && card.full !== ""))) return null;
  // A full list always has a card to use: without one there would be nothing to send a request with.
  if (card.full !== null && card.saved.length === 0) return null;
  return card as AppBookCard;
}

/**
 * Which card a request goes with: the one the person chose while it can still be chosen, else the card a new
 * call uses (the first), else a card typed now. `NEW_CARD` stands for a card typed now.
 */
export const NEW_CARD = "new";
export function chosenCard(card: AppBookCard, choice: string | null): string {
  const fallback = card.saved[0]?.id ?? NEW_CARD;
  if (choice === null) return fallback;
  if (choice === NEW_CARD) return card.full === null ? NEW_CARD : fallback;
  return card.saved.some((one) => one.id === choice) ? choice : fallback;
}

/** Whether an answer really is "My cards", with the parts the screen reads. */
export function isCards(data: unknown): data is AppCards {
  if (!isThing(data) || ![data.title, data.intro, data.none, data.usedFirst, data.useFirst, data.remove].every(isText)) return false;
  if (data.said !== undefined && !isText(data.said)) return false;
  // `says` (what a screen reader says for a card's two buttons) is new with plans/171, piece 2h: an older server leaves it out.
  const saysWell = (says: unknown) => says === undefined || (isThing(says) && isText(says.useFirst) && isText(says.remove));
  return Array.isArray(data.cards) && data.cards.every((one) => isThing(one) && isId(one.id) && isText(one.label) && isText(one.line) && typeof one.expired === "boolean" && typeof one.first === "boolean" && saysWell(one.says));
}

/**
 * Whether the box under her calendar must say the price itself (plans/182, part 5): the calendar wrote a price when
 * her page was read, and the box reads the request's price afresh. When she changed her price, or its money, in
 * between, the box's own line shows the one that will be agreed to. `shown`: the amount the calendar wrote for
 * this length ("$50.00"); the box's line holds it in every language ("$50.00 for 30 minutes").
 */
export function priceIsNews(shown: string | undefined, price: string): boolean {
  if (shown === undefined || shown === "") return false;
  // The amount must stand in the line as a whole: "$50.00" is not in "A$50.00 for 30 minutes" (another money) nor
  // in "$150.00 for 30 minutes" or "$50.005" (another amount). So nothing that could belong to an amount may
  // touch it: no letter, digit or money mark before it, no digit after it.
  for (let at = price.indexOf(shown); at !== -1; at = price.indexOf(shown, at + 1)) {
    const before = at === 0 ? "" : price[at - 1];
    const after = price.slice(at + shown.length, at + shown.length + 2);
    if (!/[\p{L}\p{N}\p{Sc}]/u.test(before) && !/^[.,]?\d/.test(after)) return false;
  }
  return true;
}

export function foldedPoints(summary: Extract<AppBookSummary, { kind: "ok" } | { kind: "now" }>): { view: AppPart[][]; folded: AppPart[][] } {
  if (summary.kind === "now" || !Array.isArray(summary.inView)) return { view: summary.points, folded: [] };
  return { view: summary.points.filter((_, at) => summary.inView.includes(at)), folded: summary.points.filter((_, at) => !summary.inView.includes(at)) };
}

/**
 * The box in the place of a request's form while the ID check comes first (plans/200, rule 9): its stand, its
 * sentences, and, with a button that starts a check, the notice the press agrees to. A box that could start a
 * check without its notice is no answer.
 */
export function isIdBox(value: unknown): boolean {
  if (!isThing(value) || !(value.stand === "start" || value.stand === "checking" || value.stand === "see")) return false;
  if (!isTextOrNull(value.rule) || ![value.what, value.button, value.verifying, value.how, value.long].every((words) => isText(words) && words !== "")) return false;
  // "They have agreed already": said only as `true`, or not at all.
  if (value.agreed !== undefined && value.agreed !== true) return false;
  const agree = value.agree;
  if (value.stand !== "start") return agree === null;
  // It is that notice and no other, and its link leads to exactly the version a press agrees to (as `isIdentityNotice`).
  return isThing(agree) && isText(agree.line) && agree.line.includes("<notice>") && agree.name === "identity-check-notice" && isText(agree.version) && /^[0-9A-Za-z-]+$/.test(agree.version) && agree.href === identityNoticePage(agree.version);
}

/** Whether an answer really is what a customer reads before asking for a call, with the parts the screen reads. */
export function isBookSummary(data: unknown): data is AppBookSummary {
  if (!isThing(data) || !isText(data.title)) return false;
  if (data.kind === "gone") return isText(data.button);
  if (data.kind === "own") return isText(data.words);
  if (data.kind === "taken") return isText(data.words) && isText(data.button);
  if (data.kind === "confirm_id") return isText(data.words) && isText(data.small) && isText(data.button) && (data.id === undefined || isIdBox(data.id));
  if (data.kind !== "ok" && data.kind !== "now") return false;
  // "Your identity is confirmed.": a text or nothing. A server from before plans/200 sends no such field.
  if (data.confirmed !== undefined && !isTextOrNull(data.confirmed)) return false;
  // A call right now (plans/45-phone-apps/11-available-now.md): no time, no note, and no cancelling rule to hand back.
  const now = data.kind === "now";
  if (!isWhole(data.minutes) || !isText(data.price) || !isText(data.what) || !isText(data.pointsTitle) || !isTextOrNull(data.seller) || !isHeading(data.heading)) return false;
  if (!now && (!isMoment(data.startsAt) || !isText(data.hostTime))) return false;
  // (`payAfter` came with calls now that have no length, plans/85: only ever `true`, and only on a call right now.)
  if (data.payAfter !== undefined && !(now && data.payAfter === true)) return false;
  // A time the host keeps for this person carries its id, which goes back with the request; any other time carries none.
  if (!now && !(data.kept === null || isId(data.kept))) return false;
  if (!Array.isArray(data.points) || !data.points.every(isSentence)) return false;
  // Which points are in view from the start: places in the list, each once, in rising order. (A call right now has no
  // such part. Nor has the answer of a server from before the fold: the screen then shows every point, as it used to.)
  const points = data.points.length;
  if (!now && data.inView !== undefined && !(Array.isArray(data.inView) && data.inView.every((at, index, all) => isWhole(at) && at < points && (index === 0 || at > all[index - 1])))) return false;
  if (!now && (!isThing(data.note) || !isText(data.note.label) || !isWhole(data.note.max))) return false;
  if (!isTextOrNull(data.cardTerms) || !isTextOrNull(data.cardTermsVersion) || !isTextOrNull(data.idLine) || !isText(data.button) || !isId(data.requestKey)) return false;
  // The words beside the box and the version of those words come together, or not at all.
  if ((data.cardTerms === null) !== (data.cardTermsVersion === null)) return false;
  // A call with the member's time left and the rest by card (plans/169): both parts, which go back with the request.
  if (data.part !== undefined && data.part !== null && !(!now && isThing(data.part) && isWhole(data.part.memberMinutes) && isWhole(data.part.cardCents))) return false;
  return isThing(data.seen) && isWhole(data.seen.price) && (now || isWhole(data.seen.freeCancel));
}

const isRating = (value: unknown): boolean => value === null || (isThing(value) && typeof value.average === "number" && typeof value.count === "number");

/** What a host may know about the person asking, her note, and how she answers: the host's part of a request's page. */
function isHostPart(value: unknown): boolean {
  if (!isThing(value) || !isText(value.customerName) || !isTextOrNull(value.photoId) || typeof value.known !== "boolean" || !isRating(value.rating) || !isTextOrNull(value.ratingWords) || typeof value.idConfirmed !== "boolean") return false;
  if (value.words !== null && !(isThing(value.words) && isText(value.words.label) && isText(value.words.text))) return false;
  const note = value.note;
  if (note !== null && !(isThing(note) && isText(note.title) && isText(note.hint) && isTextOrNull(note.text) && isWhole(note.max) && isText(note.save) && isText(note.notSaved))) return false;
  return value.answer === null || isAnswer(value.answer);
}

/** What a host who has not passed the identity check is shown in the place of a button: a line, and the button's words or none. Null for everyone else. */
export function isIdNeeded(value: unknown): boolean {
  return value === null || (isThing(value) && isText(value.line) && value.line !== "" && isTextOrNull(value.button));
}

/**
 * The one button for what a host still needs before she can accept (plans/176-two-steps-to-start.md, part 3): what
 * it does, its words, and, with a button that starts an ID check, the small line and the notice it agrees to. A
 * button that starts a check without its notice is no answer.
 */
export function isAcceptSetup(value: unknown): boolean {
  if (!isThing(value) || !(value.does === "both" || value.does === "identity" || value.does === "payouts") || !isText(value.button) || value.button === "") return false;
  const agree = value.agree;
  if (value.does === "payouts") return agree === null;
  // "She has agreed already": said only as `true`, or not at all.
  if (value.agreed !== undefined && value.agreed !== true) return false;
  return isThing(agree) && [agree.line, agree.name, agree.version, agree.href].every((words) => isText(words) && words !== "");
}

/** The box "Decline" opens: its question, its two buttons, and the field for her own words or none. */
function isDeclineSure(value: unknown): boolean {
  if (!isThing(value) || ![value.title, value.yes, value.no].every((words) => isText(words) && words !== "")) return false;
  return value.note === null || (isThing(value.note) && isText(value.note.label) && value.note.label !== "" && isWhole(value.note.max) && value.note.max > 0);
}

/** How a host answers a waiting request: the buttons, the question to ask before accepting, and where a call asked for "now" is answered. Without `accept`, only declining is offered. */
function isAnswer(answer: unknown): boolean {
  if (!isThing(answer) || !(answer.kind === "booked" || answer.kind === "now") || !isTextOrNull(answer.accept) || !isText(answer.decline) || !isSentence(answer.sure) || !isText(answer.yes) || !isText(answer.no) || !isTextOrNull(answer.elsewhere) || !isIdNeeded(answer.idNeeded) || !(answer.setup === undefined || answer.setup === null || isAcceptSetup(answer.setup)) || !(answer.taken === undefined || isTextOrNull(answer.taken)) || !(answer.declineSure === undefined || isDeclineSure(answer.declineSure))) return false;
  // "Propose another time": the form is only drawn with all of its words, and with the time zone that goes back with it.
  const propose = answer.propose;
  return propose === null || (isThing(propose) && [propose.label, propose.start, propose.zone, propose.send, propose.hint].every((words) => isText(words) && words !== ""));
}

/** One waiting request on a host's list. */
function isWaitingOne(value: unknown): value is AppWaitingOne {
  if (!isThing(value) || !isId(value.id) || !(value.kind === "booked" || value.kind === "now") || !isText(value.name) || !isWhole(value.minutes) || !isText(value.price)) return false;
  if (!(value.respondBy === null || isMoment(value.respondBy)) || typeof value.known !== "boolean" || !isRating(value.rating) || !isTextOrNull(value.ratingWords)) return false;
  // How many calls the two have had before (plans/100): a whole number, and the day of the last one only when there was one.
  if (!isWhole(value.callsBefore) || !(value.lastCallAt === null || isMoment(value.lastCallAt)) || (value.callsBefore === 0 && value.lastCallAt !== null)) return false;
  return typeof value.idConfirmed === "boolean" && isText(value.words) && isTextOrNull(value.note) && isTextOrNull(value.photoId) && isAnswer(value.answer);
}

/**
 * The requests of a host grouped by the time asked for, as the server sent them, or null when they are not whole.
 * Read in two places: her list of requests, and "Requests for me" on the home screen, which draws the same groups
 * (plans/143-home-rows-say-what-they-are.md, rule B). A server from before that plan sends the home screen none.
 */
export function requestGroupsOf(value: unknown): AppRequests["groups"] | null {
  if (!Array.isArray(value)) return null;
  return value.every((group) => isThing(group) && isMoment(group.startsAt) && isTextOrNull(group.many) && isTextOrNull(group.proposeFirst) && Array.isArray(group.requests) && group.requests.every(isWaitingOne)) ? (value as AppRequests["groups"]) : null;
}

/** Whether an answer really is a host's list of waiting requests, with the parts the screen reads. */
export function isRequests(data: unknown): data is AppRequests {
  if (!isThing(data) || !isText(data.title) || !Array.isArray(data.intro) || !data.intro.every(isText) || !isTextOrNull(data.empty)) return false;
  if (typeof data.refreshSeconds !== "number" || !(data.refreshSeconds > 0)) return false;
  return requestGroupsOf(data.groups) !== null;
}

/** Whether an answer really is "the note is saved": the note as it is now stored (or none), and the words to say. */
export function isNoteSaved(data: unknown): data is AppNoteSaved {
  return isThing(data) && isTextOrNull(data.text) && isText(data.words);
}

/**
 * A host's notes with a date about one person, beside her notepad (plans/69-home-page-in-order.md, part 6): the
 * small form is only drawn with all of its words, and each note with its id, its day and its text.
 */
export function isDatedNotes(value: unknown): value is AppDatedNotes {
  if (!isThing(value) || ![value.title, value.hint, value.day, value.text, value.add, value.remove].every((words) => isText(words) && words !== "")) return false;
  if (!Array.isArray(value.list)) return false;
  return value.list.every((note) => isThing(note) && isId(note.id) && isText(note.day) && isText(note.dayWords) && note.dayWords !== "" && isText(note.text));
}

/** Whether an answer really is "the note with a date was saved" or "was removed": the server's sentence about it. */
export function isDatedNoteDone(data: unknown): data is AppDatedNoteDone {
  return isThing(data) && isText(data.said) && data.said !== "";
}

/** A sentence in parts, written out as plain words, with each moment written by `when` (the phone's own time zone). */
export function plainWords(parts: readonly AppPart[], when: (iso: string) => string): string {
  return parts.map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : when(part.time))).join("");
}

/** Whether an answer really is a request's page, with the parts the screen reads. */
export function isBooking(data: unknown): data is AppBooking {
  if (!isThing(data) || !isId(data.id) || !(data.role === "customer" || data.role === "host") || !isText(data.title) || !isTextOrNull(data.hostHandle) || !isText(data.stage) || !isText(data.stageWords) || !isTextOrNull(data.reason)) return false;
  if (!isMoment(data.startsAt) || !isWhole(data.minutes) || !isThing(data.price) || !isText(data.price.label) || !isText(data.price.words)) return false;
  // The host's name and picture under the title: absent from a server that does not send it yet.
  if (!(data.hostCard === undefined || data.hostCard === null || (isThing(data.hostCard) && isText(data.hostCard.name) && isTextOrNull(data.hostCard.photoId)))) return false;
  if (!(data.hearBy === null || (isThing(data.hearBy) && isText(data.hearBy.label) && isMoment(data.hearBy.at))) || !isTextOrNull(data.waitingWords) || !isTextOrNull(data.takeBack) || !isTextOrNull(data.notice)) return false;
  // The countdown of a call asked for "now": both of its moments, and every one of its sentences.
  const countdown = data.countdown;
  if (countdown !== null && !(isThing(countdown) && isMoment(countdown.now) && isMoment(countdown.by) && isText(countdown.title) && isText(countdown.before) && isText(countdown.after) && isText(countdown.up) && isText(countdown.words))) return false;
  const sure = data.takeBackSure;
  if (sure !== null && !(isThing(sure) && isText(sure.words) && isText(sure.yes) && isText(sure.no))) return false;
  // A request that can be taken back always comes with the question to ask first.
  if (data.takeBack !== null && sure === null) return false;
  if (!(data.refreshSeconds === null || (typeof data.refreshSeconds === "number" && data.refreshSeconds > 0))) return false;
  if (data.call !== null && !(isThing(data.call) && isId(data.call.id))) return false;
  // The host's part comes for the host, and only for her.
  if (data.role === "host" ? !isHostPart(data.host) : data.host !== null) return false;
  if (!(data.report === null || isText(data.report))) return false;
  // "Finish booking" is the member's own step, at the stage at which a booking waits for its month's payment.
  const finish = data.finish;
  if (finish !== null && !(isThing(finish) && isText(finish.words) && isText(finish.button) && finish.button !== "")) return false;
  if (finish !== null && (data.role !== "customer" || data.stage !== "paying")) return false;
  const block = data.block;
  if (block !== null && !(isThing(block) && isText(block.label) && isText(block.sure) && isText(block.yes) && isText(block.no))) return false;
  const card = data.card;
  if (card === null) return true;
  return isThing(card) && isText(card.title) && isText(card.words) && isText(card.button) && isSentence(card.deadline) && isText(card.givenUp) && isText(card.notSaved) && isText(card.notConfirmed) && isText(card.checkAgain) && (card.publishableKey === undefined || isText(card.publishableKey)) && (card.heading === null || isHeading(card.heading));
}

/**
 * Whether an answer really is what saving a card with Stripe needs: a secret for saving a card (never one
 * for a payment), and one of Stripe's keys that may be shown (never a secret key).
 */
export function isCardStep(data: unknown): data is AppCardStep {
  return isThing(data) && isText(data.clientSecret) && /^seti_[A-Za-z0-9]+_secret_[A-Za-z0-9]+$/.test(data.clientSecret) && isText(data.publishableKey) && /^pk_(test|live)_[A-Za-z0-9]+$/.test(data.publishableKey) && isText(data.merchant) && data.merchant.trim() !== "";
}

/** Whether an answer really is where an identity check stands, with the parts the screen reads. */
export function isIdentity(data: unknown): data is AppIdentity {
  if (!isThing(data) || typeof data.passed !== "boolean" || typeof data.pending !== "boolean" || !isText(data.title) || !isText(data.small)) return false;
  if (!Array.isArray(data.words) || !data.words.every(isText) || !isTextOrNull(data.button) || !isTextOrNull(data.tries)) return false;
  // The first sentence with its marks (the word "Stripe" as a link): a text or nothing, and not sent by an older server.
  if (data.whatLine !== undefined && !isTextOrNull(data.whatLine)) return false;
  // The sentence of a check refused for its ID (plans/86): a text or nothing. A server from before it sends no such field at all.
  if (data.refused !== undefined && !isTextOrNull(data.refused)) return false;
  // The lines of the wait while Stripe is looking (plans/200): all three, or nothing. A server from before sends no such field.
  if (data.waiting !== undefined && data.waiting !== null && !(isThing(data.waiting) && [data.waiting.verifying, data.waiting.how, data.waiting.long].every((words) => isText(words) && words !== ""))) return false;
  // The button that starts a check is the agreement to the notice: a button without its notice, whole, is no answer.
  // Nor is one without the sentence of the box that must be ticked first ("I am doing this check myself, with my own ID.").
  // The one small line under the button (plans/176, part 4): a text or nothing. A server from before it sends no such field.
  if (data.agreeLine !== undefined && !isTextOrNull(data.agreeLine)) return false;
  // "This person has agreed to the notice already" (no line is drawn): yes or no. A server from before it sends no such field.
  if (data.agreed !== undefined && typeof data.agreed !== "boolean") return false;
  if (data.button !== null) return isIdentityNotice(data.notice) && isText(data.own) && data.own.trim() !== "";
  return data.notice === null || isIdentityNotice(data.notice);
}

/**
 * Whether an address is Stripe's own page for an identity check: the only page the app opens in
 * the browser sheet for it, whatever the server's answer says. Locked (`https`), on Stripe's own
 * name for these pages, with no name and password in it.
 */
export function isStripeCheckPage(address: unknown): address is string {
  if (!isText(address)) return false;
  try {
    const url = new URL(address);
    return url.protocol === "https:" && url.hostname === "verify.stripe.com" && url.username === "" && url.password === "" && url.port === "";
  } catch {
    return false;
  }
}

/** The id of a time a host keeps for this person, as the summary's address carries it; null when it is no id. */
export function chosenKept(kept: unknown): string | null {
  return isText(kept) && isId(kept) ? kept : null;
}

/** The time a customer chose on a host's page, as the summary's address carries it; null when it is not a time and a length. */
export function chosenTime(start: unknown, length: unknown): { start: string; length: number } | null {
  const minutes = Number(length);
  if (!isText(start) || !isMoment(start) || !isText(length) || !Number.isInteger(minutes) || minutes <= 0) return null;
  return { start: new Date(start).toISOString(), length: minutes };
}
