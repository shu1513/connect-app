/**
 * "Propose another time" with every time that works (plans/131-propose-all-free-times.md), part 1: a host answers a
 * waiting request with the times that work for her, and the person chooses one.
 *
 * Her open hours are always part of what she offers, as her calendar has them when the person looks; the stretches
 * stored with the proposal are the extra times she added, for this person only. Nothing is kept free: a time is
 * taken at the moment it is chosen, and whether it is still free is asked then.
 *
 * Choosing a time books it by the path a time a host keeps for one person is booked by (plans/56): the chosen start
 * becomes a kept time in the step that sends the request (`keptForProposal`, called by `askForCall`), and everything
 * after that is the kept time's own, tried code: the card, the words the person agrees to, the call.
 */
import { and, desc, eq, gt, inArray, isNotNull, isNull, max, or } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Booking, KeptTime, TimeProposal } from "@/db/schema";
import { tell } from "@/lib/messages/messages";
import { receiverLanguages } from "@/lib/receiver-language";
import { queueConnectWrote } from "@/lib/notifications/phone-notices";
import { identityState } from "@/lib/safety/identity";
import { HOST_ID_WORDS } from "@/lib/safety/identity-words";
import { mayActWith, mayStillAct } from "@/lib/safety/may-act";
import { busyOf, DECLINED_BY_HOST, endForProposal, keptOpenAt, lockCalendars, offerOf, slotInput, takenAsHost, type Offer } from "./bookings";
import { CalendarError, momentIn } from "./calendar";
import { KEPT_TIME_REFUSALS, lengthGoneOf } from "./kept-refusals";
import { earliestProposedStart, insideStretches, INVITE, PROPOSAL, proposalAnswerBy, startsInside, type Stretch, tidyStretches } from "./proposal-rules";
import { moveStarts } from "./move-call";
import { hostNoteOf } from "./host-note";
import { HOST_REQUEST_REFUSALS } from "./host-request-refusals";
import { PROPOSAL_REFUSALS as REFUSED } from "./proposal-refusals";
import { INVITE_REFUSALS } from "./invite-refusals";
import { HOST_AWAY, isUuid, keptBookableUntil, LIMITS, NOT_ANSWERED, PASSED_OVER, takenUntil, TIME_TAKEN, touches } from "./rules";
import { fitsHours, hoursAsStretches, isOpenStart, openStarts } from "./slots";
import { timesEmailFor } from "./times-email";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Reader = Pick<typeof db, "select">;

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** A proposal that can still be answered: not ended, and its time to answer has not passed. */
export function proposalOpenAt(now: Date) {
  return and(isNull(schema.timeProposals.endedAt), gt(schema.timeProposals.expiresAt, now));
}

/** How far ahead a time can be offered: as far as she can be booked. */
const latestFor = (offer: Pick<Offer, "horizonWeeks">, now: Date) => new Date(now.getTime() + offer.horizonWeeks * 7 * DAY);

/**
 * A host answers a waiting request with other times (rule 1). The request ends in this same step, as it does for
 * one proposed time today, and the person gets the one message. `stretches` are the extra times as she marked them,
 * each a start and an end on the clock of her calendar's time zone ("2027-01-06T14:00"); `zone` is the time zone
 * her screen showed, and if her calendar has another one by now nothing is proposed.
 *
 * Refused, with a sentence for her: the request no longer waits, is for a call right now, she is not active or has
 * not passed the identity check, the two may no longer act with each other, she no longer offers that length, or
 * there is nothing at all the person could choose (no open hours ahead and no extra time long enough).
 */
export async function proposeTimes(input: { hostId: string; bookingId: string; stretches: Array<{ start: string; end: string }>; zone: string; now: Date; note?: string | null }): Promise<TimeProposal> {
  return sendTimes(input, false);
}

/**
 * A host invites a person whose request to her ended without a call (plans/155-away-pause-invitation-and-note.md,
 * rules 13 to 22): the same times, the same form and the same checks as `proposeTimes`, for the length he asked
 * for. The request has ended already, so nothing ends here and its history stays as it is. Whether he can be
 * invited (rules 13 to 16) and whether she has room for one more (rule 20) are asked with both calendars locked: a
 * list she opened on day 29 sends nothing on day 31.
 */
export async function inviteAfterRequest(input: { hostId: string; bookingId: string; stretches: Array<{ start: string; end: string }>; zone: string; now: Date; note?: string | null }): Promise<TimeProposal> {
  return sendTimes(input, true);
}

