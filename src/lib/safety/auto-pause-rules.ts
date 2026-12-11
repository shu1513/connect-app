/**
 * When the app pauses an account by itself (plans/52-automatic-pause.md): the numbers, the plain
 * logic and the sentences. No database. Every number is here and nowhere else.
 *
 * A pause stops an account's calls and pauses its memberships and monthly contributions, so the lines are
 * high on purpose: they are meant to be reached by an account many different, real customers
 * complain about, and not by one angry person or by two who work together.
 */
import type { ShownAverage } from "@/lib/ratings/rules";
import { APP_NAME } from "@/lib/home/app-name";

export const AUTO_PAUSE = {
  /** Reports: this many different people, whose reports count, within `withinDays`. */
  reporters: 5,
  withinDays: 90,
  /** ... and those people are at least one in this many of all the different people the account had a really paid call with in that time. */
  oneIn: 10,
  /**
   * Ratings: an average of this or lower, from at least `minRaters` different people who each rated a call that was
   * really paid for. Ratings count in whole groups (the first 5 people, then 3 at a time), so an average is from
   * 5, 8, 11, 14, ... people: 11 is the first such number above 10.
   */
  lowAverage: 2.0,
  minRaters: 11,
  /** Ratings: at this average or lower the person is warned by email, once. */
  warnAverage: 2.5,
  /** Ratings: an account is paused for its ratings no sooner than this many days after that warning. */
  warnDays: 14,
  /**
   * "Someone else took my call" (plans/62-stand-in-hosts.md, part 1, decision 8): this many different customers with
   * such a report about a host, each from a call with a price, pause her at once. The founder's rule, and low on
   * purpose: here the customer did not get the person he paid for. The count itself is in stand-in.ts.
   */
  standInReporters: 2,
} as const;

/**
 * Whether reports pause an account. `reporters`: the different people whose reports count.
 * `people`: all the different people the account had a really paid call with in the same time
 * (every counted reporter is one of them).
 */
export function reportsPause(input: { reporters: number; people: number }): boolean {
  return input.reporters >= AUTO_PAUSE.reporters && input.reporters * AUTO_PAUSE.oneIn >= input.people;
}

/** Whether an average, counted for the pause (paid calls only), is at the line for a pause. */
export function ratingsPause(shown: ShownAverage | null): boolean {
  return shown !== null && shown.count >= AUTO_PAUSE.minRaters && shown.average <= AUTO_PAUSE.lowAverage;
}

/** Whether an average is low enough for the one warning (and not yet at the line for a pause). */
export function ratingsWarn(shown: ShownAverage | null): boolean {
  return shown !== null && shown.average <= AUTO_PAUSE.warnAverage && !ratingsPause(shown);
}

/** Whether the warning is old enough for a pause to follow it: nobody is paused for ratings without having been told, and given time. */
export function warnedLongEnough(warnedAt: Date | null, now: Date): boolean {
  return warnedAt !== null && now.getTime() - warnedAt.getTime() >= AUTO_PAUSE.warnDays * 24 * 3_600_000;
}

const roleWords = (as: "host" | "customer") => (as === "host" ? "as a host" : "as a customer");
const BEING_ENDED = "Their waiting requests are being ended and their calls that have not started cancelled, at no charge; if one could not be ended, a second email says so. Their memberships are paused, and so are the monthly contributions that had begun: each member can resume once the pause is lifted, and those contributions carry on by themselves then. (A contribution still at its first card step, and a single payment that was not taken yet, have ended.)";

/**
 * The sentences. `reason` is what the paused page shows the person and what the founder's list
 * shows; `because` goes on after "Your account has been paused" in the person's email.
 *
 * What the person reads names the rule and never a number of their own: not how many people
 * reported them, and not their average or how many people it is from. An average counted for
 * the pause (paid calls only, since the last fresh start) is not the one their pages show, and
 * the two side by side could give one person's stars away. (Being at or under a line still says
 * something: with very few ratings, and paid and free calls mixed, a person could work out more
 * than the pages alone show. Nothing here promises otherwise.) The founder is given the numbers.
 */
