/**
 * Notifications on a person's phones (plans/45-phone-apps/12-notifications.md): which phones a
 * person has, the one writer of a notification, the loop that hands them to the outside service,
 * and the lookup of one that was touched.
 *
 * - A phone is registered for the sign-in it was made in, and ends with it.
 * - A notification is written in the same database step as its event, beside the event's email,
 *   at a fixed list of places and nowhere else. It holds no words: each kind's words are fixed
 *   and name nobody (phone-words.ts).
 * - The words are chosen when a row is handed over, in the language of the account it goes to
 *   (plans/171-the-app-in-your-language/05-emails-and-notices.md, rule 11): the person's kept
 *   language while the founder has it open, English otherwise. A row keeps no language either.
 * - Before a row is handed over, it is looked at once more: is this still that person's phone,
 *   does the sign-in still stand, is the thing it is about still so. What is over is not sent.
 * - A message the service took is not a phone that rang. Nothing here, and nothing anywhere in
 *   Connect, counts a notification as "the notice arrived".
 */
import { and, eq, gt, inArray, isNull, lte, max, ne, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { AppPhone, PhoneNotice } from "@/db/schema";
import { keptTimeToBook, offerFor, offerOf } from "@/lib/booking/bookings";
import { movesInKey } from "@/lib/booking/rules";
import { NAMED_KINDS } from "@/lib/app-door/earnings-shown";
import { isAvailableNow } from "@/lib/booking/now-rules";
import { canChoose } from "@/lib/disputes/rules";
import { ownPaymentOf } from "@/lib/payments/own";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { dueCheckInAbout } from "@/lib/people/check-ins";
import { owedPaymentOf } from "@/lib/payments/owing";
import { receiverLanguages } from "@/lib/receiver-language";
import { isAnswered, moneyAtStake } from "@/lib/refunds/requests";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { mayStillAct } from "@/lib/safety/may-act";
import { switches } from "@/lib/safety/switches";
import { words as wordsOf } from "@/words/areas";
import { BATCH, expoTransport, phoneNoticesConfigured, RECEIPT_BATCH, REQUEST_MS, ServiceBusy, type Transport } from "./expo";
import { isNoticeKind, MESSAGE_ALERT_WAIT_MS, NOTICE_CHANNELS, noticeWords, NOW_SOUND, wroteOpened, type NoticeKind, type NoticeSaid, type WroteCause } from "./phone-words";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Writer = Pick<typeof db, "select" | "insert">;

const phones = schema.appPhones;
const notices = schema.phoneNotices;

const MINUTE = 60_000;
/**
 * A helper that took a row and died leaves it to be taken again after this: longer than one request
 * to the service may take, and short against the two minutes a host has for an instant request.
 */
const LEASE_MS = REQUEST_MS + 10_000;
/** The service's word on what became of a message is asked for this long after it took it, and again as often until a day is over. */
const RECEIPT_AFTER_MS = 15 * MINUTE;
const RECEIPTS_KEPT_MS = 24 * 60 * MINUTE;
/** A request that failed is tried again after 5, 10, 20… seconds (at most 10 minutes apart): an alert that lives two minutes must get more than one try. */
const TRIES = 8;

/** What an address of the outside service looks like. (A made-up one of this shape stands in until the founder's accounts exist.) */
const IS_ADDRESS = /^(Expo(nent)?PushToken\[[A-Za-z0-9_:-]{1,200}\]|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i;

const IS_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A registration's or a notice's own id, in the form the database has them. */
export function isNoticeId(value: unknown): value is string {
  return typeof value === "string" && IS_ID.test(value);
}

export function isPhoneAddress(value: unknown): value is string {
  return typeof value === "string" && IS_ADDRESS.test(value);
}

/** Ends a phone's row, and everything that still waited to be sent to it. For that one row: another row of the same address is not touched. */
async function endInStep(tx: Tx, phoneId: string, how: string, now: Date): Promise<void> {
  await tx.update(phones).set({ endedAt: now, endedHow: how }).where(and(eq(phones.id, phoneId), isNull(phones.endedAt)));
  await tx
    .update(notices)
    .set({ status: "not_wanted", lastError: `the phone's registration ended (${how})`, leaseUntil: null })
    .where(and(eq(notices.phoneId, phoneId), inArray(notices.status, ["queued", "sending"])));
}

/**
 * Registers this installation's address for the signed-in person, in the sign-in the request came
 * with. The same phone in the same sign-in is only marked as seen. If the address is open for
 * another sign-in (another person signed in on this phone, or the same person signed in afresh),
 * that row and what waited for it end first. Returns the row's id, which the phone keeps.
 *
 * `id`: the id the phone made up for this registration and wrote down BEFORE it asked. The row
 * gets that id, so a phone whose answer was lost on the way can still end what it registered: it
 * knows the id without the answer. (An id that is already taken by another row is not used.)
 */
export async function registerPhone(input: { userId: string; sessionId: string; address: string; platform: "ios" | "android"; now: Date; id?: string }): Promise<string> {
  const { userId, sessionId, address, platform, now } = input;
  const id = input.id?.toLowerCase();
  return db.transaction(async (tx) => {
    const [open] = await tx.select().from(phones).where(and(eq(phones.address, address), isNull(phones.endedAt))).for("update");
    if (open && open.userId === userId && open.sessionId === sessionId && (!id || open.id === id)) {
      await tx.update(phones).set({ seenAt: now }).where(eq(phones.id, open.id));
      return open.id;
    }
    if (open) await endInStep(tx, open.id, open.userId === userId ? "registered_again" : "another_person", now);
    const row = { userId, sessionId, address, platform, createdAt: now, seenAt: now };
    const [asNamed] = id ? await tx.insert(phones).values({ ...row, id }).onConflictDoNothing({ target: phones.id }).returning({ id: phones.id }) : [];
    if (asNamed) return asNamed.id;
    const [made] = await tx.insert(phones).values(row).returning({ id: phones.id });
    return made.id;
  });
}

/**
 * Ends one registration: the phone says "stop sending here" (signing out, also one that could
 * only be told to the server later). Both the row's id and its address must be the phone's own.
 * Says nothing about whether there was such a row.
 */
export async function endPhone(input: { phoneId: string; address: string; now: Date }): Promise<void> {
  await db.transaction(async (tx) => {
    const [open] = await tx.select({ id: phones.id }).from(phones).where(and(eq(phones.id, input.phoneId), eq(phones.address, input.address), isNull(phones.endedAt))).for("update");
    if (open) await endInStep(tx, open.id, "signed_out", input.now);
  });
}

/**
 * THE writer of a notification: one row for each open phone of that person, in the caller's
 * database step, and nothing when they have none. Called beside the email of its event, at the
 * places the plan lists. Written once for each event, phone and alert.
 */
export async function queueNotice(
  tx: Writer,
  notice: { to: string; kind: NoticeKind; key: string; aboutId: string; alert?: 1 | 2; variant?: string; notBefore?: Date; expiresAt?: Date | null },
): Promise<void> {
  const theirs = await tx.select({ id: phones.id }).from(phones).where(and(eq(phones.userId, notice.to), isNull(phones.endedAt)));
  if (theirs.length === 0) return;
  await tx
    .insert(notices)
    .values(
      theirs.map((phone) => ({
        phoneId: phone.id,
        userId: notice.to,
        kind: notice.kind,
        eventKey: notice.key,
        alert: notice.alert ?? 1,
        variant: notice.variant ?? null,
        aboutId: notice.aboutId,
        ...(notice.notBefore ? { notBefore: notice.notBefore, nextAttemptAt: notice.notBefore } : {}),
        expiresAt: notice.expiresAt ?? null,
      })),
    )
    .onConflictDoNothing();
}

/** Whether a call of this person's, as host or as customer, is under way by its booked time. */
export async function inACall(userId: string, now: Date): Promise<boolean> {
  const calls = schema.calls;
  const found = await db
    .select({ id: calls.id })
    .from(calls)
    .where(and(or(eq(calls.hostId, userId), eq(calls.customerId, userId)), lte(calls.startsAt, now), gt(calls.endsAt, now), isNull(calls.cancelledAt), isNull(calls.safetyEndedAt)))
    .limit(1);
  return found.length > 0;
}

/** How long a reminder's notification is put back for while she is in a call. */
const IN_CALL_WAIT_MS = 2 * 60_000;

/**
 * The words a notification is written from, in one language (the areas "phone-notice" and "phone-notice-app"):
 * English wherever a sentence has no translation that is up to date.
 */
function noticeSaid(language: Language): NoticeSaid {
  return { notice: wordsOf(language, "phone-notice"), app: wordsOf(language, "phone-notice-app"), language };
}

/**
 * Is the phone still that person's, and does the sign-in it was registered in still stand? Answers with the phone
 * and, read in the same look at the person's account, the language the account keeps (what the notification is
 * written in is worked out from it by the caller).
 */
async function phoneStands(row: PhoneNotice, now: Date): Promise<{ phone: AppPhone; account: { language: string | null } } | null> {
  const [phone] = await db.select().from(phones).where(eq(phones.id, row.phoneId));
  if (!phone || phone.endedAt || phone.userId !== row.userId) return null;
  const [signIn] = await db
    .select({ id: schema.session.id, language: schema.user.language })
    .from(schema.session)
    .innerJoin(schema.user, eq(schema.user.id, schema.session.userId))
    .where(and(eq(schema.session.id, phone.sessionId), eq(schema.session.userId, row.userId), gt(schema.session.expiresAt, now), isNull(schema.user.closedAt)));
  return signIn ? { phone, account: { language: signIn.language } } : null;
}

/** Is what the notification is about still so, for that person? Asked before sending, and again when it is touched. */
async function stillSo(row: Pick<PhoneNotice, "kind" | "userId" | "aboutId" | "variant" | "eventKey">, now: Date): Promise<boolean> {
  if (!isNoticeKind(row.kind) || !row.aboutId) return false;
  switch (row.kind) {
    case "now_request": {
      // The request still waits for this host's answer, in the very period it was asked in, and that period is alive.
      const [booking] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, row.aboutId));
      if (!booking || booking.hostId !== row.userId || booking.source !== "now" || booking.stage !== "waiting") return false;
      if (!booking.respondBy || booking.respondBy <= now) return false;
      const all = await switches();
      if (!all.appAvailableNow || all.requestsOff) return false;
      const [calendar] = await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, booking.hostId));
      if (!calendar || !isAvailableNow(calendar, now) || (calendar.availablePeriod ?? null) !== (booking.nowPeriod ?? null)) return false;
      return mayStillAct(booking.hostId, booking.customerId);
    }
    case "requests_waiting": {
      // One of the very requests this alert was written for still waits for her (`variant` is that batch's stamp).
      if (!row.variant || row.aboutId !== row.userId) return false;
      const batch = await db
        .select({ customerId: schema.bookings.customerId })
        .from(schema.bookings)
        .where(and(eq(schema.bookings.hostId, row.userId), eq(schema.bookings.stage, "waiting"), eq(schema.bookings.hostNotifiedAt, new Date(row.variant)), gt(schema.bookings.respondBy, now)));
      for (const one of batch) if (await mayStillAct(row.userId, one.customerId)) return true;
      return false;
    }
    case "request_expiring": {
      const [booking] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, row.aboutId));
      if (!booking || booking.hostId !== row.userId || booking.stage !== "waiting" || !booking.respondBy || booking.respondBy <= now) return false;
      // It is a reminder: not for a host who switched reminders off, or was paused, since it was written.
      if (!(await wantsReminders(row.userId))) return false;
      return mayStillAct(booking.hostId, booking.customerId);
    }
    case "request_answered": {
      const [booking] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, row.aboutId));
      if (!booking || booking.customerId !== row.userId) return false;
      // A "no" is itself the news. A "yes" is news only while the call it made still stands.
      if (row.variant !== "accepted") return booking.stage === row.variant;
      if (booking.stage !== "accepted" || !booking.callId) return false;
      const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, booking.callId));
      return Boolean(call) && !call.cancelledAt && !call.safetyEndedAt && !call.closedAt;
    }
    case "reminder": {
      // The call still stands, it is this person's, and they still want reminders.
      const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, row.aboutId));
      if (!call || (call.hostId !== row.userId && call.customerId !== row.userId)) return false;
      if (call.cancelledAt || call.safetyEndedAt || call.closedAt) return false;
      // Written for a time the call no longer has (it was moved: plans/131, part 2): one for the new time is written when due.
      const [booking] = await db.select({ moves: schema.bookings.moves }).from(schema.bookings).where(eq(schema.bookings.callId, call.id));
      if (booking && booking.moves !== movesInKey(row.eventKey)) return false;
      return wantsReminders(row.userId);
    }
    case "card_failed": {
      // The booked call's own payment still waits for a card, the call stands, and there is still time to pay.
      const [booking] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, row.aboutId));
      if (!booking || booking.customerId !== row.userId || booking.stage !== "accepted" || !booking.callId) return false;
      // Or: what he owes for a call now that was paid for afterwards (plans/85-call-now-pay-after.md, decision 8). That
      // call is over, and often ended with its button: the notice is his for as long as the debt is not paid.
      if (booking.payAfter) return (await owedPaymentOf(booking.callId))?.status === "awaiting_payment";
      if (booking.source !== "customer") return false;
      if (!booking.payBy || booking.payBy <= now) return false;
      // About a time the call no longer has (plans/131, part 2): the card is tried again for the new time first.
      if (booking.moves !== movesInKey(row.eventKey)) return false;
      const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, booking.callId));
      if (!call || call.cancelledAt || call.safetyEndedAt) return false;
      return (await ownPaymentOf(booking.callId))?.status === "awaiting_payment";
    }
    case "refund_asked": {
      // The request is for one of her calls, still waits for an answer, and there is still something to give back.
      const found = await refundRequestOf(row.aboutId);
      return Boolean(found) && found!.hostId === row.userId && !(await isAnswered(found!.request)) && (await moneyAtStake(db, found!.request.callId));
    }
    case "refund_answered": {
      // This customer's own request, and answered by the rule the call's page uses (a refund that failed after all is no answer).
      const found = await refundRequestOf(row.aboutId);
      return Boolean(found) && found!.request.customerId === row.userId && (await isAnswered(found!.request));
    }
    case "refund_decided": {
      // A request on one of her calls that the app answered by itself (plans/77-bad-connection-refund.md).
      const found = await refundRequestOf(row.aboutId);
      return Boolean(found) && found!.hostId === row.userId && found!.request.autoRecord !== null;
    }
    case "membership_needs_you": {
      // Only while memberships are fully on for the apps, for the member's own membership, and while the very
      // thing that was asked of them is still open.
      if (!(await membershipsFullyOnForApps())) return false;
      const [membership] = await db.select().from(schema.memberships).where(eq(schema.memberships.id, row.aboutId));
      if (!membership || membership.customerId !== row.userId) return false;
      if (row.variant === "pay") return membership.status === "unpaid";
      if (row.variant === "resume") return membership.status === "paused";
      if (row.variant?.startsWith("offer:")) return membership.status === "active" && membership.offerId !== null && membership.offerId === row.variant.slice("offer:".length);
      return false;
    }
    case "connect_wrote": {
      // The thing the message was about is still this host's, and still of a kind the apps may point to.
      if (row.variant === "dispute_choice") {
        const [dispute] = await db.select().from(schema.disputes).where(eq(schema.disputes.id, row.aboutId));
        return Boolean(dispute) && dispute.hostId === row.userId && canChoose(dispute, now) && (await mayWriteAbout(db, dispute));
      }
      if (row.variant === "debt") {
        const [debt] = await db.select({ hostId: schema.hostDebts.hostId, paymentId: schema.hostDebts.paymentId, disputeId: schema.hostDebts.disputeId }).from(schema.hostDebts).where(eq(schema.hostDebts.id, row.aboutId));
        return Boolean(debt) && debt.hostId === row.userId && (await debtMayNotify(db, debt));
      }
      if (row.variant === "collection") {
        const [collection] = await db.select({ hostId: schema.collections.hostId }).from(schema.collections).where(eq(schema.collections.id, row.aboutId));
        return Boolean(collection) && collection.hostId === row.userId && (await mayWriteAboutCollection(db, row.aboutId));
      }
      if (row.variant === "kept" || row.variant === "kept_removed") {
        // A time a host keeps for this person. Asked afresh, as for every kind: a block or a pause may have come
        // since the notice was written. (When either stops being worth saying by the clock is the row's own end.)
        const [kept] = await db.select().from(schema.keptTimes).where(eq(schema.keptTimes.id, row.aboutId));
        if (!kept || kept.customerId !== row.userId) return false;
        // "No longer kept": for one she removed, while the two may still act with each other.
        if (row.variant === "kept_removed") return kept.endedHow === "removed" && (await mayStillAct(kept.hostId, kept.customerId));
        // "Kept": only while it can be booked right now, by the one rule her page and the booking itself use. That
        // rule also says no once she no longer offers that length, or has hidden her page from someone it no longer opens for.
        // (A notice opens the app: with the apps' memberships switched off a hidden page opens for nobody there.)
        const all = await switches();
        const offer = all.memberships === "off" || all.appMemberships === "off" ? await offerOf(kept.hostId) : await offerFor(row.userId, kept.hostId);
        return offer !== null && (await keptTimeToBook(db, { keptTimeId: kept.id, customerId: row.userId, offer, now })) !== null;
      }
      if (row.variant === "proposed") {
        // Times a host proposed to this person (plans/131): only while the proposal can still be answered by them.
        const [proposal] = await db.select().from(schema.timeProposals).where(eq(schema.timeProposals.id, row.aboutId));
        // (The one who chooses: the customer for a host's proposal, the host for a customer's, which only a booked call has.)
        const chooser = proposal ? (proposal.proposedBy === "host" ? proposal.customerId : proposal.hostId) : null;
        if (!proposal || chooser !== row.userId || proposal.endedAt !== null || proposal.expiresAt <= now) return false;
        return mayStillAct(proposal.hostId, proposal.customerId);
      }
      if (row.variant === "call_moved" || row.variant === "proposal_ran_out") {
        // A booked call moved, or nobody chose in time (plans/131, part 2): for one of the call's two people, about
        // a proposal that ended that way, while the two may still act with each other.
        const [proposal] = await db.select().from(schema.timeProposals).where(eq(schema.timeProposals.id, row.aboutId));
        if (!proposal || (row.userId !== proposal.hostId && row.userId !== proposal.customerId)) return false;
        if (proposal.endedHow !== (row.variant === "call_moved" ? "chosen" : "ran_out")) return false;
        return mayStillAct(proposal.hostId, proposal.customerId);
      }
      if (row.variant === "time_opened") {
        // A time he asked to be told about (plans/149): he still waits, may be told, and one of the times is still open for him.
        // (Loaded only here: that file reads open times, and itself writes notifications through this one.)
        const { waitNoticeStillSo } = await import("@/lib/waits/waits");
        return waitNoticeStillSo(row.eventKey, row.userId, now, await membershipsFullyOnForApps());
      }
      if (row.variant === "proposal_none") {
        // The person answered "None of these work": for the one who sent the times, while the two may still act with each other.
        const [proposal] = await db.select().from(schema.timeProposals).where(eq(schema.timeProposals.id, row.aboutId));
        const sender = proposal ? (proposal.proposedBy === "host" ? proposal.hostId : proposal.customerId) : null;
        if (!proposal || sender !== row.userId || proposal.endedHow !== "none") return false;
        return mayStillAct(proposal.hostId, proposal.customerId);
      }
      return false;
    }
    case "kept_booked": {
      // The booking of a time she kept: still hers, still a call to come, and the two may still act with each
      // other (after a block the call is cancelled a moment later, in a step of its own).
      const [booking] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, row.aboutId));
      return Boolean(booking) && booking.hostId === row.userId && booking.keptTimeId !== null && booking.stage === "accepted" && booking.startsAt > now && (await mayStillAct(booking.hostId, booking.customerId));
    }
    case "new_message":
      // The look before a new message's alert is handed over. (A touched one asks less: `mayOpenConversation`.)
      return messageStillNew(row);
    case "check_in":
      // Her reminder to check in (plans/158): still hers, its day has come, and she may still read it.
      return (await dueCheckInAbout(row.userId, row.aboutId, now)) !== null;
    case "host_available": {
      // A host this person asked to be told about is available now (plans/160): still so, in the same stretch
      // (`variant`), inside the hours they marked, and they could call her. `aboutId` is the host.
      const { nowNoticeStillSo } = await import("@/lib/waits/waits");
      return nowNoticeStillSo(row.userId, row.aboutId, row.variant, now);
    }
  }
}

