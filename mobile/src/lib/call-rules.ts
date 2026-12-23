/**
 * The plain logic of a call's page and the lists of calls in the app
 * (plans/45-phone-apps/08-the-calls-page.md): checking the server's answers before a screen reads
 * them, and the address the card sheet comes back to. Plain logic with no phone in it, so it can
 * be tested on its own.
 */
import type { AppApprove, AppCallPage, AppCalls, AppPart, AppPayStep } from "../../../src/lib/app-door/types";
import { isId } from "./book-rules";
import { isLatestNote } from "./home-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
const isMoment = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value));
const isPart = (value: unknown): value is AppPart => isText(value) || (isThing(value) && (isText(value.bold) || isMoment(value.time)));
const isSentence = (value: unknown): value is AppPart[] => Array.isArray(value) && value.every(isPart);

const STATES = ["cancelled", "ended", "too_early", "pay", "host_waits", "blocked", "room"];

/** Whether an answer really is a call's page, with the parts the screen reads. */
export function isCallPage(data: unknown): data is AppCallPage {
  if (!isThing(data) || !isId(data.id) || !(data.role === "customer" || data.role === "host") || !isText(data.title) || !isText(data.roleWords)) return false;
  if (!isMoment(data.startsAt) || !isMoment(data.endsAt) || !isText(data.paidHow) || !isMoment(data.serverNow) || !isText(data.state) || !STATES.includes(data.state)) return false;
  if (!(data.words === null || isSentence(data.words)) || !isTextOrNull(data.small) || !isTextOrNull(data.notice)) return false;
  if (!(data.refreshSeconds === null || (typeof data.refreshSeconds === "number" && data.refreshSeconds > 0))) return false;
  const { pay, room, about, cancel, afterEnd, details } = data;
  // The way to the results comes with a call that is over or was cancelled, and with no other.
  if (details !== null && !(isThing(details) && isText(details.label) && details.label !== "")) return false;
  if (details !== null && data.state !== "ended" && data.state !== "cancelled") return false;
  // The way to "Report", "Block" and "Neither" comes with a call that is over, and with no other.
  if (afterEnd !== null && !(isThing(afterEnd) && isText(afterEnd.label) && afterEnd.label !== "")) return false;
  if (afterEnd !== null && data.state !== "ended") return false;
  if (pay !== null && !(isThing(pay) && isText(pay.title) && Array.isArray(pay.points) && pay.points.every(isSentence) && isText(pay.button) && isText(pay.givenUp) && isText(pay.notHeld) && isText(pay.notConfirmed) && isText(pay.checkAgain))) return false;
  // The confirm-and-pay step comes with the state "pay" and with no other; the room with "room" and with no other.
  if ((data.state === "pay") !== (pay !== null)) return false;
  if (room !== null && !(isThing(room) && isMoment(room.opensAt) && typeof room.open === "boolean" && isText(room.enter) && room.enter !== "")) return false;
  if ((data.state === "room") !== (room !== null)) return false;
  if (about !== null && !(isThing(about) && isText(about.title) && isText(about.text))) return false;
  return cancel === null || (isThing(cancel) && isText(cancel.words) && isText(cancel.button) && (cancel.shown === "free" || cancel.shown === "late_charge") && isText(cancel.yes) && isText(cancel.no));
}

/**
 * The page of this server that hands out a call's calendar file to the phone's browser
 * (plans/145-calls-in-your-own-calendar/02-add-to-calendar.md, part 2a): the call's own address with "/calendar",
 * and the server's key, which is a moment and a mark. Nothing else is ever opened as one.
 */
const CALENDAR_FILE_PAGE = /^\/calls\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/calendar\?key=[0-9]{1,16}\.[A-Za-z0-9_-]{20,100}$/;

export function isCalendarFilePage(page: unknown): page is string {
  return isText(page) && CALENDAR_FILE_PAGE.test(page);
}

/**
 * "Add to calendar" on a call's page, as the server sent it; null when it sent none, or when it is not whole: the
 * screen then has no such button. Each of the two links must be that calendar's own "new event" page, and the file
 * a page of our own server, so the app never opens an address it was merely handed.
 */
export function calendarOf(value: unknown): NonNullable<AppCallPage["calendar"]> | null {
  if (!isThing(value) || !isText(value.button) || value.button === "" || !isText(value.notOpened)) return null;
  const { google, outlook, file } = value;
  if (!isThing(google) || !isText(google.label) || google.label === "" || !isText(google.address) || !google.address.startsWith("https://calendar.google.com/calendar/render?")) return null;
  if (!isThing(outlook) || !isText(outlook.label) || outlook.label === "" || !isText(outlook.address) || !outlook.address.startsWith("https://outlook.live.com/calendar/")) return null;
  if (!isThing(file) || !isText(file.label) || file.label === "" || !isCalendarFilePage(file.page)) return null;
  return { button: value.button, google: { label: google.label, address: google.address }, outlook: { label: outlook.label, address: outlook.address }, file: { label: file.label, page: file.page }, notOpened: value.notOpened };
}