async function sendTimes(input: { hostId: string; bookingId: string; stretches: Array<{ start: string; end: string }>; zone: string; now: Date; note?: string | null }, invite: boolean): Promise<TimeProposal> {
  const { hostId, now } = input;
  const [seen] = isUuid(input.bookingId)
    ? await db
        .select({ id: schema.bookings.id, customerId: schema.bookings.customerId })
        .from(schema.bookings)
        .where(and(eq(schema.bookings.id, input.bookingId), eq(schema.bookings.hostId, hostId)))
    : [];
  if (!seen) throw new CalendarError(invite ? INVITE_REFUSALS.notInvitable : KEPT_TIME_REFUSALS.proposeNotWaiting);
  const [calendar] = await db.select({ timeZone: schema.hostCalendars.timeZone }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId));
  if (!calendar) throw new CalendarError(KEPT_TIME_REFUSALS.cannotBeBooked);
  if (calendar.timeZone !== input.zone) throw new CalendarError(INVITE_REFUSALS.zoneChanged);
  if (!Array.isArray(input.stretches) || input.stretches.length > PROPOSAL.stretchesAtMost) throw new CalendarError(REFUSED.tooManyStretches, { most: PROPOSAL.stretchesAtMost });
  // Her own words with the times (plans/155, rule 23): kept on the proposal, apart from the message, which stays as it is.
  const note = hostNoteOf(input.note);
  // (In English this is `HOST_NOTE_WORDS.tooLong` of ./host-note.ts, to the letter: a test holds the two together.)
  if (note === undefined) throw new CalendarError(HOST_REQUEST_REFUSALS.noteTooLong, { max: LIMITS.noteMax });
  const marked: Stretch[] = input.stretches.map((one) => ({ startsAt: momentIn(calendar.timeZone, String(one?.start ?? "")) ?? new Date(NaN), endsAt: momentIn(calendar.timeZone, String(one?.end ?? "")) ?? new Date(NaN) }));

  return db.transaction(async (tx) => {
    await lockCalendars(tx, [hostId, seen.customerId]);
    // A block takes both calendars' locks; pausing or closing an account changes the person's own row. Both rows are
    // held until this step is over, so neither can come in between "the two may act" and the message (as `holdForNote` does).
    await tx.select({ id: schema.user.id }).from(schema.user).where(inArray(schema.user.id, [hostId, seen.customerId])).for("share");
    const [request] = await tx.select().from(schema.bookings).where(eq(schema.bookings.id, seen.id)).for("update");
    if (invite) {
      // Rules 13 to 16, by the list's own reader: this request is the one the list shows for him right now.
      if (!(await invitableFor(tx, hostId, now, request.customerId)).some((one) => one.booking.id === request.id)) throw new CalendarError(INVITE_REFUSALS.notInvitable);
      const open = await tx.$count(schema.timeProposals, and(eq(schema.timeProposals.hostId, hostId), eq(schema.timeProposals.invitation, true), proposalOpenAt(now)));
      if (open >= INVITE.openAtMost) throw new CalendarError(INVITE_REFUSALS.tooMany, { most: INVITE.openAtMost });
    } else {
      if (request.stage !== "waiting" || !request.respondBy || request.respondBy <= now) throw new CalendarError(KEPT_TIME_REFUSALS.proposeNotWaiting);
      if (request.source === "now") throw new CalendarError(KEPT_TIME_REFUSALS.proposeNotNow);
    }
    const [me] = await tx.select({ pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, hostId));
    if (!me || me.pausedAt || me.closedAt) throw new CalendarError(KEPT_TIME_REFUSALS.proposeNotActive);
    if (!(await mayStillAct(hostId, request.customerId, tx))) throw new CalendarError(KEPT_TIME_REFUSALS.proposeNoLonger);
    const offer = await offerOf(hostId, tx);
    if (!offer || !offer.canTakePaid) throw new CalendarError(KEPT_TIME_REFUSALS.cannotBeBooked);
    // Her calendar as it is now, under the lock: the extra times were read on the clock her screen showed.
    if (offer.timeZone !== input.zone) throw new CalendarError(INVITE_REFUSALS.zoneChanged);
    if (!offer.lengths.includes(request.lengthMinutes)) {
      const gone = lengthGoneOf(request.lengthMinutes);
      throw new CalendarError(gone.sentence, gone.values);
    }
    // The person books a proposed time with no second yes from her, as a kept time: only after the identity check (plans/82).
    if (!(await identityState(hostId, tx)).passed) throw new CalendarError(HOST_ID_WORDS.refusedKeep);

    const extra = tidyStretches(marked, { lengthMinutes: request.lengthMinutes, earliest: earliestProposedStart(now), latest: latestFor(offer, now) });

    // (An invitation ends nothing: its request has ended, and stays as it is.)
    if (!invite && !(await endForProposal(tx, { bookingId: request.id, hostId, now }))) throw new CalendarError(KEPT_TIME_REFUSALS.proposeNotWaiting);
    const expiresAt = proposalAnswerBy({ now });
    const [proposal] = await tx.insert(schema.timeProposals).values({ hostId, customerId: request.customerId, proposedBy: "host", bookingId: request.id, lengthMinutes: request.lengthMinutes, expiresAt, invitation: invite, note, createdAt: now }).returning();
    if (extra.length > 0) await tx.insert(schema.timeProposalStretches).values(extra.map((one) => ({ proposalId: proposal.id, startsAt: one.startsAt, endsAt: one.endsAt })));
    // Something must be there for the person to choose, by the one rule their page uses: an open time of hers other
    // than the one they asked for, or a start inside an extra time at which neither of the two is taken. With
    // nothing, the whole step is undone: the request waits as before.
    if ((await proposedStarts(tx, proposal, offer, now)).length === 0) throw new CalendarError(REFUSED.nothingToChoose);

    const [to] = await tx.select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, timeZone: schema.user.timeZone, language: schema.user.language }).from(schema.user).where(eq(schema.user.id, request.customerId));
    const key = `proposal:${proposal.id}:sent`;
    // The message and its email: in the language and the time zone of the person who chooses, never the host's
    // who sends (plans/171, part 5, piece 5c).
    const language = await receiverLanguages(tx).of(to);
    const written = timesEmailFor(to, language).sent({ host: offer.displayName, minutes: request.lengthMinutes, until: expiresAt, invitation: invite });
    const told = await tell(tx, { to, key, subject: written.subject, text: written.text, path: proposalPath(proposal.id), emailExpiresAt: expiresAt, language });
    if (told) await queueConnectWrote(tx, { to: request.customerId, key, cause: "proposed", aboutId: proposal.id, expiresAt });
    return proposal;
  });
}