/** The conversation a new message's alert is about, if this person is one of its two. */
async function conversationOfNotice(row: Pick<PhoneNotice, "userId" | "aboutId">) {
  if (!row.aboutId || !IS_ID.test(row.aboutId)) return null;
  const [conversation] = await db.select().from(schema.conversations).where(eq(schema.conversations.id, row.aboutId));
  return conversation && (conversation.hostId === row.userId || conversation.customerId === row.userId) ? conversation : null;
}

/**
 * The look before the alert about a new message is handed over
 * (plans/45-phone-apps/17b-messages-between-two-people.md, decision 19 and Astra's point 4). `variant`
 * is the message's number. All of these must hold: messages are on for the apps; the person still
 * wants these alerts; the message is still there; it is the newest one the OTHER person wrote in
 * that conversation (a later reply of the person's own does not count against it); the person has
 * not been shown it, on the website or in the app; and no block stands between the two.
 * (That the phone is still theirs, signed in, and their account open is asked before this, for
 * every kind.)
 */
async function messageStillNew(row: Pick<PhoneNotice, "userId" | "aboutId" | "variant">): Promise<boolean> {
  const number = Number(row.variant);
  if (!Number.isInteger(number) || number < 1) return false;
  if (!(await switches()).appConversations) return false;
  const conversation = await conversationOfNotice(row);
  if (!conversation) return false;
  const [person] = await db.select({ wants: schema.user.messageAlerts }).from(schema.user).where(eq(schema.user.id, row.userId));
  if (!person?.wants) return false;
  const theirs = and(eq(schema.conversationMessages.conversationId, conversation.id), ne(schema.conversationMessages.senderId, row.userId));
  const [newest] = await db.select({ number: max(schema.conversationMessages.number) }).from(schema.conversationMessages).where(theirs);
  if (newest?.number !== number) return false;
  const shownUpTo = conversation.hostId === row.userId ? conversation.hostShownNumber : conversation.customerShownNumber;
  if (shownUpTo >= number) return false;
  return !(await isBlockedEitherWay(conversation.hostId, conversation.customerId));
}

