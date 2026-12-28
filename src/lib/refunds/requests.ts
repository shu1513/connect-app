/**
 * A customer asks for a refund; the host answers.
 *
 * One request per call, asked after the call and within 24 hours of its start. Before the money is
 * taken, the host's answer decides what is taken: in full, less, or nothing,
 * for each charge of the call. After that, an answer is a "no" or a refund
 * with the refund tool. Who may decide does not change: the host, or the
 * founder in the host's place.
 *
 * Every step that changes a request runs with the call's row locked, the same
 * lock the taking of the money uses (src/lib/payments/take.ts). So whichever
 * was written down first, the answer or the automatic charge, is what happens.
 */
import { isOwn, OWN_REFUSAL } from "@/lib/admin/levels";
import { createHash } from "node:crypto";
import { and, asc, eq, gt, inArray, isNull, like, lt, ne, or, sql } from "drizzle-orm";
import { memberPartOf } from "@/lib/membership/part-call";
import { isFrozen } from "@/lib/membership/rules";
import { db, schema } from "@/db";
import type { Call, Payment, RefundRequest } from "@/db/schema";
import { lockPayment, type Tx } from "@/lib/payments/operations";
import { owedFor } from "@/lib/payments/owed";
import { ASK_WINDOW_MS, COLLECT_AFTER_REQUEST_MS, DEADLINE_CUSHION_MS } from "@/lib/payments/rules";
import { heldOrdinary, isDecided, ordinaryPayments, settleOrdinaryCharges, timingOfCall } from "@/lib/payments/take";
import { lockMonthsOfCall } from "@/lib/membership/locks";
import { oneOf } from "@/lib/one-of";
import { automaticAnswer } from "@/lib/quality-member/auto-answer";
import { loadServerRecord } from "@/lib/quality-member/save";
import { shownGrades, summarise, type PersonQuality, type QualitySummary } from "@/lib/quality/summary";
import type { StillNeeded } from "@/lib/still-needed";
import { receiverLanguages } from "@/lib/receiver-language";
import { answerLabel, type AnswerLine } from "./email-words";
import { queueAnswerEmail, queueAutoAnswer, queueClosedEmail, queueRequestEmail, queueRequestReminder } from "./emails";
import { CALL_NOT_FOUND, checkedAnswer, RequestError, typedCents, type Choice, type GivenAnswer } from "./rules";
import { APP_NAME } from "@/lib/home/app-name";
import { refundRowsInOrder, type RefundRow } from "@/lib/home/refund-row";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import { REFUND_REFUSALS } from "./refusal-words";
import { refundStatusWord } from "./status-words";

const REMOVED = "(Removed: the texts of a refund request are kept for one year, or longer while a case about it is open.)";

// The error a step refuses with, and the check of one charge's answer, are plain rules (rules.ts): the phone app's
// address asks them before anything is saved, and they are tested without a database.
export { CALL_NOT_FOUND, checkedAnswer, RequestError, typedCents, type Choice, type GivenAnswer };

export const NOTE_MAX = 300;
export const MESSAGE_MAX = 300;
export type Reason = "connection" | "other";

type Reader = Pick<Tx, "select">;

// ---------------------------------------------------------------------------
// The quality record of a call
// ---------------------------------------------------------------------------

/**
 * The summary of a call's quality record as it stands now, and a short mark of
 * exactly that summary. The mark travels with the form, so that what is sent
 * is what was seen.
 */
export async function loadSummary(call: Call, reader: Reader = db): Promise<{ summary: QualitySummary; json: string; seen: string }> {
  const messages = await reader
    .select({ type: schema.attendanceEvents.type, identity: schema.attendanceEvents.participantIdentity, sessionId: schema.attendanceEvents.participantSessionId, time: schema.attendanceEvents.providerTime, payload: schema.attendanceEvents.payload })
    .from(schema.attendanceEvents)
    .where(eq(schema.attendanceEvents.callId, call.id))
    .orderBy(asc(schema.attendanceEvents.providerTime), asc(schema.attendanceEvents.id));
  const notes = await reader.select().from(schema.qualityNotes).where(eq(schema.qualityNotes.callId, call.id));
  // A call ended with the call's button ("End call now") stops at that moment.
  const end = call.safetyEndedAt && call.safetyEndedAt < call.endsAt ? call.safetyEndedAt : call.endsAt;
  // The trusted record, which is what the two people are shown (plans/173): what the video service told the hidden member.
  // A grade counts only while the person was connected, as the lines under the table say they were.
  const base = summarise({ hostId: call.hostId, customerId: call.customerId, start: call.startsAt, end, messages, notes });
  const stays = (person: PersonQuality) => person.connections.map((one) => ({ from: Date.parse(one.from), until: one.until ? Date.parse(one.until) : end.getTime() }));
  const server = await loadServerRecord(call, reader, { host: stays(base.host), customer: stays(base.customer) });
  const summary: QualitySummary = { ...base, server: { any: server.any, host: server.host, customer: server.customer } };
  const json = JSON.stringify(summary);
  // The mark is of what a person is shown and of nothing else: the connections and the grades in the table. While
  // there is a trusted record, what the browsers reported is saved beside it but not shown, so a note from a browser
  // does not make the record "changed".
  const shown = JSON.stringify({ callSeconds: summary.callSeconds, host: summary.host.connections, customer: summary.customer.connections, grades: shownGrades(summary) });
  return { summary, json, seen: createHash("sha256").update(shown).digest("hex").slice(0, 24) };
}

