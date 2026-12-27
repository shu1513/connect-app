/**
 * More time during a call, as the phone app's call screen is told it
 * (plans/45-phone-apps/09b-during-the-call.md, decisions 4 and 6): from the one reading of where
 * the call stands (src/lib/call-page/live.ts), in the website's own sentences
 * (src/lib/extend/words.ts). Every sentence, every price and how each choice would be paid is
 * written here, on the server: the app shows them, and sends back what it showed.
 *
 * In the asker's language (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2m): the address hands
 * in the bar's words as that person reads them (`said`), the customer's or the host's.
 *
 * Plain logic with no database, so it can be tested on its own. The two things that must be
 * looked up (whether memberships are off for the apps, and whether this customer may start a new
 * card payment at all) are handed in by the address. (Only `refusalForApp` reads the translation
 * files, to say a refusal in the asker's language.)
 */
import { MORE_TIME_REFUSALS } from "@/lib/extend/refusal-words";
import { canStillAccept, choicesThatFit, MIN_EXTENSION_MINUTES } from "@/lib/extend/rules";
import { afterUpTo, asksSaid, canBeAsked, choiceSaid, endedSaid, otherRangeSaid, shownFor, smallSaid, waitingSaid, wayOf, type MoreTimeChoices, type MoreTimeSaid } from "@/lib/extend/words";
import type { Language } from "@/lib/home/languages";
import type { Refusal } from "@/lib/home/refusal";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import type { AppMoreTime } from "./types";

/**
 * A refusal of a press, as the app is told it. With memberships off for the apps no sentence there
 * names a membership (decision 6): a refusal of the shared code that does ("your membership has no
 * saved card any more", "your membership time no longer covers this") is given in these words
 * instead. They say only what is certain in every such case: no time was added.
 */
export const NOT_ASKED_IN_APP = MORE_TIME_REFUSALS.notAskedInApp;

/** The refusals of more time whose sentence names a membership. A test holds this list to the area's English (./more-time.test.ts). */
export const NAMES_A_MEMBERSHIP: readonly string[] = [MORE_TIME_REFUSALS.noCard, MORE_TIME_REFUSALS.wayToCard, MORE_TIME_REFUSALS.wayToMembership];

/**
 * Whether a refusal names a membership. Decided by WHICH refusal it is (its sentence in the words object), never
 * by the words it is shown in: in German it reads "Mitgliedschaft", and a search for the English word in what the
 * app is told would let it through (plans/171, part 2, rule 5).
 *
 * And as a net under that, for a refusal that is not one of more time's own (a text from another part of the
 * code): the English a refusal always keeps as its message, whatever language it is then shown in.
 *
 * (The net stays a look at English on purpose, plans/171, part 4, piece 4a: every refusal of more time is decided
 * by its name above, and what the net is for has no name here. It reads `message`, which a refusal keeps in English
 * by the way it is made (src/lib/home/refusal.ts), never the words a person is shown; and without it a sentence
 * that names a membership could reach an app where memberships are switched off.)
 */
export function namesMembership(error: Refusal): boolean {
  return NAMES_A_MEMBERSHIP.includes(error.sentence) || /membership/i.test(error.message);
}

/** The sentence the app shows for a refused press, in the asker's language. */
export function refusalForApp(error: Refusal, membershipsOff: boolean, language: Language): string {
  return membershipsOff && namesMembership(error) ? words(language, "more-time-refusals").notAskedInApp : refusalSaid(error, language);
}

type Standing = {
  endsAt: string;
  serverNow: string;
  /** The request that waits; not `ready` while its money is still being held. */
  extension: { id: string; minutes: number; priceCents: number; currency?: string; ready: boolean } | null;
  /** The request that was answered or ended most recently. */
  lastExtension: { id: string; minutes: number; status: string } | null;
  /** For the customer, while asking is open: what fits, and how it would be paid. */
  addTime: MoreTimeChoices | null;
};

/**
 * What the screen shows about more time right now; null when there is nothing to show or do.
 *
 * `membershipsOff`: memberships are switched off for the apps. Time from a membership's month is
 * then not offered here (the address refuses it too); a request the server itself would put on
 * the card is still offered, by card, and nothing in the app decides that.
 *
 * `stopped`: the sentence for a customer who cannot start a new card payment right now (a bank
 * dispute: src/lib/disputes/paying.ts, in the words written for the apps), or null. Such a
 * customer is not offered a choice that would only be refused: the sentence stands in its place,
 * with no button to press again. Time from a membership's month is not a new payment and stays.
 *
 * `said`: the bar's words in the asker's language (`moreTimeSaid`, src/lib/extend/more-time-said.ts).
 */
