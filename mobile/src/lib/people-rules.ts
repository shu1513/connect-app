/**
 * The plain logic of the app's two lists of people
 * (plans/45-phone-apps/17-contacts-and-following.md): "People I have talked to" and "Hosts you
 * follow". Checking the server's answer before a screen reads it, and putting together what a
 * press sends. No phone in it, so it can be tested on its own.
 *
 * No rule is here: who is on a list, who may be invited, who is available, and every sentence are
 * the server's.
 */
import { inviteAskOf } from "./invite-ask-rules";
import type { AppCallNote, AppCallNotes, AppCheckIn, AppCheckInSet, AppCheckInSaved, AppContacts, AppInviteHours, AppFollowers, AppFollowing, AppPart } from "../../../src/lib/app-door/types";
import { seeAllSaid, type HomeWords } from "../../../src/lib/home/home-words";
import { isDatedNotes } from "./book-rules";
import { isMemberRow } from "./host-membership-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
/** Words a button or a heading shows, and a mark that goes back to the server: never empty. */
const isLabel = (value: unknown): value is string => typeof value === "string" && value !== "";
const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
const hasLabels = (value: unknown, keys: string[]): value is Record<string, unknown> => isThing(value) && keys.every((key) => isLabel(value[key]));
// (A part is drawn by what it carries: stressed words where it has "bold", else a moment.)
const isPart = (value: unknown): value is AppPart => isText(value) || (isThing(value) && ("bold" in value ? isText(value.bold) : isText(value.time) && !Number.isNaN(Date.parse(value.time))));
const isSentence = (value: unknown): value is AppPart[] => Array.isArray(value) && value.length > 0 && value.every(isPart);
/** Minutes of the day that are a whole hour, or null for "any time". */
const isHourOrNull = (value: unknown): value is number | null => value === null || (typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 1440 && value % 60 === 0);

/** A reminder she has set: its number, which "Remove" hands back, and "Reminder: Dec 28". Or none. */
const isCheckInSet = (value: unknown): boolean => value === null || (isThing(value) && isText(value.id) && /^[0-9a-f-]{36}$/i.test(value.id) && isLabel(value.words));
/** The bell of "Remind me to check in" (plans/158, part 2): never without all its words. */
export const isCheckIn = (value: unknown): value is AppCheckIn => hasLabels(value, ["says", "week", "month", "remove"]) && isCheckInSet(value.set) && (value.any === undefined || isCheckInSet(value.any));
/** The answer to a step with the bell: the reminder she has about that person now. */
export const isCheckInSaved = (value: unknown): value is AppCheckInSaved => isThing(value) && "set" in value && isCheckInSet(value.set) && (value.any === undefined || isCheckInSet(value.any));

/** The reminder a person's box shows: the nearest of any kind from a server that sends it (plans/159, part 3), else the bell's own. */
export const reminderShown = (checkIn: AppCheckIn | null | undefined): AppCheckInSet | null => (checkIn ? (checkIn.any !== undefined ? checkIn.any : checkIn.set) : null);

/**
 * "Add time, then invite" (plans/163-add-time-then-invite.md): what the server sent with a button "Invite …" whose
 * press opens the screen "Invite Sam" first, read as it is or not at all (null). `week`: what her usual week must
 * hold in all, in minutes; never more than a whole week.
 */
export function inviteHoursOf(value: unknown): AppInviteHours | null {
  if (!isThing(value) || !isLabel(value.name) || typeof value.week !== "number" || !Number.isInteger(value.week) || value.week <= 0 || value.week > 7 * 24 * 60) return null;
  return { week: value.week, name: value.name };
}

/** Whether the server's answer really is the list "People I have talked to", with the parts the screen reads. Anything else is treated as not reached. */
/** One call of her notes (plans/164): whole, or not read. */
const isCallNote = (one: unknown): boolean => isThing(one) && isLabel(one.id) && isText(one.at) && !Number.isNaN(Date.parse(one.at)) && typeof one.hosted === "boolean" && isTextOrNull(one.words) && isTextOrNull(one.text);