// ---------------------------------------------------------------------------
// Where a request stands
// ---------------------------------------------------------------------------

/** Whether a refund of this call, started after the request, has gone through. That answers a request too. */
async function refundedSince(reader: Reader, callId: string, askedAt: Date): Promise<boolean> {
  const [done] = await reader
    .select({ id: schema.refunds.id })
    .from(schema.refunds)
    .innerJoin(schema.payments, eq(schema.payments.id, schema.refunds.paymentId))
    .where(and(eq(schema.payments.callId, callId), eq(schema.refunds.status, "done"), gt(schema.refunds.createdAt, askedAt)))
    .limit(1);
  return Boolean(done);
}

/** A request counts as answered once the host answered or declined, the founder closed it, or a refund started after it went through. */
/** Said while a refund of the call has no outcome yet: it may still become the answer. */
export const REFUND_ON_ITS_WAY = REFUND_REFUSALS.onItsWay;

/**
 * A refund of this call was started after the request and has no outcome yet. It is not an answer yet, and it may
 * become one: until then the request takes no "no" and no second refund from the answer box (Astra, 24 December
 * 2026: a "no refund" email could be followed by the refund).
 */
export async function refundOnItsWay(callId: string, askedAt: Date, reader: Reader = db): Promise<boolean> {
  const [begun] = await reader
    .select({ id: schema.refunds.id })
    .from(schema.refunds)
    .innerJoin(schema.payments, eq(schema.payments.id, schema.refunds.paymentId))
    .where(and(eq(schema.payments.callId, callId), eq(schema.refunds.status, "in_progress"), gt(schema.refunds.createdAt, askedAt)))
    .limit(1);
  return Boolean(begun);
}

export async function isAnswered(request: RefundRequest, reader: Reader = db): Promise<boolean> {
  return request.status !== "asked" || (await refundedSince(reader, request.callId, request.askedAt));
}

export type RequestView = {
  request: RefundRequest;
  /** The answers given before the money was taken, one per charge. */
  answers: Array<{ paymentId: string; choice: Choice; maxCents: number | null }>;
  answered: boolean;
  /** The charges an answer can still change: on hold, not under review, nothing written down for them yet. */
  open: Payment[];
  /** With open charges: until when an answer costs nothing. */
  answerBy: Date | null;
  /** Nothing is on hold and nothing was charged for this call any more: there is nothing to refund. */
  nothingAtStake: boolean;
  /**
   * Money of this call is still on hold, but an answer here cannot change it right now: its record is
   * under review at Connect, or the charge is just being taken. It has not been taken yet.
   */
  beingDecided: boolean;
};

/**
 * Whether any payment of this call is still on hold, whatever the reason. Not time set aside in a month the bank
 * took for good (its dispute was lost): that never moves again, and must not keep a card charge of the same call
 * (plans/169: the card's part; time added by card) from being collected for ever.
 */
async function anyOnHold(reader: Reader, callId: string): Promise<boolean> {
  const [held] = await reader
    .select({ id: schema.payments.id })
    .from(schema.payments)
    .where(and(eq(schema.payments.callId, callId), eq(schema.payments.status, "held"), sql`not exists (select 1 from ${schema.membershipMonths} lost where lost.id = ${schema.payments.monthId} and lost.dispute = 'lost')`))
    .limit(1);
  return Boolean(held);
}

/** Whether any money of this call is on hold or was taken. */
export async function moneyAtStake(reader: Reader, callId: string): Promise<boolean> {
  const [paid] = await reader
    .select({ id: schema.payments.id })
    .from(schema.payments)
    .where(and(eq(schema.payments.callId, callId), inArray(schema.payments.status, ["held", "charged"])))
    .limit(1);
  return Boolean(paid);
}

