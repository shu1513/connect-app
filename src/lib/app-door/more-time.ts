/**
 * More time during a call, as the phone app's call screen is told it
 * (plans/45-phone-apps/09b-during-the-call.md, decisions 4 and 6): from the one reading of where
 * the call stands (src/lib/call-page/live.ts), in the website's own sentences
 * (src/lib/extend/words.ts). Every sentence, every price and how each choice would be paid is
 * written here, on the server: the app shows them, and sends back what it showed.
 *
 * Plain logic with no database, so it can be tested on its own. The two things that must be
 * looked up (whether memberships are off for the apps, and whether this customer may start a new
 * card payment at all) are handed in by the address.
 */
import { canStillAccept, choicesThatFit, MAX_EXTENSION_MINUTES, MIN_EXTENSION_MINUTES } from "@/lib/extend/rules";
import { canBeAsked, MORE_TIME_WORDS, shownFor, wayOf, type MoreTimeChoices } from "@/lib/extend/words";
import type { AppMoreTime } from "./types";

/**
 * A refusal of a press, as the app is told it. With memberships off for the apps no sentence there
 * names a membership (decision 6): a refusal of the shared code that does ("your membership has no
 * saved card any more", "your membership time no longer covers this") is given in these words
 * instead. They say only what is certain in every such case: no time was added.
 */
export const NOT_ASKED_IN_APP = "That could not be asked. No time was added. Look at the choices again.";
export function refusalForApp(message: string, membershipsOff: boolean): string {
  return membershipsOff && /membership/i.test(message) ? NOT_ASKED_IN_APP : message;
}

type Standing = {
  endsAt: string;
  serverNow: string;
  /** The request that waits; not `ready` while its money is still being held. */
  extension: { id: string; minutes: number; priceCents: number; ready: boolean } | null;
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
 */
export function moreTimeFor(input: { role: "host" | "customer"; other: string; live: Standing; membershipsOff: boolean; stopped: string | null }): AppMoreTime | null {
  const { role, other, live } = input;
  const request = live.extension;

  if (role === "host") {
    // The host is only asked once the money is ready, and can accept only inside the time allowed (the server checks again).
    if (!request?.ready) return null;
    const inTime = canStillAccept({ now: new Date(live.serverNow), endsAt: new Date(live.endsAt) });
    return { words: null, ask: null, answer: { id: request.id, words: MORE_TIME_WORDS.asks(other, request.minutes, request.priceCents), accept: inTime ? MORE_TIME_WORDS.accept : null, decline: MORE_TIME_WORDS.decline } };
  }

  if (request) return { words: request.ready ? MORE_TIME_WORDS.waiting(request.minutes, other) : MORE_TIME_WORDS.checkingCard, ask: null, answer: null };
  // What became of the last request, unless it was accepted (then the call's end has moved, and the clock shows it).
  const words = live.lastExtension && live.lastExtension.status !== "accepted" ? MORE_TIME_WORDS.ended(live.lastExtension.status, other) : null;
  const ask = live.addTime ? askFor(live.addTime, input.membershipsOff, input.stopped) : null;
  return words || ask ? { words, ask, answer: null } : null;
}

/**
 * The customer's choices, each with its price and how it would be paid, and the line under them.
 *
 * `other` is for a number the customer types himself: every whole number that can be asked for, each written
 * exactly as a quick choice is. The app only looks the typed number up, so it needs no rule about a price.
 */
function askFor(choices: MoreTimeChoices, membershipsOff: boolean, stopped: string | null): NonNullable<AppMoreTime["ask"]> | null {
  const title = MORE_TIME_WORDS.title;
  if (choices.fits < MIN_EXTENSION_MINUTES) return { title, choices: [], small: MORE_TIME_WORDS.noRoom, other: null };
  const withWay = (minutes: number) => ({ minutes, way: wayOf(choices, minutes) });
  // One rule for the quick choices and for a typed number: nothing from a membership's month while memberships are
  // off for the apps, and nothing by card for a customer who cannot start a card payment.
  // (And no minutes by card that cost less than a card can be charged: only at a price under $1.50 per 15 minutes.)
  const isOffered = ({ minutes, way }: ReturnType<typeof withWay>) => !(way === "membership" && membershipsOff) && !(way === "card" && stopped !== null) && canBeAsked(choices, minutes);
  const written = ({ minutes, way }: ReturnType<typeof withWay>) => ({ minutes, label: MORE_TIME_WORDS.choice(choices, minutes), busy: way === "card" ? MORE_TIME_WORDS.checkingCard : MORE_TIME_WORDS.asking, shown: shownFor(choices, minutes) ?? null });
  const all = choicesThatFit(choices.fits).map(withWay);
  const offered = all.filter(isOffered);
  // Every whole number from the least to what fits. What is left of them is always one unbroken run (a membership
  // pays up to a number, the card pays above it), so the sentence for a number that is not there can name that run.
  const typed = Array.from({ length: choices.fits - MIN_EXTENSION_MINUTES + 1 }, (_, index) => withWay(MIN_EXTENSION_MINUTES + index)).filter(isOffered).map(written);
  const other = typed.length > 0 ? { label: MORE_TIME_WORDS.other, fieldLabel: MORE_TIME_WORDS.otherLabel, ask: MORE_TIME_WORDS.ask, range: MORE_TIME_WORDS.otherRange(typed[0].minutes, typed[typed.length - 1].minutes), choices: typed } : null;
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
    small = `${choices.fits < MAX_EXTENSION_MINUTES ? `${MORE_TIME_WORDS.upTo(choices.fits)} ` : ""}${MORE_TIME_WORDS.byCard}`;
  } else {
    small = MORE_TIME_WORDS.small(choices);
  }
  return { title, choices: offered.map(written), small, other };
}