/** Her notes for each call with one person, as GET /api/app/contacts/[key]/notes answers. */
export function isCallNotes(value: unknown): value is AppCallNotes {
  return isThing(value) && Array.isArray(value.calls) && value.calls.every(isCallNote) && typeof value.max === "number" && value.max > 0 && (value.paid === undefined || value.paid === null || isLabel(value.paid));
}

/** What a screen after a call is sent of them: this call's own note, and the calls before it. Read as it is, or not at all (null). */
export function callNotesOf(value: unknown, /** The call the screen is about: its own note is of that call, one she hosted. */ callId: string): { own: AppCallNote | null; earlier: AppCallNote[] } | null {
  if (!isThing(value) || !Array.isArray(value.earlier) || !value.earlier.every(isCallNote) || (value.own !== null && !isCallNote(value.own))) return null;
  const own = value.own as AppCallNote | null;
  if (own && (own.id !== callId || !own.hosted)) return null;
  return { own, earlier: value.earlier as AppCallNote[] };
}

/** A moment the server sent, or none. */
const isMomentOrNull = (value: unknown): boolean => value === null || (isText(value) && !Number.isNaN(Date.parse(value)));

export function isContacts(value: unknown): value is AppContacts {
  if (!isThing(value) || !isLabel(value.title) || !isTextOrNull(value.intro) || !isTextOrNull(value.none) || !isTextOrNull(value.said) || !Array.isArray(value.people)) return false;
  // Her own photo, for the two photos together (plans/164; an older server sends none).
  if (value.ownPhotoId !== undefined && value.ownPhotoId !== null && !isLabel(value.ownPhotoId)) return false;
  // An empty list says so: a screen with nothing on it would look like one that did not load.
  if (value.people.length === 0 && !isLabel(value.none)) return false;
  return value.people.every((one) => {
    if (!isThing(one) || !isLabel(one.key) || !isLabel(one.name) || !isSentence(one.calls) || !isTextOrNull(one.invite)) return false;
    // The calendar before the invitation (plans/163; an older server sends none): whole, and only with the button.
    if (one.inviteHours !== undefined && one.inviteHours !== null && (inviteHoursOf(one.inviteHours) === null || one.invite === null)) return false;
    // What the button asks first (plans/195-invite-with-a-message.md; an older server sends none): whole, and only with the button.
    if (one.inviteAsk !== undefined && one.inviteAsk !== null && (inviteAskOf(one.inviteAsk) === null || one.invite === null)) return false;
    // The way to a first membership (plans/199; sent only where there is such a box): whole, and never with the button "Invite".
    if (one.createMembership !== undefined && !(hasLabels(one.createMembership, ["button", "title", "notNow"]) && one.invite === null)) return false;
    const { page, membership, note } = one;
    if (page !== null && !hasLabels(page, ["handle", "label"])) return false;
    if (membership !== null && !(isThing(membership) && isSentence(membership.words) && (membership.takeBack === null || hasLabels(membership.takeBack, ["label", "invitation"])))) return false;
    // The person's box of plans/139 (an older server sends none of the four): each is whole, or the answer is not read.
    const { photoId, accounts, message, pastCalls } = one;
    if (photoId !== undefined && photoId !== null && !isLabel(photoId)) return false;
    if (accounts !== undefined && !Array.isArray(accounts)) return false;
    if (message !== undefined && message !== null && !hasLabels(message, ["label", "says"])) return false;
    if (pastCalls !== undefined && !(isThing(pastCalls) && isLabel(pastCalls.label) && Array.isArray(pastCalls.lines) && pastCalls.lines.every((line) => isThing(line) && isText(line.at) && !Number.isNaN(Date.parse(line.at)) && isLabel(line.length)))) return false;
    // The short rows and the person's screen of plans/164 (an older server sends none of the three): each is whole.
    const { row, talked, memberSince } = one;
    // The three come together, or none of them does.
    if ((row === undefined) !== (talked === undefined) || (row === undefined) !== (memberSince === undefined)) return false;
    if (row !== undefined && !isLabel(row)) return false;
    if (talked !== undefined && !(isThing(talked) && typeof talked.times === "number" && Number.isInteger(talked.times) && talked.times >= 0 && isMomentOrNull(talked.firstAt) && isMomentOrNull(talked.lastAt))) return false;
    if (memberSince !== undefined && memberSince !== null && !(isThing(memberSince) && isLabel(memberSince.label) && isText(memberSince.at) && !Number.isNaN(Date.parse(memberSince.at)) && (memberSince.said === undefined || isSentence(memberSince.said)))) return false;
    // "Manage membership" (an older server sends none): never without its two words and a whole row.
    const { manage } = one;
    if (manage !== undefined && manage !== null && !(hasLabels(manage, ["button", "close"]) && isMemberRow(manage.row))) return false;
    // The bell stands beside the pencil (an older server sends none): whole, and never without the notepad.
    const { checkIn } = one;
    if (checkIn !== undefined && checkIn !== null && (note === null || !isCheckIn(checkIn))) return false;
    // Her notes with a date stand beside the notepad: with it, or not at all.
    if (note === null ? one.datedNotes !== null : !isDatedNotes(one.datedNotes)) return false;
    // The note box is only drawn with everything it needs.
    return note === null || (hasLabels(note, ["title", "save", "notSaved"]) && isText(note.hint) && isTextOrNull(note.text) && typeof note.max === "number" && note.max > 0);
  });
}