/** The call's ordinary charges on hold for which nothing has been written down yet. */
async function openCharges(reader: Reader, callId: string): Promise<Payment[]> {
  const held = await heldOrdinary(reader, callId);
  if (held.length === 0) return [];
  const busy = await reader
    .select({ paymentId: schema.moneyOperations.paymentId })
    .from(schema.moneyOperations)
    .where(and(inArray(schema.moneyOperations.paymentId, held.map((p) => p.id)), eq(schema.moneyOperations.status, "started")));
  const taken = new Set(busy.map((row) => row.paymentId));
  return held.filter((payment) => !taken.has(payment.id));
}

/**
 * The short status of the refund request of each of these calls, for "Past calls" (status-words.ts): only the calls
 * that have a request are in the answer. The caller hands in calls of the person who is looking, and both people of
 * a call read the same words. A page of calls at a time: one question when none of them has a request, four otherwise.
 * `language`: the reader's, in which the words are said (the area "refund"); English without.
 */
export async function refundStatusOf(callIds: string[], language: Language = ENGLISH): Promise<Map<string, string>> {
  const said = new Map<string, string>();
  if (callIds.length === 0) return said;
  const requests = await db
    .select({ id: schema.refundRequests.id, callId: schema.refundRequests.callId, status: schema.refundRequests.status, askedAt: schema.refundRequests.askedAt })
    .from(schema.refundRequests)
    .where(inArray(schema.refundRequests.callId, callIds));
  if (requests.length === 0) return said;
  const [answers, payments] = await Promise.all([
    db.select({ requestId: schema.refundRequestAnswers.requestId, choice: schema.refundRequestAnswers.choice }).from(schema.refundRequestAnswers).where(inArray(schema.refundRequestAnswers.requestId, requests.map((r) => r.id))),
    db
      .select({ id: schema.payments.id, callId: schema.payments.callId, status: schema.payments.status, chargedCents: schema.payments.chargedCents, refundedCents: schema.payments.refundedCents })
      .from(schema.payments)
      .where(inArray(schema.payments.callId, requests.map((r) => r.callId))),
  ]);
  const given = payments.length > 0 ? await db.select({ paymentId: schema.refunds.paymentId, createdAt: schema.refunds.createdAt }).from(schema.refunds).where(and(inArray(schema.refunds.paymentId, payments.map((p) => p.id)), eq(schema.refunds.status, "done"))) : [];
  const { status } = words(language, "refund");
  for (const request of requests) {
    const own = payments.filter((p) => p.callId === request.callId);
    const ids = new Set(own.map((p) => p.id));
    const word = refundStatusWord(
      {
        status: request.status,
        answers: answers.filter((a) => a.requestId === request.id).map((a) => a.choice),
        // The rule of `isAnswered`: a refund started after the request.
        refundedSince: given.some((refund) => ids.has(refund.paymentId) && refund.createdAt.getTime() > request.askedAt.getTime()),
        leftCents: own.filter((p) => p.status === "charged").reduce((sum, p) => sum + (p.chargedCents ?? 0) - p.refundedCents, 0),
        stillHeld: own.some((p) => p.status === "held"),
        // The rule of `moneyAtStake`.
        atStake: own.some((p) => p.status === "held" || p.status === "charged"),
      },
      status,
    );
    if (word) said.set(request.callId, word);
  }
  return said;
}

/**
 * What the call's record gives for one charge on hold right now; null while the record is not final. The one rule
 * for the amount on the host's answer form (results.ts) and for the amount a partial refund is taken off.
 */
export async function recordCentsOf(call: Call, held: Payment, now: Date, reader: Reader = db): Promise<number | null> {
  // The same rule the money step asks (owed.ts): also "the whole booking" after the customer ended the call himself.
  return recordCentsFrom(await owedFor(call, held, now, reader), held);
}

/** The same, from an answer of `owedFor` that was already asked for. */
export function recordCentsFrom(owed: Awaited<ReturnType<typeof owedFor>>, held: Pick<Payment, "kind" | "payAfter" | "bookedCents">): number | null {
  const byRecord = owed.is === "amount" ? owed.cents : null;
  // Never more than was set aside for a call paid from a membership.
  // (Nor more than the bank agreed to for a stretch of a call that is paid for afterwards: plans/85.)
  return byRecord !== null && (held.kind === "member_call" || held.payAfter) ? Math.min(byRecord, held.bookedCents) : byRecord;
}