/** The page on which a proposal is answered. It carries the proposal's id and nothing else that counts. */
export function proposalPath(proposalId: string): string {
  return `/proposals/${proposalId}`;
}

/** The extra times of a proposal, in order of time. */
async function stretchesOf(reader: Reader, proposalId: string): Promise<Stretch[]> {
  const rows = await reader.select({ startsAt: schema.timeProposalStretches.startsAt, endsAt: schema.timeProposalStretches.endsAt }).from(schema.timeProposalStretches).where(eq(schema.timeProposalStretches.proposalId, proposalId));
  return rows.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

/**
 * A host's proposal that this person can answer right now, or null: it is theirs, it is open, it answers a request
 * (part 1), the two may still act with each other, and she can be booked for that length. Null says nothing about
 * why: from outside, a proposal that fails looks like one that never was.
 */
export async function proposalToChoose(reader: Reader, input: { proposalId: string; customerId: string; offer: Offer; now: Date }): Promise<TimeProposal | null> {
  if (!isUuid(input.proposalId)) return null;
  const [proposal] = await reader.select().from(schema.timeProposals).where(and(eq(schema.timeProposals.id, input.proposalId), proposalOpenAt(input.now)));
  if (!proposal || proposal.proposedBy !== "host" || proposal.bookingId === null) return null;
  if (proposal.customerId !== input.customerId || proposal.hostId !== input.offer.hostId) return null;
  if (!input.offer.canTakePaid || !input.offer.lengths.includes(proposal.lengthMinutes)) return null;
  if (!(await mayStillAct(proposal.hostId, proposal.customerId, reader))) return null;
  return proposal;
}

/**
 * What she is taken for, as this proposal's person sees it: everything on her list but the kept time this same
 * proposal made when the person chose before (choosing again replaces it).
 */
async function takenBut(reader: Reader, proposal: TimeProposal, now: Date) {
  const [own] = await reader.select({ id: schema.keptTimes.id }).from(schema.keptTimes).where(and(eq(schema.keptTimes.proposalId, proposal.id), keptOpenAt(now)));
  return takenAsHost(reader, proposal.hostId, now, { exceptKeptTimeId: own?.id ?? null });
}

/**
 * The start the proposal stands in place of: the time the person asked for, which she could not do. It is never
 * offered back, though her open hours may still show it (a request takes none of her time).
 */
async function oldStartOf(reader: Reader, proposal: TimeProposal): Promise<number | null> {
  // An invitation stands in place of nothing (plans/155, rule 17): see `askedStartOf`.
  if (!proposal.bookingId || proposal.invitation) return null;
  const [request] = await reader.select({ startsAt: schema.bookings.startsAt }).from(schema.bookings).where(eq(schema.bookings.id, proposal.bookingId));
  return request?.startsAt.getTime() ?? null;
}

/**
 * For an invitation: the time he first asked for, which is offered too if it is still free (plans/155, rule 17).
 * Asked for by itself, because it may no longer be one of the starts her list shows: that list is laid out from her
 * calls, and one she had before it may be gone. Null for every other proposal.
 */
async function askedStartOf(reader: Reader, proposal: TimeProposal): Promise<Date | null> {
  if (!proposal.bookingId || !proposal.invitation) return null;
  const [request] = await reader.select({ startsAt: schema.bookings.startsAt }).from(schema.bookings).where(eq(schema.bookings.id, proposal.bookingId));
  return request?.startsAt ?? null;
}

/**
 * Every start the person can choose right now, soonest first, each marked when it is one of the extra times (not one
 * of her usual open times): her open times for that length, and the quarters of an hour inside the extra times at
 * which she is not taken (her break after the call counted). Starts at which the person is taken themselves are left out.
 */
export async function proposedStarts(reader: Reader, proposal: TimeProposal, offer: Offer, now: Date): Promise<Array<{ startsAt: Date; extra: boolean }>> {
  const taken = await takenBut(reader, proposal, now);
  const length = proposal.lengthMinutes;
  const hers = slotInput(offer, taken, length, now);
  const usual = openStarts(hers);
  const asked = await askedStartOf(reader, proposal);
  if (asked && !usual.some((start) => start.getTime() === asked.getTime()) && fitsHours(asked, hers)) usual.push(asked);
  const usualAt = new Set(usual.map((start) => start.getTime()));
  const extra = startsInside(await stretchesOf(reader, proposal.id), length, earliestProposedStart(now)).filter((start) => {
    if (usualAt.has(start.getTime())) return false;
    const until = new Date(start.getTime() + (length + offer.breakMinutes) * MINUTE);
    return !taken.some((entry) => touches(entry, start, until));
  });
  const own = await busyOf(reader, proposal.customerId, now);
  const old = await oldStartOf(reader, proposal);
  // The person is taken as the sending counts it: their own calls and requests, and the minutes kept free after a call.
  const free = (start: Date) => start.getTime() !== old && !own.some((entry) => touches(entry, start, takenUntil(new Date(start.getTime() + length * MINUTE))));
  return [...usual.map((startsAt) => ({ startsAt, extra: false })), ...extra.map((startsAt) => ({ startsAt, extra: true }))].filter((one) => free(one.startsAt)).sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

/** Whether this start is one the proposal offers right now, as far as her side goes: one of her open times, or inside an extra time while she is not taken. */
export async function proposedStartOffered(reader: Reader, proposal: TimeProposal, offer: Offer, startsAt: Date, now: Date): Promise<boolean> {
  if (Number.isNaN(startsAt.getTime()) || startsAt.getTime() === (await oldStartOf(reader, proposal))) return false;
  const taken = await takenBut(reader, proposal, now);
  const hers = slotInput(offer, taken, proposal.lengthMinutes, now);
  if (isOpenStart(startsAt, hers)) return true;
  // The time he first asked for, for an invitation: judged by itself (`askedStartOf`).
  if ((await askedStartOf(reader, proposal))?.getTime() === startsAt.getTime() && fitsHours(startsAt, hers)) return true;
  if (startsAt < earliestProposedStart(now) || !insideStretches(startsAt, proposal.lengthMinutes, await stretchesOf(reader, proposal.id))) return false;
  const until = new Date(startsAt.getTime() + (proposal.lengthMinutes + offer.breakMinutes) * MINUTE);
  return !taken.some((entry) => touches(entry, startsAt, until));
}

/**
 * The person chose this start: it becomes a kept time, inside the step that sends the request, with both calendars
 * locked (`askForCall`). A start chosen earlier from the same proposal is given up. Null when the proposal can no
 * longer be answered by this person or does not offer that start any more. Whether the kept time can be booked is
 * then asked by the one rule for that, like every kept time (`keptTimeToBook`).
 *
 * The kept time lasts as long as a card step does, and never past the proposal's own end or the last moment a
 * kept time with this start can be booked: someone who chooses a
 * time, begins typing a card and walks away holds her time for half an hour, not for a day. The proposal stays
 * open, so they can choose again.
 */
export async function keptForProposal(tx: Tx, input: { proposalId: string; customerId: string; offer: Offer; startsAt: Date; now: Date }): Promise<KeptTime | null> {
  const proposal = await proposalToChoose(tx, input);
  if (!proposal || !(await proposedStartOffered(tx, proposal, input.offer, input.startsAt, input.now))) return null;
  await tx.update(schema.keptTimes).set({ endedAt: input.now, endedHow: "removed" }).where(and(eq(schema.keptTimes.proposalId, proposal.id), isNull(schema.keptTimes.endedAt)));
  const [kept] = await tx.insert(schema.keptTimes).values({ hostId: proposal.hostId, customerId: proposal.customerId, startsAt: input.startsAt, lengthMinutes: proposal.lengthMinutes, expiresAt: new Date(Math.min(proposal.expiresAt.getTime(), input.now.getTime() + LIMITS.cardStepMinutes * MINUTE, keptBookableUntil({ startsAt: input.startsAt }).getTime())), proposalId: proposal.id }).returning();
  return kept;
}

/** The kept time a proposal made was booked: the proposal has been answered. Inside the step that makes the call. */
export async function proposalChosen(tx: Tx, keptTimeId: string, at: Date): Promise<void> {
  const [kept] = await tx.select({ proposalId: schema.keptTimes.proposalId }).from(schema.keptTimes).where(eq(schema.keptTimes.id, keptTimeId));
  if (kept?.proposalId) await tx.update(schema.timeProposals).set({ endedAt: at, endedHow: "chosen" }).where(and(eq(schema.timeProposals.id, kept.proposalId), isNull(schema.timeProposals.endedAt)));
}

/**
 * A proposal ends without a time chosen: the person answers "None of these work", or the one who sent it takes it
 * back. A time the person had chosen and not yet booked is given up with it. The other one is told once, while the
 * two may still act with each other. Refused when it can no longer be answered (it ended, or its time ran out).
 */
export async function endProposal(input: { proposalId: string; personId: string; how: "none" | "taken_back"; now: Date }): Promise<{ about: "request" | "call" }> {
  const { now } = input;
  const [seen] = isUuid(input.proposalId) ? await db.select().from(schema.timeProposals).where(eq(schema.timeProposals.id, input.proposalId)) : [];
  const sender = seen ? (seen.proposedBy === "host" ? seen.hostId : seen.customerId) : null;
  const chooser = seen ? (seen.proposedBy === "host" ? seen.customerId : seen.hostId) : null;
  // "None of these work" is the answer of the one who chooses; taking back is for the one who sent it.
  if (!seen || input.personId !== (input.how === "none" ? chooser : sender)) throw new CalendarError(REFUSED.notOpen);
  await db.transaction(async (tx) => {
    // The locks choosing a time holds: a proposal is either answered with a time or ended, never both.
    await lockCalendars(tx, [seen.hostId, seen.customerId]);
    const [ended] = await tx.update(schema.timeProposals).set({ endedAt: now, endedHow: input.how }).where(and(eq(schema.timeProposals.id, seen.id), proposalOpenAt(now))).returning();
    if (!ended) throw new CalendarError(REFUSED.notOpen);
    await tx.update(schema.keptTimes).set({ endedAt: now, endedHow: "removed" }).where(and(eq(schema.keptTimes.proposalId, ended.id), isNull(schema.keptTimes.endedAt)));
    if (!(await mayStillAct(ended.hostId, ended.customerId, tx))) return;
    const toId = input.how === "none" ? sender! : chooser!;
    const [to] = await tx.select({ id: schema.user.id, email: schema.user.email, timeZone: schema.user.timeZone, language: schema.user.language }).from(schema.user).where(eq(schema.user.id, toId));
    const [customer] = await tx.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, ended.customerId));
    const [host] = await tx.select({ displayName: schema.hostProfiles.displayName, handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, ended.hostId));
    if (!to || !customer || !host) return;
    // Who the message names: the other one, as the reader knows them.
    const other = toId === ended.hostId ? customer.name : host.displayName;
    const key = `proposal:${ended.id}:${input.how}`;
    // A proposal for a booked call (part 2): the call stays as it is, and the message leads to it. Written in the
    // language of the one who is told, never of the one who answered or took back (plans/171, part 5, piece 5c).
    const language = await receiverLanguages(tx).of(to);
    const written = timesEmailFor(to, language).ended({ other, how: input.how, about: ended.callId ? "call" : "request" });
    const told = await tell(tx, {
      to,
      key,
      subject: written.subject,
      text: written.text,
      path: ended.callId ? `/calls/${ended.callId}` : toId === ended.hostId ? "/host/requests" : `/h/${host.handle}`,
      // Worth telling for a day from the answer itself, not until the proposal's own end: an answer given in its
      // last minute would otherwise never be sent.
      emailExpiresAt: new Date(now.getTime() + DAY),
      language,
    });
    // On the phone too, for the answer "None of these work" (rule 12). Taking back needs none: the first notice goes quiet by itself.
    if (told && input.how === "none") await queueConnectWrote(tx, { to: toId, key, cause: "proposal_none", aboutId: ended.id, expiresAt: new Date(now.getTime() + DAY) });
  });
  return { about: seen.callId ? "call" : "request" };
}

