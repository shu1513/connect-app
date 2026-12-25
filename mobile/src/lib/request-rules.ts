import type { AppBooking, AppHome, AppOwnEnded, AppOwnRequest, AppPart, AppUpcomingCall, AppWaitingChoice } from "../../../src/lib/app-door/types";
import { BOOKING_WORDS } from "../../../src/lib/home/booking-words";
import { chooseTimeOf } from "./proposal-rules";

/**
 * What the home screen says to a customer whose request waits for the host, as the website's home page does (plans/141). No name in it.
 * The English of the two sentences; a screen hands `onwardFromRequest` the ones of the language in effect (the area "booking").
 */
export const REQUEST_SENT: string = BOOKING_WORDS.sent;
/**
 * The same for a request for a later time, as on the website (the founder, 23 December 2026): the email about the
 * host's "Accept" is promised. Not for a call asked for right now, which gets no email (plans/140).
 */
export const REQUEST_SENT_LATER: string = BOOKING_WORDS.sentLater;

/**
 * Where a person who opens one request's screen belongs (plans/141-requests-on-the-home-page.md, part 3). A request
 * no longer has a screen of its own: a customer's requests are on the home screen, a host's on her list of requests.
 * The screen stays for two things, the card step and a waiting request opened by "Open" on the home screen
 * (plans/143-home-rows-say-what-they-are.md, rule C1), and sends everyone else on:
 *
 *  - the customer of a request whose card is not saved yet: stays (the card step);
 *  - the customer who pressed "Open" on a request the server still shows (`opened`: the link said so, and the
 *    server sent what the screen shows, `openedOf`): stays. Without the link's word the same request leads on, as
 *    right after it was sent and after the card step;
 *  - a request that became a call: both people to the call's page;
 *  - the host otherwise: to her list of requests;
 *  - a customer whose request was answered with other times: to the screen where one is chosen;
 *  - the customer otherwise: to the home screen. A request that waits is said to have been sent; one that has ended
 *    is said in the server's own words; a member's month that is still being paid says nothing (its row has
 *    "Finish booking").
 */
export type Onward = { to: "stay" } | { to: "call"; id: string } | { to: "requests" } | { to: "proposal"; id: string } | { to: "home"; say: string | null };

export function onwardFromRequest(page: AppBooking, opened = false, said: { sent: string; sentLater: string } = BOOKING_WORDS): Onward {
  if (page.role === "customer" && page.stage === "card") return { to: "stay" };
  if (opened && openedOf(page.opened)) return { to: "stay" };
  if (page.call) return { to: "call", id: page.call.id };
  if (page.role === "host") return { to: "requests" };
  const choose = chooseTimeOf(page.chooseTime);
  if (choose) return { to: "proposal", id: choose.proposal };
  // (The server offers "Cancel request" on every waiting request it may still tell her about. Where it does not, the
  // two can no longer act, and its own sentence says so: "was sent" would be the wrong thing to say.)
  // (A request for a later time is the one the server sends "Pending" and "Cancel request" for, `opened`: never a call
  // asked for right now. Only for it is the email promised.)
  if (page.stage === "waiting") return { to: "home", say: page.takeBack ? (openedOf(page.opened) ? said.sentLater : said.sent) : page.stageWords || null };
  if (page.stage === "paying") return { to: "home", say: null };
  return { to: "home", say: [page.stageWords, page.reason].filter((words) => typeof words === "string" && words !== "").join(" ") || null };
}

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string" && value !== "";
const isMoment = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value));
const isTextOrNull = (value: unknown): value is string | null => value === null || isText(value);

/**
 * What the screen of a request opened by "Open" shows under its time and price (plans/143, rule C1), as the server
 * sent it, or null: the word "Pending", and "Cancel request" with the home screen's own question. The server sends
 * it only to the customer of a request that waits for a later time; a server from before the plan sends none.
 */
export function openedOf(value: unknown): NonNullable<AppBooking["opened"]> | null {
  if (!isThing(value) || !isText(value.pending) || !isThing(value.cancel)) return null;
  const { label, title, words, yes, no } = value.cancel;
  return [label, title, words, yes, no].every(isText) ? (value as NonNullable<AppBooking["opened"]>) : null;
}

/** "Upcoming calls" as the server sent it, or null: a server from before plans/141 sends none, and the screen then draws no box. */
export function upcomingOf(value: unknown): NonNullable<AppHome["upcoming"]> | null {
  if (!isThing(value) || !isText(value.title) || !isText(value.open) || !isText(value.hosting) || !isTextOrNull(value.more) || !Array.isArray(value.calls)) return null;
  // `move`: the line of a call the other person proposed to move (plans/143, rule A); a server from before that plan sends none.
  const move = (one: unknown) => one === undefined || one === null || (isThing(one) && isText(one.id) && isText(one.words));
  const whole = (call: unknown): call is AppUpcomingCall =>
    isThing(call) && isText(call.id) && isText(call.name) && isTextOrNull(call.photoId) && isMoment(call.startsAt) && (call.minutes === null || (typeof call.minutes === "number" && call.minutes > 0)) && typeof call.hosting === "boolean" && move(call.move);
  return value.calls.every(whole) ? (value as unknown as NonNullable<AppHome["upcoming"]>) : null;
}