/** Whether the server's answer really is the list "Hosts I follow", with the parts the screen reads. */
export function isFollowing(value: unknown): value is AppFollowing {
  if (!isThing(value) || !isLabel(value.title) || !isText(value.intro) || !isTextOrNull(value.said) || !Array.isArray(value.hosts)) return false;
  if (typeof value.refreshSeconds !== "number" || !(value.refreshSeconds > 0)) return false;
  if (!hasLabels(value.labels, ["available", "callNow", "unfollow", "contacts"])) return false;
  const { none, emails } = value;
  if (none !== null && !hasLabels(none, ["words", "find"])) return false;
  // An empty list says so, and a list with someone on it does not say "you follow nobody".
  if ((value.hosts.length === 0) !== (none !== null)) return false;
  if (emails !== null) {
    if (!hasLabels(emails, ["note", "online", "between", "and", "anyTime", "save"]) || !isTextOrNull(emails.accountOff)) return false;
    if (!Array.isArray(emails.hours) || emails.hours.length === 0 || !emails.hours.every((hour) => isThing(hour) && isHourOrNull(hour.value) && hour.value !== null && isLabel(hour.words))) return false;
  }
  return value.hosts.every((host) => {
    if (!isThing(host) || !isLabel(host.key) || !isLabel(host.name) || !isTextOrNull(host.handle) || host.handle === "" || typeof host.available !== "boolean" || !isTextOrNull(host.notTaking)) return false;
    // "Available now" leads to her page: never shown for a host whose page the app was not sent.
    if (host.available && host.handle === null) return false;
    // `week` (plans/154): a server from before it sends none; none and null are both "no bars".
    const { week } = host;
    if (week !== undefined && week !== null && !(isThing(week) && isText(week.label) && Array.isArray(week.days) && week.days.every((day) => isThing(day) && isText(day.letter) && typeof day.open === "boolean"))) return false;
    const { nextCall, emails: choice } = host;
    if (nextCall !== null && !(hasLabels(nextCall, ["id", "label"]) && isSentence(nextCall.words))) return false;
    // A host's own choice is only drawn with the words of the form, and the form only for hosts that carry a choice.
    if (choice !== null && (emails === null || !(isThing(choice) && isLabel(choice.title) && typeof choice.tellOnline === "boolean" && isHourOrNull(choice.from) && isHourOrNull(choice.to)))) return false;
    return true;
  });
}