export async function requestViewOf(call: Pick<Call, "id" | "startsAt">): Promise<RequestView | null> {
  const [request] = await db.select().from(schema.refundRequests).where(eq(schema.refundRequests.callId, call.id));
  if (!request) return null;
  const answers = await db.select().from(schema.refundRequestAnswers).where(eq(schema.refundRequestAnswers.requestId, request.id));
  const open = request.status === "asked" ? await openCharges(db, call.id) : [];
  // The call's shared moments (take.ts): a call booked from a membership has them without any card hold.
  const timing = open.length > 0 ? await timingOfCall(db, call, request.askedAt) : null;
  return {
    request,
    answers: answers.map((a) => ({ paymentId: a.paymentId, choice: a.choice as Choice, maxCents: a.maxCents })),
    answered: await isAnswered(request),
    open,
    answerBy: timing?.answerBy ?? null,
    nothingAtStake: !(await moneyAtStake(db, call.id)),
    beingDecided: open.length === 0 && (await anyOnHold(db, call.id)),
  };
}

/**
 * Why each of these calls keeps its money from being collected, if it does: a
 * request that is not answered, or an answer that is still being applied to one
 * of the call's charges (so one charge is not collected while another is being adjusted).
 */
export async function requestHolds(reader: Reader, callIds: string[]): Promise<Map<string, "request" | "answer_applying">> {
  const holds = new Map<string, "request" | "answer_applying">();
  if (callIds.length === 0) return holds;
  const requests = await reader.select().from(schema.refundRequests).where(inArray(schema.refundRequests.callId, callIds));
  for (const request of requests) {
    if (request.status === "asked") {
      // Only while money of the call is on hold or was taken. A request with nothing at stake can send nothing back,
      // and nobody is shown it to answer (`needsAnAnswer`): it would hold for ever, and with a member's call the
      // whole month of a host who is paid in her own name (collect.ts).
      if (!(await refundedSince(reader, request.callId, request.askedAt)) && (await moneyAtStake(reader, request.callId))) holds.set(request.callId, "request");
    } else if (isDecided(request) && (await anyOnHold(reader, request.callId))) {
      // Also when a charge of the call has come under the founder's review meanwhile: the answer is not finished.
      holds.set(request.callId, "answer_applying");
    }
  }
  return holds;
}

// ---------------------------------------------------------------------------
// Asking
// ---------------------------------------------------------------------------

/**
 * Until when the customer of this call can ask, or null if they cannot (any
 * more): a paid call that took place, not cancelled, no request yet, inside
 * the 24 hours counted from its start. `now` may be up to 3 minutes past the moment shown, so a
 * request sent in the last seconds still counts.
 *
 * Asking opens at the booked end. A call that was ended with "End call now" is over at that moment,
 * so asking opens then, for either reason (plans/77-bad-connection-refund.md): a customer who left
 * a broken call after 5 of 30 minutes does not wait 25 minutes to say so.
 */
export async function askBy(call: Call, now: Date, reader: Reader = db): Promise<Date | null> {
  const opensAt = call.endedNowBy && call.safetyEndedAt && call.safetyEndedAt < call.endsAt ? call.safetyEndedAt : call.endsAt;
  if (call.cancelledAt || now < opensAt) return null;
  const [existing] = await reader.select({ id: schema.refundRequests.id }).from(schema.refundRequests).where(eq(schema.refundRequests.callId, call.id));
  if (existing) return null;
  // Something must be at stake: money on hold or money taken.
  if (!(await moneyAtStake(reader, call.id))) return null;
  const timing = (await heldOrdinary(reader, call.id)).length > 0 ? await timingOfCall(reader, call, null) : null;
  const until = timing?.askBy ?? new Date(call.startsAt.getTime() + ASK_WINDOW_MS);
  return now.getTime() < until.getTime() + DEADLINE_CUSHION_MS ? until : null;
}

