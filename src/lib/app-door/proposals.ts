import { and, eq, gt, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { offerOf, takenAsHost } from "@/lib/booking/bookings";
import { hostNoteOfProposal } from "@/lib/booking/host-notes";
import { keepWeekFor } from "@/lib/booking/kept-times";
import { moveFactsOf, moveFormFor } from "@/lib/booking/move-call";
import { earliestProposedStart, PROPOSAL } from "@/lib/booking/proposal-rules";
import { proposalSaid } from "@/lib/booking/proposal-said";
import { aroundMoment, formSaid, overSaid, type ProposalSaid, type ProposeFormKind, sentOverSaid } from "@/lib/booking/proposal-words";
import { openHoursAhead, openProposalsOfHost, proposalPage } from "@/lib/booking/proposals";
import { inviteChooseTitleSaid, inviteHintSaid } from "@/lib/home/invite-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { dayOf } from "@/lib/home/rules";
import { say } from "@/lib/home/say";
import { words as areaWords } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import type { Call, Payment } from "@/db/schema";
import { appHostNote } from "./connect-messages";
import type { AppCallPage, AppMoveForm, AppProposal, AppProposeTimes, AppRequests, AppTimedLine } from "./types";

/**
 * "Propose another time" with every time that works, for the phone apps (plans/131-propose-all-free-times.md,
 * part 3). Everything here reads; what is sent goes to the website's own functions (`proposeTimes`,
 * `proposeForCall`, `chooseMovedTime`, `endProposal`, and `askForCall` for a time out of a request's proposal).
 *
 * Every sentence is said in `language`, the language of the one who asks
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3p): a door address hands in what its app asked
 * with. It stands last and may be left out, which is English: the door files of her list of requests and of a
 * call's screen are moved by their own pieces (3o, 3k), and hand it in then.
 *
 * A sentence with a moment in it goes out as what stands before the moment and what stands after it (`after`): the
 * app writes the moment between them on the phone's own clock. An app from before `after` puts a full stop there,
 * which is what English has.
 */

/** The words of the form: what a host's form on a request says, or one of the two for a booked call. One place, so that the website's form and the apps' say the same. */
function formWords(said: ProposalSaid, kind: ProposeFormKind, facts: { name: string; zone: string; minutes: number }): AppProposeTimes["words"] {
  const filled = formSaid(said, kind, facts);
  const P = said.proposal;
  return {
    zone: filled.zone,
    included: filled.included,
    how: filled.how,
    keyOpen: filled.keyOpen,
    keyExtra: filled.keyExtra,
    // (A phone is tapped: the sentence for a finger.)
    noExtra: filled.noExtraTouch,
    remove: filled.remove,
    hint: filled.hint,
    tooShort: filled.tooShort,
    typed: { legend: P.typedLegend, day: P.typedDay, from: P.typedFrom, to: P.typedTo, add: P.typedAdd },
    send: filled.send,
  };
}
const span = (one: { start: Date; end: Date }) => ({ startsAt: one.start.toISOString(), endsAt: one.end.toISOString() });

/**
 * The form on which a host answers one waiting request with other times: her open hours (green, always part of
 * what she sends) and what she is taken for. Null when she has no calendar that can be booked right now.
 */
export async function requestTimesFor(hostId: string, booking: { startsAt: Date; lengthMinutes: number }, customerName: string, now: Date, /** For an invitation (plans/155): no request ends with it, and the hint says so. */ invite = false, language: Language = ENGLISH): Promise<AppProposeTimes | null> {
  const offer = await offerOf(hostId);
  if (!offer) return null;
  const words = formWords(proposalSaid(language), "request", { name: customerName, zone: offer.timeZone, minutes: booking.lengthMinutes });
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
    // An invitation's hint is the words of "Invite" (the area "invite"): no request ends with it.
    words: invite ? { ...words, hint: inviteHintSaid(areaWords(language, "invite"), PROPOSAL.answerHours, language) } : words,
  };
}