/**
 * A request that ended without a call from her side (plans/155, rule 13): she did not answer, she said no, one of
 * her calls took the time, or it was waiting when she was paused for being away. Only one that had reached her, for
 * a later time. Not one the customer took back, one that ended at the card step or with a block or a closed account,
 * a request for a call now, or one she answered with other times (those times were her answer).
 */
function endedFromHerSide() {
  const b = schema.bookings;
  return and(
    eq(b.source, "customer"),
    isNotNull(b.requestedAt),
    isNull(b.callId),
    or(
      and(eq(b.stage, "ran_out"), inArray(b.endedReason, [NOT_ANSWERED, TIME_TAKEN])),
      and(eq(b.stage, "declined"), inArray(b.endedReason, [DECLINED_BY_HOST, TIME_TAKEN, HOST_AWAY])),
      and(eq(b.stage, "passed_over"), inArray(b.endedReason, [PASSED_OVER.ownCall, PASSED_OVER.anotherRequest])),
    ),
  );
}

/**
 * The people a host can invite right now (plans/155, rules 13 to 16), each once, with his newest request that
 * counts; whoever's request ended last comes first. The one place that decides it: her list is drawn from it, and
 * the sending asks it again for the one person, with both calendars locked (`onlyCustomerId`).
 *
 * A person is on it when that request ended within the last 30 days (rule 14) and was made after any invitation
 * she sent him before (rule 15: once invited he is off the list, whatever became of the invitation, until he asks
 * again). Not while he has a request waiting with her, a call coming with her, or times from her still open, and
 * not across a block or with a closed or paused account (rule 16).
 */
