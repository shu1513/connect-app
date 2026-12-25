import { and, eq, gt, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { offerOf, takenAsHost } from "@/lib/booking/bookings";
import { hostNoteOfProposal } from "@/lib/booking/host-notes";
import { keepWeekFor } from "@/lib/booking/kept-times";
import { moveFactsOf, moveFormFor } from "@/lib/booking/move-call";
import { earliestProposedStart } from "@/lib/booking/proposal-rules";
import { INVITE_WORDS, MOVE_WORDS, PROPOSAL_WORDS } from "@/lib/booking/proposal-words";
import { openHoursAhead, openProposalsOfHost, proposalPage } from "@/lib/booking/proposals";
import { dayOf } from "@/lib/home/rules";
import { ZONE_WORDS, zoneName } from "@/lib/home/zone-list";
import type { Call, Payment } from "@/db/schema";
import { appHostNote } from "./connect-messages";
import type { AppCallPage, AppMoveForm, AppProposal, AppProposeTimes, AppRequests, AppTimedLine } from "./types";

/**
 * "Propose another time" with every time that works, for the phone apps (plans/131-propose-all-free-times.md,
 * part 3). Everything here reads; what is sent goes to the website's own functions (`proposeTimes`,
 * `proposeForCall`, `chooseMovedTime`, `endProposal`, and `askForCall` for a time out of a request's proposal).
 */

const TYPED = { legend: PROPOSAL_WORDS.typedLegend, day: PROPOSAL_WORDS.typedDay, from: PROPOSAL_WORDS.typedFrom, to: PROPOSAL_WORDS.typedTo, add: PROPOSAL_WORDS.typedAdd };
const zoneWords = (zone: string) => zone.replace(/_/g, " ");
const span = (one: { start: Date; end: Date }) => ({ startsAt: one.start.toISOString(), endsAt: one.end.toISOString() });

/**
 * The form on which a host answers one waiting request with other times: her open hours (green, always part of
 * what she sends) and what she is taken for. Null when she has no calendar that can be booked right now.
 */
export async function requestTimesFor(hostId: string, booking: { startsAt: Date; lengthMinutes: number }, customerName: string, now: Date, /** For an invitation (plans/155): no request ends with it, and the hint says so. */ invite = false): Promise<AppProposeTimes | null> {
  const offer = await offerOf(hostId);
  if (!offer) return null;
  const [week, hours] = await Promise.all([keepWeekFor(hostId, now, offer), openHoursAhead(hostId, now, offer)]);
  return {
    timeZone: offer.timeZone,
    today: dayOf(now, offer.timeZone),
    minutes: booking.lengthMinutes,
    opensOn: booking.startsAt.toISOString(),
    taken: week.taken,
    open: hours.open,
    earliest: week.earliest,
    latest: hours.latest,
    words: {
      // plans/171, part 2: this screen is moved by a later piece.
      zone: zoneName(ZONE_WORDS, offer.timeZone, offer.timeZone),
      included: PROPOSAL_WORDS.included(zoneWords(offer.timeZone)),
      how: PROPOSAL_WORDS.howTouch,
      keyOpen: PROPOSAL_WORDS.keyOpen,
      keyExtra: PROPOSAL_WORDS.keyExtra(customerName),
      noExtra: PROPOSAL_WORDS.noExtraTouch,
      remove: PROPOSAL_WORDS.remove,
      hint: invite ? INVITE_WORDS.hint : PROPOSAL_WORDS.hint,
      tooShort: PROPOSAL_WORDS.typedWrong(booking.lengthMinutes),
      typed: TYPED,
      send: PROPOSAL_WORDS.send(customerName),
    },
  };
}

/** "Times you proposed" on a host's list of requests: what the website's page lists, by the same function. */
export async function proposedByHost(hostId: string, now: Date): Promise<NonNullable<AppRequests["proposed"]> | null> {
  const open = await openProposalsOfHost(hostId, now);
  if (open.length === 0) return null;
  return { title: PROPOSAL_WORDS.listTitle, rows: open.map((one) => ({ id: one.id, words: PROPOSAL_WORDS.listLine(one.name), until: one.expiresAt.toISOString(), open: PROPOSAL_WORDS.listOpen })) };
}

/** For the customer of a request: the proposal its host answered it with, while he can still choose from it. */
export async function proposalForRequest(bookingId: string, customerId: string, now: Date): Promise<{ proposal: string; words: string; label: string } | null> {
  const [open] = await db
    .select({ id: schema.timeProposals.id, hostName: schema.hostProfiles.displayName, invitation: schema.timeProposals.invitation })
    .from(schema.timeProposals)
    .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.timeProposals.hostId))
    .where(and(eq(schema.timeProposals.bookingId, bookingId), eq(schema.timeProposals.customerId, customerId), eq(schema.timeProposals.proposedBy, "host"), isNull(schema.timeProposals.endedAt), gt(schema.timeProposals.expiresAt, now)))
    .limit(1);
  return open ? { proposal: open.id, words: open.invitation ? INVITE_WORDS.theirs(open.hostName) : MOVE_WORDS.theirsRequest(open.hostName), label: MOVE_WORDS.theirsChoose } : null;
}