/** "Times I proposed" on a host's list of requests: what the website's page lists, by the same function. */
export async function proposedByHost(hostId: string, now: Date, language: Language = ENGLISH): Promise<NonNullable<AppRequests["proposed"]> | null> {
  const open = await openProposalsOfHost(hostId, now);
  if (open.length === 0) return null;
  const said = proposalSaid(language);
  return {
    title: said.proposal.listTitle,
    rows: open.map((one) => {
      const line = aroundMoment(said.proposal.listLine, { name: one.name }, language);
      return { id: one.id, words: line.before, until: one.expiresAt.toISOString(), after: line.after, open: said.open };
    }),
  };
}

/** For the customer of a request: the proposal its host answered it with, while he can still choose from it. */
export async function proposalForRequest(bookingId: string, customerId: string, now: Date, language: Language = ENGLISH): Promise<{ proposal: string; words: string; label: string } | null> {
  const [open] = await db
    .select({ id: schema.timeProposals.id, hostName: schema.hostProfiles.displayName, invitation: schema.timeProposals.invitation })
    .from(schema.timeProposals)
    .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.timeProposals.hostId))
    .where(and(eq(schema.timeProposals.bookingId, bookingId), eq(schema.timeProposals.customerId, customerId), eq(schema.timeProposals.proposedBy, "host"), isNull(schema.timeProposals.endedAt), gt(schema.timeProposals.expiresAt, now)))
    .limit(1);
  if (!open) return null;
  const M = proposalSaid(language).move;
  // An invitation's sentence is the words of "Invite" (the area "invite").
  return { proposal: open.id, words: open.invitation ? say(areaWords(language, "invite").theirs, { host: open.hostName }, language) : say(M.theirsRequest, { host: open.hostName }, language), label: M.theirsChoose };
}

/** What the call's screen says about moving it: the button, and a proposal that is open either way. */
export async function moveForCallPage(call: Call, personId: string, payment: Payment | null, otherName: string, now: Date, language: Language = ENGLISH): Promise<NonNullable<AppCallPage["move"]>> {
  const facts = await moveFactsOf(call, personId, payment, now);
  const M = proposalSaid(language).move;
  const mine = aroundMoment(M.mine, { other: otherName }, language);
  return {
    propose: facts.canPropose ? { label: M.button } : null,
    theirs: facts.theirs ? { words: say(M.theirs, { other: otherName }, language), label: M.theirsChoose, proposal: facts.theirs.id } : null,
    mine: facts.mine ? { words: mine.before, until: facts.mine.expiresAt.toISOString(), after: mine.after, label: M.mineSee, proposal: facts.mine.id } : null,
  };
}

/** The form of "Propose another time" for a booked call, for either of its two people; null for anyone else. */
export async function moveFormForApp(personId: string, callId: string, now: Date, language: Language = ENGLISH): Promise<AppMoveForm | null> {
  const form = await moveFormFor(callId, personId, now);
  if (!form) return null;
  const { call, role, otherName, zone, offer } = form;
  const said = proposalSaid(language);
  const { proposal: P, move: M } = said;
  const nowAt = aroundMoment(M.nowAt, {}, language);
  const head = { title: say(M.title, { other: otherName }, language), nowAt: { words: nowAt.before, startsAt: call.startsAt.toISOString(), minutes: form.minutes, after: nowAt.after }, back: M.back };
  if (form.refused || !offer) return { ...head, until: null, refused: form.refused ? refusalSaid(form.refused, language) : said.refusals.notMovable, times: null };
  const until = aroundMoment(P.listLine, { name: otherName }, language);
  const hours = await openHoursAhead(call.hostId, now, offer);
  // What the person is taken for: her own week for the host (this call's own time included, as on the website); his calls and requests for the customer.
  const taken = role === "host" ? (await takenAsHost(db, call.hostId, now)).map(span) : form.customerTaken.map(span);
  return {
    ...head,
    until: { words: until.before, at: form.answerBy.toISOString(), after: until.after },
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
      // A host's form says what her form on a request says, a customer's is his own.
      words: formWords(said, role === "host" ? "call-host" : "call-customer", { name: otherName, zone, minutes: form.minutes }),
    },
  };
}