/**
 * The look when a new message's alert is touched (Astra's point 4): messages are on for the apps,
 * and the conversation is one this person may read. Not "is it still the newest, and unread": an
 * alert that was delivered must still open after its message was read elsewhere. Reading the
 * conversation then goes through its own address, with all its checks.
 */
async function mayOpenConversation(row: Pick<PhoneNotice, "userId" | "aboutId">): Promise<string | null> {
  if (!(await switches()).appConversations) return null;
  return (await conversationOfNotice(row))?.id ?? null;
}

/**
 * Writes "You have a new message." for the person a message was written to, in the sending step
 * itself, beside the message. One row for each saved message and phone, under a key of its own
 * (the conversation and the message's number): the writer silently drops a second row with the
 * same key on the same phone. Not looked at for a few seconds (see MESSAGE_ALERT_WAIT_MS).
 */
export async function queueNewMessage(tx: Writer, message: { to: string; conversationId: string; number: number; at: Date }): Promise<void> {
  await queueNotice(tx, { to: message.to, kind: "new_message", key: `message:${message.conversationId}:${message.number}`, aboutId: message.conversationId, variant: String(message.number), notBefore: new Date(message.at.getTime() + MESSAGE_ALERT_WAIT_MS) });
}

/** The kinds of payment that are a call's own money ("member_expired" is a month's, "contribution" a contribution's or a tip's). */
const IS_A_CALL = ["card", "member_call"];

