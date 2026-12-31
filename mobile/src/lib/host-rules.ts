/**
 * The plain logic of search and a host's page in the app
 * (plans/45-phone-apps/05-search-and-a-hosts-page.md): checking the server's answers, and
 * grouping the open times by the phone's own days. The server sends moments on the world's clock;
 * which day each falls on is the phone's to say.
 */
import { isIntro, isIntroInPlace } from "./intro-rules";
import type { AppHostPage, AppPart, AppSearch } from "../../../src/lib/app-door/types";
import type { Language } from "../../../src/lib/home/languages";
import { dayOf } from "../../../src/lib/home/rules";
import { weekStartFor } from "../../../src/lib/home/week-start";
import { isPosts, isVideos } from "./post-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
const isMoment = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value));
const isListOf = (value: unknown, each: (item: Record<string, unknown>) => boolean): boolean => Array.isArray(value) && value.every((item) => isThing(item) && each(item));
const isRating = (value: unknown): boolean => value === null || (isThing(value) && typeof value.average === "number" && typeof value.count === "number");
// (`length` and `price` are the two parts of a row, plans/146-three-typed-call-lengths.md: a server from before them sends neither, and no price is said on a member's own calendar.)
const isLengths = (value: unknown): boolean => isListOf(value, (length) => typeof length.minutes === "number" && isText(length.words) && (length.length === undefined || isText(length.length)) && (length.price === undefined || length.price === null || isText(length.price)));
const isNumberOrNull = (value: unknown): boolean => value === null || typeof value === "number";
/** "Kept for you until …": words, and the moment the phone writes in its own time zone. */
const isUntil = (value: unknown): boolean => Array.isArray(value) && value.length > 0 && value.every((part) => isText(part) || (isThing(part) && isMoment(part.time)));
/** A sentence in parts: plain words, words in bold, and moments for the phone to write. */
const isSentence = (value: unknown): boolean => Array.isArray(value) && value.length > 0 && value.every((part) => isText(part) || (isThing(part) && ("bold" in part ? isText(part.bold) : isMoment(part.time))));
/** A host's heading: the big line (her name), and her first account below it or nothing. */
export const isHeading = (value: unknown): boolean => isThing(value) && isText(value.main) && value.main !== "" && isTextOrNull(value.below);

/** Whether an answer really is a search result, with the parts the screen reads. */
export function isSearch(data: unknown): data is AppSearch {
  if (!isThing(data) || !isText(data.typed) || typeof data.searched !== "boolean" || !isTextOrNull(data.hint) || !isTextOrNull(data.more)) return false;
  // "Hosts to explore" (plans/75-easier-to-use.md, part 7): a server from before it sends none, and its answer is still taken.
  const explore = data.explore;
  if (explore !== undefined && explore !== null && !(isThing(explore) && isText(explore.title) && isText(explore.available) && isListOf(explore.hosts, (host) => isText(host.handle) && isText(host.name) && isHeading(host.heading) && isText(host.price) && isRating(host.rating) && isTextOrNull(host.photoId) && typeof host.availableNow === "boolean"))) return false;
  return isListOf(
    data.hosts,
    // (`matched`, the two lines of a row while someone types, came on 15 December 2026: a server from before sends none.)
    (host) => isText(host.handle) && isText(host.name) && isHeading(host.heading) && (host.matched === undefined || isHeading(host.matched)) && isText(host.about) && isText(host.price) && Array.isArray(host.languages) && host.languages.every(isText) && isListOf(host.socials, (social) => isText(social.label) && isText(social.name)) && isRating(host.rating) && isTextOrNull(host.photoId),
  );
}