/** What the call's screen says about moving it: the button, and a proposal that is open either way. */
export async function moveForCallPage(call: Call, personId: string, payment: Payment | null, otherName: string, now: Date): Promise<NonNullable<AppCallPage["move"]>> {
  const facts = await moveFactsOf(call, personId, payment, now);
  return {
    propose: facts.canPropose ? { label: MOVE_WORDS.button } : null,
    theirs: facts.theirs ? { words: MOVE_WORDS.theirs(otherName), label: MOVE_WORDS.theirsChoose, proposal: facts.theirs.id } : null,
    mine: facts.mine ? { words: MOVE_WORDS.mine(otherName), until: facts.mine.expiresAt.toISOString(), label: MOVE_WORDS.mineSee, proposal: facts.mine.id } : null,
  };
}

/** The form of "Propose another time" for a booked call, for either of its two people; null for anyone else. */
export async function moveFormForApp(personId: string, callId: string, now: Date): Promise<AppMoveForm | null> {
  const form = await moveFormFor(callId, personId, now);
  if (!form) return null;
  const { call, role, otherName, zone, offer } = form;
  const head = { title: MOVE_WORDS.title(otherName), nowAt: { words: MOVE_WORDS.nowAt, startsAt: call.startsAt.toISOString(), minutes: form.minutes }, back: MOVE_WORDS.back };
  if (form.refused || !offer) return { ...head, until: null, refused: form.refused ?? MOVE_WORDS.notMovable, times: null };
  const hours = await openHoursAhead(call.hostId, now, offer);
  // What the person is taken for: her own week for the host (this call's own time included, as on the website); his calls and requests for the customer.
  const taken = role === "host" ? (await takenAsHost(db, call.hostId, now)).map(span) : form.customerTaken.map(span);
  return {
    ...head,
    until: { words: MOVE_WORDS.staysUntil(otherName), at: form.answerBy.toISOString() },
    refused: null,
    times: {
      timeZone: zone,
      today: dayOf(now, zone),
      minutes: form.minutes,
      opensOn: call.startsAt.toISOString(),
      taken,
      open: hours.open,
      earliest: earliestProposedStart(now).toISOString(),
      latest: form.latest.toISOString(),
      words: {
        // plans/171, part 2: this screen is moved by a later piece.
        zone: zoneName(ZONE_WORDS, zone, zone),
        included: role === "host" ? PROPOSAL_WORDS.included(zoneWords(zone)) : MOVE_WORDS.included(otherName, zoneWords(zone)),
        how: role === "host" ? PROPOSAL_WORDS.howTouch : MOVE_WORDS.howTouch,
        keyOpen: role === "host" ? PROPOSAL_WORDS.keyOpen : MOVE_WORDS.keyOpen(otherName),
        keyExtra: role === "host" ? PROPOSAL_WORDS.keyExtra(otherName) : MOVE_WORDS.keyExtra,
        noExtra: role === "host" ? PROPOSAL_WORDS.noExtraTouch : MOVE_WORDS.noExtraTouch,
        remove: PROPOSAL_WORDS.remove,
        hint: role === "host" ? MOVE_WORDS.hintHost(otherName) : MOVE_WORDS.hintCustomer(otherName),
        tooShort: MOVE_WORDS.typedWrong(form.minutes),
        typed: TYPED,
        send: PROPOSAL_WORDS.send(otherName),
      },
    },
  };
}