export async function invitableFor(reader: Reader, hostId: string, now: Date, onlyCustomerId?: string): Promise<Array<{ booking: Booking; customerName: string }>> {
  const b = schema.bookings;
  const p = schema.timeProposals;
  const rows = await reader
    .select({ booking: b, customerName: schema.user.name })
    .from(b)
    .innerJoin(schema.user, eq(schema.user.id, b.customerId))
    .where(and(eq(b.hostId, hostId), endedFromHerSide(), gt(b.endedAt, new Date(now.getTime() - INVITE.withinDays * DAY)), onlyCustomerId ? eq(b.customerId, onlyCustomerId) : undefined))
    .orderBy(desc(b.requestedAt), desc(b.createdAt));
  const newest = new Map<string, (typeof rows)[number]>();
  for (const row of rows) if (!newest.has(row.booking.customerId)) newest.set(row.booking.customerId, row);
  const ids = [...newest.keys()];
  if (ids.length === 0) return [];
  // (One question after the other: inside the sending these run on the one connection that holds the locks.)
  const invited = await reader.select({ customerId: p.customerId, at: max(p.createdAt) }).from(p).where(and(eq(p.hostId, hostId), eq(p.invitation, true), inArray(p.customerId, ids))).groupBy(p.customerId);
  const invitedAt = new Map(invited.map((one) => [one.customerId, one.at]));
  const waiting = await reader.select({ id: b.customerId }).from(b).where(and(eq(b.hostId, hostId), inArray(b.customerId, ids), eq(b.stage, "waiting")));
  const coming = await reader
    .select({ id: schema.calls.customerId })
    .from(schema.calls)
    .where(and(eq(schema.calls.hostId, hostId), inArray(schema.calls.customerId, ids), isNull(schema.calls.cancelledAt), isNull(schema.calls.safetyEndedAt), gt(schema.calls.endsAt, now)));
  const proposed = await reader.select({ id: p.customerId }).from(p).where(and(eq(p.hostId, hostId), inArray(p.customerId, ids), eq(p.proposedBy, "host"), proposalOpenAt(now)));
  const kept = await reader.select({ id: schema.keptTimes.customerId }).from(schema.keptTimes).where(and(eq(schema.keptTimes.hostId, hostId), inArray(schema.keptTimes.customerId, ids), keptOpenAt(now)));
  const taken = new Set([...waiting, ...coming, ...proposed, ...kept].map((one) => one.id));
  const may = await mayActWith(hostId, ids, reader);
  return [...newest.values()]
    .filter(({ booking }) => {
      const before = invitedAt.get(booking.customerId);
      return may.has(booking.customerId) && !taken.has(booking.customerId) && !(before && booking.requestedAt && before >= booking.requestedAt);
    })
    .sort((a, b2) => (b2.booking.endedAt?.getTime() ?? 0) - (a.booking.endedAt?.getTime() ?? 0));
}