/** Whether an answer really is a host's page, with the parts the screen reads. */
export function isHostPage(data: unknown): data is AppHostPage {
  if (!isThing(data) || !isText(data.handle) || !isText(data.name) || !isText(data.about) || !isTextOrNull(data.photoId) || !isRating(data.rating)) return false;
  if (!isHeading(data.heading) || !isTextOrNull((data.heading as Record<string, unknown>).url)) return false;
  if (!Array.isArray(data.languages) || !data.languages.every(isText) || !isListOf(data.socials, (social) => isText(social.label) && isText(social.name) && isText(social.url))) return false;
  if (!(data.block === undefined || data.block === null || (isThing(data.block) && isText(data.block.label) && isText(data.block.sure) && isText(data.block.yes) && isText(data.block.no)))) return false;
  if (typeof data.own !== "boolean" || !isTextOrNull(data.report) || !isTextOrNull(data.shareUrl) || !isText(data.price) || !isTextOrNull(data.seller) || !isText(data.callWords) || typeof data.verifiedOnly !== "boolean" || typeof data.confirmId !== "boolean") return false;
  if (data.follow !== null && data.follow !== "following" && data.follow !== "ended" && data.follow !== "none" && data.follow !== "visitor") return false;
  // (`tellVisit` came with counting visits, plans/72: a server from before it sends none, and its answer is still taken. The screen then sends no signal.)
  if (data.tellVisit !== undefined && typeof data.tellVisit !== "boolean") return false;
  // "We talked 7 times" (plans/164, part 5; a server from before it sends none): whole, never on her own page, and only after a call.
  const together = data.together;
  if (together !== undefined && together !== null) {
    if (!isThing(together) || typeof together.times !== "number" || !Number.isInteger(together.times) || together.times < 1 || !isTextOrNull(together.ownPhotoId)) return false;
    if (![together.firstAt, together.lastAt].every((at) => isText(at) && !Number.isNaN(Date.parse(at))) || data.own === true) return false;
  }
  // Her new videos as posts (plans/103, part 3): a server from before them sends none; none is also "she has none".
  if (data.videos !== undefined && data.videos !== null && !isVideos(data.videos)) return false;
  // Her videos and text posts in one list (plans/144, part 4): a server from before it sends none, and `videos` is then shown.
  if (data.posts !== undefined && data.posts !== null && !isPosts(data.posts)) return false;
  // "Delete" and the line to write in are only ever on her own page.
  if (data.posts && data.own !== true && (data.posts as { own?: unknown }).own === true) return false;
  // Her introduction video (plans/136, part 3): a server from before it sends none; none is also "she has none".
  if (data.intro !== undefined && data.intro !== null && !isIntro(data.intro, data.handle)) return false;
  // "Add my intro video" (the founder, 28 December 2026): the words of a link, and only ever on her own page.
  if (data.addIntro !== undefined && !isTextOrNull(data.addIntro)) return false;
  if (isText(data.addIntro) && data.own !== true) return false;
  // What a press on it opens in place (29 December 2026): only with the link, a box for a link or a sentence in its place. A server from before sends none.
  if (data.addIntroPart !== undefined && data.addIntroPart !== null && !(isText(data.addIntro) && isIntroInPlace(data.addIntroPart))) return false;
  if (data.now !== null && !(isThing(data.now) && isLengths(data.now.lengths) && typeof data.now.answerMinutes === "number" && typeof data.now.paid === "boolean" && typeof data.now.freshSeconds === "number")) return false;
  const ask = data.ask;
  if (!isThing(ask) || !isText(ask.title) || !isText(ask.titleNotNow) || !isTextOrNull(ask.closed) || !isTextOrNull(ask.words) || !isLengths(ask.lengths) || !isNumberOrNull(ask.chosen) || !isTextOrNull(ask.noTimes)) return false;
  // Until when a time can be asked for (plans/101-booking-on-short-notice.md): a server from before it sends none.
  if (ask.askUntil !== undefined && !isTextOrNull(ask.askUntil)) return false;
  if (!Array.isArray(ask.starts) || !ask.starts.every(isMoment)) return false;
  // The times she keeps for the person looking (plans/45-phone-apps/15b): each with its id as the server writes ids.
  const kept = data.kept;
  if (kept !== null && !(isThing(kept) && isText(kept.title) && isText(kept.words) && isText(kept.book) && isListOf(kept.list, (one) => isText(one.id) && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(one.id) && isMoment(one.startsAt) && isText(one.length) && (one.until === undefined || one.until === null || isUntil(one.until))) && (kept.list as unknown[]).length > 0)) return false;
  const membership = data.membership;
  if (membership === null) return true;
  if (!isThing(membership) || !(membership.invitedUntil === null || isMoment(membership.invitedUntil))) return false;
  // The invitation's own two sentences (plans/171, part 4, piece 4c): a server from before it sends none.
  if (membership.invite !== undefined && !(isThing(membership.invite) && isText(membership.invite.title) && isSentence(membership.invite.words))) return false;
  // The card as the website draws it (plans/195-invite-with-a-message.md): each of its new parts is left out by an older server.
  if (isThing(membership.invite)) {
    const { message, inviteId, accept, decline } = membership.invite;
    if (!(message === undefined || message === null || (isThing(message) && isText(message.words) && isText(message.from)))) return false;
    if (![inviteId, accept, decline].every((one) => one === undefined || isText(one))) return false;
  }
  // The way to the membership's own screen: its id as the server writes ids, what the app calls it, and the words of the way.
  if (!isText(membership.id) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(membership.id) || !isText(membership.title) || !isText(membership.open) || membership.open === "") return false;
  if (membership.state !== null && !(isThing(membership.state) && isText(membership.state.status) && isText(membership.state.words))) return false;
  const member = membership.member;
  if (member === null) return true;
  // The box's sentences as the server says them (piece 4c): none from a server from before it.
  if (isThing(member) && !((member.line === undefined || isSentence(member.line)) && [member.tooLittleWords, member.noTimes, member.membersOnly, member.reserveSaid].every((one) => one === undefined || isText(one)))) return false;
  return isThing(member) && isText(member.left) && isMoment(member.until) && isText(member.price) && isTextOrNull(member.held) && typeof member.tooLittle === "boolean" && typeof member.canBook === "boolean" && isLengths(member.lengths) && isNumberOrNull(member.chosen) && isListOf(member.times, (time) => isMoment(time.startsAt) && typeof time.membersOnly === "boolean") && (member.part === undefined || member.part === null || (isThing(member.part) && isText(member.part.words) && typeof member.part.minutes === "number" && Number.isInteger(member.part.minutes) && member.part.minutes > 0 && Array.isArray(member.part.starts) && member.part.starts.every(isMoment)));
}

