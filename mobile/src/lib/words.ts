/**
 * The app's own sentences in the language in effect (plans/171-the-app-in-your-language/01-the-groundwork.md,
 * piece 1c). English is written in the code, in the same lists the website reads; a translation is laid over
 * it sentence by sentence, and only where it was made from exactly the English sentence the app has
 * (src/lib/home/translated.ts). So a copy of the app never shows a translation of a sentence it does not say.
 *
 * Plain logic, no phone in it. A screen asks with `useWords("sign-in")` and code that is not a screen with
 * `wordsNow` (both in language.ts, which knows the language in effect).
 */
import { DOOR_WORDS } from "../../../src/lib/app-door/door-words";
import { APP_WORDS } from "../../../src/lib/home/app-words";
import { FOLLOWING_WORDS } from "../../../src/lib/home/following-words";
import { FRAME_WORDS } from "../../../src/lib/home/frame-words";
import { HOST_WORDS } from "../../../src/lib/home/host-words";
import { directionOf, isLanguage } from "../../../src/lib/home/languages";
import { NOTIFY_WORDS } from "../../../src/lib/home/notify-words";
import { WAY_WORDS } from "../../../src/lib/home/on-the-way";
import { OPEN_TIMES_WORDS } from "../../../src/lib/home/open-times-words";
import { SIGN_IN_WORDS } from "../../../src/lib/home/sign-in-words";
import { SMALL_WORDS } from "../../../src/lib/home/small-words";
import { translated, type Translations } from "../../../src/lib/home/translated";
import { WELCOME_WORDS } from "../../../src/lib/home/welcome-words";
import { ZONE_WORDS } from "../../../src/lib/home/zone-list";
import { HOST_CARD_WORDS } from "../../../src/lib/home/host-card-words";
import { SEARCH_WORDS } from "../../../src/lib/home/search-words";
import { SUGGESTED_WORDS } from "../../../src/lib/home/suggested-words";
import { BOOKING_WORDS } from "../../../src/lib/home/booking-words";
import { BUNDLED } from "./bundled-words";
import { HOME_WORDS } from "../../../src/lib/home/home-words";
import { CARDS_WORDS } from "../../../src/lib/home/cards-words";
import { REQUEST_PAGE_WORDS } from "../../../src/lib/home/request-words";
import { HOME_CALENDAR_WORDS } from "../../../src/lib/home/home-calendar-words";
import { CALL_WORDS } from "../../../src/lib/home/call-words";
import { WE_TALKED_WORDS } from "../../../src/lib/home/we-talked";
import { ROOM_WORDS } from "../../../src/lib/home/room-words";
import { ENDED_WORDS } from "../../../src/lib/home/ended-words";
import { SHARE_LINK_WORDS } from "../../../src/lib/home/share-link-words";
import { TIME_WORDS } from "../../../src/lib/home/time-words";
import { LIST_WORDS } from "../../../src/lib/home/list-words";
import { PERSON_WORDS } from "../../../src/lib/home/person-words";
import { ID_CHECK_WORDS } from "../../../src/lib/home/id-check-words";
import { PROPOSE_FORM_WORDS } from "../../../src/lib/home/propose-draft";
import { HOSTING_FRAME_WORDS } from "../../../src/lib/home/hosting-frame-words";
import { HOST_PROFILE_WORDS } from "../../../src/lib/home/host-profile-words";
import { ACCOUNTS_WORDS } from "../../../src/lib/home/accounts-words";
import { LENGTH_WORDS } from "../../../src/lib/home/length-words";
import { HOURS_WORDS } from "../../../src/lib/home/hours-words";
import { HOURS_GRID_WORDS } from "../../../src/lib/home/hours-grid-words";
import { KEPT_TIME_WORDS } from "../../../src/lib/home/kept-time-words";
import { HOST_REQUESTS_WORDS } from "../../../src/lib/home/host-requests-words";
import { INVITE_PAGE_WORDS } from "../../../src/lib/home/invite-words";
import { AVAILABLE_NOW_WORDS } from "../../../src/lib/home/available-now-words";
import { PHOTO_PART_WORDS } from "../../../src/lib/home/photo-words";
import { GETTING_PAID_WORDS } from "../../../src/lib/home/getting-paid-words";
import { COUNTRY_CHANGE_WORDS } from "../../../src/lib/home/country-words";
import { HOME_HOST_WORDS } from "../../../src/lib/home/home-host-words";
import { REMINDER_WORDS } from "../../../src/lib/home/reminder-words";
import { HOST_CALENDAR_WORDS } from "../../../src/lib/home/host-calendar-words";
import { PEOPLE_WORDS } from "../../../src/lib/home/people-words";
import { NOTES_WORDS } from "../../../src/lib/home/notes-words";
import { INSIGHTS_WORDS } from "../../../src/lib/home/insights-words";
import { FEED_WORDS } from "../../../src/lib/home/feed-words";
import { TEXT_POST_WORDS } from "../../../src/lib/home/text-post-words";
import { APP_PIECES_WORDS } from "../../../src/lib/home/app-pieces-words";
import { CONNECTION_TERMS, CONNECTION_WORDS } from "../../../src/lib/connection/words";
import { MEMBERSHIP_APP_WORDS } from "../../../src/lib/home/membership-app-words";
import { DISPUTE_TITLES } from "../../../src/lib/home/dispute-titles";
import { MESSAGES_WORDS } from "../../../src/lib/home/messages-words";
import { HOST_MEMBERSHIP_APP_WORDS } from "../../../src/lib/home/host-membership-app-words";
import { MEMBER_BOOK_APP_WORDS } from "../../../src/lib/home/member-book-app-words";
import { SAFETY_APP_WORDS } from "../../../src/lib/home/safety-app-words";
import { PHONE_NOTICE_APP_WORDS } from "../../../src/lib/home/phone-notice-app-words";

