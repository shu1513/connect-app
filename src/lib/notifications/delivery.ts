/**
 * Sending what is in the outbox, through Amazon's email service when its
 * settings are there (amazon-send.ts; plans/110-email-through-amazon.md).
 *
 * The rules: a row is claimed before the network is touched, so two helpers
 * never send the same email; the row's own ID goes along as a label, and
 * Amazon's report about the email marks the row as sent (provider-events.ts),
 * so a try whose answer was lost is not repeated once that report is in; a
 * try whose outcome is still unknown after a day is never repeated blindly; a
 * helper that died mid-send leaves a lease that runs out, after which the row
 * is picked up again; bounced addresses are not written to again, and complaining ones get
 * nothing but the login links they ask for themselves; requests are paced, and
 * "slow down" from the service is waited out rather than counted as a try; and
 * nothing is sent after it has expired, or once the person or the call it is
 * about no longer wants it.
 */
import { and, eq, isNull, like, lte, or, sql } from "drizzle-orm";
import type { PgUpdateSetSource } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { errorSummary } from "@/lib/email";
import { amazonConfigured, amazonTransport } from "./amazon-send";
import { membershipReminderProblem } from "./membership-reminders";
import { reminderCutFromEmail } from "./reminder-rules";
import { followEmailProblem } from "@/lib/follows/emails";
import { readWaitKey } from "@/lib/waits/rules";
import { movesInKey } from "@/lib/booking/rules";
import { ownPaymentOn } from "@/lib/payments/own";
import { mayStillAct } from "@/lib/safety/may-act";
import { readEarningsReminderKey } from "@/lib/payments/earnings-reminder-rules";
import { readPayoutsReadyKey } from "@/lib/payments/payouts-ready-rules";
import { readQuietHostKey } from "@/lib/profiles/quiet-host-rules";

/** How many emails one call of deliverEmails sends at most. */
const BATCH = 20;
/**
 * How the key of an email about a coming version of a legal document began (plans/46, part 2): "agreement-notice:"
 * to the people it concerned, "agreement-notice-problem:" to the founders about a late or failed one. None is
 * written any more.
 */
const AGREEMENT_NOTICE_KEY = "agreement-notice";
const LEASE_MS = 2 * 60_000;
const MAX_ATTEMPTS = 6;
/** Waits before the next try: a minute, five, thirty, two hours, eight hours. */
const BACKOFF_MS = [60_000, 5 * 60_000, 30 * 60_000, 2 * 3_600_000, 8 * 3_600_000];
/**
 * How long after its first try an email may still be tried again: 23 hours. Amazon's report about an email that went
 * out comes within seconds and marks it as sent; a try whose outcome is still unknown a day later is for a person to
 * look at, not for another blind try.
 */
const REPEAT_SAFELY_MS = 23 * 3_600_000;
/** Whether an email that was tried before is too old to be tried again without risking a second copy. */
const pastRepeating = (email: { attempts: number; firstTriedAt: Date | null }, when: Date): boolean =>
  email.attempts > 0 && email.firstTriedAt !== null && when.getTime() - email.firstTriedAt.getTime() > REPEAT_SAFELY_MS;
const NOT_REPEATED = "an earlier try is more than a day old and its outcome is unknown; not repeated. Check at the sending service";
/** A reasonable day's worth of event and reminder emails to one address. Login emails have their own limits. */
const DAILY_CAP_PER_ADDRESS = 50;
/**
 * Amazon allows the account 14 emails a second, shared with the founder's other site. A short pause between sends
 * keeps well under that; when Amazon still says "too many", the email waits (amazon-send.ts).
 */
const PACE_MS = 100;

/** For test scripts only: touch nothing but emails to matching addresses, so a check never changes other rows. */
export type Only = { toLike: string };

/** `slowDown` is set when the service asked us to wait (it did not look at the email): how long, in milliseconds. */
export type Outcome = { ok: true; providerId: string } | { ok: false; permanent: boolean; error: string; slowDown?: number };
/** `calendarFile`: the calendar file an email about a booked call carries (plans/145, part 1), handed over as it was saved with the email. */
export type Transport = (email: { id: string; to: string; subject: string; text: string; headers: Record<string, string>; calendarFile?: string | null }) => Promise<Outcome>;

/** Whether real sending is set up. While it is not, nothing leaves and the admin's "Emails" page shows the texts. */
export function deliveryConfigured(): boolean {
  return amazonConfigured();
}