type Membership = NonNullable<AppHostPage["membership"]>;

/**
 * A membership's sentences on a host's page from a server from before plans/171, part 4, piece 4c. Such a server
 * sends none of the whole sentences, only the fields the app put its own English words around until then. The app
 * then says what it said before that piece, in English, which is the only language such a server says. One
 * fallback beside each new field; a sentence that was sent is always the one drawn.
 *
 * The invitation's card: its heading and the sentence under it, with the moment the invitation is open until for
 * the phone to write. Null where nobody is invited.
 */
/** The invitation's two buttons on her page (plans/195-invite-with-a-message.md): only when the server sent both, with the invitation they are about. */
export function inviteAnswers(invite: NonNullable<Membership["invite"]>): { inviteId: string; accept: string; decline: string } | null {
  const { inviteId, accept, decline } = invite;
  return inviteId && accept && decline ? { inviteId, accept, decline } : null;
}

export function inviteSaid(membership: Membership, hostName: string): NonNullable<Membership["invite"]> | null {
  if (!membership.invitedUntil) return null;
  return membership.invite ?? { title: `${hostName} personally invited you to become a member`, words: [`A fixed amount each month, as talk time with ${hostName} at a lower price. This invitation is open until `, { time: membership.invitedUntil }, "."] };
}

/**
 * The same for a running membership's card: the time left, until when and the price as one sentence in parts; what
 * is said when the time left covers no call, and when no time is open for the chosen length; what a marked time on
 * the member's calendar is; and what a screen reader is told for "Reserve" there.
 */
export function memberSaid(member: NonNullable<Membership["member"]>, hostName: string): { line: AppPart[]; tooLittleWords: string; noTimes: string; membersOnly: string; reserveSaid: string } {
  return {
    line: member.line ?? [{ bold: member.left }, ", until ", { time: member.until }, `. Your price is ${member.price}.`],
    tooLittleWords: member.tooLittleWords ?? `The time you have left does not cover a call with ${hostName}. You can still ask for one the ordinary way below, at the regular price.`,
    noTimes: member.noTimes ?? "There are no open times for this length before your month ends. Please look again later.",
    membersOnly: member.membersOnly ?? "A time for members only",
    reserveSaid: member.reserveSaid ?? "Reserve with your membership",
  };
}

/**
 * A call now that has no length and is paid for after the call (plans/85-call-now-pay-after.md): the words, the
 * price and the one button of the "Available now" box, or null for a call now with lengths. Null also when what the
 * server sent is not whole: the box then shows what it always showed.
 */
export function nowPayAfter(now: NonNullable<AppHostPage["now"]>): { words: string; price: string; button: string } | null {
  const sent: unknown = (now as { payAfter?: unknown }).payAfter;
  if (!isThing(sent) || !isText(sent.words) || !isText(sent.price) || !isText(sent.button) || sent.button.trim() === "") return null;
  return { words: sent.words, price: sent.price, button: sent.button };
}

/**
 * Open times, day by day in a time zone, in order: each day as "2026-11-21" with its moments. The
 * phone names the days and writes the times itself.
 */
export function byDay(starts: readonly string[], zone: string): { day: string; starts: string[] }[] {
  const days = new Map<string, string[]>();
  for (const iso of [...starts].sort()) {
    const day = dayOf(new Date(iso), zone);
    days.set(day, [...(days.get(day) ?? []), iso]);
  }
  return [...days].map(([day, list]) => ({ day, starts: list }));
}

/**
 * The day the weeks of the month calendar start on, as the calendar counts (0 Sunday … 6 Saturday), from what the
 * phone says about itself (plans/70-open-times-calendar.md, part 4). The phone counts 1 for Sunday to 7 for Saturday,
 * which is not the website's count (1 Monday … 7 Sunday). Sunday when the phone gives no answer, or one that is no such number.
 */
export function weekStartOf(firstWeekday: unknown): number {
  return weekStartKnown(firstWeekday) ?? 0;
}

/** The same, and null where the phone gives no answer: then the language's own custom can be asked. */
export function weekStartKnown(firstWeekday: unknown): number | null {
  return typeof firstWeekday === "number" && Number.isInteger(firstWeekday) && firstWeekday >= 1 && firstWeekday <= 7 ? firstWeekday - 1 : null;
}

/**
 * The day the weeks of the calendar of a host's open times start on, on a screen in `language`
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2e). In English the phone's own day, and Sunday
 * when it gives none: exactly `weekStartOf`, as before there were languages. In another language that language's
 * custom (Monday in German, Saturday in Arabic), unless it is the phone's own language too: then the phone's own
 * day, which its owner may have chosen. `phoneTags`: the phone's languages, the first being its own ("de-AT,en-US").
 */
export function calendarWeekStart(language: Language, phoneTags: string, firstWeekday: unknown): number {
  return weekStartFor(language, phoneTags.split(",")[0], weekStartKnown(firstWeekday));
}
