/**
 * What the reminder before a membership month ends SAYS, as facts and not as words, and the question asked when
 * its turn to be sent comes: is it still true? (plans/171-the-app-in-your-language/05-emails-and-notices.md, rule 4,
 * piece 5a.)
 *
 * Until this piece the question was answered by reading the email's English subject and body again. A reminder
 * written in German would never have held those sentences, and would have been dropped without a sound. So the
 * facts are now kept beside the email (the outbox's column `facts`, one short line of JSON): its kind, what the
 * next payment or the offer comes to, why the membership is paused (as a name), and whether it said that unused
 * time goes back. At sending, the facts of that moment are worked out by the same function and the two are
 * compared. No word of the subject or the body is read.
 *
 * The old way is kept for one case only: an email with no facts, which is one that was written before this change.
 * See `OLD_WORDS`.
 *
 * Plain rules, no database: ./membership-reminders.ts reads how things stand and asks here.
 */
import type { Membership, MembershipMonth } from "@/db/schema";
import { moneyText } from "@/lib/format";
import { monthTotalCents, timeWords } from "@/lib/membership/rules";

/** What the end of the month brings: a payment, an offer to answer, or a pause. */
export type ReminderKind = "renewal" | "offer" | "pause";

/**
 * Why a membership is paused when its month ends, as a name. The words a member reads for each are the reminder's
 * own (./membership-reminders.ts); nothing here is shown to anyone.
 */
export const PAUSE_REASONS = ["member_cancelled", "said_no_to_offer", "host_paused", "host_switched_off", "host_not_offering", "not_renewed"] as const;
export type PauseReason = (typeof PAUSE_REASONS)[number];

/** How things stand for a month that has started: what its end brings, and for a pause, why. */
export type Standing = { kind: "renewal" } | { kind: "offer" } | { kind: "pause"; reason: PauseReason };

/**
 * The facts of one reminder. `goesBack`: it says "time you have not used by then goes back to your card" (the
 * month of a host who was paused for missed calls, plans/99), and not "expires and is not paid back".
 */
export type ReminderFacts = { goesBack: boolean } & (
  | { kind: "renewal"; totalCents: number; minutes: number }
  | { kind: "offer"; offeredMinutes: number; offeredTotalCents: number; offerId: string }
  | { kind: "pause"; reason: PauseReason }
);

/**
 * The facts of a reminder for this membership and month as they stand: used when the reminder is written, and
 * again, in exactly the same way, when it is about to be sent.
 */
export function reminderFactsOf(
  standing: Standing,
  membership: Pick<Membership, "ownPricePer15Cents" | "ownMinutes" | "offeredMinutes" | "offerId">,
  month: Pick<MembershipMonth, "pricePer15Cents" | "includedMinutes" | "hostCallsPausedAt">,
): ReminderFacts {
  const goesBack = Boolean(month.hostCallsPausedAt);
  const ownPrice = membership.ownPricePer15Cents ?? month.pricePer15Cents;
  const ownMinutes = membership.ownMinutes ?? month.includedMinutes;
  if (standing.kind === "renewal") return { kind: "renewal", totalCents: monthTotalCents(ownPrice, ownMinutes), minutes: ownMinutes, goesBack };
  // An offer is named by its numbers and by its own id.
  if (standing.kind === "offer") {
    const offeredMinutes = membership.offeredMinutes ?? 0;
    return { kind: "offer", offeredMinutes, offeredTotalCents: monthTotalCents(ownPrice, offeredMinutes), offerId: membership.offerId ?? "", goesBack };
  }
  return { kind: "pause", reason: standing.reason, goesBack };
}

const wholeNumber = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

/**
 * The facts kept beside an email, read strictly. Null for an email that has none, and for a line that cannot be
 * read as facts: such an email is then asked the old way, by its words, which sends it only if it is an English
 * reminder that is still true.
 */
export function readReminderFacts(kept: string | null | undefined): ReminderFacts | null {
  if (!kept) return null;
  let read: unknown;
  try {
    read = JSON.parse(kept);
  } catch {
    return null;
  }
  if (read === null || typeof read !== "object" || Array.isArray(read)) return null;
  const facts = read as Record<string, unknown>;
  if (typeof facts.goesBack !== "boolean") return null;
  const { goesBack } = facts;
  if (facts.kind === "renewal") return wholeNumber(facts.totalCents) && wholeNumber(facts.minutes) ? { kind: "renewal", totalCents: facts.totalCents, minutes: facts.minutes, goesBack } : null;
  if (facts.kind === "offer") {
    return wholeNumber(facts.offeredMinutes) && wholeNumber(facts.offeredTotalCents) && typeof facts.offerId === "string"
      ? { kind: "offer", offeredMinutes: facts.offeredMinutes, offeredTotalCents: facts.offeredTotalCents, offerId: facts.offerId, goesBack }
      : null;
  }
  if (facts.kind === "pause") {
    const reason = PAUSE_REASONS.find((one) => one === facts.reason);
    return reason ? { kind: "pause", reason, goesBack } : null;
  }
  return null;
}

