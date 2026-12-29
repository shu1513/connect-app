/**
 * "Available now" as a HOST reads it, on the website and in the phone apps
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3q; the area "available-now"): the slide in the top
 * bar of every page and on the apps' home screen, what stands behind its "i", why she cannot switch it on yet, the
 * box that comes up when someone asks for a call right now, and what a press that did not go through says.
 *
 * NOT here, because each stands once, in the area that had it first:
 *  - "Available now", the slide's own name: what a host's card says of her (the area "host-card");
 *  - "Close" (the area "home-calendar") and "Decline" (the area "more-time");
 *  - "One moment…" and "Try again" in the phone apps (the area "app");
 *  - "My notes with Sam" (the area "person");
 *  - "15 minutes, free" after a name the apps draw themselves, "Declined. The customer has been told." and
 *    "Rating: New": the words of the list "Requests for calls" (the area "host-requests");
 *  - "Public", the Hosting page's word that shows her page again, inside the hidden-page sentence (the area "host-profile");
 *  - the comma between the names of the people asking (the area "lists");
 *  - the line for a host who has not passed the identity check (the area "id-check").
 * Nor what switching it on means for her pay, which she agrees to by sliding it on: an area of its own
 * (src/lib/booking/available-now-terms.ts). Nor what the server refuses the switch with
 * (src/lib/booking/available-now-refusals.ts). The CUSTOMER's side of the same call is the area "call-now"
 * (./call-now-words.ts).
 *
 * `{app}`: the app's name. `{minutes}`: a number of minutes, which the sentence counts itself. `{count}`: how many
 * people are asking. `{clock}`: the time left, counted down in digits ("1:05").
 *
 * Sentences only; the functions that pick and fill one stand under it.
 *
 * In this folder, importing nothing outside it, because the phone app reads it too (mobile/metro.config.js).
 */
import { APP_NAME } from "./app-name";
import { sentenceLanguage } from "./day-names";
import { HOST_PROFILE_WORDS } from "./host-profile-words";
import type { Language } from "./languages";
import { LIST_WORDS } from "./list-words";
import { partsOf, say } from "./say";

export const AVAILABLE_NOW_WORDS = {
  // The slide and what stands behind its "i".
  /** What the small "i" beside the slide is called, for a screen reader; in the phone apps the line that unfolds the same. */
  about: "What is Available now?",
  /** What it is, behind the "i": short (the founder, 20 December 2026: "it is still too much text"; plans/153, part 5). */
  intro: "People on your page can call you right away. You have {minutes, plural, one {# minute} other {# minutes}} to answer.",
  /** Said once to a screen reader when it goes on or off; in the phone apps the heading beside the slide. */
  onHeading: "You are available now",
  offHeading: "You are not available right now",
  /** While the period that runs was started somewhere else (plans/45-phone-apps/11-available-now.md, decision 2): this place only shows it. */
  elsewhereWebsite: "You switched this on somewhere else: in another tab, or on your phone. Only that place keeps it going. You can switch it off here.",
  elsewhereApp: "You switched this on somewhere else: in a browser, or on another phone. Only that place keeps it going. This screen shows it, and you can switch it off here.",
  /** While this tab keeps her on and the server has not answered for a while. */
  stale: "{app} has not heard from this tab for a while. Check your internet connection: you may no longer be shown as available.",
  /**
   * Said when this place's own period has ended without the host sliding it off here (plans/84-available-now-slide.md,
   * decision 4): one sentence that names the ways it happens, for the website and for the phone apps.
   */
  lapsedWebsite: "Available now has switched off. That happens when a request is not answered in time, when a call of yours starts, when the connection drops, when this tab stays hidden for a few minutes, and when you switch it off somewhere else. You can slide it on again.",
  lapsedApp: "Available now has switched off. That happens when a request is not answered in time, when a call of yours starts, when you leave the app, when the connection drops, and when you switch it off somewhere else. You can slide it on again.",
  /** Behind the "i" while it is off. "<test>…</test>": the words of the link to the connection check. */
  testFirst: "<test>Test my connection</test> before you switch it on.",

  // In place of the switch, for a host who cannot switch it on yet.
  /** She is paused for missed calls (plans/99-host-misses-calls.md): the box on her home page says why and how to start again. */
  notTakingCalls: "You are not taking calls at the moment, so you cannot be available now.",
  notApproved: "To be available now, your profile must be approved and your calendar set up (at least one call length and some hours).",
  /** She has hidden her page herself (plans/88-available-now-on-home.md). `{button}`: the Hosting page's own word "Public", as it reads there. */
  pageHidden: 'Your page is hidden, so nobody can ask you for a call. To be available now, choose "{button}" on the Hosting page.',
  noPayoutWebsite: "Finish your payout setup on the Hosting page first.",
  noPayoutApp: "Finish your payout setup before you can be available now.",

  // The people asking for a call right now: the website's box, and the phone apps' screen and box.
  requestsHeading: "Asking for a call now ({count})",
  /** The same with their names, said once to a screen reader when someone asks. `{names}`: the names in a row. */
  askingNames: "Asking for a call now ({count}): {names}",
  /** In the phone apps, while she is on and nobody asks. */
  nobodyYet: "Nobody yet. This page updates by itself.",
  /** One person asking a host who does not charge, in the website's box: the name, then the length. */
  nameAndLength: "{name} — {minutes, plural, one {# minute} other {# minutes}}, free",
  // (The same line in the phone apps, which draw the name themselves, is the line of the list "Requests for calls": the area "host-requests".)
  /** How other hosts rated the person. `{rating}`: "New", or a star and "4.9 from 12 ratings" (the area "small"). */
  asCustomer: "As a customer: {rating}",
  /** The same for someone whose identity is confirmed. "<good>…</good>": drawn in green. */
  asCustomerId: "As a customer: {rating}<good> · ID confirmed</good>",
  /** The countdown of one request. Only the clock: nothing to read while it rings (the founder, 19 December 2026). */
  answerWithin: "Answer within {clock}.",
  timeUp: "Time is up; this request is ending.",
  accept: "Accept and start",
  // (In the phone apps, after "Decline": "Declined. The customer has been told.", which the list "Requests for calls" says too: the area "host-requests".)
  /** The button in the top bar that brings the box back after it was put aside (plans/89-available-now-everywhere.md, decision 10). */
  reopen: "Call request ({count})",
  /** The tab's title while someone is asking, for a tab she is not looking at. `{title}`: the page's own title. */
  tabTitle: "({count}) Call request · {title}",
  /** On the phone apps' home screen while someone is asking: it names nobody, and leads to the screen where it is answered. */
  arrived: {
    words: "Someone is asking for a call right now. You have {minutes, plural, one {# minute} other {# minutes}} to answer.",
    open: "Show it",
  },

  // A press that did not go through, as the website's page says it by itself.
  wrong: "Something went wrong.",
  notReached: "Could not reach {app}. Please try again.",
} as const;