/**
 * Marks an address as one we must not write to again (the sending service says it bounces or complained). The first
 * reason stays, with one exception: an address kept as "complained", which still gets the sign-in links its owner
 * asks for, and which then bounces for good, is kept as bounced from then on. Nothing reaches it any more.
 */
export async function suppressAddress(address: string, reason: string): Promise<void> {
  const written = db.insert(schema.emailSuppressions).values({ address: address.trim().toLowerCase(), reason });
  if (reason.startsWith("bounced")) await written.onConflictDoUpdate({ target: schema.emailSuppressions.address, set: { reason }, setWhere: eq(schema.emailSuppressions.reason, "complained") });
  else await written.onConflictDoNothing();
}

const isLoginEmail = (kind: string) => kind === "confirm" || kind === "reset";

/**
 * Expired emails are closed whether or not sending is set up, and login links
 * are never kept past their time.
 */
export async function expireStaleEmails(now: Date, only?: Only): Promise<number> {
  const rows = await db
    .update(schema.emailOutbox)
    .set({ status: "failed", lastError: "expired before it could be sent", leaseUntil: null, body: sql`case when ${schema.emailOutbox.kind} in ('confirm', 'reset') then '' else ${schema.emailOutbox.body} end` })
    .where(
      and(
        or(eq(schema.emailOutbox.status, "queued"), and(eq(schema.emailOutbox.status, "sending"), lte(schema.emailOutbox.leaseUntil, now))),
        lte(schema.emailOutbox.expiresAt, now),
        only ? like(schema.emailOutbox.to, only.toLike) : undefined,
      ),
    )
    .returning({ id: schema.emailOutbox.id });
  return rows.length;
}

/**
 * Claims one due email for this helper, so no other helper touches it for a
 * while. A row left in "sending" by a helper that died is claimed again once
 * its lease has run out; whether that earlier try reached the service is then
 * unknown. If it did, the service's report marks the row as sent within
 * seconds (provider-events.ts), long before the lease of two minutes is over.
 */
async function claimOne(now: Date, only?: Only): Promise<typeof schema.emailOutbox.$inferSelect | undefined> {
  return db.transaction(async (tx) => {
    const [due] = await tx
      .select({ id: schema.emailOutbox.id })
      .from(schema.emailOutbox)
      .where(
        and(
          or(
            and(eq(schema.emailOutbox.status, "queued"), lte(schema.emailOutbox.nextAttemptAt, now), or(isNull(schema.emailOutbox.leaseUntil), lte(schema.emailOutbox.leaseUntil, now))),
            and(eq(schema.emailOutbox.status, "sending"), lte(schema.emailOutbox.leaseUntil, now)),
          ),
          only ? like(schema.emailOutbox.to, only.toLike) : undefined,
        ),
      )
      // Bulk mail (emails to followers, the email to a host who has gone quiet, and what is left of the emails
      // about new legal terms, which are only given up now) goes
      // behind everything else, so a sign-in link or an email about a call never waits in its line. A sign-in email
      // has no key: it counts as ordinary mail.
      .orderBy(sql`(${schema.emailOutbox.kind} = 'follow' or coalesce(${schema.emailOutbox.dedupeKey}, '') like ${`${AGREEMENT_NOTICE_KEY}%`} or coalesce(${schema.emailOutbox.dedupeKey}, '') like 'quiet-host:%')`, schema.emailOutbox.nextAttemptAt)
      .limit(1)
      .for("update", { skipLocked: true });
    if (!due) return undefined;
    // The lease runs from the real clock, however long the batch has been going.
    const [row] = await tx.update(schema.emailOutbox).set({ status: "sending", leaseUntil: new Date(Math.max(now.getTime(), Date.now()) + LEASE_MS) }).where(eq(schema.emailOutbox.id, due.id)).returning();
    return row;
  });
}

type Claimed = Pick<typeof schema.emailOutbox.$inferSelect, "id" | "leaseUntil">;

/** Only the helper holding the current lease may write; a helper whose lease ran out and was taken over writes nothing. */
function ownedBy(email: Claimed) {
  return and(eq(schema.emailOutbox.id, email.id), eq(schema.emailOutbox.status, "sending"), eq(schema.emailOutbox.leaseUntil, email.leaseUntil!));
}

async function finish(email: Claimed, values: PgUpdateSetSource<typeof schema.emailOutbox>): Promise<void> {
  await db.update(schema.emailOutbox).set({ ...values, leaseUntil: null }).where(ownedBy(email));
}

