/**
 * The reminder before a membership month ends (the rulebook's "The reminder"): one email to the
 * member, three days before, saying how much time is left, the moment it expires, and what comes
 * then: the next payment, an offer of less time to answer, or a pause.
 *
 * It is the notice of a payment, so it is sent whatever the person chose for reminder emails, and
 * it carries no unsubscribe footer (that would promise something this email cannot keep). It is
 * written once per month, only inside the three days, and ends with the month: it can never
 * arrive after the payment it announces. When its turn to be sent comes, the membership is looked
 * at once more (`membershipReminderProblem`), and a reminder that is no longer true is dropped: by
 * the facts kept beside the email, never by its words (./membership-reminder-facts.ts).
 *
 * It is written in the member's language (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5d):
 * its sentences are in src/lib/membership/email-sentences.ts (the area "membership-email-terms"), picked and filled
 * in src/lib/membership/email-words.ts from the very facts that are kept beside it. The facts do not depend on
 * the language.
 */
import { and, eq, gt, inArray, lte } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Membership, MembershipMonth } from "@/db/schema";
import { queueEmail } from "@/lib/email";
import { membershipEmailsIn } from "@/lib/membership/email-said";
import { agreedMoney } from "@/lib/membership/locks";
import { minutesCovered } from "@/lib/membership/rules";
import { receiverLanguages } from "@/lib/receiver-language";
import { membershipsOnFor } from "@/lib/safety/switches";
import { reminderFactsOf, reminderProblem, type ReminderNow, type Standing } from "./membership-reminder-facts";

export const REMINDER_BEFORE_MS = 3 * 24 * 3_600_000;

const keyFor = (monthId: string) => `month-reminder:${monthId}`;

function appUrl(): string {
  return (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

/**
 * How things stand for a month that has started, as of now. "A renewal is coming" needs all of:
 * no stop from either side, the host's membership switched on, and the founder's switch covering
 * that host. Otherwise nothing is promised.
 */
async function standing(membership: Membership): Promise<Standing> {
  if (membership.memberStoppedAt) return { kind: "pause", reason: "member_cancelled" };
  if (membership.hostStoppedAt) return { kind: "pause", reason: membership.pausedReason === "offer" ? "said_no_to_offer" : "host_paused" };
  if (membership.offerStoppedAt) return { kind: "pause", reason: "host_switched_off" };
  // Before the offer of less time: accepting it brings no renewal while the host's membership or the founder's switch is off.
  const [offer] = await db.select({ on: schema.membershipOffers.on, currency: schema.membershipOffers.currency }).from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, membership.hostId));
  if (!offer?.on) return { kind: "pause", reason: "host_not_offering" };
  if (!(await membershipsOnFor(membership.hostId))) return { kind: "pause", reason: "not_renewed" };
  // No next payment is announced in another money than the member agreed to (plans/182-a-hosts-own-currency.md,
  // part 11): the month's end pauses such a member as when the host no longer offers the membership (close.ts,
  // `whyNoRenewal`), and the reminder says the same.
  const agreed = await agreedMoney(db, membership);
  if (agreed !== null && agreed !== offer.currency) return { kind: "pause", reason: "host_not_offering" };
  if (membership.offerId && membership.offeredMinutes) return { kind: "offer" };
  return { kind: "renewal" };
}

/** The host's name as her customers know her; null for a host with no page, whom the email then calls "your host" in its own language. */
async function hostNameOf(hostId: string): Promise<string | null> {
  const [profile] = await db.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  return profile?.displayName ?? null;
}

