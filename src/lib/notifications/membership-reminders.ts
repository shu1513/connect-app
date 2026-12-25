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
 */
import { and, eq, gt, inArray, lte } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Membership, MembershipMonth } from "@/db/schema";
import { whenFor } from "@/lib/booking/emails";
import { queueEmail } from "@/lib/email";
import { minutesCovered, monthTotalCents, timeWords } from "@/lib/membership/rules";
import { membershipsOnFor } from "@/lib/safety/switches";
import { moneyText } from "@/lib/format";
import { reminderFactsOf, reminderProblem, type PauseReason, type ReminderKind, type ReminderNow, type Standing } from "./membership-reminder-facts";

export const REMINDER_BEFORE_MS = 3 * 24 * 3_600_000;

const money = moneyText;
const keyFor = (monthId: string) => `month-reminder:${monthId}`;

function appUrl(): string {
  return (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

/** What the end of the month brings: a payment, an offer to answer, or a pause. */
type Kind = ReminderKind;

// (No countdown in the subject: a reminder written late, after the helper was down, would then give the wrong one. The text names the exact moment.)
const SUBJECT_END: Record<Kind, string> = {
  renewal: " renews soon",
  offer: ": an offer to answer before your month ends",
  pause: " will be paused when your month ends",
};
const subjectFor = (kind: Kind, hostName: string) => `Your membership with ${hostName}${SUBJECT_END[kind]}`;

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
  const [offer] = await db.select({ on: schema.membershipOffers.on }).from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, membership.hostId));
  if (!offer?.on) return { kind: "pause", reason: "host_not_offering" };
  if (!(await membershipsOnFor(membership.hostId))) return { kind: "pause", reason: "not_renewed" };
  if (membership.offerId && membership.offeredMinutes) return { kind: "offer" };
  return { kind: "renewal" };
}

/** Why the membership is paused when the month ends, as the reminder says it after "because". (What is kept and compared is the reason's name, never these words.) */
const PAUSED_BECAUSE: Record<PauseReason, string> = {
  member_cancelled: "you cancelled it",
  said_no_to_offer: "you said \"No thanks\" to the smaller time that was offered",
  host_paused: "the host paused it after this month",
  host_switched_off: "the host switched the membership off during this month",
  host_not_offering: "the host is not offering a membership at the moment",
  not_renewed: "memberships are not being renewed at the moment",
};

async function hostNameOf(hostId: string): Promise<string> {
  const [profile] = await db.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  return profile?.displayName ?? "your host";
}

/**
 * The one sentence a reminder is about: the next payment with its amount and time, the offer with
 * its own link and numbers, or the pause with its reason. It is written into the email. The same
 * facts are kept beside the email as numbers and names (`reminderFactsOf`), and those are asked
 * again when the email is about to be sent: if they would differ by then (the host lowered the
 * price, another offer replaced this one, the reason changed), the reminder is dropped.
 */
function factsOf(kind: Kind, why: string, membership: Membership, month: MembershipMonth): string[] {
  const ownPrice = membership.ownPricePer15Cents ?? month.pricePer15Cents;
  const ownMinutes = membership.ownMinutes ?? month.includedMinutes;
  if (kind === "renewal") return [`Your next payment: ${money(monthTotalCents(ownPrice, ownMinutes))} for ${timeWords(ownMinutes)}`];
  // An offer is named by its numbers and by the link that carries its own id.
  if (kind === "offer") return [`go on with ${timeWords(membership.offeredMinutes ?? 0)} a month for ${money(monthTotalCents(ownPrice, membership.offeredMinutes ?? 0))}`, `?offer=${membership.offerId}`];
  return [`Your membership is paused then, because ${why}.`];
}

/** What a reminder says about unused time: gone at the month's end, or, for a month in which the host was paused (plans/99), paid back. */
const UNUSED_EXPIRES = "Time you have not used by then expires and is not paid back.";
const UNUSED_GOES_BACK = "Time you have not used by then goes back to your card.";

/** Whether this host is paused as a host right now (plans/99): then no new month is charged, and there is nothing to remind of. */
async function hostCallsPausedNow(hostId: string): Promise<boolean> {
  const [profile] = await db.select({ callsPausedAt: schema.hostProfiles.callsPausedAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  return Boolean(profile?.callsPausedAt);
}

function textFor(input: { standing: Standing; membership: Membership; month: MembershipMonth; member: { name: string; timeZone: string | null }; hostName: string }): string {
  const { membership, month, member, hostName } = input;
  const { kind } = input.standing;
  const ends = whenFor(member, month.endsAt!);
  const left = timeWords(minutesCovered(month.status === "held" ? month.totalCents : month.freeCents, month.pricePer15Cents));
  const [fact] = factsOf(kind, input.standing.kind === "pause" ? PAUSED_BECAUSE[input.standing.reason] : "", membership, month);
  const page = `${appUrl()}/memberships/${membership.id}`;
  // (The time left is said as of the moment of writing: a booking made before this is read uses some of it.)
  const lines = [
    `Hi ${member.name},`,
    "",
    `Your month with ${hostName} ends on ${ends}. As this is written you have ${left} left. ` +
      (month.hostCallsPausedAt
        ? UNUSED_GOES_BACK
        : UNUSED_EXPIRES + (month.hostCausedCents > 0 ? ` (The one exception: time that came back to you because ${hostName} cancelled a call is paid back to your card if you do not use it.)` : "")),
    "",
  ];
  if (kind === "renewal") {
    lines.push(`${fact}, on ${ends}. It is first only held on your card.`, "", `To cancel before then, use "Cancel membership" here: ${page}`);
  } else if (kind === "offer") {
    lines.push(`${hostName} has offered you less time. Accept by ${ends} to ${fact}. Otherwise your membership is paused then, and nothing is charged.`, "", `Answer here: ${page}?offer=${membership.offerId}`);
  } else {
    lines.push(`${fact} No payment is taken. A paused membership costs nothing, and you can resume it when there is room.`, "", `Your membership: ${page}`);
  }
  return [...lines, ""].join("\n");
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
  let written = 0;
  for (const { membership, month } of due) {
    if (have.has(keyFor(month.id)) || !month.endsAt) continue;
    // A month in which the host was paused for missed calls (plans/99-host-misses-calls.md). While she is still
    // paused no new month is charged, so there is nothing to remind of. Once she takes calls again the month renews
    // like any other, and its member, who got no email about her pause (plans/155, rule 6a), is reminded as the
    // Payment Terms promise, with the sentence that is true for such a month: what is not used is paid back.
    if (month.hostCallsPausedAt && (await hostCallsPausedNow(membership.hostId))) continue;
    const [member] = await db.select({ name: schema.user.name, email: schema.user.email, timeZone: schema.user.timeZone, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, membership.customerId));
    if (!member || member.closedAt) continue;
    const hostName = await hostNameOf(membership.hostId);
    const stands = await standing(membership);
    await db.transaction((tx) =>
      queueEmail(tx, {
        to: member.email,
        key: keyFor(month.id),
        subject: subjectFor(stands.kind, hostName),
        text: textFor({ standing: stands, membership, month, member, hostName }),
        // It announces what happens when the month ends: after that moment it would be wrong.
        expiresAt: month.endsAt!,
        // What it says, as facts: asked again when its turn to be sent comes, whatever language it is written in.
        facts: reminderFactsOf(stands, membership, month),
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