/**
 * May a message "From Connect" about this money also make a notification (decision 2a)? Yes for a
 * call, paid by card or with a member's time. For a membership month itself only while memberships
 * are fully on for the apps. Never for a contribution or a tip, whatever the sentence leaves unsaid.
 * (Money a host owes back has a test of its own, `debtMayNotify` below.)
 */
export async function mayWriteAbout(reader: Pick<typeof db, "select">, money: { paymentId?: string | null; monthId?: string | null }): Promise<boolean> {
  if (money.paymentId) {
    const [payment] = await reader.select({ kind: schema.payments.kind }).from(schema.payments).where(eq(schema.payments.id, money.paymentId));
    if (!payment || payment.kind === "contribution") return false;
    return IS_A_CALL.includes(payment.kind) || membershipsFullyOnForApps(reader);
  }
  return money.monthId ? membershipsFullyOnForApps(reader) : false;
}

/**
 * May money a host owes back (a take-back) be shown in the phone apps? The one test for showing it
 * (plans/45-phone-apps/16b-money-owed-back.md): an entry on her earnings screen, the take-back's own
 * screen, and her objection. (A notification about it asks more: `debtMayNotify` below.)
 *
 * It asks for the kind of the share the take-back was written for. A call's (paid by card or with
 * a member's time) and a membership month's own pass. A contribution's or a tip's never does, and
 * neither does a kind this code does not know.
 *
 * A lost bank dispute over a membership month can stand behind two shares, a member's call and
 * the month's expired time. Both are that month's money and both pass alike, in every position of
 * the apps' switch for memberships: what a membership earned a host is hers to see there in every
 * position (part 16), and so is what she owes back for it.
 */