/**
 * One proposal as its screen in the app shows it, for the one who chooses and the one who sent it; null for anyone
 * else. The sentences are the website's own (`ProposalChoice`, the proposal's page), in the same order.
 */
export async function proposalForApp(personId: string, proposalId: string, now: Date, notice: string | null = null, language: Language = ENGLISH): Promise<AppProposal | null> {
  const page = await proposalPage(personId, proposalId, now);
  if (page.kind === "none") return null;
  const { proposal, role, host, otherName, state } = page;
  const forCall = page.about === "call";
  const said = proposalSaid(language);
  const { proposal: P, move: M } = said;
  const minutes = proposal.lengthMinutes;
  /** A sentence with a moment in it, as the app is sent it: the words before the moment, the moment, and what follows. */
  const timed = (sentence: string, values: Record<string, string>, at: Date, more: { minutes?: number; then?: string } = {}): AppTimedLine => {
    const cut = aroundMoment(sentence, values, language);
    return { words: cut.before, at: at.toISOString(), ...(more.minutes === undefined ? {} : { minutes: more.minutes }), after: more.then ? `${cut.after} ${more.then}` : cut.after };
  };
  const lines: AppTimedLine[] = [];
  let noStarts: string | null = null;
  if (role === "chooser") {
    if (state === "chosen" && page.chosen) lines.push(timed(forCall ? M.chose : P.chose, {}, page.chosen.startsAt, { minutes }));
    else if (state !== "open") lines.push({ words: overSaid(said, page.about, state, otherName) });
    else {
      if (page.callStartsAt) lines.push(timed(M.chooserNow, {}, page.callStartsAt, { minutes, then: M.chooserStays }));
      lines.push(timed(P.chooseUntil, {}, proposal.expiresAt));
      if (!page.canChoose) noStarts = forCall ? said.refusals.notMovable : say(P.notTaking, { host: otherName }, language);
      else if (page.starts.length === 0) noStarts = forCall ? M.noStarts : say(P.noStarts, { host: otherName }, language);
    }
  } else if (state !== "open") lines.push({ words: sentOverSaid(said, page.about, state, otherName) });
  else lines.push(timed(P.sentOpen, { other: otherName }, proposal.expiresAt));

  const choosing = role === "chooser" && state === "open";
  // Her own words with these times (plans/155), for the person who chooses.
  const hostNote = role === "chooser" && !forCall ? hostNoteOfProposal(proposal, host.displayName, language) : null;
  // Where it leads: the call (a booked call's proposal always; a request's once a time was booked), else the host's page for the one who chooses.
  const bookedId = !forCall && page.chosen ? page.chosen.href.split("/").pop()! : null;
  const link = proposal.callId
    ? { label: P.seeCall, call: proposal.callId }
    : bookedId
      ? { label: P.seeCall, booking: bookedId }
      : role === "chooser"
        ? { label: say(P.hostPage, { host: host.displayName }, language), handle: host.handle }
        : null;
  // What the press under a chosen time agrees to (the area "move-terms"): the call moves to that time, and nothing else changes.
  const moves = aroundMoment(said.terms.moves, {}, language);
  // An invitation's title is the words of "Invite" (the area "invite").
  const title = role !== "chooser" ? say(P.sentTitle, { other: otherName }, language) : proposal.invitation ? inviteChooseTitleSaid(areaWords(language, "invite"), otherName, minutes, language) : say(P.chooseTitle, { host: otherName, minutes }, language);
  return {
    id: proposal.id,
    about: page.about,
    role,
    state,
    title,
    minutes,
    lines,
    starts: choosing && page.canChoose ? page.starts.map((one) => one.startsAt.toISOString()) : [],
    noStarts,
    move: choosing && forCall && page.canChoose ? { line: moves.before, after: moves.after, same: said.terms.same, button: P.chooseSend } : null,
    book: choosing && !forCall && page.canChoose ? { handle: host.handle } : null,
    ...(hostNote ? { note: appHostNote(hostNote, language) } : {}),
    none: choosing ? { button: P.none } : null,
    takeBack: role === "sender" && state === "open" ? { button: P.takeBack } : null,
    link,
    notice,
  };
}