async function fail(email: typeof schema.emailOutbox.$inferSelect, reason: string): Promise<void> {
  // A login link is not kept once the email will never go.
  await finish(email, { status: "failed", lastError: reason, ...(isLoginEmail(email.kind) ? { body: "" } : {}) });
}

export const CUT_FROM_EMAIL = "not sent by email (plans/140)";

/**
 * An email that is written to the outbox and never sent (plans/140). It is still written because its row is the
 * once-only record of what happened, and the notification for the person's phones is written with it: taking the
 * row away would take the notification away, or send it again and again. So the email is stopped here, where every
 * email is looked at once more before it goes. (A row the helper did not reach before its end is marked "expired"
 * like any other; that only happens while the helper stands still.) Two kinds: the reminders named in
 * `reminderCutFromEmail`, and what a customer is told about his request for a call NOW (accepted, declined, not
 * answered): he is on the page that says so, or his phone tells him.
 *
 * A third kind (plans/142-what-waits-is-on-top.md, rule A): a request for a later time that ended without a call.
 * The customer reads that on his Messages page, so no email goes. It is known by the message that stands under the
 * email's own key (`queueBookingEmails` writes the two together); an email from before that change has none, and goes.
 */
async function cutFromEmail(key: string): Promise<string | null> {
  if (reminderCutFromEmail(key)) return CUT_FROM_EMAIL;
  // The email about a coming version of a legal document is not sent any more (the founder, 24 December 2026: a
  // new version is accepted on one screen when the person next opens the Service, and nobody is emailed). One
  // written before that and still waiting is given up here, and so is a warning to the founders about one.
  if (key.startsWith(AGREEMENT_NOTICE_KEY)) return CUT_FROM_EMAIL;
  const answered = key.match(/^(accepted|declined|ran_out|passed_over):([^:]+):customer$/);
  if (!answered) return null;
  if (answered[1] !== "accepted") {
    const [inMessages] = await db.select({ id: schema.messages.id }).from(schema.messages).where(eq(schema.messages.key, key));
    if (inMessages) return CUT_FROM_EMAIL;
  }
  if (answered[1] === "passed_over") return null;
  const [booking] = await db.select({ source: schema.bookings.source }).from(schema.bookings).where(eq(schema.bookings.id, answered[2]));
  return booking?.source === "now" ? CUT_FROM_EMAIL : null;
}

/**
 * A reminder written earlier may no longer be wanted when its turn comes:
 * the person switched reminders off, was paused or closed, the call was
 * cancelled, or the request was answered. So may an email to a follower
 * (see followEmailProblem). Returns why not, or null.
 */