export async function debtMayReachApps(reader: Pick<typeof db, "select">, debt: { paymentId: string }): Promise<boolean> {
  const [share] = await reader.select({ kind: schema.payments.kind }).from(schema.payments).where(eq(schema.payments.id, debt.paymentId));
  return Boolean(share) && NAMED_KINDS.includes(share.kind);
}

/**
 * May a message "From Connect" about this take-back also make a notification, be handed to her
 * phone, and be opened from there (plan 12, decision 2a)? Only for one the apps show at all. And
 * for money of a membership month only while memberships are fully on for the apps: that is the
 * founder's rule for every notification about a month's money.
 *
 * Whether it is a month's money is read from the dispute itself, not from the share: a lost
 * dispute over a month can stand behind a member's call and the month's expired time, and both
 * follow the month's rule alike. A member's call that Connect refunded has no such dispute: it is
 * a call, in every position of the switch.
 */
export async function debtMayNotify(reader: Pick<typeof db, "select">, debt: { paymentId: string; disputeId: string | null }): Promise<boolean> {
  const [share] = await reader.select({ kind: schema.payments.kind }).from(schema.payments).where(eq(schema.payments.id, debt.paymentId));
  if (!share || !NAMED_KINDS.includes(share.kind)) return false;
  const [dispute] = debt.disputeId ? await reader.select({ monthId: schema.disputes.monthId }).from(schema.disputes).where(eq(schema.disputes.id, debt.disputeId)) : [];
  // (A month's expired time is the month's own money, whatever the take-back came from. So is the one payment of a
  // month charged in the host's name.)
  const aboutMonth = Boolean(dispute?.monthId) || share.kind === "member_expired" || share.kind === "member_month";
  return aboutMonth ? membershipsFullyOnForApps(reader) : true;
}

/** The same for a collection: it held at least one share the apps may point to. One of nothing but other earnings makes no notification. */
export async function mayWriteAboutCollection(reader: Pick<typeof db, "select">, collectionId: string): Promise<boolean> {
  const kinds = await reader
    .select({ kind: schema.payments.kind })
    .from(schema.collectionItems)
    .innerJoin(schema.payments, eq(schema.payments.id, schema.collectionItems.paymentId))
    .where(eq(schema.collectionItems.collectionId, collectionId));
  if (kinds.some((one) => IS_A_CALL.includes(one.kind))) return true;
  return kinds.some((one) => one.kind !== "contribution") && membershipsFullyOnForApps(reader);
}

/** Writes "Connect has written to you." beside a message that was written now, under the message's own key. */
export async function queueConnectWrote(tx: Writer, wrote: { to: string; key: string; cause: WroteCause; aboutId: string; expiresAt?: Date | null }): Promise<void> {
  await queueNotice(tx, { to: wrote.to, kind: "connect_wrote", key: wrote.key, aboutId: wrote.aboutId, variant: wrote.cause, expiresAt: wrote.expiresAt });
}