export type AvailableNowWords = typeof AVAILABLE_NOW_WORDS;

/**
 * Everything the website's slide and its box say, in one reader's language, as the server hands it to the parts
 * that run in the browser (`availableNowSaid`, src/lib/booking/available-now-said.ts).
 */
export type AvailableNowSaid = {
  now: AvailableNowWords;
  /** "Available now": the slide's name (the area "host-card"). */
  title: string;
  /** "Close" (the area "home-calendar"). */
  close: string;
  /** "Decline" (the area "more-time"). */
  decline: string;
  /** "{first}, {rest}": how one name is set before the others in a row of names (the area "lists", its sentence for the middle of a list). */
  comma: string;
  /** What switching it on means for her pay while a call now is paid for afterwards: two paragraphs (the area "available-now-terms"). */
  payAfter: readonly [string, string];
  /** "Try the block again": beside the sentence that a decline went through and its block did not (the area "block"). */
  blockAgain: string;
  language: string;
};

/** Why a host cannot switch it on yet: she is paused for missed calls, she hid her page, her page is not ready, or she cannot be paid yet. */
export type NowLocked = "paused" | "hidden" | "notApproved" | "noPayout";

/** "People on your page can call you right away. You have 2 minutes to answer." */
export function introSaid(words: Pick<AvailableNowWords, "intro">, minutes: number, language: string): string {
  return say(words.intro, { minutes }, language);
}

/**
 * The sentence in place of the switch. `stopHiding`: the name of the Hosting page's button that shows her page
 * again, as that page reads to this reader. (The phone apps have no Hosting page to send her to.)
 */
export function cannotSaid(words: Pick<AvailableNowWords, "notTakingCalls" | "notApproved" | "pageHidden" | "noPayoutWebsite" | "noPayoutApp">, why: NowLocked, where: "website" | "app", language: string, stopHiding = ""): string {
  if (why === "paused") return words.notTakingCalls;
  if (why === "hidden") return say(words.pageHidden, { button: stopHiding }, language);
  if (why === "notApproved") return words.notApproved;
  return where === "app" ? words.noPayoutApp : words.noPayoutWebsite;
}