/** The areas the app says itself, by the name of their translation file. */
export const APP_AREAS = {
  app: APP_WORDS,
  door: DOOR_WORDS,
  frame: FRAME_WORDS,
  "on-the-way": WAY_WORDS,
  "sign-in": SIGN_IN_WORDS,
  /** The countdown, "ago", a person's average (plans/171, piece 2a): no translation yet, so nothing of it is bundled. */
  small: SMALL_WORDS,
  welcome: WELCOME_WORDS,
  /** The names of the time zones, and the words of the list they are chosen from (piece 2a): the same. */
  zones: ZONE_WORDS,
  /** A host as a card in a list: her price, "Available now", her languages (piece 2b): no translation yet either. */
  "host-card": HOST_CARD_WORDS,
  /** Finding a host: the Search screen's own words (piece 2b): the same. */
  search: SEARCH_WORDS,
  /** "Suggested hosts" on the home screen (piece 2b): the same. */
  suggested: SUGGESTED_WORDS,
  /** A host's page, for someone who looks at it (piece 2e): the same. */
  "host-page": HOST_WORDS,
  /** The month calendar of a host's open times (piece 2e): the same. */
  "open-times": OPEN_TIMES_WORDS,
  /** The list "Hosts I follow" (piece 2f): the same. */
  following: FOLLOWING_WORDS,
  /** "Notify me when a time opens": the small week and its list (piece 2f): the same. */
  notify: NOTIFY_WORDS,
  /** The home screen without its calendar: the greeting, the next call, the lists, "Hosts I follow" (piece 2c): the same. */
  home: HOME_WORDS,
  /** The request box under a chosen time, and the booking screen (piece 2g): the same. What a person agrees to about the card is the server's to say (the area "card-terms"), and is not carried here. */
  booking: BOOKING_WORDS,
  /** "My cards": the cards a person keeps for their calls (piece 2h): the same. */
  cards: CARDS_WORDS,
  /** The screen of one request: where it stands, "Cancel request", the card step (piece 2i): the same. Why a request ended and what a step is refused with are the server's to say (the area "request-refusals"), and are not carried here. */
  request: REQUEST_PAGE_WORDS,
  /** "My calendar" on the home screen: its arrows, blocks, key, list view and box (piece 2d): the same. */
  "home-calendar": HOME_CALENDAR_WORDS,
  /** One call's screen before the call, and the Calls place (piece 2k): the same. What the server refuses a step with is the server's to say (the area "call-refusals"), and is not carried here. */
  call: CALL_WORDS,
  /** "We talked 7 times · Since March" and "Last time Dec 2" (piece 2k): the same. */
  "we-talked": WE_TALKED_WORDS,
  /** The waiting room and the call room (piece 2l): the same. The server sends most of them with the room; the app says from here what it says by itself (the clock line, the red button's choices, the buttons on one's own picture). What entering is refused with is the server's to say (the area "room-refusals"), and is not carried here. */
  room: ROOM_WORDS,
  /** "End call now" and the screen after it (piece 2n): the same. The question before the press and what a step is refused with are the server's to say (the areas "end-now-terms" and "ended-refusals"), and are not carried here. */
  ended: ENDED_WORDS,
  /** "Share my link" (piece 3b): the same. The app says the button's own words; the lines of the website's small menu come along unread. */
  "share-link": SHARE_LINK_WORDS,
  /** Hours and stretches of time inside a host's sentences: "midnight", "2 more hours and 30 minutes" (part 3, piece 3a): the same. */
  time: TIME_WORDS,
  /** Several names said in a row: "Sam, Priya and Leo" (piece 3a): the same. */
  lists: LIST_WORDS,
  /** "My notes with Sam", and what a person is called where a name cannot be said (piece 3a): the same. */
  person: PERSON_WORDS,
  /** The identity check, "Confirm who I am" (piece 3g): the same. The server sends its screen's sentences; the app says from here what it says by itself (the box not ticked, Stripe's page that could not be opened). What a person agrees to and what a check is refused with are the server's to say (the areas "id-check-terms" and "id-check-refusals"), and are not carried here. */
  "id-check": ID_CHECK_WORDS,
  /** The form of "Propose another time": the line of one marked time, the question before its screen is left (piece 3p): the same. Everything else on its screens is the server's to say (the areas "proposal", "move-call", "move-terms" and "proposal-refusals"), and is not carried here. */
  "propose-form": PROPOSE_FORM_WORDS,
  /** The Hosting screen's own rows and headings, and "Getting started" (piece 3c): the same. The server sends most of it with the screen; what a host agrees to when she applies and what a step is refused with are the server's to say (the areas "host-terms" and "hosting-refusals"), and are not carried here. */
  hosting: HOSTING_FRAME_WORDS,
  /** "My host profile" on the two Hosting screens: the card's heading and its line, the form's own labels, "Based in", the question before applying (piece 3d): the same. What she agrees to by saving a rule or a price, and what a step is refused with, are the server's to say (the areas "host-profile-terms" and "host-profile-refusals"), and are not carried here. */
  "host-profile": HOST_PROFILE_WORDS,
  /** "My social media accounts" (piece 3e): the same. The app says the title and a handful of small sentences; what a return page of the website says comes along unread. */
  accounts: ACCOUNTS_WORDS,
  /** A length of time in words: "45 minutes", "1 hour 30 minutes" (piece 1b). Carried since piece 3l, where a screen first writes a length itself: under the box a host types a call length into. It was translated in the first round, so its files are bundled. */
  lengths: LENGTH_WORDS,
  /** "Available hours": a host's hours, time off and choices, without the calendar she paints on (piece 3l): no translation yet. The server sends most of it; the app says from here what it says by itself (the title while it loads, "Change", "Not saved yet."). What a save is refused with and what it means for booked calls are the server's to say (the areas "hours-refusals" and "hours-terms"), and are not carried here. */
  hours: HOURS_WORDS,
  /** The calendar a host paints her hours on, and the people who wait for a time in an hour (piece 3m): the same. The labels it shares with "Available hours" are that area's ("hours", above); what "Members only" hours are booked with is the server's to say (the area "hours-terms"). */
  "hours-grid": HOURS_GRID_WORDS,
  /** "A time for one person" on the screen of her hours (piece 3n): the same. The server sends most of it with the screen; the app says from here what it says by itself (who the time is for, the line under the calendar, the question before a kept time is removed). What keeping a time is refused with is the server's to say (the area "kept-time-refusals"), and is not carried here. */
  "kept-time": KEPT_TIME_WORDS,
  /** "Requests for calls" (piece 3o): the same. The server sends most of it with the list; the app says from here what it says by itself ("Answer by …", "ID confirmed", "3 calls before, the last on …"). The question before she accepts and what a step is refused with are the server's to say, each in an area of its own, and are not carried here. */
  "host-requests": HOST_REQUESTS_WORDS,
  /** Inviting a person (piece 3o): the same. The app says from here the screen "Invite Sam" with the calendar of her hours; the invitation after a request comes from the server. */
  invite: INVITE_PAGE_WORDS,
  /** "Available now" as a host reads it (piece 3q): the same. The server sends the sentences of her screens; the app says from here what it says before the server has answered (the name of the "i"). What sliding it on means for her pay and what the switch is refused with are the server's to say (the areas "available-now-terms" and "available-now-refusals"), and are not carried here. */
  "available-now": AVAILABLE_NOW_WORDS,
  /** "My photo" (piece 3f): the same. The server sends the photo part's sentences; the app says from here what it says by itself (the title before the server has answered, the question before "Remove", a picture the phone did not hand over). What a person agrees to before the first photo is checked and what a picture is refused with are the server's to say (the areas "photo-terms" and "photo-refusals"), and are not carried here. */
  photo: PHOTO_PART_WORDS,
  /** "Getting paid" (piece 3h): the same. The server sends the payouts screen's sentences; the app says the heading while they are on their way and one sentence of its own. */
  payouts: GETTING_PAID_WORDS,
  /** A host changes her country (piece 3h): the same. The app says the question's first sentence itself; what she reads before she presses is the server's to say (the area "country-terms"). */
  country: COUNTRY_CHANGE_WORDS,
  /** A host's half of Home (piece 3r): the same. The server sends most of it; the app says from here the heading "Requests for me" and what it says when the press of "Take calls again" got no answer. */
  "home-host": HOME_HOST_WORDS,
  /** A host's reminders (piece 3r): the same. The yellow row "Check in with Sam" and the box "Reminder" are the app's own to say. */
  reminders: REMINDER_WORDS,
  /** What only a host reads on "My calendar" of the home screen: a time people asked her for, a time she keeps, her notes for a day, a reminder's mark, what a call earned, the line over the days (piece 3s): the same. The line "You earned $40.00" in a call's row is the server's to say (the area "host-receipt"), and is sent whole. */
  "host-calendar": HOST_CALENDAR_WORDS,
  /** A host's people: "People I have talked to", the screen about one person and "My followers" (piece 3t): no translation yet. The server sends most of it; the app says from here what it says by itself (a screen's title before its answer has come, "Sam's page"). */
  people: PEOPLE_WORDS,
  /** A host's notes about a person and about a call (piece 3t): the same. The page she writes on, "Show more" under a long note, and the calls folded away. */
  notes: NOTES_WORDS,
  /** "Insights" (piece 3u): the same. The server sends the screen's sentences; the app says from here the screen's name while nothing has arrived. */
  insights: INSIGHTS_WORDS,
  /** The feed of posts and the top line of every post (piece 3u): the same. The app says from here when a post was written ("Just now", "Yesterday"), what a screen reader says for the "…", and that a press got no answer. */
  feed: FEED_WORDS,
  /** A host's short text posts (piece 3u): the same. The app says from here the count beside "Post", which it makes as she types, and that "Post" got no answer. */
  posts: TEXT_POST_WORDS,
  /** The small shared pieces every screen is made of: the field that chooses a time or a day, the one button of the little box that tells something, a person's photo for a screen reader, "Show more days" (part 4, piece 4a): the same. What they share with a screen is read from that screen's area. */
  "app-pieces": APP_PIECES_WORDS,
  /** The connection check (part 4, piece 4j): the same. The app says all of it by itself, on the check's own screen and before a call: what is said while a check runs, the four answers, "Test again", the sentence about mobile data and the one about a camera that is off. Its name, "Test my connection", is the area "hosting"'s. What starting a check is refused with is the server's to say (the area "connection-refusals"), and is not carried here. */
  connection: CONNECTION_WORDS,
  /** What the app tells a person about their camera's picture before a check starts and while it runs (piece 4j): the same. The one area of its kind the app carries: every other "-terms" area is sent by the server, but the app says these sentences before it asks the server for anything. A round of translating can still leave it out until a lawyer has read it. */
  "connection-terms": CONNECTION_TERMS,
  /** The line under "Not found" on the screen of a member's own membership (part 4, piece 4b2): the same. The one sentence of a membership the app says by itself; every other is sent by the server, filled in. */
  "membership-app": MEMBERSHIP_APP_WORDS,
  /** The names of the screen of one bank dispute and of one amount owed back (piece 4h): the same. The server sends every sentence of those screens; the app says from here the screen's name while nothing has arrived. */
  "dispute-titles": DISPUTE_TITLES,
  /** Messages between two people (part 4, piece 4e): the same. The server sends the sentences of the list and of a conversation; the app says from here what it says by itself: the line under "Not found", and what a screen reader says for a row of the list and for "Report" beside a message. Why someone cannot write and what a message that was not sent is answered with are the server's to say (the areas "messages-refusals" and "messages-terms"), and are not carried here. */
  messages: MESSAGES_WORDS,
  /** What the two screens of a host's own membership say by themselves (part 4, piece 4d): the same. The server sends every other sentence of those screens, filled in; the app says from here the line under "Not found" on each, and "Less time" and "More time", which move along the server's list of times. */
  "host-membership-app": HOST_MEMBERSHIP_APP_WORDS,
  /** What the screen of a member's booking says by itself (part 4, piece 4c): the same. "My booking", "Open my booking", and that a booking that was sent may or may not have been made. It names no membership: every sentence of a membership on that screen is sent by the server, filled in, in the asker's language. */
  "member-book-app": MEMBER_BOOK_APP_WORDS,
  /** A report and the face check before a call (part 4, piece 4g): the same. The server sends every sentence of the report form, of a block and of the face check; the app says from here what it says by itself: the line under "Not found" on the report screen, "The message: …" over the form, and the two buttons before a call that needs a face check. */
  "safety-app": SAFETY_APP_WORDS,
  /** Notifications on this phone (part 5, piece 5m): no translation yet. The app says all of it by itself: the little box before the phone itself asks whether notifications are allowed, the name of Android's channel "Calls right now", the sentence for a touched notification that is over, and the one notification the app makes itself. What a notification from the server says is the server's (the area "phone-notice"), and is not carried here. */
  "phone-notice-app": PHONE_NOTICE_APP_WORDS,
} as const;
export type AppArea = keyof typeof APP_AREAS;