/**
 * Are memberships fully on for the phone apps (the website's own switch not off, and the apps' switch
 * "on")? In the two other positions nothing in the app may say where to start paying again
 * (src/lib/app-door/rules.ts, mayInApp).
 */
export async function membershipsFullyOnForApps(reader: Pick<typeof db, "select"> = db): Promise<boolean> {
  const all = await switches(reader);
  return all.memberships !== "off" && all.appMemberships === "on";
}

/** A refund request with the host of its call. */
async function refundRequestOf(requestId: string) {
  const [found] = await db
    .select({ request: schema.refundRequests, hostId: schema.calls.hostId })
    .from(schema.refundRequests)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.refundRequests.callId))
    .where(eq(schema.refundRequests.id, requestId));
  return found ?? null;
}

/** Does this person still get reminders: they have not switched them off, and their account is neither paused nor closed? */
async function wantsReminders(userId: string): Promise<boolean> {
  const [person] = await db.select({ on: schema.user.reminderEmails, pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, userId));
  return Boolean(person?.on) && !person.pausedAt && !person.closedAt;
}

const backoff = (attempts: number) => Math.min(10 * MINUTE, 5_000 * 2 ** Math.max(0, attempts - 1));

/** For a check script: only these people's rows, so that a run touches nothing but what it made. */
export type Only = { userIds: string[] };

/**
 * Claims one row that is due, so that no other helper touches it for a while. A row a dead helper
 * left in "sending" is taken again: a notification may arrive twice, and must not be lost for that.
 */
async function claimOne(now: Date, only?: Only): Promise<PhoneNotice | undefined> {
  return db.transaction(async (tx) => {
    const [due] = await tx
      .select({ id: notices.id })
      .from(notices)
      .where(
        and(
          or(and(eq(notices.status, "queued"), lte(notices.nextAttemptAt, now), lte(notices.notBefore, now)), and(eq(notices.status, "sending"), lte(notices.leaseUntil, now))),
          only ? inArray(notices.userId, only.userIds) : undefined,
        ),
      )
      // Someone asking for a call now goes first: it is only worth anything for two minutes, and rows are handed over one at a time.
      .orderBy(sql`(${notices.kind} = 'now_request') desc`, notices.nextAttemptAt)
      .limit(1)
      .for("update", { skipLocked: true });
    if (!due) return undefined;
    // The hold runs from the real clock, however long the round has been going.
    const [row] = await tx.update(notices).set({ status: "sending", leaseUntil: new Date(Date.now() + LEASE_MS) }).where(eq(notices.id, due.id)).returning();
    return row;
  });
}

/** Only the helper that holds the lease writes what became of a row. */
const held = (row: PhoneNotice) => and(eq(notices.id, row.id), eq(notices.status, "sending"), eq(notices.leaseUntil, row.leaseUntil!));
const settle = (row: PhoneNotice, values: Partial<typeof notices.$inferInsert>) => db.update(notices).set({ ...values, leaseUntil: null }).where(held(row));

/**
 * One round of sending. Rows past their time are closed whether or not sending is set up. With no
 * setting for the outside service (and no stand-in handed in), nothing is sent and the rows wait.
 *
 * Each row is looked at and handed over by itself, at the real clock of that moment: nothing that
 * was looked at waits in memory while other rows are looked at, so a phone that changed hands or a
 * request that was answered a moment ago is not sent to. Returns how many the service took.
 *
 * Each is written in the language of the account it goes to, as the account keeps it at this moment. (The
 * founder's list of open languages is read at most once in a round, and not at all for an English account.)
 */
export async function deliverPhoneNotices(now: Date, transport?: Transport, only?: Only): Promise<number> {
  const mine = only ? inArray(notices.userId, only.userIds) : undefined;
  await db
    .update(notices)
    .set({ status: "expired", leaseUntil: null })
    .where(and(or(eq(notices.status, "queued"), and(eq(notices.status, "sending"), lte(notices.leaseUntil, now))), lte(notices.expiresAt, now), mine));
  if (!transport && !phoneNoticesConfigured()) return 0;
  const service = transport ?? expoTransport;
  // The receiver's language: one look-up for this round, asked for each row outside any database step.
  const languages = receiverLanguages();

  let taken = 0;
  for (let handled = 0; handled < BATCH; handled++) {
    const row = await claimOne(now, only);
    if (!row) break;
    // The look before sending, at this very moment.
    const at = new Date(Math.max(now.getTime(), Date.now()));
    if (row.expiresAt && row.expiresAt <= at) {
      await settle(row, { status: "expired" });
      continue;
    }
    const stands = await phoneStands(row, at);
    const phone = stands?.phone ?? null;
    // Her reminder to check in waits while she is in a call (plans/158; the founder, 19 December 2026): it was not
    // written during one, and one that is sent late (the service was busy) is put back, not given up.
    if (phone && row.kind === "check_in" && (await inACall(row.userId, at))) {
      await settle(row, { status: "queued", nextAttemptAt: new Date(at.getTime() + IN_CALL_WAIT_MS) });
      continue;
    }
    // The account's language is asked BEFORE the last look at whether the event still stands, so that nothing
    // waits between that look and the hand-over (as before the words had a language).
    const language = phone && isNoticeKind(row.kind) ? await languages.of(stands?.account) : null;
    if (!phone || !isNoticeKind(row.kind) || language === null || !(await stillSo(row, at))) {
      await settle(row, { status: "not_wanted", lastError: phone ? "no longer so at the moment of sending" : "the phone or its sign-in no longer stands" });
      continue;
    }
    // Written now, in the account's language: the row kept the event, not the words.
    const words = noticeWords(row.kind, row.variant, noticeSaid(language));
    const attempts = row.attempts + 1;
    let answer;
    try {
      const answers = await service.send([
        {
          to: phone.address,
          title: words.title,
          body: words.body,
          // Only the notice's own id travels: what it is about is asked of the server when it is touched.
          data: { notice: row.id },
          urgent: words.urgent,
          expiresAt: row.expiresAt,
          sound: words.urgent ? NOW_SOUND : "default",
          channelId: words.urgent ? NOTICE_CHANNELS.urgent : (words.channel ?? NOTICE_CHANNELS.ordinary),
        },
      ]);
      if (answers.length !== 1) throw new Error("the service's answer does not match what was sent");
      answer = answers[0];
    } catch (error) {
      // The request failed. A busy service is tried again soon, then more slowly; so is anything else, a few times,
      // before the row is given up. (A row with a time of its own ends with that time, whatever was tried.)
      const busy = error instanceof ServiceBusy;
      console.error(`[phone notices] the service did not take a notification (${error instanceof Error ? error.message : "unknown error"})`);
      if (!busy && attempts >= TRIES) await settle(row, { status: "refused", attempts, lastError: "the service refused the request" });
      else await settle(row, { status: "queued", attempts, nextAttemptAt: new Date(Date.now() + backoff(attempts)), lastError: busy ? "the service was busy" : "the service refused the request" });
      // The service is not answering as it should: the rest of this round would fare no better.
      break;
    }
    if (answer.kind === "taken") {
      taken++;
      await settle(row, { status: "taken", ticketId: answer.ticketId, takenAt: at, receiptAfter: new Date(at.getTime() + RECEIPT_AFTER_MS), attempts });
    } else if (answer.kind === "dead") {
      // The address is dead: that registration ends, and nothing more is sent to it. The two in one step, so a
      // helper that stops in between does not leave a dead address open.
      await db.transaction(async (tx) => {
        await tx.update(notices).set({ status: "refused", lastError: "the address is dead", attempts, leaseUntil: null }).where(held(row));
        await endInStep(tx, row.phoneId, "dead_address", at);
      });
    } else {
      // Any other refusal says nothing against the phone: it stays.
      await settle(row, { status: "refused", lastError: answer.reason.slice(0, 200), attempts });
    }
  }
  return taken;
}