export const AUTO_PAUSE_WORDS = {
  reports: {
    reason: "Paused automatically: several different people who had paid calls with this account reported it within a short time.",
    because: `automatically, because several different people who had paid calls with you reported you to us within a short time. The app made this pause by itself, without a person at ${APP_NAME} deciding it; a person will look at it if you write to us.`,
    founderSubject: "An account was paused automatically: reports",
    founderText: (person: { name: string; email: string }, facts: { reporters: number; people: number }, listUrl: string) =>
      `The app has paused the account of ${person.name} (${person.email}) by itself: ${facts.reporters} different people who had paid calls with them reported them in the last ${AUTO_PAUSE.withinDays} days, out of ${facts.people} people they had paid calls with in that time. ${BEING_ENDED}\n\nThere is nothing to decide unless they write in. If the pause is wrong, lift it here, and the reports made so far will not pause the account again:\n\n${listUrl}`,
    founderAlready: (person: { name: string; email: string }, listUrl: string) =>
      `The reports about ${person.name} (${person.email}) reached the line for an automatic pause, but the account was paused already, for another reason. Nothing was changed. Please keep it in mind before lifting that pause:\n\n${listUrl}`,
  },
  ratings: {
    reason: (as: "host" | "customer") =>
      `Paused automatically: an average rating ${roleWords(as)} of ${AUTO_PAUSE.lowAverage.toFixed(1)} or lower from ${AUTO_PAUSE.minRaters} or more people, counting paid calls only.`,
    because: (as: "host" | "customer") =>
      `automatically, because your average rating ${roleWords(as)}, counting paid calls only, is ${AUTO_PAUSE.lowAverage.toFixed(1)} or lower from ${AUTO_PAUSE.minRaters} or more people. We wrote to you about your ratings before. The app made this pause by itself, without a person at ${APP_NAME} deciding it; a person will look at it if you write to us.`,
    founderSubject: "An account was paused automatically: ratings",
    founderText: (person: { name: string; email: string }, as: "host" | "customer", shown: ShownAverage, listUrl: string) =>
      `The app has paused the account of ${person.name} (${person.email}) by itself: their average rating ${roleWords(as)}, counting paid calls only, is ${shown.average.toFixed(1)} from ${shown.count} people. They were warned by email at least ${AUTO_PAUSE.warnDays} days ago. ${BEING_ENDED}\n\nThere is nothing to decide unless they write in. If the pause is wrong, lift it here, and the ratings counted so far will not pause the account again:\n\n${listUrl}`,
    founderAlready: (person: { name: string; email: string }, listUrl: string) =>
      `The ratings of ${person.name} (${person.email}) reached the line for an automatic pause, but the account was paused already, for another reason. Nothing was changed. Please keep it in mind before lifting that pause:\n\n${listUrl}`,
    warnSubject: `Your ratings on ${APP_NAME} are low`,
    warnText: (name: string, as: "host" | "customer", support: string) =>
      `Hi ${name},\n\nYour average rating ${roleWords(as)} on ${APP_NAME}, counting paid calls only, is ${AUTO_PAUSE.warnAverage.toFixed(1)} or lower.\n\nWe are telling you because an account whose average is ${AUTO_PAUSE.lowAverage.toFixed(1)} or lower from ${AUTO_PAUSE.minRaters} or more people is paused automatically, no sooner than ${AUTO_PAUSE.warnDays} days from now. A paused account cannot book, host or join calls, and its memberships and running monthly contributions are paused.\n\nA rating starts to count a week after the call, and each person counts once. Your account page shows your average from the most recent people who rated you, after paid and free calls alike, so it can be a different number. If you have a question, write to ${support}.`,
  },
  /** The pause at the second report "Someone else took my call". The host is told in general words: never who, never how many. */
  standIn: {
    reason: "Paused automatically: customers told us that someone other than this host took their calls.",
    because: `automatically, because customers told us that someone other than you took their calls. The app made this pause by itself, without a person at ${APP_NAME} deciding it; a person will look at it if you write to us.`,
    founderSubject: "An account was paused automatically: someone else took the calls",
    founderText: (person: { name: string; email: string }, listUrl: string) =>
      `The app has paused the account of ${person.name} (${person.email}) by itself: ${AUTO_PAUSE.standInReporters} or more different customers reported that someone else took their paid call with this host. ${BEING_ENDED}\n\nThe reports are on the same page, each with its own decision about the call's money. If the pause is wrong, lift it there, and the reports made so far will not pause the account again:\n\n${listUrl}`,
    founderAlready: (person: { name: string; email: string }, listUrl: string) =>
      `${AUTO_PAUSE.standInReporters} or more different customers reported that someone else took their paid call with ${person.name} (${person.email}). The account was paused already, for another reason, so nothing was changed. Please keep it in mind before lifting that pause:\n\n${listUrl}`,
  },
} as const;