const made = new Map<string, unknown>();

/**
 * A test build started with EXPO_PUBLIC_WORDS_MARKED=1 writes each of the app's own sentences that has no
 * translation between two marks, "‹Home›", as the test server does (src/lib/words.ts; plans/171, part 2, rule
 * 6). Never in a build for the stores.
 */
const WAITING_MARKED = __DEV__ && process.env.EXPO_PUBLIC_WORDS_MARKED === "1";

/** An area's sentences in a language: English where the app carries no translation that is up to date. */
export function wordsIn<Area extends AppArea>(language: string, area: Area): (typeof APP_AREAS)[Area] {
  const english = APP_AREAS[area];
  if (language === "en") return english;
  const key = `${language}/${area}`;
  if (!made.has(key)) made.set(key, translated(english, pairsOf(BUNDLED[language]?.[area]), WAITING_MARKED, isLanguage(language) && directionOf(language) === "rtl"));
  return made.get(key) as (typeof APP_AREAS)[Area];
}

/** A bundled file as pairs, leaving out anything that is not a pair of two texts. */
function pairsOf(kept: Record<string, unknown> | undefined): Translations {
  const pairs: Record<string, readonly [string, string]> = {};
  for (const [name, pair] of Object.entries(kept ?? {})) if (Array.isArray(pair) && pair.length === 2 && typeof pair[0] === "string" && typeof pair[1] === "string") pairs[name] = [pair[0], pair[1]];
  return pairs;
}