/**
 * Asks the outside service what became of what it took: Apple or Google accepted it, the address
 * is dead (that registration ends), or it was refused for another reason (the phone stays). A
 * ticket the service has no word about is asked again later, and after a day is left as "unknown".
 */
export async function checkPhoneReceipts(now: Date, transport?: Transport, only?: Only): Promise<number> {
  if (!transport && !phoneNoticesConfigured()) return 0;
  const service = transport ?? expoTransport;
  const waiting = await db
    .select()
    .from(notices)
    .where(and(eq(notices.status, "taken"), lte(notices.receiptAfter, now), only ? inArray(notices.userId, only.userIds) : undefined))
    .limit(RECEIPT_BATCH);
  const asked = waiting.filter((row) => row.ticketId);
  if (asked.length === 0) return 0;
  let receipts;
  try {
    receipts = await service.receipts(asked.map((row) => row.ticketId!));
  } catch (error) {
    console.error(`[phone notices] could not ask what became of ${asked.length} notification(s) (${error instanceof Error ? error.message : "unknown error"})`);
    // Asked again later, not on every round; and what the service kept for a day at most is not asked for after it.
    for (const row of asked) {
      const old = row.takenAt && now.getTime() - row.takenAt.getTime() > RECEIPTS_KEPT_MS;
      await db
        .update(notices)
        .set(old ? { status: "unknown", lastError: "the service never said what became of it" } : { receiptAfter: new Date(now.getTime() + RECEIPT_AFTER_MS) })
        .where(and(eq(notices.id, row.id), eq(notices.status, "taken")));
    }
    return 0;
  }
  for (const row of asked) {
    const receipt = receipts.get(row.ticketId!);
    const still = and(eq(notices.id, row.id), eq(notices.status, "taken"));
    if (!receipt) {
      const old = row.takenAt && now.getTime() - row.takenAt.getTime() > RECEIPTS_KEPT_MS;
      await db.update(notices).set(old ? { status: "unknown", lastError: "the service never said what became of it" } : { receiptAfter: new Date(now.getTime() + RECEIPT_AFTER_MS) }).where(still);
    } else if (receipt.kind === "accepted") {
      await db.update(notices).set({ status: "accepted" }).where(still);
    } else if (receipt.kind === "dead") {
      await db.transaction(async (tx) => {
        await tx.update(notices).set({ status: "refused", lastError: "the address is dead" }).where(still);
        await endInStep(tx, row.phoneId, "dead_address", now);
      });
    } else {
      await db.update(notices).set({ status: "refused", lastError: receipt.reason.slice(0, 200) }).where(still);
    }
  }
  return asked.length;
}

/**
 * Where a touched notification leads in the app: a screen that asks the server itself, by its
 * name, and for a screen about one thing that thing's id, which is the signed-in person's own.
 */
export type NoticeTarget =
  | { screen: "now" }
  | { screen: "requests" }
  | { screen: "booking"; id: string }
  | { screen: "call"; id: string }
  | { screen: "results"; id: string }
  | { screen: "membership"; id: string }
  | { screen: "wrote"; words: string }
  /** Money she owes back: the screen of that one take-back. */
  | { screen: "owed"; id: string }
  /** A bank dispute that waits for her choice: the screen of that one dispute. */
  | { screen: "dispute"; id: string }
  /** A time a host keeps for this person: the booking screen for that very kept time, on her page. */
  | { screen: "kept"; handle: string; id: string }
  /** A host's page. */
  | { screen: "host"; handle: string }
  /** A new message: the conversation's own screen. */
  | { screen: "conversation"; id: string }
  /** Times that were proposed (plans/131): the proposal's own screen. */
  | { screen: "proposal"; id: string }
  /** "People I have talked to", at one person, with her notes about them open (plans/158): by that person's mark. */
  | { screen: "people"; key: string }
  /** The home screen: for a reminder about nobody or about several people (plans/159), whose row is there. */
  | { screen: "home" };