/** Whether an answer really is a page of a person's calls, with the parts the screen reads. */
export function isCalls(data: unknown): data is AppCalls {
  if (!isThing(data) || !(data.kind === "coming" || data.kind === "past") || !isMoment(data.serverNow) || !isText(data.title) || !isTextOrNull(data.empty)) return false;
  if (typeof data.page !== "number" || !Number.isInteger(data.page) || data.page < 1 || typeof data.more !== "boolean" || !Array.isArray(data.calls)) return false;
  return data.calls.every(
    (call) =>
      isThing(call) && isId(call.id) && isMoment(call.startsAt) && isMoment(call.endsAt) && typeof call.minutes === "number" && isText(call.name) && isTextOrNull(call.photoId) && typeof call.hosting === "boolean" && typeof call.open === "boolean" && typeof call.finished === "boolean" && isText(call.payment) && isTextOrNull(call.status) && (call.ownRating === null || call.ownRating === "open" || (typeof call.ownRating === "number" && Number.isInteger(call.ownRating) && call.ownRating >= 1 && call.ownRating <= 5)),
  );
}

/**
 * Whether an answer really is what Stripe's sheet needs to place a hold: a secret of a payment that
 * the server made (never one for saving a card, which is another step's), and one of Stripe's keys
 * that may be shown (never a secret key).
 */
export function isPayStep(data: unknown): data is AppPayStep {
  return isThing(data) && isText(data.clientSecret) && /^pi_[A-Za-z0-9]+_secret_[A-Za-z0-9]+$/.test(data.clientSecret) && isText(data.publishableKey) && /^pk_(test|live)_[A-Za-z0-9]+$/.test(data.publishableKey) && isText(data.merchant) && data.merchant.trim() !== "";
}

/**
 * The offer that comes with a pay step when the saved card only needs its bank's approval
 * (plans/65-approve-with-the-saved-card.md): the card as Stripe names it (never a number) and every sentence the
 * screen needs. Null when there is none, or when it is not whole: the card sheet is then shown, as before.
 * (A membership month's pay step carries the same offer: plans/66-approve-the-membership-month.md.)
 */
/**
 * "We talked 7 times" on the screen of a call she waits for (plans/164, rule 6a; an older server sends none): read
 * as it is, or not at all (null).
 */
export function togetherOf(value: unknown): NonNullable<AppCallPage["together"]> | null {
  if (!isThing(value) || typeof value.times !== "number" || !Number.isInteger(value.times) || value.times < 0 || !isText(value.name) || value.name === "") return null;
  if (!(value.firstAt === null || isMoment(value.firstAt)) || !(value.lastAt === null || isMoment(value.lastAt)) || !isTextOrNull(value.ownPhotoId) || !isTextOrNull(value.photoId) || !isTextOrNull(value.person)) return null;
  return value as NonNullable<AppCallPage["together"]>;
}

/** Her latest note on that screen, with its heading ("My notes with Sam"): read as it is, or not at all (null). */
export function latestNoteOf(value: unknown): NonNullable<AppCallPage["latestNote"]> | null {
  return isThing(value) && isText(value.title) && value.title !== "" && isLatestNote(value) ? (value as NonNullable<AppCallPage["latestNote"]>) : null;
}

export function approveOf(step: AppPayStep): AppApprove | null {
  const offer: unknown = step.approve;
  if (!isThing(offer) || !isText(offer.paymentMethodId) || !/^(pm|card)_[A-Za-z0-9]+$/.test(offer.paymentMethodId)) return null;
  const sentences = [offer.words, offer.button, offer.otherCard, offer.notApproved, offer.givenUp];
  if (!sentences.every((one) => isText(one) && one.trim() !== "")) return null;
  return { paymentMethodId: offer.paymentMethodId, words: offer.words as string, button: offer.button as string, otherCard: offer.otherCard as string, notApproved: offer.notApproved as string, givenUp: offer.givenUp as string };
}

/**
 * Whether a link into the app is the way back from a bank after an approval begun without the card sheet
 * (plans/65-approve-with-the-saved-card.md). Stripe's kit makes that address itself: the app's own scheme and
 * "safepay", with Stripe's own details after it. It leads to no screen: it is handed to the kit, and the person
 * stays on the call's page.
 */
export function isBankReturn(scheme: string, url: string | null | undefined): boolean {
  if (typeof url !== "string" || !/^[a-z][a-z0-9+.-]*$/.test(scheme)) return false;
  const rest = url.startsWith(`${scheme}://safepay`) ? url.slice(`${scheme}://safepay`.length) : null;
  return rest !== null && (rest === "" || rest.startsWith("?") || rest.startsWith("/") || rest.startsWith("#"));
}

/** The address of the app's own screen for a call: where the card sheet comes back to after a bank's approval. */
export function callScreen(scheme: string, callId: string): string | null {
  return isId(callId) && /^[a-z][a-z0-9+.-]*$/.test(scheme) ? `${scheme}://calls/${callId}` : null;
}