async function noLongerWanted(email: typeof schema.emailOutbox.$inferSelect): Promise<string | null> {
  const key = email.dedupeKey ?? "";
  // An email to a follower (plans/31) is asked about in full, as things stand at this moment.
  const follower = await followEmailProblem(key, new Date(), email.to);
  if (follower !== undefined) return follower;
  // "Maya has a time open" (plans/149): asked in full as things stand now, and never sent while there is no postal address.
  // (Loaded only for such an email: that file reads open times, and itself writes messages.)
  if (readWaitKey(email.dedupeKey ?? "")) return (await (await import("@/lib/waits/waits")).waitEmailProblem(email, new Date())) ?? null;
  // "Your page is still here", to a host who has gone quiet (plans/170): asked in full as things stand now, and never
  // sent while there is no postal address. (Loaded only for such an email: that file reads her earnings.)
  if (readQuietHostKey(key)) return (await (await import("@/lib/profiles/quiet-host-email")).quietHostEmailProblem(email)) ?? null;
  // "Your payout account is ready" (plans/175): not when the account is no longer hers or no longer ready.
  // (Loaded only for such an email: that file reads who can be found.)
  if (readPayoutsReadyKey(key)) return (await (await import("@/lib/payments/payouts-ready-round")).payoutsReadyEmailProblem(email)) ?? null;
  // Without its key such an email cannot be judged, so it is not sent.
  if (email.kind === "follow") return "an email to a follower without its key";
  // The reminder of earnings that wait (plans/79): not once reminders were switched off or the account was closed,
  // and pointless once she has given a sign of life (her date is no longer the one it was counted from).
  const earningsReminder = readEarningsReminderKey(key);
  if (earningsReminder) {
    const [host] = await db.select({ reminderEmails: schema.user.reminderEmails, closedAt: schema.user.closedAt, lastActiveAt: schema.user.hostLastActiveAt }).from(schema.user).where(eq(schema.user.id, earningsReminder.hostId));
    if (!host || host.closedAt) return "the account is closed";
    if (!host.reminderEmails) return "reminders are switched off";
    return host.lastActiveAt?.getTime() !== earningsReminder.lastActiveMs ? "the host has given a sign of life since" : null;
  }
  // "Maya proposes another time" and "Maya invites you to a call" (plans/131, plans/155): not once it can no longer be
  // answered (taken back, answered, its time passed) or the two may no longer act with each other, as the phone's
  // notice about it already asks. An invitation can reach someone she never had a call with.
  const proposalSent = key.match(/^proposal:([^:]+):sent$/);
  if (proposalSent) {
    const [proposal] = await db.select().from(schema.timeProposals).where(eq(schema.timeProposals.id, proposalSent[1]));
    if (!proposal || proposal.endedAt !== null || proposal.expiresAt <= new Date()) return "the proposed times can no longer be answered";
    return (await mayStillAct(proposal.hostId, proposal.customerId)) ? null : "the two may no longer act with each other";
  }
  const reminder = key.match(/^reminder:([^:]+):([^:]+):/);
  const expiring = key.match(/^expiring:(.+)$/);
  const refundReminder = key.match(/^refund-request:([^:]+):reminder$/);
  if (refundReminder) {
    // Written halfway through the host's time; pointless once the host has answered or the request was closed.
    const [request] = await db.select({ status: schema.refundRequests.status }).from(schema.refundRequests).where(eq(schema.refundRequests.id, refundReminder[1]));
    return !request || request.status !== "asked" ? "the refund request has been answered" : null;
  }
  // An invitation to a membership that could not be sent yet, and is over by now: declined in the box, taken back,
  // or run out (plans/195-invite-with-a-message.md). It carries the host's words and a link that no longer opens.
  const invited = key.match(/^membership-invited:([0-9a-f-]{36})$/);
  if (invited) {
    const [line] = await db.select({ outcome: schema.membershipInvitations.outcome }).from(schema.membershipInvitations).where(eq(schema.membershipInvitations.inviteId, invited[1]));
    if (line && line.outcome !== "open") return "the invitation is no longer open";
  }
  // The reminder before a membership month ends is the notice of a payment: it is sent whatever the person chose for
  // reminder emails, but not when it is no longer true (the renewal was stopped, or the membership paused or ended).
  // Asked by the facts kept beside the email, so that a reminder in any language is judged alike (plans/171, part 5).
  const monthReminder = key.match(/^month-reminder:(.+)$/);
  if (monthReminder) return membershipReminderProblem(monthReminder[1], email);
  // The email about a card that did not work, and its reminder, say "confirm your card before the cut-off": wrong once
  // the money is held or the call is cancelled (which can be minutes after the email was written: plans/101, rule 3).
  // "Your call is booked for ..." that could not be sent yet, and the call has moved since: it names the old time,
  // and both people were told the new one when it moved (plans/131, part 2).
  const booked = key.match(/^(?:accepted|member_booked):([^:]+):(?:customer|host)$/);
  if (booked) {
    const [found] = await db.select({ moves: schema.bookings.moves }).from(schema.bookings).where(eq(schema.bookings.id, booked[1]));
    if (found && found.moves > 0) return "the call has moved to another time since";
  }
  // An invitation that could not be sent yet, and the call has been cancelled since (plans/145, part 1): the
  // cancellation went out and took the call out of the person's calendar, and this email's calendar file would put
  // it back. So an email that carries an invitation, about the call being booked or about its move, is not sent
  // for a cancelled call. A call that simply took place is not a cancelled one, and nothing is dropped for it.
  const movedTo = key.match(/^proposal:([^:]+):moved:(?:customer|host)$/);
  if (email.calendarFile && (booked || movedTo)) {
    const [found] = booked
      ? await db.select({ cancelledAt: schema.calls.cancelledAt }).from(schema.bookings).innerJoin(schema.calls, eq(schema.calls.id, schema.bookings.callId)).where(eq(schema.bookings.id, booked[1]))
      : await db.select({ cancelledAt: schema.calls.cancelledAt }).from(schema.timeProposals).innerJoin(schema.calls, eq(schema.calls.id, schema.timeProposals.callId)).where(eq(schema.timeProposals.id, movedTo![1]));
    if (found?.cancelledAt) return "the call has been cancelled since";
  }
  // (A call that was moved writes these once more for its new time, with ":m1" and so on at the key's end: plans/131, part 2.)
  const cardReminder = key.match(/^card_(?:reminder|problem):([^:]+):customer(?::m\d+)?$/);
  if (cardReminder) {
    const [found] = await db
      .select({ stage: schema.bookings.stage, payment: schema.payments.status, moves: schema.bookings.moves })
      .from(schema.bookings)
      .leftJoin(schema.payments, ownPaymentOn(schema.bookings.callId))
      .where(eq(schema.bookings.id, cardReminder[1]));
    if (!found || found.stage !== "accepted") return "the booking is no longer open";
    if (found.moves !== movesInKey(key)) return "the call has moved to another time since";
    return found.payment !== "awaiting_payment" ? "the money is held by now" : null;
  }
  if (!reminder && !expiring) return null;
  let userId: string;
  if (reminder) {
    const [call] = await db.select({ cancelledAt: schema.calls.cancelledAt, safetyEndedAt: schema.calls.safetyEndedAt }).from(schema.calls).where(eq(schema.calls.id, reminder[1]));
    if (!call || call.cancelledAt || call.safetyEndedAt) return "the call is no longer happening";
    // Written for a time the call no longer has: it names the old time, and one for the new time is written when due.
    const [booking] = await db.select({ moves: schema.bookings.moves }).from(schema.bookings).where(eq(schema.bookings.callId, reminder[1]));
    if (booking && booking.moves !== movesInKey(key)) return "the call has moved to another time since";
    userId = reminder[2];
  } else {
    const [booking] = await db.select({ stage: schema.bookings.stage, hostId: schema.bookings.hostId }).from(schema.bookings).where(eq(schema.bookings.id, expiring![1]));
    if (!booking || booking.stage !== "waiting") return "the request has been answered or has ended";
    userId = booking.hostId;
  }
  const [person] = await db.select({ reminderEmails: schema.user.reminderEmails, closedAt: schema.user.closedAt, pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, userId));
  if (!person || person.closedAt) return "the account is closed";
  if (person.pausedAt) return "the account is paused";
  if (!person.reminderEmails) return "reminders are switched off";
  return null;
}