const clean = (text: string | null | undefined, max: number) => (text ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/**
 * The customer asks. For "connection issue" the customer has looked at
 * the call's quality record first: `seen` is the mark of the summary their
 * page showed. If the record is no longer that one, nothing is sent and
 * "changed" comes back, so the page can show it as it now is and ask again.
 *
 * With the hidden member's switch "on", a request about the connection whose record is clear is
 * answered by the app itself in this same step (plans/77-bad-connection-refund.md): the request is
 * saved as answered by Connect with "charge nothing" for every charge, and both people are told
 * ("answered" comes back). Either that, or the ordinary request and its invitation to the host
 * ("sent"). Never both.
 */
export async function askForRefund(input: { callId: string; customerId: string; reason: string; note: string; seen: string | null; now?: Date }): Promise<"sent" | "changed" | "answered"> {
  if (input.reason !== "connection" && input.reason !== "other") throw new RequestError(REFUND_REFUSALS.chooseReason);
  const note = clean(input.note, NOTE_MAX);
  if (input.reason === "other" && note.length === 0) throw new RequestError(REFUND_REFUSALS.writeSentence);

  const outcome = await db.transaction(async (tx): Promise<"sent" | "changed" | "answered"> => {
    // A member's call: its months first, in the order every step that settles a call uses. So a bank inquiry
    // about the month cannot freeze it between the look below and the answer the app may save. (Nothing for a call paid by card.)
    await lockMonthsOfCall(tx, input.callId);
    const [call] = await tx.select().from(schema.calls).where(eq(schema.calls.id, input.callId)).for("update");
    if (!call || call.customerId !== input.customerId) throw new RequestError(CALL_NOT_FOUND);
    // Then the call's payments, in the order every other step uses. A charge that is being recorded at this very
    // moment waits for this request and then sees it, or is finished before the date below is set. Either way its
    // date is never the one of a call nobody asked about.
    const payments = await tx.select({ id: schema.payments.id }).from(schema.payments).where(eq(schema.payments.callId, call.id)).orderBy(asc(schema.payments.id));
    for (const { id } of payments) await lockPayment(tx, id);
    const now = input.now ?? new Date();
    if (!(await askBy(call, now, tx))) throw new RequestError(REFUND_REFUSALS.tooLate);

    // Worked out once more at the moment of sending: a late message from the video service can still change it.
    const record = await loadSummary(call, tx);
    if (input.reason === "connection" && input.seen !== record.seen) return "changed";

    // A clear case answers itself. Decided here, with the locks this step already holds.
    const open = await openCharges(tx, call.id);
    const auto = input.reason === "connection" ? await automaticAnswer(tx, { call, now, all: await ordinaryPayments(tx, call.id), open }) : null;

    const [request] = await tx
      .insert(schema.refundRequests)
      .values({
        callId: call.id,
        customerId: input.customerId,
        reason: input.reason,
        note,
        summary: record.json,
        askedAt: now,
        // Decided by Connect, with no person named: nobody at Connect took part.
        // (`autoNoticeShown: 0`: her home page gets the row "… requested and got an automatic refund", plans/177, part 1.)
        ...(auto ? { status: "answered", decidedAs: "admin", decidedAt: now, autoRecord: JSON.stringify(auto), autoNoticeShown: 0 } : {}),
      })
      .returning();
    if (auto) {
      // Every charge of the call was open (the rule asks for that): "charge nothing" for each. The money is let go
      // right after this step, by the code that carries out a host's own answer.
      for (const payment of open) await tx.insert(schema.refundRequestAnswers).values({ requestId: request.id, paymentId: payment.id, choice: "nothing", maxCents: null });
      await queueAutoAnswer(tx, call, request, auto);
      return "answered";
    }
    // Money of this call that was already taken (a charge the founder made after a review) had been given the
    // date of a call nobody asked about. Now somebody has asked: it waits the 2 days of a call with a request,
    // like a charge taken after the request. The date only ever moves later, and nothing of this call can have
    // been collected yet: that is not possible before asking is over.
    const withRequest = new Date(call.endsAt.getTime() + COLLECT_AFTER_REQUEST_MS);
    await tx
      .update(schema.payments)
      .set({ transferDueAt: withRequest })
      .where(and(eq(schema.payments.callId, call.id), eq(schema.payments.status, "charged"), inArray(schema.payments.transferStatus, ["not_due", "due"]), lt(schema.payments.transferDueAt, withRequest)));
    const answerBy = open.length > 0 ? ((await timingOfCall(tx, call, now))?.answerBy ?? null) : null;
    await queueRequestEmail(tx, call, request, answerBy ? { answerBy } : (await anyOnHold(tx, call.id)) ? "being_decided" : "taken");
    return "sent";
  });
  // Carried out at once, as a host's answer is. If this fails or the app stops here, the helper carries the saved answer out.
  if (outcome === "answered") {
    await settleOrdinaryCharges(input.callId, input.now ?? new Date()).catch((error) => console.error(`[refunds] could not apply the app's own answer on call ${input.callId} yet; the helper will`, error));
  }
  return outcome;
}

// ---------------------------------------------------------------------------
// Answering
// ---------------------------------------------------------------------------

/** The customer of a call, for the record of staff steps: the person a decision on their request was done to. */
export async function customerOf(callId: string): Promise<string | null> {
  const [call] = await db.select({ customerId: schema.calls.customerId }).from(schema.calls).where(eq(schema.calls.id, callId));
  return call?.customerId ?? null;
}

/** The call and its request, both locked, for someone allowed to decide: the call's host, or the founder. */
async function lockedForDeciding(tx: Tx, input: { callId: string; by: string; as: "host" | "admin" }): Promise<{ call: Call; request: RefundRequest }> {
  // Always in this order: the call, then its payments, then the request.
  const [call] = await tx.select().from(schema.calls).where(eq(schema.calls.id, input.callId)).for("update");
  if (!call || (input.as === "host" && call.hostId !== input.by)) throw new RequestError(CALL_NOT_FOUND);
  // Nobody decides, as staff, the request of a call they were in (plans/178-admin-for-a-support-team.md, part 3).
  if (input.as === "admin" && isOwn(input.by, call.hostId, call.customerId)) throw new RequestError(OWN_REFUSAL);
  const payments = await tx.select({ id: schema.payments.id }).from(schema.payments).where(eq(schema.payments.callId, call.id)).orderBy(asc(schema.payments.id));
  for (const { id } of payments) await lockPayment(tx, id);
  const [request] = await tx.select().from(schema.refundRequests).where(eq(schema.refundRequests.callId, call.id)).for("update");
  if (!request) throw new RequestError(REFUND_REFUSALS.noRequest);
  // The first answer stands. A later one cannot replace it or send a second email. A refund that went
  // through is an answer too (and with the payments locked, none can complete while this is decided).
  if (await isAnswered(request, tx)) throw new RequestError(REFUND_REFUSALS.alreadyAnswered);
  return { call, request };
}

/**
 * The answer before the money is taken: for each charge of the call, in full,
 * less, or nothing. It is saved first, in one locked step, and only then
 * carried out. If the money was already taken (or its taking already written
 * down), nothing is saved: an answer is then a refund or a "no".
 */
export async function answerRequest(input: { callId: string; by: string; as: "host" | "admin"; answers: GivenAnswer[]; message: string | null; now?: Date }): Promise<void> {
  const message = clean(input.message, MESSAGE_MAX) || null;
  await db.transaction(async (tx) => {
    const { call, request } = await lockedForDeciding(tx, input);
    // A call that is paid for afterwards (plans/85-call-now-pay-after.md): for a few minutes after it, its last
    // part still waits for the bank to be asked. An answer now would leave that part out, and it would be charged
    // in full. So the answer waits until every part has been asked for.
    // The same for a call paid partly with member time (plans/169) whose card step is still being asked about (the
    // member ended it before its start): an answer now would cover his minutes alone.
    const [waiting] = call.payAfter || (await memberPartOf(tx, call.id)) !== null
      ? await tx.select({ id: schema.payments.id }).from(schema.payments).where(and(eq(schema.payments.callId, call.id), eq(schema.payments.status, "awaiting_payment"), isNull(schema.payments.unpaidAt))).limit(1)
      : [];
    if (waiting) throw new RequestError(REFUND_REFUSALS.stillWorkedOut);
    const open = await openCharges(tx, call.id);
    if (open.length === 0) {
      if (await anyOnHold(tx, call.id)) throw new RequestError(REFUND_REFUSALS.beingDecided, { app: APP_NAME });
      throw new RequestError(REFUND_REFUSALS.alreadyTaken);
    }

    const lines: AnswerLine[] = [];
    const memberPartId = (await memberPartOf(tx, call.id))?.payment.id ?? null;
    for (const [index, payment] of open.entries()) {
      // What the record gives for this charge right now, as her screen showed it: a partial refund is taken off that.
      const { choice, maxCents } = checkedAnswer(payment, input.answers, await recordCentsOf(call, payment, input.now ?? new Date(), tx));
      await tx.insert(schema.refundRequestAnswers).values({ requestId: request.id, paymentId: payment.id, choice, maxCents });
      // What the charge is called in the email with the answer: handed over by what it IS, and written there in the customer's language.
      // (The amount in the money of the charge's own payment: plans/182, part 10.)
      lines.push({ label: answerLabel(payment, memberPartId, index + 1), choice, maxCents, currency: payment.currency });
    }
    await tx
      .update(schema.refundRequests)
      .set({ status: "answered", decidedBy: input.by, decidedAs: input.as, decidedAt: input.now ?? new Date(), message })
      .where(eq(schema.refundRequests.id, request.id));
    await queueAnswerEmail(tx, call, request, { by: input.as, lines, message });
  });
  // Carried out at once. If this fails or the app stops here, the helper carries the saved answer out: it is never replaced by "in full".
  await settleOrdinaryCharges(input.callId, input.now ?? new Date()).catch((error) => console.error(`[refunds] could not apply the answer on call ${input.callId} yet; the helper will`, error));
}

/** A "no" after the money was taken. (Before that, "no" is the answer "No refund", saved as the choice "full".) */
export async function declineRequest(input: { callId: string; by: string; as: "host" | "admin"; message: string | null; now?: Date }): Promise<void> {
  const message = clean(input.message, MESSAGE_MAX) || null;
  await db.transaction(async (tx) => {
    const { call, request } = await lockedForDeciding(tx, input);
    if ((await openCharges(tx, call.id)).length > 0) throw new RequestError(REFUND_REFUSALS.notTakenYet);
    if (await anyOnHold(tx, call.id)) throw new RequestError(REFUND_REFUSALS.nothingToDecline);
    if (await refundOnItsWay(call.id, request.askedAt, tx)) throw new RequestError(REFUND_ON_ITS_WAY);
    await tx
      .update(schema.refundRequests)
      .set({ status: "declined", decidedBy: input.by, decidedAs: input.as, decidedAt: input.now ?? new Date(), message })
      .where(eq(schema.refundRequests.id, request.id));
    await queueClosedEmail(tx, call, request, { how: "declined", by: input.as, message });
  });
}

/** The founder closes a request, for a host who has gone silent for good. The host's payment can then go ahead. */
export async function closeRequest(input: { callId: string; adminId: string; now?: Date }): Promise<void> {
  await db.transaction(async (tx) => {
    const { call, request } = await lockedForDeciding(tx, { callId: input.callId, by: input.adminId, as: "admin" });
    await tx
      .update(schema.refundRequests)
      .set({ status: "closed", decidedBy: input.adminId, decidedAs: "admin", decidedAt: input.now ?? new Date() })
      .where(eq(schema.refundRequests.id, request.id));
    await queueClosedEmail(tx, call, request, { how: "closed", by: "admin", message: null });
  });
  // If the money was still on hold, it is now taken in full.
  await settleOrdinaryCharges(input.callId, input.now ?? new Date()).catch((error) => console.error(`[refunds] could not take the money on call ${input.callId} yet; the helper will`, error));
}

// ---------------------------------------------------------------------------
// The helper's part, and the founder's list
// ---------------------------------------------------------------------------

/** One reminder to the host, halfway through their time, while their answer can still lower the charge. */
export async function writeAnswerReminders(now: Date): Promise<void> {
  const waiting = await db
    .select({ request: schema.refundRequests, call: schema.calls })
    .from(schema.refundRequests)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.refundRequests.callId))
    .where(and(eq(schema.refundRequests.status, "asked"), gt(schema.refundRequests.askedAt, new Date(now.getTime() - 3 * 24 * 3_600_000))));
  // Each reminder is written in its host's language: one look-up of receivers' languages for the whole round.
  const languages = receiverLanguages();
  for (const { request, call } of waiting) {
    const answerBy = (await openCharges(db, call.id)).length > 0 ? (await timingOfCall(db, call, request.askedAt))?.answerBy : null;
    if (!answerBy) continue; // the money was taken: nothing left to hurry for
    const halfway = (request.askedAt.getTime() + answerBy.getTime()) / 2;
    if (now.getTime() < halfway || now >= answerBy) continue;
    await queueRequestReminder(db, call, request, answerBy, languages);
  }
}