/** The proposals a host has sent that can still be answered, soonest end first, each with the name of the person it is for: her own list on the requests page. */
export async function openProposalsOfHost(hostId: string, now: Date): Promise<Array<{ id: string; name: string; expiresAt: Date }>> {
  const rows = await db
    .select({ id: schema.timeProposals.id, name: schema.user.name, expiresAt: schema.timeProposals.expiresAt })
    .from(schema.timeProposals)
    .innerJoin(schema.user, eq(schema.user.id, schema.timeProposals.customerId))
    .where(and(eq(schema.timeProposals.hostId, hostId), eq(schema.timeProposals.proposedBy, "host"), proposalOpenAt(now)));
  return rows.sort((a, b) => a.expiresAt.getTime() - b.expiresAt.getTime());
}

export type ProposalPage =
  /** Not this person's, or no such proposal. */
  | { kind: "none" }
  | {
      kind: "found";
      proposal: TimeProposal;
      /** Who is looking: the one who chooses, or the one who sent it. */
      role: "chooser" | "sender";
      host: { userId: string; handle: string; displayName: string };
      /** The other person's name, as the one looking knows them. */
      otherName: string;
      /** "open", or how it is over: a time was chosen, none worked, it was taken back, or the time to answer ran out. */
      /** "replaced": only for a booked call's proposal, when newer times were sent or the call moved by another proposal. */
      state: "open" | "chosen" | "none" | "taken_back" | "ran_out" | "replaced";
      /** What the proposal is about: a request that was answered with other times (part 1), or a booked call that would move (part 2). */
      about: "request" | "call";
      /** A booked call's start as it is now, while its proposal can be chosen from; null otherwise. */
      callStartsAt: Date | null;
      /** Once a time was chosen: the page of the call that came of it (or of the call that moved), with its start. */
      chosen: { href: string; startsAt: Date } | null;
      /** For the one who chooses, while it is open and a time can be chosen at all: every start that can be chosen now. */
      starts: Array<{ startsAt: Date; extra: boolean }>;
      /** For the one who chooses while it is open: false when no time can be chosen any more (she cannot be booked; the call can no longer be moved). */
      canChoose: boolean;
    };