/**
 * A notification that was touched: where it leads, for the signed-in person on the phone it was
 * sent to, or null. Null for somebody else's, for one sent to another registration (another
 * person has since signed in on that phone, this person signed in afresh, or it went to another
 * phone of theirs), and for one whose event is over. The caller says the same for all of these.
 *
 * `language`: the asker's, as the door for the apps worked it out. Only "… has written to you" answers with a
 * sentence; it is said in that language, like everything else the app is sent to show. English when left out.
 */
export async function noticeFor(person: { id: string; sessionId: string }, phoneId: string, noticeId: string, now: Date, language: Language = ENGLISH): Promise<NoticeTarget | null> {
  if (!IS_ID.test(noticeId) || !IS_ID.test(phoneId)) return null;
  const [found] = await db
    .select({ notice: notices, phone: phones })
    .from(notices)
    .innerJoin(phones, eq(phones.id, notices.phoneId))
    .where(eq(notices.id, noticeId.toLowerCase()));
  if (!found || found.notice.userId !== person.id) return null;
  // The phone that asks is the one it was sent to: its own registration, by the id that phone keeps.
  if (found.phone.id !== phoneId.toLowerCase()) return null;
  if (found.phone.endedAt || found.phone.userId !== person.id || found.phone.sessionId !== person.sessionId) return null;
  // A new message's alert has a look of its own when touched: it opens also after the message was read elsewhere.
  if (found.notice.kind === "new_message") {
    const conversationId = await mayOpenConversation(found.notice);
    return conversationId ? { screen: "conversation", id: conversationId } : null;
  }
  // So has "a host you asked about is available now" (plans/160, rule 6): touched late, it still opens her page
  // as it is then, for as long as this person may open it.
  if (found.notice.kind === "host_available") {
    const { hostHandleForNow } = await import("@/lib/waits/waits");
    const handle = found.notice.aboutId ? await hostHandleForNow(person.id, found.notice.aboutId) : null;
    return handle ? { screen: "host", handle } : null;
  }
  if (!(await stillSo(found.notice, now))) return null;
  switch (found.notice.kind as NoticeKind) {
    case "now_request":
      return { screen: "now" };
    case "requests_waiting":
    case "request_expiring":
      return { screen: "requests" };
    case "request_answered":
      return { screen: "booking", id: found.notice.aboutId! };
    case "card_failed": {
      // What is owed for a call now is paid on the call's page (plans/85, decision 8); a card for a booked call is put right on the request's.
      const [booking] = await db.select({ payAfter: schema.bookings.payAfter, callId: schema.bookings.callId }).from(schema.bookings).where(eq(schema.bookings.id, found.notice.aboutId!));
      return booking?.payAfter && booking.callId ? { screen: "call", id: booking.callId } : { screen: "booking", id: found.notice.aboutId! };
    }
    case "reminder":
      return { screen: "call", id: found.notice.aboutId! };
    case "refund_asked":
    case "refund_answered":
    case "refund_decided": {
      // The call's results screen, where a refund is asked for and answered.
      const request = await refundRequestOf(found.notice.aboutId!);
      return request ? { screen: "results", id: request.request.callId } : null;
    }
    case "membership_needs_you":
      return { screen: "membership", id: found.notice.aboutId! };
    case "kept_booked":
      // The request's own page, which says that the time she kept was booked.
      return { screen: "booking", id: found.notice.aboutId! };
    case "connect_wrote": {
      if (found.notice.variant === "kept" || found.notice.variant === "kept_removed") {
        // A time a host keeps for this person leads to that very kept time; one she no longer keeps, to her page.
        const [kept] = await db.select({ id: schema.keptTimes.id, handle: schema.hostProfiles.handle }).from(schema.keptTimes).innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.keptTimes.hostId)).where(eq(schema.keptTimes.id, found.notice.aboutId!));
        if (!kept) return null;
        return found.notice.variant === "kept" ? { screen: "kept", handle: kept.handle, id: kept.id } : { screen: "host", handle: kept.handle };
      }
      // A time that opened for someone who asked to be told (plans/149) leads to her page.
      if (found.notice.variant === "time_opened") {
        const { hostHandleOfWait } = await import("@/lib/waits/waits");
        const handle = await hostHandleOfWait(found.notice.aboutId!);
        return handle ? { screen: "host", handle } : null;
      }
      // Money she owes back has a screen of its own, which asks the server itself (part 16b).
      if (found.notice.variant === "debt") return { screen: "owed", id: found.notice.aboutId! };
      // So has a bank dispute that waits for her choice (part 16c). Whether it is still hers and still waits was asked afresh above.
      if (found.notice.variant === "dispute_choice") return { screen: "dispute", id: found.notice.aboutId! };
      // Times that were proposed, and what became of them (plans/131, part 3): the proposal's own screen says how it stands.
      if (found.notice.variant === "proposed" || found.notice.variant === "proposal_none" || found.notice.variant === "call_moved" || found.notice.variant === "proposal_ran_out") return { screen: "proposal", id: found.notice.aboutId! };
      // The apps have no screen for the other messages: the app says where the message can be read.
      return { screen: "wrote", words: wroteOpened(noticeSaid(language)) };
    }
    case "new_message":
    case "host_available":
      // Answered above, by its own look.
      return null;
    case "check_in": {
      // Her reminder to check in (plans/158): that person's box on "People I have talked to", by their mark.
      // A reminder about nobody or about several people (plans/159) has no one box to open: the home screen, where
      // its row is.
      const people = await dueCheckInAbout(person.id, found.notice.aboutId!, now);
      if (!people) return null;
      if (people.length !== 1) return { screen: "home" };
      const { contactKey } = await import("@/lib/app-door/people");
      return { screen: "people", key: contactKey(person.id, people[0]) };
    }
  }
}