/**
 * Sends up to a batch of due emails, one claim at a time so a claim never
 * outlives its lease. `transport` is Amazon unless a test passes something else.
 * Returns how many were sent.
 */
export async function deliverEmails(now: Date, transport: Transport = amazonTransport, only?: Only): Promise<number> {
  await expireStaleEmails(now, only);
  if (transport === amazonTransport && !deliveryConfigured()) return 0;
  let sent = 0;
  for (let i = 0; i < BATCH; i++) {
    const email = await claimOne(now, only);
    if (!email) break;
    // Time moves on while a batch is being sent; every check uses the real clock.
    const at = new Date(Math.max(now.getTime(), Date.now()));
    try {
      // First of all: an email that is never sent on purpose (plans/140). Asked before anything else, so that such
      // a row always ends with this one reason, also when it is late or its address does not work.
      const cut = await cutFromEmail(email.dedupeKey ?? "");
      if (cut) {
        await fail(email, `no longer wanted: ${cut}`);
        continue;
      }
      // Checked right before sending: still worth sending, and to an address we may write to.
      if (email.expiresAt && email.expiresAt <= at) {
        await fail(email, "expired before it could be sent");
        continue;
      }
      const [bad] = await db.select().from(schema.emailSuppressions).where(eq(schema.emailSuppressions.address, email.to));
      // A bounce stops everything: the address does not work. A complaint (marked as spam) stops
      // reminders and event emails, but not a login link the person has just asked for themselves.
      if (bad && !(bad.reason === "complained" && isLoginEmail(email.kind))) {
        await fail(email, `address not written to: ${bad.reason}`);
        continue;
      }
      const why = await noLongerWanted(email);
      if (why) {
        await fail(email, `no longer wanted: ${why}`);
        continue;
      }
      if (email.kind === "booking") {
        const [{ today }] = await db
          .select({ today: sql<number>`count(*)::int` })
          .from(schema.emailOutbox)
          .where(and(eq(schema.emailOutbox.to, email.to), eq(schema.emailOutbox.status, "sent"), sql`${schema.emailOutbox.sentAt} > ${new Date(at.getTime() - 24 * 3_600_000).toISOString()}::timestamptz`));
        if (today >= DAILY_CAP_PER_ADDRESS) {
          // Waiting is not a try: it does not count against the attempts.
          await finish(email, { status: "queued", nextAttemptAt: new Date(at.getTime() + 3_600_000), lastError: "waiting: this address has had a lot of email today" });
          continue;
        }
      }
      // A try whose answer was lost more than a day ago is not repeated: no report about it came in all that time.
      if (pastRepeating(email, at)) {
        await fail(email, NOT_REPEATED);
        continue;
      }
      // A row that has used up its tries but was never closed (a helper died each time before it could
      // record the outcome) is closed here, instead of being tried again on every lease.
      if (email.attempts >= MAX_ATTEMPTS) {
        await fail(email, `gave up after ${email.attempts} tries; the last one did not finish`);
        continue;
      }

      // Asked once more, with the clock of this moment: the checks above take time, and an email whose time ran out
      // meanwhile (a notice of new terms at the midnight its day begins) is not sent after it.
      if (email.expiresAt && email.expiresAt <= new Date()) {
        await fail(email, "expired before it could be sent");
        continue;
      }
      // Counted as a try right before the service is asked, so a crash from here on is treated as an unknown outcome.
      // The lease starts afresh in the same step: the checks above took their time out of it, and the call to the
      // service gets a whole lease of its own, so no second helper picks the email up while the call is under way.
      const [tried] = await db
        .update(schema.emailOutbox)
        .set({
          attempts: sql`${schema.emailOutbox.attempts} + 1`,
          firstTriedAt: sql`coalesce(${schema.emailOutbox.firstTriedAt}, ${at.toISOString()}::timestamptz)`,
          lastError: "unknown: the sending service was asked and has not answered yet",
          leaseUntil: new Date(Math.max(now.getTime(), Date.now()) + LEASE_MS),
        })
        .where(ownedBy(email))
        .returning({ attempts: schema.emailOutbox.attempts, leaseUntil: schema.emailOutbox.leaseUntil });
      // The lease was taken over by another helper (this one was too slow): it sends, not us.
      if (!tried) continue;
      // From here on this helper holds the email by its new lease.
      email.leaseUntil = tried.leaseUntil;
      // The very last look before the service is asked: writing the try down took a moment too.
      if (email.expiresAt && email.expiresAt <= new Date()) {
        await fail(email, "expired before it could be sent");
        continue;
      }
      // And the same for an email that was tried before: judged again by the clock of this moment, not by the one
      // read when it was picked up, so a slow step in between cannot carry a second try past the day.
      if (pastRepeating(email, new Date())) {
        await fail(email, NOT_REPEATED);
        continue;
      }
      // The calendar file goes with its email and never alone: an email that was dropped above took its file with it.
      const outcome = await transport({ id: email.id, to: email.to, subject: email.subject, text: email.body, headers: email.headers ? (JSON.parse(email.headers) as Record<string, string>) : {}, calendarFile: email.calendarFile });
      if (outcome.ok) {
        // Login links are not kept once the email is out.
        await finish(email, { status: "sent", sentAt: new Date(), providerId: outcome.providerId, lastError: null, ...(isLoginEmail(email.kind) ? { body: "" } : {}) });
        sent++;
      } else if (outcome.slowDown !== undefined) {
        // "Slow down" is not a try: the service did not look at the email. It is put back as it was,
        // due again after the wait, and the rest of this batch waits for the next pass.
        await finish(email, {
          status: "queued",
          attempts: sql`${schema.emailOutbox.attempts} - 1`,
          ...(tried.attempts === 1 ? { firstTriedAt: null } : {}),
          nextAttemptAt: new Date(at.getTime() + outcome.slowDown),
          lastError: `waiting: the sending service asked us to slow down (${outcome.error})`,
        });
        break;
      } else if (outcome.permanent || tried.attempts >= MAX_ATTEMPTS) {
        await fail(email, outcome.error);
        console.error(`[email] could not send ${email.id}: ${outcome.error}`);
      } else {
        const wait = BACKOFF_MS[Math.min(tried.attempts - 1, BACKOFF_MS.length - 1)];
        await finish(email, { status: "queued", nextAttemptAt: new Date(at.getTime() + wait), lastError: `unknown or temporary: ${outcome.error}` });
      }
      // The service's own pace, kept between real sends only.
      if (transport === amazonTransport) await new Promise((resolve) => setTimeout(resolve, PACE_MS));
    } catch (error) {
      // Something went wrong on our side. The lease runs out and the email is claimed again. The error
      // itself is not written out: a database error can quote the query, address and link included.
      console.error(`[email] delivery of ${email.id} failed; will retry (${errorSummary(error)})`);
    }
  }
  return sent;
}