/**
 * Whether a request still waits for an answer. One on a call for which nothing was charged in the end (a hold
 * released after a review) needs none. The founder's list and the removing of a deleted person's details
 * (profiles/wiping.ts) both ask this.
 */
export function needsAnAnswer(view: RequestView | null): view is RequestView {
  return view !== null && !view.answered && !view.nothingAtStake;
}

/** Every request still waiting for an answer, oldest first, read on its own. For the founder. */
export async function unansweredRequests(): Promise<Array<{ request: RefundRequest; call: Call; view: RequestView }>> {
  const rows = await db
    .select({ request: schema.refundRequests, call: schema.calls })
    .from(schema.refundRequests)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.refundRequests.callId))
    .where(eq(schema.refundRequests.status, "asked"))
    .orderBy(asc(schema.refundRequests.askedAt));
  const list = [];
  for (const { request, call } of rows) {
    const view = await requestViewOf(call);
    if (needsAnAnswer(view)) list.push({ request, call, view });
  }
  return list;
}

/**
 * The requests about this host's own calls that she can answer right now: the rows "Sam asked for a refund" on her
 * home page (the founder, 24 December 2026). By the rule of the box on the call's page: a request that still needs
 * an answer (`needsAnAnswer`) and is not "still being decided" (then there is nothing for her to answer yet). Not
 * one the app answered by itself, and not one whose time has merely passed: after the money was taken she can still
 * refund or say no, so it stays, without a time to answer by. In the page's order (`refundRowsInOrder`).
 *
 * Asked by the host's id alone, whatever her page's state and wherever her calendar is looking: a request about a
 * past call is often the only hosting matter she has left.
 *
 * Her home page is read often, and a request keeps the status "asked" for ever when a refund answered it or nothing
 * was charged in the end. So the one question leaves those out by itself (the rules of `isAnswered` and
 * `moneyAtStake`, which `requestViewOf` then applies once more), and only requests that really wait are looked at
 * one by one: the oldest twenty. A host with more than that sees the next ones as she answers.
 *
 * A member's month that the bank froze has no time to answer by (the call's page and her emails say none either:
 * nothing of that month moves, whatever she answers), so the row is there without that line.
 */