/** Whether two reminders of the same kind say the same about the payment, the offer or the pause. (`goesBack` is asked on its own.) */
function sameThing(written: ReminderFacts, now: ReminderFacts): boolean {
  if (written.kind === "renewal") return now.kind === "renewal" && written.totalCents === now.totalCents && written.minutes === now.minutes;
  if (written.kind === "offer") return now.kind === "offer" && written.offeredMinutes === now.offeredMinutes && written.offeredTotalCents === now.offeredTotalCents && written.offerId === now.offerId;
  return now.kind === "pause" && written.reason === now.reason;
}

/**
 * The English a reminder was written in before its facts were kept beside it. Only for an email with no facts: one
 * that was already in the outbox at the moment this change went live. Such an email is asked exactly as before, by
 * these words, so that nothing queued at that moment is dropped or wrongly sent. (A reminder is written at most
 * three days before its month ends and is not sent after that, so this path has work for about three days.)
 *
 * NEVER change a letter here, also when the reminder's own sentences move or change: these are not what a
 * reminder says today, they are what an old one said.
 */
export const OLD_WORDS = {
  // Each kind's subject ended in fixed words: by them a queued reminder's kind was read back, whatever the host was called by then.
  subjectEnd: {
    renewal: " renews soon",
    offer: ": an offer to answer before your month ends",
    pause: " will be paused when your month ends",
  } satisfies Record<ReminderKind, string>,
  unusedExpires: "Time you have not used by then expires and is not paid back.",
  unusedGoesBack: "Time you have not used by then goes back to your card.",
  pausedBecause: {
    member_cancelled: "you cancelled it",
    said_no_to_offer: 'you said "No thanks" to the smaller time that was offered',
    host_paused: "the host paused it after this month",
    host_switched_off: "the host switched the membership off during this month",
    host_not_offering: "the host is not offering a membership at the moment",
    not_renewed: "memberships are not being renewed at the moment",
  } satisfies Record<PauseReason, string>,
} as const;

/**
 * The sentence (for an offer: the sentence and the end of its link) an old English reminder held about these facts:
 * the next payment with its amount and time, the offer with its numbers and its own id, or the pause with its reason.
 */
export function oldSentencesOf(facts: ReminderFacts): string[] {
  if (facts.kind === "renewal") return [`Your next payment: ${moneyText(facts.totalCents)} for ${timeWords(facts.minutes)}`];
  if (facts.kind === "offer") return [`go on with ${timeWords(facts.offeredMinutes)} a month for ${moneyText(facts.offeredTotalCents)}`, `?offer=${facts.offerId}`];
  return [`Your membership is paused then, because ${OLD_WORDS.pausedBecause[facts.reason]}.`];
}

/**
 * How things stand when a reminder is about to be sent: the month is gone; it is no longer the membership's
 * running month (paused, ended or a later month); the host is not taking calls right now; or the facts a reminder
 * written at this moment would have.
 */
export type ReminderNow = "gone" | "not current" | "host not taking calls" | ReminderFacts;

/**
 * Is this reminder still true? Why not, or null. The texts are what the helper writes into its log, and are the
 * same on both paths.
 *
 * A reminder written for a renewal is dropped if the renewal was stopped, or the membership paused or ended, in
 * the meantime; the same goes for the other two kinds when things changed (the member was told about the change by
 * its own email), and when what it says about the payment or the offer is no longer so (a lowered price, another
 * offer, another reason for the pause).
 */
export function reminderProblem(email: { subject: string; body: string; facts: string | null | undefined }, now: ReminderNow): string | null {
  if (now === "gone") return "the month is gone";
  if (now === "not current") return "the membership is paused, ended or in a later month";
  if (now === "host not taking calls") return "the host is not taking calls, so no new month is charged";
  const written = readReminderFacts(email.facts);
  const said = {
    goesBack: written ? written.goesBack : email.body.includes(OLD_WORDS.unusedGoesBack),
    // The old way: the subject's end names the kind, and the body holds the sentence about today's facts.
    kind: written ? written.kind === now.kind : email.subject.endsWith(OLD_WORDS.subjectEnd[now.kind]),
    thing: () => (written ? sameThing(written, now) : oldSentencesOf(now).every((sentence) => email.body.includes(sentence))),
  };
  if (now.goesBack && !said.goesBack) return "the host was paused for missed calls after this reminder was written, so its unused time is paid back";
  if (!said.kind) return "the membership changed after this reminder was written";
  return said.thing() ? null : "what this reminder says about the payment is no longer so";
}