/**
 * The Hosting page's word "Public", which shows her page again (the area "host-profile"; until 28 December 2026 the
 * button "Stop hiding my profile", plans/188-unlisted-page.md), where it stands INSIDE the
 * hidden-page sentence: it follows that sentence, so it stays English while the sentence still waits for its
 * translation. `profile`: that page's words as they read to this reader.
 */
export const stopHidingInside = (words: Pick<AvailableNowWords, "pageHidden">, profile: Pick<typeof HOST_PROFILE_WORDS, "visPublic">, language: string): string =>
  sentenceLanguage(words.pageHidden, AVAILABLE_NOW_WORDS.pageHidden, language as Language) === language ? profile.visPublic : HOST_PROFILE_WORDS.visPublic;

/**
 * "Sam, Priya, Leo": the names of the people asking, in a row, for the line a screen reader hears. Only the comma
 * of a list, with no "and" before the last, as it always read; `comma` is that sentence of the area "lists" in
 * the reader's language. A name is put in as the letters it is.
 */
export function namesRowSaid(comma: string, names: readonly string[], language: string): string {
  return names.length === 0 ? "" : names.reduceRight((rest, first) => say(comma, { first, rest }, language));
}

/**
 * "Asking for a call now (2): Sam, Priya", said once to a screen reader. The names stand INSIDE the sentence: while
 * it still waits in English, they are joined the English way (`sentenceLanguage`), never with another language's comma.
 */
export function askingNamesSaid(words: Pick<AvailableNowWords, "askingNames">, comma: string, names: readonly string[], language: string): string {
  const inside = sentenceLanguage(words.askingNames, AVAILABLE_NOW_WORDS.askingNames, language as Language);
  return say(words.askingNames, { count: names.length, names: namesRowSaid(inside === language ? comma : LIST_WORDS.middle, names, inside) }, language);
}

/** "Asking for a call now (2)" */
export function requestsHeadingSaid(words: Pick<AvailableNowWords, "requestsHeading">, count: number, language: string): string {
  return say(words.requestsHeading, { count }, language);
}

/** The countdown of one request, or that its time is up: "Answer within 1:05." `clock`: the time left, in digits; null when none is left. */
export function answerWithinSaid(words: Pick<AvailableNowWords, "answerWithin" | "timeUp">, clock: string | null, language: string): string {
  return clock === null ? words.timeUp : say(words.answerWithin, { clock }, language);
}

/**
 * The countdown cut for the phone apps, which write the clock themselves and have always been sent what stands
 * before it and what stands after it. A translation that puts the clock elsewhere is cut where its own clock stands.
 */
export function answerWithinCut(words: Pick<AvailableNowWords, "answerWithin">): { before: string; after: string } {
  const sentence: string = words.answerWithin;
  // (A translation may write the blank with spaces, "{ clock }".)
  const blank = /\{\s*clock\s*\}/.exec(sentence);
  if (!blank) return { before: sentence, after: "" };
  // A translation may begin with the clock. The apps' own check of an answer refuses an empty text here, and would
  // then throw away the whole answer; the line is trimmed where it is drawn, so a space stands for "nothing".
  return { before: sentence.slice(0, blank.index) || " ", after: sentence.slice(blank.index + blank[0].length) };
}

/** One part of the line about a person asking: plain words, or words drawn in green. */
export type GoodPart = string | { good: string };

/**
 * "As a customer: ★ 4.9 from 12 ratings · ID confirmed", in the parts the box draws. `rating`: the person's
 * average as it is written for this reader, or the word for someone with too few ratings.
 */
export function asCustomerParts(words: Pick<AvailableNowWords, "asCustomer" | "asCustomerId">, rating: string, idConfirmed: boolean, language: string): GoodPart[] {
  const filled = (text: string) => say(text, { rating }, language);
  return partsOf(idConfirmed ? words.asCustomerId : words.asCustomer).flatMap((part): GoodPart[] => {
    if (typeof part === "string") return part === "" ? [] : [filled(part)];
    if (part.text === "") return [];
    return [part.mark === "good" ? { good: filled(part.text) } : filled(part.text)];
  });
}

/** "(2) Call request · Home — Creator Blvd": the tab's title while someone is asking. */
export function tabTitleSaid(words: Pick<AvailableNowWords, "tabTitle">, count: number, title: string, language: string): string {
  return say(words.tabTitle, { count, title }, language);
}

/** The two sentences that name the app. */
export const staleSaid = (words: Pick<AvailableNowWords, "stale">, language: string): string => say(words.stale, { app: APP_NAME }, language);
export const notReachedSaid = (words: Pick<AvailableNowWords, "notReached">, language: string): string => say(words.notReached, { app: APP_NAME }, language);