/** What the page of one proposal shows to the person looking. It decides nothing that choosing a time does not decide again. */
/**
 * The proposal a message on the Messages page is about, read from the message's key ("proposal:<id>:sent", as
 * `proposeTimes` writes it), or null for every other message. That message shows the times themselves (the founder,
 * 15 December 2026: "so no extra clicking or extra screen jump").
 */
/** The Messages page, opened at the message of this proposal. */
export function messagesPathOf(proposalId: string): string {
  return `/messages?proposal=${encodeURIComponent(proposalId)}`;
}

export function proposalOfMessage(key: string): string | null {
  const id = /^proposal:(.+):sent$/.exec(key)?.[1];
  return id && isUuid(id) ? id : null;
}

export async function proposalPage(personId: string, proposalId: string, now: Date): Promise<ProposalPage> {
  if (!isUuid(proposalId)) return { kind: "none" };
  const [proposal] = await db.select().from(schema.timeProposals).where(eq(schema.timeProposals.id, proposalId));
  if (!proposal || (personId !== proposal.hostId && personId !== proposal.customerId)) return { kind: "none" };
  const [host] = await db.select({ userId: schema.hostProfiles.userId, handle: schema.hostProfiles.handle, displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, proposal.hostId));
  const [customer] = await db.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, proposal.customerId));
  if (!host || !customer) return { kind: "none" };
  const sender = proposal.proposedBy === "host" ? proposal.hostId : proposal.customerId;
  const role = personId === sender ? "sender" : "chooser";
  // ("replaced": only a proposal for a booked call. Newer times were sent, or the call moved by another proposal.)
  const over = proposal.endedHow === "chosen" || proposal.endedHow === "none" || proposal.endedHow === "taken_back" || proposal.endedHow === "replaced" ? proposal.endedHow : proposal.endedAt !== null || proposal.expiresAt <= now ? "ran_out" : null;
  const choosing = over === null && role === "chooser";
  // A booked call (part 2): the one rule for which starts can be chosen is the choosing step's own (`moveStarts`).
  if (proposal.callId) {
    const [call] = await db.select({ startsAt: schema.calls.startsAt, cancelledAt: schema.calls.cancelledAt, safetyEndedAt: schema.calls.safetyEndedAt }).from(schema.calls).where(eq(schema.calls.id, proposal.callId));
    const movable = choosing && Boolean(call) && !call.cancelledAt && !call.safetyEndedAt && call.startsAt > now && (await mayStillAct(proposal.hostId, proposal.customerId));
    return {
      kind: "found",
      proposal,
      role,
      host,
      otherName: personId === proposal.hostId ? customer.name : host.displayName,
      state: over ?? "open",
      about: "call",
      callStartsAt: movable ? call.startsAt : null,
      chosen: over === "chosen" && proposal.movedTo ? { href: `/calls/${proposal.callId}`, startsAt: proposal.movedTo } : null,
      starts: movable ? await moveStarts(db, proposal, now) : [],
      canChoose: movable,
    };
  }
  const offer = choosing ? await offerOf(proposal.hostId) : null;
  const mine = offer ? await proposalToChoose(db, { proposalId: proposal.id, customerId: personId, offer, now }) : null;
  // The call a chosen time became: the request that was sent for the proposal's kept time and went through.
  const [chosen] =
    over === "chosen"
      ? await db
          .select({ bookingId: schema.bookings.id, startsAt: schema.bookings.startsAt })
          .from(schema.bookings)
          .innerJoin(schema.keptTimes, eq(schema.bookings.keptTimeId, schema.keptTimes.id))
          // (Only the request that became the call: another one begun for the same kept time and left at its card step has none.)
          .where(and(eq(schema.keptTimes.proposalId, proposal.id), eq(schema.keptTimes.endedHow, "booked"), isNotNull(schema.bookings.callId)))
          .orderBy(desc(schema.bookings.createdAt))
          .limit(1)
      : [];
  return {
    kind: "found",
    proposal,
    role,
    host,
    otherName: personId === proposal.hostId ? customer.name : host.displayName,
    state: over ?? "open",
    about: "request",
    callStartsAt: null,
    chosen: chosen ? { href: `/bookings/${chosen.bookingId}`, startsAt: chosen.startsAt } : null,
    starts: mine && offer ? await proposedStarts(db, mine, offer, now) : [],
    canChoose: mine !== null,
  };
}

