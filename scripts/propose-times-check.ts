/**
 * Testing tool: plays "Propose another time" with every time that works (plans/131-propose-all-free-times.md,
 * part 1: a host answers a waiting request, and the person chooses) against a database of its own, and against
 * Stripe's test area for the one paid booking. No real money moves.
 *
 * It only runs on a private database made for it (its name must end in "_check"), which is thrown away afterwards:
 * it makes its own people and deletes nothing in the database. What it made at Stripe it deletes again.
 *
 * Usage: DATABASE_URL=postgres://…/influencer_app_propose_check npx tsx --conditions=react-server scripts/propose-times-check.ts
 * (`--conditions=react-server`: one story reads what the phone apps are sent, and those files are the website's own.)
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { Temporal } from "@js-temporal/polyfill";
import { eq, like } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");
  requireLocalDatabase();
  if (!new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_check")) throw new Error('This script only runs on a private database whose name ends in "_check".');
  const { db, schema } = await import("../src/db");
  const { stripe } = await import("../src/lib/payments/stripe");
  const B = await import("../src/lib/booking/bookings");
  const P = await import("../src/lib/booking/proposals");
  const { MOVE_WORDS, PROPOSAL_WORDS } = await import("../src/lib/booking/proposal-words");
  const { KEPT_WORDS } = await import("../src/lib/booking/kept-words");
  const { WAITING_WORDS } = await import("../src/lib/booking/waiting-words");
  const { CalendarError } = await import("../src/lib/booking/calendar");
  const { CARD_CONSENT_VERSION, PASSED_OVER } = await import("../src/lib/booking/rules");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const { BookingError } = B;

  const MIN = 60_000;
  const HOUR = 60 * MIN;
  const RUN = randomUUID().slice(0, 8);
  const ZONE = "America/New_York";
  const NOT_OPEN = "That time is no longer open. Please choose another.";
  const now = new Date();
  type Person = { id: string; name: string; email: string };
  let made = 0;

  async function person(kind: string): Promise<Person> {
    const id = `pt-${RUN}-${++made}-${kind}`;
    const stamp = new Date();
    const row = { id, name: `${kind[0].toUpperCase()}${kind.slice(1)} ${made}`, email: `proposecheck-${RUN}-${made}@example.test` };
    await db.insert(schema.user).values({ ...row, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: TERMS_VERSION, timeZone: ZONE });
    await db.insert(schema.identityChecks).values({ userId: id, stripeSessionId: `vs_proposecheck_${randomUUID()}`, status: "verified", adult: true, verifiedName: row.name, checkedAt: stamp });
    return row;
  }
  /** A host with calls of 30 and 60 minutes, a 5-minute break, and weekly hours from 9 to 12 every day (New York time), unless she has none. Free unless given a price. */
  async function host(opts: { price?: number; hours?: boolean } = {}): Promise<Person> {
    const p = await person("host");
    await db.insert(schema.hostProfiles).values({ userId: p.id, handle: `pt${RUN}${made}`, handleKey: `pt${RUN}${made}`, displayName: `Host ${made}`, pricePer15Cents: opts.price ?? 0, status: "approved", usConfirmedAt: new Date() });
    await db.insert(schema.hostSettings).values({ userId: p.id, payoutsReady: true, freeCancelMinutes: 0 });
    await db.insert(schema.hostCalendars).values({ userId: p.id, timeZone: ZONE, lengths: "30,60", noticeHours: 24, horizonWeeks: 2, breakMinutes: 5 });
    for (let weekday = 1; weekday <= 7 && opts.hours !== false; weekday++) await db.insert(schema.weeklyHours).values({ hostId: p.id, weekday, startMinute: 540, endMinute: 720 });
    return p;
  }

  const today = Temporal.Now.zonedDateTimeISO(ZONE).toPlainDate();
  /** A moment so many days from today, at this time of day in New York. */
  const at = (days: number, hour: number, minute = 0) => new Date(today.add({ days }).toPlainDateTime({ hour, minute }).toZonedDateTime(ZONE).epochMilliseconds);
  /** The same moment as she would type it into the form: "2027-01-06T20:00". */
  const typed = (days: number, hour: number, minute = 0) => today.add({ days }).toPlainDateTime({ hour, minute }).toString().slice(0, 16);
  const plus = (moment: Date, minutes: number) => new Date(moment.getTime() + minutes * MIN);
  const offerOf = async (hostId: string) => (await B.offerOf(hostId))!;
  const ask = async (customer: Person, hostId: string, what: { startsAt: Date; proposal?: string; lengthMinutes?: number; clock?: Date }) => {
    const offer = await B.offerOf(hostId);
    return B.askForCall({
      customer,
      hostId,
      startsAt: what.startsAt,
      lengthMinutes: what.lengthMinutes ?? 30,
      note: "",
      requestKey: randomUUID(),
      agreedToCardTerms: true,
      seen: { pricePer15Cents: offer?.pricePer15Cents ?? -1, freeCancelMinutes: offer?.freeCancelMinutes ?? -1, cardTermsVersion: CARD_CONSENT_VERSION },
      ...(what.proposal !== undefined ? { proposalId: what.proposal } : {}),
      now: what.clock ?? now,
    });
  };
  const propose = (as: Person, bookingId: string, stretches: Array<{ start: string; end: string }>, zone = ZONE, clock = now) => P.proposeTimes({ hostId: as.id, bookingId, stretches, zone, now: clock });
  const refusal = (work: Promise<unknown>): Promise<string | null> =>
    work.then(
      () => null,
      (error: unknown) => (error instanceof BookingError || error instanceof CalendarError ? error.message : Promise.reject(error)),
    );
  const booking = async (id: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.id, id)))[0];
  const proposalRow = async (id: string) => (await db.select().from(schema.timeProposals).where(eq(schema.timeProposals.id, id)))[0];
  const keptOf = (proposalId: string) => db.select().from(schema.keptTimes).where(eq(schema.keptTimes.proposalId, proposalId));
  const message = async (key: string) => (await db.select().from(schema.messages).where(eq(schema.messages.key, key)))[0];
  const email = async (key: string) => (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, key)))[0];
  const starts = async (proposalId: string, clock = now) => {
    const proposal = await proposalRow(proposalId);
    return P.proposedStarts(db, proposal, await offerOf(proposal.hostId), clock);
  };
  const offered = async (proposalId: string, start: Date) => (await starts(proposalId)).some((one) => one.startsAt.getTime() === start.getTime());
  /** A waiting request of this person for this host's 9:00, so many days ahead. */
  const waitingRequest = async (customer: Person, hostId: string, days: number) => (await ask(customer, hostId, { startsAt: at(days, 9) })).booking;

  const journeys: Array<[string, () => Promise<void>]> = [];
  const journey = (title: string, run: () => Promise<void>) => journeys.push([title, run]);

  journey("A host proposes her open hours and an extra evening; the person chooses the evening", async () => {
    const maya = await host();
    const sam = await person("sam");
    const request = await waitingRequest(sam, maya.id, 5);
    check("before: the request waits for her answer", request.stage === "waiting");

    const proposal = await propose(maya, request.id, [{ start: typed(6, 20), end: typed(6, 22) }]);
    const ended = await booking(request.id);
    check("the request for the old time ends in the same step, as passed over for a proposal", ended.stage === "passed_over" && ended.endedReason === PASSED_OVER.proposed);
    check("the proposal is open for 24 hours, is the host's, and answers that request", proposal.proposedBy === "host" && proposal.bookingId === request.id && proposal.callId === null && proposal.lengthMinutes === 30 && proposal.expiresAt.getTime() === now.getTime() + 24 * HOUR && proposal.endedAt === null);
    const stored = await db.select().from(schema.timeProposalStretches).where(eq(schema.timeProposalStretches.proposalId, proposal.id));
    check("the extra time is stored as she marked it: 8 pm to 10 pm", stored.length === 1 && stored[0].startsAt.getTime() === at(6, 20).getTime() && stored[0].endsAt.getTime() === at(6, 22).getTime());
    const told = await message(`proposal:${proposal.id}:sent`);
    check("the person is told once, under Messages, in one line and the day to choose by, with the link to the proposal's page", told?.userId === sam.id && told.subject === "Host 1 proposes another time for your 30-minute call" && /^Choose by .+\.$/.test(told.body) && !told.body.includes("\n") && told.path === `/proposals/${proposal.id}`, told);
    const mailed = await email(`proposal:${proposal.id}:sent`);
    check("and by an email with the same words, which is not sent once the time to choose has passed", mailed?.to === sam.email && mailed.body.includes(told.body) && mailed.expiresAt?.getTime() === proposal.expiresAt.getTime());

    const all = await starts(proposal.id);
    check("what can be chosen holds her usual open times (9:00, then every 35 minutes: the call and her break), not marked", all.some((one) => one.startsAt.getTime() === at(6, 9).getTime() && !one.extra) && all.some((one) => one.startsAt.getTime() === at(7, 11, 20).getTime() && !one.extra));
    check("and every quarter of an hour of the evening from which the call fits, marked as offered to this person only", [0, 15, 30, 45, 60, 75, 90].every((m) => all.some((one) => one.startsAt.getTime() === plus(at(6, 20), m).getTime() && one.extra)) && !all.some((one) => one.startsAt.getTime() === plus(at(6, 20), 105).getTime()));
    check("the time she could not do is never offered back, though her hours still show it", !(await offered(proposal.id, at(5, 9))) && (await B.openTimes(await offerOf(maya.id), 30, now)).some((open) => open.getTime() === at(5, 9).getTime()));
    check("nothing is kept free: the evening holds none of her time until it is chosen", (await B.takenAsHost(db, maya.id, now)).length === 0);
    check("the old time cannot be booked through the proposal either", (await refusal(ask(sam, maya.id, { startsAt: at(5, 9), proposal: proposal.id }))) === NOT_OPEN);

    // The phone apps (part 3): the same proposal through the app's own answers.
    const A = await import("../src/lib/app-door/proposals");
    const { requestsFor } = await import("../src/lib/app-door/requests");
    const [{ handle }] = await db.select({ handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, maya.id));
    const listed = await requestsFor(maya, now);
    check("the app's list of her requests names what she proposed, with the day to choose by", listed.proposed?.rows.length === 1 && listed.proposed.rows[0].id === proposal.id && listed.proposed.rows[0].until === proposal.expiresAt.toISOString());
    const hisRequest = await A.proposalForRequest(request.id, sam.id, now);
    check("the app's page of his ended request leads to the times", hisRequest?.proposal === proposal.id && hisRequest.words === MOVE_WORDS.theirsRequest("Host 1"));
    check("her page of it offers no such thing", (await A.proposalForRequest(request.id, maya.id, now)) === null);
    const toChoose = (await A.proposalForApp(sam.id, proposal.id, now))!;
    check("the app's proposal screen for him: every time that can be chosen, the host whose booking box takes it, and 'None of these work'", toChoose.about === "request" && toChoose.role === "chooser" && toChoose.state === "open" && toChoose.starts.length === all.length && toChoose.starts.includes(at(6, 20, 30).toISOString()) && toChoose.book?.handle === handle && toChoose.move === null && toChoose.none?.button === PROPOSAL_WORDS.none && toChoose.takeBack === null);
    const asSender = (await A.proposalForApp(maya.id, proposal.id, now))!;
    check("and for her: nothing to press but 'Take back'", asSender.role === "sender" && asSender.starts.length === 0 && asSender.book === null && asSender.none === null && asSender.takeBack !== null);
    const times = await A.requestTimesFor(maya.id, { startsAt: at(8, 9), lengthMinutes: 30 }, "Sam", now);
    check("the calendar the app marks times on: her clock, the call's length, her open hours, and the button names the person", times !== null && times.timeZone === ZONE && times.minutes === 30 && times.open.length > 0 && times.words.send === PROPOSAL_WORDS.send("Sam") && Date.parse(times.earliest) < Date.parse(times.latest));
    check("nor a time that is neither in her hours nor in the extra time", (await refusal(ask(sam, maya.id, { startsAt: at(6, 15), proposal: proposal.id }))) === NOT_OPEN);
    check("nor a start that is not on a quarter of an hour", (await refusal(ask(sam, maya.id, { startsAt: plus(at(6, 20), 10), proposal: proposal.id }))) === NOT_OPEN);
    const stranger = await person("eve");
    check("nor can anyone else choose from it", (await refusal(ask(stranger, maya.id, { startsAt: at(6, 20), proposal: proposal.id }))) === NOT_OPEN);
    check("a look at the page: the person chooses, the host sent it, a stranger finds nothing", (await P.proposalPage(sam.id, proposal.id, now)).kind === "found" && (await P.proposalPage(stranger.id, proposal.id, now)).kind === "none");

    const chosen = (await ask(sam, maya.id, { startsAt: at(6, 20, 30), proposal: proposal.id })).booking;
    check("choosing 8:30 pm books the call at once, with no answer from her", chosen.stage === "accepted" && chosen.callId !== null && chosen.startsAt.getTime() === at(6, 20, 30).getTime() && chosen.lengthMinutes === 30);
    const kept = await keptOf(proposal.id);
    check("by the path of a kept time: one kept time for that start, booked", kept.length === 1 && kept[0].endedHow === "booked" && kept[0].startsAt.getTime() === at(6, 20, 30).getTime() && chosen.keptTimeId === kept[0].id);
    const answered = await proposalRow(proposal.id);
    check("the proposal has been answered: a time was chosen", answered.endedHow === "chosen" && answered.endedAt !== null);
    check("so nothing more can be chosen from it", (await refusal(ask(sam, maya.id, { startsAt: at(7, 9), proposal: proposal.id }))) === NOT_OPEN);
    const page = await P.proposalPage(maya.id, proposal.id, now);
    check("her page of it says a time was chosen", page.kind === "found" && page.role === "sender" && page.state === "chosen");
    const sams = await P.proposalPage(sam.id, proposal.id, now);
    check("his message of it names the call that came of it: 8:30 pm, and the request that was booked", sams.kind === "found" && sams.role === "chooser" && sams.chosen?.href === `/bookings/${chosen.id}` && sams.chosen.startsAt.getTime() === at(6, 20, 30).getTime());
    check("the message that holds the times is found by its key, and no other message is", P.proposalOfMessage(told.key) === proposal.id && P.proposalOfMessage(`proposal:${proposal.id}:none`) === null && P.proposalOfMessage("proposal:nonsense:sent") === null);
    check("she is taken for the call and her break now", (await B.takenAsHost(db, maya.id, now)).some((t) => t.start.getTime() === at(6, 20, 30).getTime() && t.end.getTime() === plus(at(6, 20, 30), 35).getTime()));

    // Closing an account deletes requests that never became a call (profiles/wiping.ts): the first request is one.
    await db.delete(schema.busyEntries).where(eq(schema.busyEntries.bookingId, request.id));
    const gone = await refusal(db.delete(schema.bookings).where(eq(schema.bookings.id, request.id)).then(() => undefined)).catch((error: unknown) => String(error));
    const [left] = await db.select().from(schema.keptTimes).where(eq(schema.keptTimes.id, kept[0].id));
    check("deleting that first request is not stopped by the proposal: the proposal goes with it, and the booked kept time only forgets it", gone === null && (await proposalRow(proposal.id)) === undefined && left?.proposalId === null && left.endedHow === "booked", gone);
  });

  journey("The person chooses one of her usual open times: booked at once too", async () => {
    const maya = await host();
    const sam = await person("sam");
    const request = await waitingRequest(sam, maya.id, 5);
    const proposal = await propose(maya, request.id, []);
    check("a proposal with no extra time is her open hours alone", (await starts(proposal.id)).length > 0 && (await starts(proposal.id)).every((one) => !one.extra));
    const chosen = (await ask(sam, maya.id, { startsAt: at(7, 10, 10), proposal: proposal.id })).booking;
    check("an open time chosen out of the proposal does not wait for her answer", chosen.stage === "accepted" && chosen.callId !== null && (await proposalRow(proposal.id)).endedHow === "chosen");
    const plain = (await ask(sam, maya.id, { startsAt: at(8, 10, 10) })).booking;
    check("while the same kind of time asked for without the proposal waits, as always", plain.stage === "waiting");
  });

  journey("None of these work, taking back, and the time to choose running out", async () => {
    const maya = await host();
    const sam = await person("sam");
    // Both have the app on a phone, so what is queued for a phone can be looked at.
    await db.insert(schema.appPhones).values([maya, sam].map((one) => ({ userId: one.id, sessionId: `proposecheck-${RUN}`, address: `ExponentPushToken[proposecheck-${RUN}-${one.id}]`, platform: "ios" })));
    const first = await propose(maya, (await waitingRequest(sam, maya.id, 5)).id, [{ start: typed(6, 20), end: typed(6, 22) }]);
    check("the host cannot answer her own proposal with 'none of these work'", (await refusal(P.endProposal({ proposalId: first.id, personId: maya.id, how: "none", now }))) === PROPOSAL_WORDS.notOpen);
    check("and the person cannot take it back", (await refusal(P.endProposal({ proposalId: first.id, personId: sam.id, how: "taken_back", now }))) === PROPOSAL_WORDS.notOpen);
    await P.endProposal({ proposalId: first.id, personId: sam.id, how: "none", now });
    check("'None of these work' ends it", (await proposalRow(first.id)).endedHow === "none");
    const toldHost = await message(`proposal:${first.id}:none`);
    check("and she is told once, naming the person", toldHost?.userId === maya.id && toldHost.body === PROPOSAL_WORDS.noneText(sam.name));
    const onPhone = await db.select().from(schema.phoneNotices).where(eq(schema.phoneNotices.eventKey, `proposal:${first.id}:none`));
    check("on her phone too: one notice, for her", onPhone.length === 1 && onPhone[0].userId === maya.id && onPhone[0].variant === "proposal_none");
    check("and the person got theirs when she proposed", (await db.select().from(schema.phoneNotices).where(eq(schema.phoneNotices.eventKey, `proposal:${first.id}:sent`))).some((one) => one.userId === sam.id && one.variant === "proposed"));
    check("nothing can be chosen from it afterwards", (await refusal(ask(sam, maya.id, { startsAt: at(6, 20), proposal: first.id }))) === NOT_OPEN);
    check("and it cannot be ended a second time", (await refusal(P.endProposal({ proposalId: first.id, personId: sam.id, how: "none", now }))) === PROPOSAL_WORDS.notOpen);

    const second = await propose(maya, (await waitingRequest(sam, maya.id, 6)).id, [{ start: typed(7, 20), end: typed(7, 22) }]);
    check("her list of open proposals shows it, with the person's name", (await P.openProposalsOfHost(maya.id, now)).some((one) => one.id === second.id && one.name === sam.name));
    await P.endProposal({ proposalId: second.id, personId: maya.id, how: "taken_back", now });
    const toldSam = await message(`proposal:${second.id}:taken_back`);
    check("she takes one back: it ends, the person is told, and nothing can be chosen", (await proposalRow(second.id)).endedHow === "taken_back" && toldSam?.userId === sam.id && (await refusal(ask(sam, maya.id, { startsAt: at(7, 20), proposal: second.id }))) === NOT_OPEN);
    check("and it has left her list", !(await P.openProposalsOfHost(maya.id, now)).some((one) => one.id === second.id));

    const third = await propose(maya, (await waitingRequest(sam, maya.id, 8)).id, [{ start: typed(9, 20), end: typed(9, 22) }]);
    const late = plus(now, 24 * 60 + 1);
    check("a minute after the 24 hours nothing can be chosen", (await refusal(ask(sam, maya.id, { startsAt: at(9, 20), proposal: third.id, clock: late }))) === NOT_OPEN);
    const page = await P.proposalPage(sam.id, third.id, late);
    check("and its page says the time to choose has passed", page.kind === "found" && page.state === "ran_out" && page.starts.length === 0);
    check("while a minute before the end it still can", (await ask(sam, maya.id, { startsAt: at(9, 20), proposal: third.id, clock: plus(now, 24 * 60 - 1) })).booking.stage === "accepted");
  });

  journey("What is refused when she proposes", async () => {
    const maya = await host();
    const sam = await person("sam");
    const request = await waitingRequest(sam, maya.id, 5);
    check("with another time zone than her calendar has, nothing is proposed", (await refusal(propose(maya, request.id, [], "Europe/Paris"))) === WAITING_WORDS.proposeZoneChanged && (await booking(request.id)).stage === "waiting");
    const other = await host();
    check("another host cannot propose on her request", (await refusal(propose(other, request.id, []))) === KEPT_WORDS.proposeNotWaiting);
    await B.decline({ bookingId: request.id, hostId: maya.id, now });
    check("a request she has already answered cannot be given other times", (await refusal(propose(maya, request.id, []))) === KEPT_WORDS.proposeNotWaiting);

    const closed = await host({ hours: false });
    await db.insert(schema.weeklyHours).values({ hostId: closed.id, weekday: Temporal.PlainDate.from(today.add({ days: 5 })).dayOfWeek, startMinute: 540, endMinute: 570 });
    // (Booked one week ahead only, so that the same weekday of next week is not a second open time.)
    await db.update(schema.hostCalendars).set({ horizonWeeks: 1 }).where(eq(schema.hostCalendars.userId, closed.id));
    const only = await waitingRequest(sam, closed.id, 5);
    check("a host whose only open time is the one asked for, and who adds nothing, has nothing to offer: refused, and the request still waits", (await refusal(propose(closed, only.id, []))) === PROPOSAL_WORDS.nothingToChoose && (await booking(only.id)).stage === "waiting");
    const busyDay = await host();
    const bob = await person("bob");
    await B.accept({ bookingId: (await ask(bob, busyDay.id, { startsAt: at(6, 9) })).booking.id, hostId: busyDay.id, now });
    await db.delete(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, busyDay.id));
    await db.insert(schema.weeklyHours).values({ hostId: busyDay.id, weekday: Temporal.PlainDate.from(today.add({ days: 5 })).dayOfWeek, startMinute: 540, endMinute: 570 });
    await db.update(schema.hostCalendars).set({ horizonWeeks: 1 }).where(eq(schema.hostCalendars.userId, busyDay.id));
    const zed = await person("zed");
    const hers = await waitingRequest(zed, busyDay.id, 5);
    check("an extra time at which she already has a call is nothing to choose either: refused, and the request still waits", (await refusal(propose(busyDay, hers.id, [{ start: typed(6, 9), end: typed(6, 9, 30) }]))) === PROPOSAL_WORDS.nothingToChoose && (await booking(hers.id)).stage === "waiting" && (await db.select().from(schema.timeProposals).where(eq(schema.timeProposals.bookingId, hers.id))).length === 0);
    check("nor an extra time that is only the time the person asked for", (await refusal(propose(busyDay, hers.id, [{ start: typed(5, 9), end: typed(5, 9, 30) }]))) === PROPOSAL_WORDS.nothingToChoose && (await booking(hers.id)).stage === "waiting");
    check("nor with an extra time that is too short for the call", (await refusal(propose(closed, only.id, [{ start: typed(6, 20), end: typed(6, 20, 15) }]))) === PROPOSAL_WORDS.nothingToChoose);
    const sent = await propose(closed, only.id, [{ start: typed(6, 20), end: typed(6, 21) }, { start: typed(6, 21), end: typed(6, 22) }, { start: typed(40, 9), end: typed(40, 12) }]);
    const stored = await db.select().from(schema.timeProposalStretches).where(eq(schema.timeProposalStretches.proposalId, sent.id));
    check("with one that is long enough it goes through; touching times become one, and a time further ahead than she can be booked is left out", stored.length === 1 && stored[0].startsAt.getTime() === at(6, 20).getTime() && stored[0].endsAt.getTime() === at(6, 22).getTime());
  });

  journey("Somebody else takes an offered time first", async () => {
    const maya = await host();
    const sam = await person("sam");
    const bob = await person("bob");
    const proposal = await propose(maya, (await waitingRequest(sam, maya.id, 5)).id, [{ start: typed(6, 19), end: typed(6, 22) }]);
    check("before: 7:30 pm and 8 pm can be chosen", (await offered(proposal.id, at(6, 19, 30))) && (await offered(proposal.id, at(6, 20))));
    // Bob asks for her 9:00 six days ahead and she accepts: that time is now a call.
    const bobs = (await ask(bob, maya.id, { startsAt: at(6, 9) })).booking;
    await B.accept({ bookingId: bobs.id, hostId: maya.id, now });
    check("an open time that became someone else's call is no longer offered", !(await offered(proposal.id, at(6, 9))) && (await refusal(ask(sam, maya.id, { startsAt: at(6, 9), proposal: proposal.id }))) !== null);
    check("the extra time is still there", await offered(proposal.id, at(6, 20)));
    // Sam is taken himself at 8 pm: a call of his own with another host.
    const other = await host();
    await db.insert(schema.weeklyHours).values({ hostId: other.id, weekday: Temporal.PlainDate.from(today.add({ days: 6 })).dayOfWeek, startMinute: 1200, endMinute: 1260 });
    const own = (await ask(sam, other.id, { startsAt: at(6, 20) })).booking;
    await B.accept({ bookingId: own.id, hostId: other.id, now });
    check("a start at which the person is taken himself is not shown to him", !(await offered(proposal.id, at(6, 20))) && (await offered(proposal.id, at(6, 21))));
    check("and choosing it is refused", (await refusal(ask(sam, maya.id, { startsAt: at(6, 20), proposal: proposal.id }))) !== null);
    check("nor a start whose call would end right when his own begins: the minutes he keeps free after a call count, as they do when it is booked", !(await offered(proposal.id, at(6, 19, 30))) && (await offered(proposal.id, at(6, 19, 15))) && (await refusal(ask(sam, maya.id, { startsAt: at(6, 19, 30), proposal: proposal.id }))) !== null);
    check("a refused choice leaves no kept time behind", (await keptOf(proposal.id)).length === 0);
    check("the next free start can still be chosen", (await ask(sam, maya.id, { startsAt: at(6, 21), proposal: proposal.id })).booking.stage === "accepted");
  });

  journey("A start close to now, an answer in the last minute, and time off", async () => {
    const maya = await host({ price: 1000 });
    const sam = await person("sam");
    await db.insert(schema.appPhones).values({ userId: maya.id, sessionId: `proposecheck-${RUN}`, address: `ExponentPushToken[proposecheck-${RUN}-${maya.id}]`, platform: "ios" });
    const first = await ask(sam, maya.id, { startsAt: at(5, 9) });
    await stripe().setupIntents.confirm(first.booking.stripeSetupIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
    const request = await B.finishCardStep({ bookingId: first.booking.id, customerId: sam.id, now });
    // An extra time that begins a quarter of an hour from now (her own offer may be nearer than her usual notice).
    const soon = new Date(Math.ceil((now.getTime() + 11 * MIN) / (15 * MIN)) * 15 * MIN);
    const zoned = (moment: Date) => Temporal.Instant.fromEpochMilliseconds(moment.getTime()).toZonedDateTimeISO(ZONE).toPlainDateTime().toString().slice(0, 16);
    const proposal = await propose(maya, request.id, [{ start: zoned(soon), end: zoned(plus(soon, 60)) }]);
    check("a start a quarter of an hour away can be chosen", await offered(proposal.id, soon));
    await ask(sam, maya.id, { startsAt: soon, proposal: proposal.id });
    const [held] = (await keptOf(proposal.id)).filter((k) => k.endedAt === null);
    check("its hold ends when that start can no longer be booked (10 minutes before it), not half an hour on", held?.expiresAt !== null && held.expiresAt!.getTime() === Math.min(plus(soon, -10).getTime(), plus(now, 30).getTime()) && held.expiresAt! < plus(now, 30));

    const late = plus(now, 24 * 60 - 1);
    await P.endProposal({ proposalId: proposal.id, personId: sam.id, how: "none", now: late });
    const mail = await email(`proposal:${proposal.id}:none`);
    const [phone] = await db.select().from(schema.phoneNotices).where(eq(schema.phoneNotices.eventKey, `proposal:${proposal.id}:none`));
    check("'None of these work' in the last minute is still worth sending for a day: by email and on her phone", mail?.expiresAt?.getTime() === plus(late, 24 * 60).getTime() && phone?.expiresAt?.getTime() === plus(late, 24 * 60).getTime());

    await db.insert(schema.timeOff).values({ hostId: maya.id, startsAt: at(3, 0), endsAt: at(4, 0) });
    const green = (await P.openHoursAhead(maya.id, now)).open;
    check("the green hours on her form leave her time off out, as a proposal does", !green.some((one) => new Date(one.startsAt) < at(4, 0) && new Date(one.endsAt) > at(3, 0)) && green.some((one) => new Date(one.startsAt).getTime() === at(4, 9).getTime()));
  });

  const stripeCustomers: string[] = [];
  journey("A paid host: the chosen time is booked when the card is saved", async () => {
    const maya = await host({ price: 1000 });
    const sam = await person("sam");
    const first = await ask(sam, maya.id, { startsAt: at(5, 9) });
    await stripe().setupIntents.confirm(first.booking.stripeSetupIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
    const request = await B.finishCardStep({ bookingId: first.booking.id, customerId: sam.id, now });
    check("before: a paid request waits for her answer", request.stage === "waiting" && request.totalCents === 2000);
    const proposal = await propose(maya, request.id, [{ start: typed(6, 20), end: typed(6, 22) }]);

    const begun = await ask(sam, maya.id, { startsAt: at(6, 20), proposal: proposal.id });
    check("choosing a time with no saved card stands at its card step, at her price, with the start kept for the person", begun.booking.stage === "card" && begun.booking.totalCents === 2000 && begun.clientSecret !== null && (await keptOf(proposal.id)).filter((k) => k.endedAt === null).length === 1);
    check("the proposal is still open while the card is not saved", (await proposalRow(proposal.id)).endedAt === null);
    const held = (await keptOf(proposal.id)).find((k) => k.endedAt === null)!;
    check("that start is held for the half hour of the card step, not for the proposal's day: afterwards she is free then again, and it can be chosen again", held.expiresAt?.getTime() === now.getTime() + 30 * MIN && (await B.takenAsHost(db, maya.id, plus(now, 29))).length === 1 && (await B.takenAsHost(db, maya.id, plus(now, 31))).length === 0 && (await starts(proposal.id, plus(now, 31))).some((one) => one.startsAt.getTime() === at(6, 20).getTime()));
    const again = await ask(sam, maya.id, { startsAt: at(6, 21), proposal: proposal.id });
    const kept = await keptOf(proposal.id);
    check("choosing another start gives the first one up: one open kept time, for the new start", kept.filter((k) => k.endedAt === null).length === 1 && kept.find((k) => k.endedAt === null)?.startsAt.getTime() === at(6, 21).getTime() && kept.some((k) => k.endedHow === "removed"));
    check("and 8 pm can be chosen by the proposal again", await offered(proposal.id, at(6, 20)));
    await stripe().setupIntents.confirm(again.booking.stripeSetupIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
    const booked = await B.finishCardStep({ bookingId: again.booking.id, customerId: sam.id, now });
    check("saving the card books the call, at 9 pm, with no answer from her", booked.stage === "accepted" && booked.callId !== null && booked.startsAt.getTime() === at(6, 21).getTime());
    check("and the proposal has been answered", (await proposalRow(proposal.id)).endedHow === "chosen");
    const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.callId, booked.callId!));
    check("the call has its payment for the price of the day she was booked: $20.00, not yet held (it is days away)", payment?.bookedCents === 2000 && payment.status === "awaiting_payment");
  });

  const before = await switches();
  try {
    if (before.requestsOff) await setSwitches({ requestsOff: false });
    for (const [index, [title, run]] of journeys.entries()) {
      console.log(`\n${index + 1}. ${title}`);
      try {
        await run();
      } catch (error) {
        check("the journey ran to its end", false, error instanceof Error ? `${error.message}\n${error.stack}` : String(error));
      }
    }
  } finally {
    if (before.requestsOff) await setSwitches({ requestsOff: true });
    // What this run made at Stripe's test area. (The database is a private one and is thrown away.)
    // (Looked up here, so that a journey that stopped half way leaves nothing behind either.)
    for (const row of await db.select().from(schema.stripeCustomers).where(like(schema.stripeCustomers.userId, `pt-${RUN}-%`))) stripeCustomers.push(row.stripeCustomerId);
    for (const id of stripeCustomers) await stripe().customers.del(id).catch(() => undefined);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