const ROWS_AT_MOST = 20;

/** Whether every one of these open charges is time set aside in a member's month that the bank froze. */
async function allFrozen(open: Payment[]): Promise<boolean> {
  const monthIds = open.flatMap((p) => (p.kind === "member_call" && p.monthId ? [p.monthId] : []));
  if (monthIds.length === 0 || monthIds.length < open.length) return false;
  const months = await db.select({ id: schema.membershipMonths.id, dispute: schema.membershipMonths.dispute }).from(schema.membershipMonths).where(inArray(schema.membershipMonths.id, monthIds));
  const frozen = new Set(months.filter(isFrozen).map((month) => month.id));
  return monthIds.every((id) => frozen.has(id));
}

export async function requestsToAnswerOf(hostId: string, now: Date): Promise<RefundRow[]> {
  const rows = await db
    .select({ call: schema.calls, name: schema.user.name })
    .from(schema.refundRequests)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.refundRequests.callId))
    .innerJoin(schema.user, eq(schema.user.id, schema.calls.customerId))
    .where(
      and(
        eq(schema.refundRequests.status, "asked"),
        eq(schema.calls.hostId, hostId),
        sql`exists (select 1 from ${schema.payments} paid where paid.call_id = ${schema.calls.id} and paid.status in ('held', 'charged'))`,
        sql`not exists (select 1 from ${schema.refunds} given join ${schema.payments} of_call on of_call.id = given.payment_id where of_call.call_id = ${schema.calls.id} and given.status = 'done' and given.created_at > ${schema.refundRequests.askedAt})`,
      ),
    )
    .orderBy(asc(schema.refundRequests.askedAt))
    .limit(ROWS_AT_MOST);
  const list: RefundRow[] = [];

  for (const { call, name } of rows) {
    const view = await requestViewOf(call);
    if (!needsAnAnswer(view) || view.beingDecided) continue;
    const answerBy = view.answerBy && view.answerBy.getTime() > now.getTime() && !(await allFrozen(view.open)) ? view.answerBy.toISOString() : null;
    list.push({ callId: call.id, name, startsAt: call.startsAt.toISOString(), askedAt: view.request.askedAt.toISOString(), answerBy });
  }
  return refundRowsInOrder(list);
}