/** A page of a list, as its number: a whole number from 1 up. */
const isPageNumber = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 1;
/** The link to a page beside this one: it leads to exactly that page, or is not there. */
const isPageLink = (value: unknown, to: number): boolean => value === null || (isThing(value) && value.page === to && isLabel(value.label));

/**
 * Whether the server's answer really is one page of "My followers" (plans/98-your-followers.md,
 * part 2), with the parts the screen reads. A follower who asked this host for a call carries
 * more: checked piece by piece, so a card is never drawn half.
 */
export function isFollowers(value: unknown): value is AppFollowers {
  if (!isThing(value) || !isLabel(value.title) || !isText(value.intro) || !isTextOrNull(value.count) || !isTextOrNull(value.none) || !Array.isArray(value.people)) return false;
  if (!isPageNumber(value.page) || !isPageLink(value.newer, value.page - 1) || !isPageLink(value.older, value.page + 1) || !hasLabels(value.labels, ["note", "closeNote"])) return false;
  // A later page always has the way back to the page before it, and the first page has none.
  if (value.page > 1 !== (value.newer !== null)) return false;
  // "Nobody follows you yet" is said on an empty first page, and nowhere else. (A later page can be empty without a
  // word: its last follower left meanwhile, and the way back is under it.)
  if (value.page === 1 && value.people.length === 0 ? !isLabel(value.none) : value.none !== null) return false;
  return value.people.every((one) => {
    if (!isThing(one) || !isLabel(one.name) || !isTextOrNull(one.photoId) || !isLabel(one.since)) return false;
    // Their own host page: not there at all (an answer from before part 3), none, or a handle and the link's words.
    if (one.hostPage !== undefined && one.hostPage !== null && !hasLabels(one.hostPage, ["handle", "label"])) return false;
    const asked = one.asked;
    if (asked === null) return true;
    if (!isThing(asked) || !isLabel(asked.line) || !isTextOrNull(asked.ratingWords) || typeof asked.idConfirmed !== "boolean" || !isTextOrNull(asked.member)) return false;
    if (asked.rating !== null && !(isThing(asked.rating) && typeof asked.rating.average === "number" && typeof asked.rating.count === "number")) return false;
    // Where there is no rating to show, the words that say so are there: the line is never left out in silence.
    if (asked.rating === null && !isLabel(asked.ratingWords)) return false;
    return asked.note === null || (hasLabels(asked.note, ["title", "text"]) && isText(asked.note.hint));
  });
}

/** A choice of emails about one host as the form holds it: the tick, and the two hours (minutes of the day; null: any time). */
export type EmailChoice = { tellOnline: boolean; from: number | null; to: number | null };

/**
 * What "Save" sends for one host's email choice. Both hours on "any time" is "any time". Anything
 * else is sent as it stands, also one hour without the other: the server says what is wrong with
 * it, in the website's sentence. Nothing else is ever sent from this form.
 */
export function choicesBody(choice: EmailChoice): { tellOnline: boolean; hours: { from: number | null; to: number | null } | null } {
  return { tellOnline: choice.tellOnline, hours: choice.from === null && choice.to === null ? null : { from: choice.from, to: choice.to } };
}

/** The words of an hour as the server named it, or the server's "any time". */
export function hourWords(hours: readonly { value: number; words: string }[], value: number | null, anyTime: string): string {
  return value === null ? anyTime : (hours.find((hour) => hour.value === value)?.words ?? anyTime);
}

/** The home page's way to the whole list, as the website words it: "See all", or "See all 7" when not every host is shown. `words`: the area "home". */
export function seeAllWords(words: Pick<HomeWords, "seeAll" | "seeAllCount">, total: number, shown: number, language: string): string {
  return seeAllSaid(words, total, shown, language);
}