/** "My requests" as the server sent it, or null: the same. */
export function ownRequestsOf(value: unknown): NonNullable<AppHome["ownRequests"]> | null {
  if (!isThing(value) || !isText(value.title) || !isText(value.chooseAnother) || !Array.isArray(value.rows) || !Array.isArray(value.ended)) return null;
  const sure = (cancel: unknown) => cancel === null || (isThing(cancel) && isText(cancel.label) && isText(cancel.title) && isText(cancel.words) && isText(cancel.yes) && isText(cancel.no));
  // `pending` and `open`: "Pending" after the time and the link "Open" (plans/143, rules C1 and C2); a server from before that plan sends neither.
  const word = (one: unknown) => one === undefined || isTextOrNull(one);
  const row = (one: unknown): one is AppOwnRequest =>
    isThing(one) && isText(one.id) && isText(one.name) && isMoment(one.startsAt) && isTextOrNull(one.line) && typeof one.now === "boolean" && sure(one.cancel) && isTextOrNull(one.card) && isTextOrNull(one.finish) && word(one.pending) && word(one.open) && word(one.photoId);
  const ended = (one: unknown): one is AppOwnEnded => isThing(one) && isText(one.id) && isText(one.name) && isMoment(one.startsAt) && isText(one.words) && isTextOrNull(one.handle) && word(one.photoId);
  return value.rows.every(row) && value.ended.every(ended) ? (value as unknown as NonNullable<AppHome["ownRequests"]>) : null;
}

/**
 * The rows of what waits for the person's own choice (plans/142), as the server sent them: only the whole ones, and
 * none from a server from before that plan. A time a host keeps is opened by her page's handle, so one without is left out.
 */
/**
 * One row of "… set aside … just for you": a time a host keeps for this person, and the way to its booking screen.
 * `said`: the whole sentence in parts, in the order the person's language puts them (plans/171, part 2, piece 2c);
 * a server from before that piece sends none.
 */
export type SetAsideRow = { id: string; handle: string; name: string; before: string; at: string; after: string; said?: AppPart[] };

const isPart = (value: unknown): value is AppPart => isText(value) || (isThing(value) && ("bold" in value ? isText(value.bold) : isMoment(value.time)));

/**
 * The row's sentence in parts: the server's own, or, from a server that sends none, her name in bold, `before`, the
 * moment, `after`, which is the English order.
 */
export function setAsideParts(row: SetAsideRow): AppPart[] {
  return row.said ?? [{ bold: row.name }, row.before, { time: row.at }, row.after];
}

/**
 * The times hosts set aside for this person, as the server sent them (the founder, 24 December 2026): the rows that
 * are whole. Null for a server from before that day, which sends no such list: its kept times are then drawn among
 * the person's requests, as before.
 */
export function setAsideOf(value: unknown): SetAsideRow[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter((one): one is SetAsideRow => isThing(one) && isText(one.id) && isText(one.handle) && isText(one.name) && typeof one.before === "string" && isMoment(one.at) && typeof one.after === "string" && (one.said === undefined || (Array.isArray(one.said) && one.said.length > 0 && one.said.every(isPart))));
}

/**
 * The rows of what waits for the person's choice that stay among their requests: every one but a kept time that has
 * a row of its own near the top (`apart`, the rows `setAsideOf` let through). A kept time that is not among those
 * stays here, so no answer of the server's, however it is put together, leaves a time that can be booked without a row.
 */
export function choicesBesides(choices: AppWaitingChoice[], apart: SetAsideRow[] | null): AppWaitingChoice[] {
  if (!apart?.length) return choices;
  const drawn = new Set(apart.map((row) => row.id));
  return choices.filter((choice) => !(choice.kind === "kept" && drawn.has(choice.id)));
}

export function choicesOf(value: unknown): AppWaitingChoice[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (one): one is AppWaitingChoice =>
      isThing(one) && isText(one.id) && (one.kind === "proposal" || one.kind === "kept") && isText(one.name) && typeof one.before === "string" && (one.at === null || isMoment(one.at)) && typeof one.after === "string" && isText(one.button) && (one.kind === "kept" ? isText(one.handle) : true),
  );
}

/**
 * The requests for a call right now whose wait has left the list since the answer before: for each, the screen asks
 * once whether it became a call, so a "yes" that arrived between two readings still leads into the call.
 */
export function waitsGone(before: readonly string[], waiting: readonly string[]): string[] {
  return before.filter((id) => !waiting.includes(id));
}

/** The requests for a call right now that still wait, by their ids. */
export const waitsOf = (rows: readonly AppOwnRequest[]): string[] => rows.filter((row) => row.now).map((row) => row.id);
