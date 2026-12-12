/**
 * The sentences of asking for more time during a call (plans/09-more-time.md): the customer's
 * choices and how each is paid, where a request stands, and the host's question. One set for the
 * website's call screen (src/app/calls/[id]/call-room.tsx) and for the phone app, which is sent
 * them (plans/45-phone-apps/09b-during-the-call.md). Plain words, nothing of the server in them:
 * the one reckoning is the price of the extra minutes, by the one rule for it (rules.ts).
 */
import { extensionPriceCents, MAX_EXTENSION_MINUTES, MIN_EXTENSION_MINUTES, tooSmallForCard } from "./rules";
import { moneyText } from "@/lib/format";

const dollars = moneyText;

/** What the customer may add right now, as the server says it: how many minutes fit, the call's price, and for a member's call how many minutes the membership covers. */
export type MoreTimeChoices = { fits: number; pricePer15Cents: number; membershipCovers?: number };

/** What a screen showed for a request on a member's call, sent along so the server never charges a way or a price that was not shown. */
export type Shown = { paidFrom: "membership" } | { paidFrom: "card"; priceCents: number };

/** How a request of these minutes would be paid: nothing to pay (a free call), from the membership's month, or by card. */
export function wayOf(choices: MoreTimeChoices, minutes: number): "free" | "membership" | "card" {
  if (choices.pricePer15Cents <= 0) return "free";
  // A call booked with a membership: a request the membership covers is paid from it; a longer one by card, all of it.
  return choices.membershipCovers !== undefined && minutes <= choices.membershipCovers ? "membership" : "card";
}

/** Whether these minutes can be asked for at all: not when they would be paid by card and cost less than a card can be charged. */
export function canBeAsked(choices: MoreTimeChoices, minutes: number): boolean {
  return !(wayOf(choices, minutes) === "card" && tooSmallForCard(choices.pricePer15Cents, minutes));
}

/** What goes back to the server with the press, for a call booked with a membership; nothing for any other call. */
export function shownFor(choices: MoreTimeChoices, minutes: number): Shown | undefined {
  if (choices.membershipCovers === undefined) return undefined;
  return minutes <= choices.membershipCovers ? { paidFrom: "membership" } : { paidFrom: "card", priceCents: extensionPriceCents(choices.pricePer15Cents, minutes) };
}

/** The price of these minutes, or how they are paid: "$6.67", "$6.67 by card", "from your membership". Empty for a free call. */
export function priceWords(choices: MoreTimeChoices, minutes: number): string {
  const way = wayOf(choices, minutes);
  if (way === "free") return "";
  if (way === "membership") return "from your membership";
  return `${dollars(extensionPriceCents(choices.pricePer15Cents, minutes))}${choices.membershipCovers !== undefined ? " by card" : ""}`;
}

export const MORE_TIME_WORDS = {
  title: "Add time:",
  other: "Other",
  otherLabel: "Minutes to add",
  ask: "Ask",
  /**
   * For the phone app, which is sent every number it may ask for: said when the number typed under "Other" is not
   * one of them. Those numbers are always one unbroken run, and the sentence names only the run, never how it is paid.
   */
  otherRange: (from: number, to: number) => (from === to ? `The only number of minutes you can enter is ${from}.` : `Enter a whole number of minutes from ${from} to ${to}.`),
  /** On a button: "+5 min", "+5 min $6.67", "+5 min · from your membership", "+5 min · $6.67 by card". */
  choice: (choices: MoreTimeChoices, minutes: number) => {
    const price = priceWords(choices, minutes);
    return `+${minutes} min${price ? ` ${choices.membershipCovers !== undefined ? "· " : ""}${price}` : ""}`;
  },
  /** The server's answer to a request the screens do not offer (see `canBeAsked`). */
  tooSmall: "So few minutes cost less than a card can be charged. Ask for more minutes.",
  noRoom: "Time cannot be added to this call: one of you has something else right after it.",
  upTo: (fits: number) => `You can add up to ${fits} more minutes.`,
  byCard: "The price is held on your card when you ask, and let go if the host says no.",
  free: "The host is asked right away.",
  memberCovers: (minutes: number) =>
    `Up to ${minutes} more minutes are taken from your membership time, and are back if the host says no. A longer request is paid by card, all of it: the price is held on your membership's card when you ask, and let go if the host says no.`,
  memberByCard: "Your membership time does not cover more time on this call, so it is paid by card: the price is held on your membership's card when you ask, and let go if the host says no.",
  /** Under the choices: how much fits (when it is less than the most one request may ask for), and how it is paid. */
  small: (choices: MoreTimeChoices) => {
    const how =
      choices.membershipCovers !== undefined
        ? choices.membershipCovers >= MIN_EXTENSION_MINUTES
          ? MORE_TIME_WORDS.memberCovers(choices.membershipCovers)
          : MORE_TIME_WORDS.memberByCard
        : choices.pricePer15Cents > 0
          ? MORE_TIME_WORDS.byCard
          : MORE_TIME_WORDS.free;
    return `${choices.fits < MAX_EXTENSION_MINUTES ? `${MORE_TIME_WORDS.upTo(choices.fits)} ` : ""}${how}`;
  },
  checkingCard: "Checking your card…",
  asking: "Asking…",
  minutes: (minutes: number) => `${minutes} more minute${minutes === 1 ? "" : "s"}`,
  waiting: (minutes: number, host: string) => `Asked for ${MORE_TIME_WORDS.minutes(minutes)}. Waiting for ${host}.`,
  /** What became of a request that was not accepted, by the state it ended in. */
  ended: (status: string, host: string) =>
    status === "declined" ? `${host} cannot add time now. The call ends as booked.` : status === "ran_out" ? `${host} did not answer in time. The call ends as booked.` : "The time could not be added. The call ends as booked.",
  /** The host's question: "Sam asks for 10 more minutes ($13.33 more)." */
  asks: (customer: string, minutes: number, priceCents: number) => `${customer} asks for ${MORE_TIME_WORDS.minutes(minutes)}${priceCents > 0 ? ` (${dollars(priceCents)} more)` : ""}.`,
  accept: "Accept",
  decline: "Decline",
  added: (minutes: number) => `${minutes} minutes added.`,
  couldNot: "Time could not be added.",
  notReachedAsking: "Could not reach the server. Nothing was added.",
  didNotWork: "That did not work.",
  notReachedAnswering: "Could not reach the server. Nothing was changed.",
} as const;