/**
 * One proposal as its screen in the app shows it, for the one who chooses and the one who sent it; null for anyone
 * else. The sentences are the website's own (`ProposalChoice`, the proposal's page), in the same order.
 */
export async function proposalForApp(personId: string, proposalId: string, now: Date, notice: string | null = null): Promise<AppProposal | null> {
  const page = await proposalPage(personId, proposalId, now);
  if (page.kind === "none") return null;
  const { proposal, role, host, otherName, state } = page;
  const forCall = page.about === "call";
  const words = forCall ? MOVE_WORDS : PROPOSAL_WORDS;
  const sentOver = forCall ? MOVE_WORDS.sentOver : PROPOSAL_WORDS.sentOver;
  const minutes = proposal.lengthMinutes;
  const lines: AppTimedLine[] = [];
  let noStarts: string | null = null;
  if (role === "chooser") {
    if (state === "chosen" && page.chosen) lines.push({ words: words.chose, at: page.chosen.startsAt.toISOString(), minutes, after: "." });
    else if (state !== "open") lines.push({ words: state === "replaced" ? MOVE_WORDS.over.replaced : state === "taken_back" ? words.over.taken_back(otherName) : words.over[state] });
    else {
      if (page.callStartsAt) lines.push({ words: MOVE_WORDS.chooserNow, at: page.callStartsAt.toISOString(), minutes, after: `. ${MOVE_WORDS.chooserStays}` });
      lines.push({ words: PROPOSAL_WORDS.chooseUntil, at: proposal.expiresAt.toISOString(), after: "." });
      if (!page.canChoose) noStarts = forCall ? MOVE_WORDS.notMovable : PROPOSAL_WORDS.notTaking(otherName);
      else if (page.starts.length === 0) noStarts = forCall ? MOVE_WORDS.noStarts : PROPOSAL_WORDS.noStarts(otherName);
    }
  } else if (state !== "open") lines.push({ words: state === "replaced" ? MOVE_WORDS.sentOver.replaced() : state === "taken_back" ? sentOver.taken_back : sentOver[state](otherName) });
  else lines.push({ words: PROPOSAL_WORDS.sentOpen(otherName), at: proposal.expiresAt.toISOString(), after: "." });

  const choosing = role === "chooser" && state === "open";
  // Her own words with these times (plans/155), for the person who chooses.
  const hostNote = role === "chooser" && !forCall ? hostNoteOfProposal(proposal, host.displayName) : null;
  // Where it leads: the call (a booked call's proposal always; a request's once a time was booked), else the host's page for the one who chooses.
  const bookedId = !forCall && page.chosen ? page.chosen.href.split("/").pop()! : null;
  const link = proposal.callId
    ? { label: MOVE_WORDS.seeCall, call: proposal.callId }
    : bookedId
      ? { label: PROPOSAL_WORDS.seeCall, booking: bookedId }
      : role === "chooser"
        ? { label: PROPOSAL_WORDS.hostPage(host.displayName), handle: host.handle }
        : null;
  return {
    id: proposal.id,
    about: page.about,
    role,
    state,
    title: role === "chooser" ? (proposal.invitation ? INVITE_WORDS : PROPOSAL_WORDS).chooseTitle(otherName, minutes) : PROPOSAL_WORDS.sentTitle(otherName),
    minutes,
    lines,
    starts: choosing && page.canChoose ? page.starts.map((one) => one.startsAt.toISOString()) : [],
    noStarts,
    move: choosing && forCall && page.canChoose ? { line: MOVE_WORDS.boxLine, same: MOVE_WORDS.boxSame, button: PROPOSAL_WORDS.chooseSend } : null,
    book: choosing && !forCall && page.canChoose ? { handle: host.handle } : null,
    ...(hostNote ? { note: appHostNote(hostNote) } : {}),
    none: choosing ? { button: PROPOSAL_WORDS.none } : null,
    takeBack: role === "sender" && state === "open" ? { button: PROPOSAL_WORDS.takeBack } : null,
    link,
    notice,
  };
}