/**
 * The summary saved with a request, and the two short texts, are kept for one year.
 *
 * `needed`: the requests to leave alone because something about their call is still open (a request that still
 * needs an answer, an open report, an undecided bank dispute): what `stillNeeded` in src/lib/still-needed.ts
 * says at this moment (plans/81-do-not-delete-yet.md, rule 1). Their texts, and the copies in their emails,
 * stay until that is over, and go at the next round after it.
 * `only`: for a check script, which touches nobody else's rows.
 */
export async function forgetOldRequests(now: Date, needed: Pick<StillNeeded, "requestIds">, only?: { requestIds: string[] }): Promise<void> {
  if (only && only.requestIds.length === 0) return;
  // In one step: if removing the copies in the emails fails, the request keeps its texts and the whole
  // removal is tried again next time. Otherwise the copies would never be found again.
  await db.transaction(async (tx) => {
    const old = await tx
      .update(schema.refundRequests)
      .set({ summary: null, note: "", message: null, autoRecord: null })
      .where(
        and(
          lt(schema.refundRequests.askedAt, new Date(now.getTime() - 365 * 24 * 3_600_000)),
          or(sql`${schema.refundRequests.summary} is not null`, ne(schema.refundRequests.note, ""), sql`${schema.refundRequests.message} is not null`, sql`${schema.refundRequests.autoRecord} is not null`),
          sql`not ${oneOf(schema.refundRequests.id, needed.requestIds)}`,
          // Asked again in the writing itself: a mark "kept for a case" that staff switched on a moment ago holds.
          sql`${schema.refundRequests.keptSince} is null`,
          only ? inArray(schema.refundRequests.id, only.requestIds) : undefined,
        ),
      )
      .returning({ id: schema.refundRequests.id });
    // The emails about the request quote the two texts. Their words go too; that each was sent stays on record.
    for (const { id } of old) await tx.update(schema.emailOutbox).set({ body: REMOVED }).where(like(schema.emailOutbox.dedupeKey, `refund-request:${id}:%`));
  });
}