/**
 * What the calendar of "Propose another time" shows a host besides what she is taken for: her open hours for the
 * days ahead, as stretches of time. A hint for her eye; they are part of every proposal she sends whatever is drawn.
 */
export async function openHoursAhead(hostId: string, now: Date, known?: Offer | null): Promise<{ open: Array<{ startsAt: string; endsAt: string }>; latest: string }> {
  // (`known`: the offer as its caller may see it, a member's say, whose host has hidden her page.)
  const offer = known !== undefined ? known : await offerOf(hostId);
  if (!offer) return { open: [], latest: now.toISOString() };
  const input = slotInput(offer, [], offer.lengths[0] ?? 15, now);
  const latest = latestFor(offer, now);
  // Her hours without her time off: what is green is what a proposal really holds.
  let open = hoursAsStretches({ timeZone: input.timeZone, weekly: input.weekly, dates: input.dates, now, days: offer.horizonWeeks * 7 + 1 }).filter((one) => one.end > now && one.start < latest);
  for (const off of input.timeOff) {
    open = open.flatMap((one) => {
      if (off.end <= one.start || off.start >= one.end) return [one];
      return [...(off.start > one.start ? [{ start: one.start, end: off.start }] : []), ...(off.end < one.end ? [{ start: off.end, end: one.end }] : [])];
    });
  }
  return { open: open.map((one) => ({ startsAt: one.start.toISOString(), endsAt: one.end.toISOString() })), latest: latest.toISOString() };
}