/** Whether this host is paused as a host right now (plans/99): then no new month is charged, and there is nothing to remind of. */
async function hostCallsPausedNow(hostId: string): Promise<boolean> {
  const [profile] = await db.select({ callsPausedAt: schema.hostProfiles.callsPausedAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  return Boolean(profile?.callsPausedAt);
}

/** Writes the reminder for every month that ends within three days and has none yet. Returns how many were written. `only` keeps a check script to its own months on a database it shares. */
export async function writeMembershipReminders(now: Date, only?: { monthIds: string[] }): Promise<number> {
  if (only && only.monthIds.length === 0) return 0;
  const due = await db
    .select({ membership: schema.memberships, month: schema.membershipMonths })
    .from(schema.membershipMonths)
    .innerJoin(schema.memberships, eq(schema.memberships.currentMonthId, schema.membershipMonths.id))
    .where(and(eq(schema.memberships.status, "active"), inArray(schema.membershipMonths.status, ["running", "held"]), gt(schema.membershipMonths.endsAt, now), lte(schema.membershipMonths.endsAt, new Date(now.getTime() + REMINDER_BEFORE_MS)), only ? inArray(schema.membershipMonths.id, only.monthIds) : undefined));
  if (due.length === 0) return 0;
  // Most passes find every reminder already written: one read says which.
  const have = new Set((await db.select({ key: schema.emailOutbox.dedupeKey }).from(schema.emailOutbox).where(inArray(schema.emailOutbox.dedupeKey, due.map(({ month }) => keyFor(month.id))))).map((row) => row.key));
  // Each member's language is asked here, before the step that writes their email is opened.
  const languages = receiverLanguages();
  let written = 0;
  for (const { membership, month } of due) {
    if (have.has(keyFor(month.id)) || !month.endsAt) continue;
    // A month in which the host was paused for missed calls (plans/99-host-misses-calls.md). While she is still
    // paused no new month is charged, so there is nothing to remind of. Once she takes calls again the month renews
    // like any other, and its member, who got no email about her pause (plans/155, rule 6a), is reminded as the
    // Payment Terms promise, with the sentence that is true for such a month: what is not used is paid back.
    if (month.hostCallsPausedAt && (await hostCallsPausedNow(membership.hostId))) continue;
    const [member] = await db.select({ name: schema.user.name, email: schema.user.email, timeZone: schema.user.timeZone, language: schema.user.language, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, membership.customerId));
    if (!member || member.closedAt) continue;
    const hostName = await hostNameOf(membership.hostId);
    const stands = await standing(membership);
    // The one thing a reminder is about: the next payment with its amount and time, the offer with its own link
    // and numbers, or the pause with its reason. Worked out once, as facts; the email's sentences are filled from
    // them, and they are kept beside the email and asked again when it is about to be sent: if they would differ
    // by then (the host lowered the price, another offer replaced this one, the reason changed), it is dropped.
    const facts = reminderFactsOf(stands, membership, month);
    const endsAt = month.endsAt;
    const said = membershipEmailsIn(await languages.of(member)).reminder(member, {
      host: hostName,
      facts,
      // (What the next month or the offer would cost is at the member's own price: in the money of their month, plans/182, part 7.)
      currency: month.currency,
      endsAt,
      minutesLeft: minutesCovered(month.status === "held" ? month.totalCents : month.freeCents, month.pricePer15Cents),
      // (What is not used expires, but for time that came back because she cancelled a call: said only where there is such time.)
      exception: month.hostCausedCents > 0,
      page: `${appUrl()}/memberships/${membership.id}`,
    });
    await db.transaction((tx) =>
      queueEmail(tx, {
        to: member.email,
        key: keyFor(month.id),
        ...said,
        // It announces what happens when the month ends: after that moment it would be wrong.
        expiresAt: endsAt,
        // What it says, as facts: asked again when its turn to be sent comes, whatever language it is written in.
        facts,
      }),
    );
    written++;
  }
  return written;
}

/**
 * Asked when a reminder is about to be sent: is it still true? Returns why not, or null. A
 * reminder written for a renewal is dropped if the renewal was stopped, or the membership paused
 * or ended, in the meantime; the same goes for the other two kinds when things changed (the member
 * was told about the change by its own email), and when what it says about the payment or the
 * offer is no longer so (a lowered price, another offer). It does not look at the person's choice
 * about reminder emails.
 *
 * `email`: the outbox's row. Its `facts` are compared with the facts of this moment, and no word of
 * its subject or body is read; only an email from before the facts were kept (it has none) is still
 * asked by its English words (`reminderProblem`, ./membership-reminder-facts.ts).
 */
export async function membershipReminderProblem(monthId: string, email: { subject: string; body: string; facts: string | null }): Promise<string | null> {
  return reminderProblem(email, await reminderNow(monthId));
}

/** How things stand for this month right now, as the question above needs it. */
async function reminderNow(monthId: string): Promise<ReminderNow> {
  const [row] = await db
    .select({ membership: schema.memberships, month: schema.membershipMonths })
    .from(schema.membershipMonths)
    .innerJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
    .where(eq(schema.membershipMonths.id, monthId));
  if (!row) return "gone";
  const { membership } = row;
  if (membership.status !== "active" || membership.currentMonthId !== monthId) return "not current";
  if (row.month.hostCallsPausedAt && (await hostCallsPausedNow(membership.hostId))) return "host not taking calls";
  return reminderFactsOf(await standing(membership), membership, row.month);
}