export function moreTimeFor(input: { role: "host" | "customer"; other: string; live: Standing; membershipsOff: boolean; stopped: string | null; said: MoreTimeSaid }): AppMoreTime | null {
  const { role, other, live, said } = input;
  const W = said.words;
  const request = live.extension;

  if (role === "host") {
    // The host is only asked once the money is ready, and can accept only inside the time allowed (the server checks again).
    if (!request?.ready) return null;
    const inTime = canStillAccept({ now: new Date(live.serverNow), endsAt: new Date(live.endsAt) });
    return { words: null, ask: null, answer: { id: request.id, words: asksSaid(said, other, request.minutes, request.priceCents, request.currency), accept: inTime ? W.accept : null, decline: W.decline } };
  }

  if (request) return { words: request.ready ? waitingSaid(said, request.minutes, other) : W.checkingCard, ask: null, answer: null };
  // What became of the last request, unless it was accepted (then the call's end has moved, and the clock shows it).
  const stands = live.lastExtension && live.lastExtension.status !== "accepted" ? endedSaid(said, live.lastExtension.status, other) : null;
  const ask = live.addTime ? askFor(said, live.addTime, input.membershipsOff, input.stopped) : null;
  return stands || ask ? { words: stands, ask, answer: null } : null;
}

/**
 * The customer's choices, each with its price and how it would be paid, and the line under them.
 *
 * `other` is for a number the customer types himself: every whole number that can be asked for, each written
 * exactly as a quick choice is. The app only looks the typed number up, so it needs no rule about a price.
 */
function askFor(said: MoreTimeSaid, choices: MoreTimeChoices, membershipsOff: boolean, stopped: string | null): NonNullable<AppMoreTime["ask"]> | null {
  const W = said.words;
  const title = W.title;
  if (choices.fits < MIN_EXTENSION_MINUTES) return { title, choices: [], small: W.noRoom, other: null };
  const withWay = (minutes: number) => ({ minutes, way: wayOf(choices, minutes) });
  // One rule for the quick choices and for a typed number: nothing from a membership's month while memberships are
  // off for the apps, and nothing by card for a customer who cannot start a card payment.
  // (And no minutes by card that cost less than a card can be charged: only at a price under $1.50 per 15 minutes.)
  const isOffered = ({ minutes, way }: ReturnType<typeof withWay>) => !(way === "membership" && membershipsOff) && !(way === "card" && stopped !== null) && canBeAsked(choices, minutes);
  const written = ({ minutes, way }: ReturnType<typeof withWay>) => ({ minutes, label: choiceSaid(said, choices, minutes), busy: way === "card" ? W.checkingCard : W.asking, shown: shownFor(choices, minutes) ?? null });
  const all = choicesThatFit(choices.fits).map(withWay);
  const offered = all.filter(isOffered);
  // Every whole number from the least to what fits. What is left of them is always one unbroken run (a membership
  // pays up to a number, the card pays above it), so the sentence for a number that is not there can name that run.
  const typed = Array.from({ length: choices.fits - MIN_EXTENSION_MINUTES + 1 }, (_, index) => withWay(MIN_EXTENSION_MINUTES + index)).filter(isOffered).map(written);
  const other = typed.length > 0 ? { label: W.other, fieldLabel: W.otherLabel, ask: W.ask, range: otherRangeSaid(said, typed[0].minutes, typed[typed.length - 1].minutes), choices: typed } : null;
  const member = choices.membershipCovers !== undefined;
  let small: string;
  if (stopped !== null && wayOf(choices, choices.fits) === "card") {
    // A number by card was left out because it would be refused: the server's sentence says so, and nothing else.
    // (The longest number that fits is by card whenever any is: a membership's month pays up to a number, the card above it.)
    small = stopped;
  } else if (member && membershipsOff) {
    // With memberships off for the apps, a member's call has nothing to show here unless the server offers a number
    // by card. (Every quick choice is also a number that can be typed: no typed number means no quick choice either.)
    if (other === null) return null;
    small = afterUpTo(said, choices.fits, said.terms.byCard);
  } else {
    small = smallSaid(said, choices);
  }
  return { title, choices: offered.map(written), small, other };
}
