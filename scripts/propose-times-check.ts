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
  const { INVITE_WORDS, MOVE_WORDS, PROPOSAL_WORDS } = await import("../src/lib/booking/proposal-words");
  const { choicesWaitingFor } = await import("../src/lib/booking/waiting-choices");
  const { appChoices } = await import("../src/lib/app-door/choices");
  const { HOME_WORDS } = await import("../src/lib/home/home-words");
  const { KEPT_WORDS } = await import("../src/lib/booking/kept-words");
  const { WAITING_WORDS } = await import("../src/lib/booking/waiting-words");
  const { CalendarError } = await import("../src/lib/booking/calendar");
  const { CARD_CONSENT_VERSION, HOST_AWAY, NOT_ANSWERED, PASSED_OVER } = await import("../src/lib/booking/rules");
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
  const waitingRequest = async (customer: Person, hostId: string, days: number, clock = now) => (await ask(customer, hostId, { startsAt: at(days, 9), clock })).booking;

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

  journey("A start close to now, an answer in the last minute, and a date taken off", async () => {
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

    // A date she took off: that date's own hours, which are none (plans/190).
    await db.insert(schema.dayHours).values({ hostId: maya.id, day: today.add({ days: 3 }).toString(), hours: [] });
    const green = (await P.openHoursAhead(maya.id, now)).open;
    check("the green hours on her form leave a date she took off out, as a proposal does", !green.some((one) => new Date(one.startsAt) < at(4, 0) && new Date(one.endsAt) > at(3, 0)) && green.some((one) => new Date(one.startsAt).getTime() === at(4, 9).getTime()));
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

  // ---------------------------------------------------------------------------
  // The invitation (plans/155-away-pause-invitation-and-note.md, part 2)
  // ---------------------------------------------------------------------------
  const invite = (as: Person, bookingId: string, clock = now, stretches: Array<{ start: string; end: string }> = []) => P.inviteAfterRequest({ hostId: as.id, bookingId, stretches, zone: ZONE, now: clock });
  const listed = async (as: Person, clock = now) => (await P.invitableFor(db, as.id, clock)).map((one) => one.booking.id);
  /** A request of this person that she said no to. */
  const declined = async (customer: Person, hostId: string, days: number) => {
    const request = await waitingRequest(customer, hostId, days);
    await B.decline({ bookingId: request.id, hostId, now });
    return request;
  };

  journey("An invitation: she missed his request, invites him, and he books the time he first asked for", async () => {
    const maya = await host();
    const sam = await person("sam");
    await db.insert(schema.appPhones).values({ userId: sam.id, sessionId: `proposecheck-${RUN}`, address: `ExponentPushToken[proposecheck-${RUN}-${sam.id}]`, platform: "ios" });
    const request = await waitingRequest(sam, maya.id, 5);
    // She does not answer in time.
    const later = plus(request.respondBy!, 1);
    await B.endUnanswered(later, maya.id);
    const ranOut = await booking(request.id);
    check("before: his request ran out without an answer", ranOut.stage === "ran_out" && ranOut.endedReason === NOT_ANSWERED);
    check("he is on her list of earlier requests, with that request", (await listed(maya, later)).join() === request.id);

    const sent = await invite(maya, request.id, later, [{ start: typed(6, 20), end: typed(6, 22) }]);
    const after = await booking(request.id);
    check("she invites him: an invitation for his request, 24 hours to choose", sent.invitation && sent.bookingId === request.id && sent.lengthMinutes === 30 && sent.expiresAt.getTime() === later.getTime() + 24 * HOUR);
    check("his old request stays as it ended", after.stage === "ran_out" && after.endedReason === NOT_ANSWERED && after.endedAt?.getTime() === ranOut.endedAt?.getTime());
    const told = await message(`proposal:${sent.id}:sent`);
    check("he is told once, in the invitation's words, with the way to the times", told?.userId === sam.id && told.subject === INVITE_WORDS.sentSubject("Host " + maya.name.split(" ")[1], 30) && told.path === P.proposalPath(sent.id), told?.subject);
    check("by the short email that proposed times have, and on his phone", (await email(`proposal:${sent.id}:sent`))?.to === sam.email && (await db.select().from(schema.phoneNotices).where(eq(schema.phoneNotices.eventKey, `proposal:${sent.id}:sent`))).some((one) => one.userId === sam.id && one.variant === "proposed"));
    const open = await starts(sent.id, later);
    check("the time he first asked for is offered too, with her other open times and the evening she added", open.some((one) => one.startsAt.getTime() === at(5, 9).getTime() && !one.extra) && open.some((one) => one.startsAt.getTime() === at(6, 20).getTime() && one.extra));
    const page = await P.proposalPage(sam.id, sent.id, later);
    check("its page lets him choose", page.kind === "found" && page.role === "chooser" && page.canChoose && page.starts.length > 0 && page.proposal.invitation);
    const row = (await choicesWaitingFor(sam.id, later)).own;
    const inApp = appChoices(HOME_WORDS, row);
    check("the row on his home page says he is invited, and names no time she \"cannot do\"", row.length === 1 && row[0].invited === true && row[0].askedAt === null && inApp[0].before === INVITE_WORDS.homeLine && inApp[0].at === null && inApp[0].button === INVITE_WORDS.homeButton, row);
    check("it is on her list of times she proposed, where she can take it back", (await P.openProposalsOfHost(maya.id, later)).some((one) => one.id === sent.id));
    check("once invited he is off the list, and cannot be invited a second time", (await listed(maya, later)).length === 0 && (await refusal(invite(maya, request.id, later))) === INVITE_WORDS.notInvitable);

    const chosen = (await ask(sam, maya.id, { startsAt: at(5, 9), proposal: sent.id, clock: later })).booking;
    check("he chooses the time he first asked for: booked with no second yes from her", chosen.stage === "accepted" && chosen.callId !== null && chosen.startsAt.getTime() === at(5, 9).getTime() && chosen.id !== request.id && (await proposalRow(sent.id)).endedHow === "chosen");
    check("and he stays off the list", (await listed(maya, later)).length === 0);
  });

  journey("An invitation: who is on the list, and who is not", async () => {
    const maya = await host();
    const [ann, ben, cal, dee, eli, fay, gus] = [await person("ann"), await person("ben"), await person("cal"), await person("dee"), await person("eli"), await person("fay"), await person("gus")];
    const no = await declined(ann, maya.id, 5);
    check("someone she said no to is on the list", (await listed(maya)).join() === no.id);
    // Not: a request the customer took back, one she answered with other times, one for a call now, and one that ended for another reason.
    const back = await waitingRequest(ben, maya.id, 5);
    await B.takeBack({ bookingId: back.id, customerId: ben.id, now });
    await propose(maya, (await waitingRequest(cal, maya.id, 5)).id, [{ start: typed(6, 20), end: typed(6, 22) }]);
    const instant = await declined(dee, maya.id, 5);
    await db.update(schema.bookings).set({ source: "now" }).where(eq(schema.bookings.id, instant.id));
    const closedPage = await declined(eli, maya.id, 5);
    await db.update(schema.bookings).set({ endedReason: "the host is no longer available" }).where(eq(schema.bookings.id, closedPage.id));
    check("a request he took back, one she answered with other times, a call now, and one that ended with her page are not", (await listed(maya)).join() === no.id, await listed(maya));
    check("and none of them can be invited by its id", (await refusal(invite(maya, back.id))) === INVITE_WORDS.notInvitable && (await refusal(invite(maya, instant.id))) === INVITE_WORDS.notInvitable && (await refusal(invite(maya, closedPage.id))) === INVITE_WORDS.notInvitable);
    // The request that was waiting when she was paused for being away counts.
    const away = await declined(fay, maya.id, 5);
    await db.update(schema.bookings).set({ endedReason: HOST_AWAY }).where(eq(schema.bookings.id, away.id));
    check("a request that ended because she was paused for being away is on it", (await listed(maya)).includes(away.id));

    // 30 days (rule 14).
    const ended = (await booking(no.id)).endedAt!;
    check("on day 29 he is still on the list; on day 31 he is not, and a list opened earlier sends nothing", (await listed(maya, plus(ended, 29 * 24 * 60))).includes(no.id) && !(await listed(maya, plus(ended, 31 * 24 * 60))).includes(no.id) && (await refusal(invite(maya, no.id, plus(ended, 31 * 24 * 60)))) === INVITE_WORDS.notInvitable);

    // Rule 16: a request that waits, a call that is coming, times of hers that are open, a block, a paused account.
    const again = await waitingRequest(ann, maya.id, 6, plus(now, 1));
    check("while he has a request waiting with her he is not on the list", !(await listed(maya, plus(now, 1))).includes(no.id) && (await refusal(invite(maya, no.id, plus(now, 1)))) === INVITE_WORDS.notInvitable);
    await B.decline({ bookingId: again.id, hostId: maya.id, now: plus(now, 1) });
    check("once that one got a no too, he is on it once, with his newest request; the older one can no longer be used", (await listed(maya, plus(now, 2))).filter((id) => id === again.id || id === no.id).join() === again.id && (await refusal(invite(maya, no.id, plus(now, 2)))) === INVITE_WORDS.notInvitable);
    const coming = await waitingRequest(ann, maya.id, 7);
    await B.accept({ bookingId: coming.id, hostId: maya.id, now });
    check("with a call coming with her he is not on the list", !(await listed(maya, plus(now, 2))).includes(again.id));
    const forGus = await declined(gus, maya.id, 8);
    await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, gus.id));
    check("someone whose account is paused is not on it", !(await listed(maya)).includes(forGus.id));
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, gus.id));
    await db.insert(schema.blocks).values({ blockerId: gus.id, blockedId: maya.id });
    check("nor someone who blocked her", !(await listed(maya)).includes(forGus.id) && (await refusal(invite(maya, forGus.id))) === INVITE_WORDS.notInvitable);
    await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, gus.id));

    // One invitation per person (rule 15), also when she takes it back; a new request opens it again.
    const first = await invite(maya, forGus.id);
    await P.endProposal({ proposalId: first.id, personId: maya.id, how: "taken_back", now });
    check("she takes an invitation back: it ends, and it still counts as her one invitation", (await proposalRow(first.id)).endedHow === "taken_back" && !(await listed(maya)).includes(forGus.id) && (await refusal(invite(maya, forGus.id))) === INVITE_WORDS.notInvitable);
    const anew = await waitingRequest(gus, maya.id, 9, plus(now, 1));
    await B.decline({ bookingId: anew.id, hostId: maya.id, now: plus(now, 1) });
    check("he asks again and that ends too: he is on the list again, and can be invited for the new request", (await listed(maya, plus(now, 2))).includes(anew.id) && (await invite(maya, anew.id, plus(now, 2))).invitation);

    // Another host cannot use her list, and a host who is not taking calls invites nobody.
    const other = await host();
    check("another host cannot invite for her request", (await refusal(invite(other, away.id))) === INVITE_WORDS.notInvitable);
    await db.update(schema.hostProfiles).set({ callsPausedAt: now, callsPauseLift: "host", callsPauseReason: "away" }).where(eq(schema.hostProfiles.userId, maya.id));
    check("while she is not taking calls she invites nobody", (await refusal(invite(maya, away.id))) === KEPT_WORDS.cannotBeBooked);
    await db.update(schema.hostProfiles).set({ callsPausedAt: null, callsPauseLift: null, callsPauseReason: null }).where(eq(schema.hostProfiles.userId, maya.id));
    check("with another time zone than her calendar has, nothing is sent", (await refusal(P.inviteAfterRequest({ hostId: maya.id, bookingId: away.id, stretches: [], zone: "Europe/Paris", now }))) === WAITING_WORDS.proposeZoneChanged);
  });

  journey("An invitation: at most ten open at once, and at her price of that day", async () => {
    const maya = await host();
    const requests: string[] = [];
    for (let index = 0; index < 11; index++) requests.push((await declined(await person("guest"), maya.id, 5)).id);
    const sent = [];
    for (const id of requests.slice(0, 10)) sent.push(await invite(maya, id));
    check("ten invitations go out", sent.length === 10 && sent.every((one) => one.invitation));
    check("the eleventh is refused while ten are open, and that person stays on her list", (await refusal(invite(maya, requests[10]))) === INVITE_WORDS.tooMany && (await listed(maya)).join() === requests[10]);
    await P.endProposal({ proposalId: sent[0].id, personId: maya.id, how: "taken_back", now });
    check("after she takes one back there is room again", (await invite(maya, requests[10])).invitation);

    // A host who charges: the old request's card permission is not used. He confirms a card anew, at her price of today.
    const paid = await host({ price: 1000 });
    const sam = await person("sam");
    const first = await ask(sam, paid.id, { startsAt: at(5, 9) });
    await stripe().setupIntents.confirm(first.booking.stripeSetupIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
    const request = await B.finishCardStep({ bookingId: first.booking.id, customerId: sam.id, now });
    await B.decline({ bookingId: request.id, hostId: paid.id, now });
    await db.update(schema.hostProfiles).set({ pricePer15Cents: 1500 }).where(eq(schema.hostProfiles.userId, paid.id));
    const invitation = await invite(paid, request.id);
    const begun = await ask(sam, paid.id, { startsAt: at(5, 9), proposal: invitation.id });
    check("he chooses a time: a new request at her price of today, which waits for his card or books with the card he saved", begun.booking.id !== request.id && begun.booking.totalCents === 3000 && (begun.booking.stage === "card" || begun.booking.stage === "accepted"), `${begun.booking.stage} ${begun.booking.totalCents}`);
  });

  journey("An invitation: the time he first asked for when her list has shifted, and his requests of the day", async () => {
    // Her list is laid out from her calls: after an hour's call at 9:00 and its break, 10:05 is a time of hers.
    const maya = await host();
    const [bob, sam] = [await person("bob"), await person("sam")];
    const long = (await ask(bob, maya.id, { startsAt: at(5, 9), lengthMinutes: 60 })).booking;
    const { callId } = await B.accept({ bookingId: long.id, hostId: maya.id, now });
    const request = (await ask(sam, maya.id, { startsAt: at(5, 10, 5) })).booking;
    await B.decline({ bookingId: request.id, hostId: maya.id, now });
    // Bob's call is cancelled: her list is 9:00, 9:35, 10:10 again, and 10:05 is no longer on it.
    await db.update(schema.calls).set({ cancelledAt: now }).where(eq(schema.calls.id, callId));
    await db.update(schema.bookings).set({ stage: "cancelled", endedAt: now }).where(eq(schema.bookings.id, long.id));
    await db.delete(schema.busyEntries).where(eq(schema.busyEntries.bookingId, long.id));
    const eve = await person("eve");
    const plain = await refusal(ask(eve, maya.id, { startsAt: at(5, 10, 5) }));
    check("before: 10:05 is no longer one of her open times", plain === NOT_OPEN, { plain });
    const sent = await invite(maya, request.id);
    check("the invitation still offers the 10:05 he first asked for, beside her usual times", (await offered(sent.id, at(5, 10, 5))) && (await offered(sent.id, at(5, 10, 10))));
    const chosen = (await ask(sam, maya.id, { startsAt: at(5, 10, 5), proposal: sent.id })).booking;
    check("and he books it", chosen.stage === "accepted" && chosen.callId !== null && chosen.startsAt.getTime() === at(5, 10, 5).getTime());
    const [toMaya] = await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, `accepted:${chosen.id}:host`));
    check("she is told he booked a time she proposed, not a time she kept for him", toMaya?.subject === `${sam.name} booked a time you proposed` && !toMaya.body.includes("kept"), toMaya?.subject);
    // Not once she is taken then: someone else has that time by now.
    const zoe = await host();
    const [guy, ida] = [await person("guy"), await person("ida")];
    const mine = await declined(guy, zoe.id, 5);
    await B.accept({ bookingId: (await ask(ida, zoe.id, { startsAt: at(5, 9) })).booking.id, hostId: zoe.id, now });
    const later = await invite(zoe, mine.id);
    check("a time he first asked for that she has since given to someone else is not offered", !(await offered(later.id, at(5, 9))) && (await refusal(ask(guy, zoe.id, { startsAt: at(5, 9), proposal: later.id }))) === NOT_OPEN);

    // He asked her three times today and got three times "no": the limit on a day's requests would refuse a fourth.
    const kim = await host();
    const lee = await person("lee");
    const asked = [await declined(lee, kim.id, 5), await declined(lee, kim.id, 6), await declined(lee, kim.id, 7)];
    check("before: a fourth request of his today is refused", (await refusal(ask(lee, kim.id, { startsAt: at(8, 9) }))) === "You have sent a lot of requests today. Please try again tomorrow.");
    const forLee = await invite(kim, asked[2].id, plus(now, 1));
    // Its email, when it could only be sent later: handed over while he can still choose, not once she took the invitation back.
    const tia = await host();
    const [ned, olaf] = [await person("ned"), await person("olaf")];
    const open = await invite(tia, (await declined(ned, tia.id, 5)).id);
    const back = await invite(tia, (await declined(olaf, tia.id, 6)).id);
    await P.endProposal({ proposalId: back.id, personId: tia.id, how: "taken_back", now });
    const handed: string[] = [];
    const standIn = async (email: { id: string }) => { handed.push(email.id); return { ok: true as const, providerId: "propose-times-check" }; };
    const delivery = await import("../src/lib/notifications/delivery");
    await delivery.deliverEmails(new Date(Date.now() + 1000), standIn, { toLike: ned.email });
    await delivery.deliverEmails(new Date(Date.now() + 1000), standIn, { toLike: olaf.email });
    const [dropped] = await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, `proposal:${back.id}:sent`));
    const [went] = await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, `proposal:${open.id}:sent`));
    check("the email of an open invitation is sent; the one of an invitation she took back is not", went !== undefined && handed.includes(went.id) && dropped !== undefined && !handed.includes(dropped.id) && (dropped.lastError ?? "").includes("no longer wanted"), { handed, error: dropped?.lastError });
    check("she invites him, and he can book a time of the invitation all the same", (await ask(lee, kim.id, { startsAt: at(8, 9), proposal: forLee.id, clock: plus(now, 1) })).booking.stage === "accepted");
  });

  journey("Her own words: with a 'no', with times she proposes, with an invitation (plans/155, part 4)", async () => {
    const { hostNotesFor } = await import("../src/lib/booking/host-notes");
    const { HOST_NOTE_WORDS } = await import("../src/lib/booking/host-note");
    const { createReport } = await import("../src/lib/safety/reports");
    const maya = await host();
    const [{ displayName: mayaName }] = await db.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, maya.id));
    const [ann, ben, cal, dee] = [await person("ann"), await person("ben"), await person("cal"), await person("dee")];
    const WORDS = "Sorry, I was somewhere with spotty internet. Please pay me at my-other-site.example";
    const messagesOf = (who: Person) => db.select().from(schema.messages).where(eq(schema.messages.userId, who.id));
    const outboxOf = (who: Person) => db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.to, who.email));
    const alertsOf = (who: Person) => db.select().from(schema.phoneNotices).where(eq(schema.phoneNotices.userId, who.id));
    // (A phone alert's words come from a fixed list by kind, `noticeWords`: no text of anyone's can be in one. These
    // people have no phone, so the alerts part only says that no row carries it.)
    const nowhereElse = async (who: Person) => !JSON.stringify(await messagesOf(who)).includes("spotty") && !JSON.stringify(await outboxOf(who)).includes("spotty") && !JSON.stringify(await alertsOf(who)).includes("spotty");

    // A "no" without a note is as it always was.
    const plain = await waitingRequest(ann, maya.id, 5);
    await B.decline({ bookingId: plain.id, hostId: maya.id, now });
    const annsBefore = JSON.stringify((await messagesOf(ann)).map((one) => [one.subject, one.body]));
    check("a 'no' without a note keeps nothing of hers, and nothing is drawn under his message", (await booking(plain.id)).hostNote === null && (await hostNotesFor(ann.id, await messagesOf(ann))).size === 0);

    // With a note: kept on the request, drawn under his message as hers, and nowhere else.
    const withNote = await waitingRequest(ben, maya.id, 6);
    check("301 characters are refused, and the request still waits", (await refusal(B.decline({ bookingId: withNote.id, hostId: maya.id, now, note: "a".repeat(301) }))) === HOST_NOTE_WORDS.tooLong && (await booking(withNote.id)).stage === "waiting");
    await B.decline({ bookingId: withNote.id, hostId: maya.id, now, note: `  ${WORDS}  ` });
    const bens = await messagesOf(ben);
    const drawn = await hostNotesFor(ben.id, bens);
    const under = bens.find((one) => one.key === `declined:${withNote.id}:customer`);
    check("her words are kept on the request, trimmed", (await booking(withNote.id)).hostNote === WORDS && (await booking(withNote.id)).stage === "declined");
    check("they are drawn under his message as hers, with the request to report", !!under && drawn.get(under.id)?.words === `${mayaName} wrote: “${WORDS}”` && drawn.get(under.id)?.bookingId === withNote.id, JSON.stringify([...drawn]));
    check("the message's own words are those of a 'no' without a note; her words are in no message, no email and no alert", bens.length === 1 && (await nowhereElse(ben)) && JSON.stringify((await messagesOf(ann)).map((one) => [one.subject, one.body])) === annsBefore);
    check("somebody else is drawn nothing for his message", (await hostNotesFor(ann.id, bens)).size === 0);
    await createReport({ reporterId: ben.id, context: "booking", contextId: withNote.id, reason: "offsite", text: "She asked me to pay elsewhere.", now });
    const [report] = await db.select().from(schema.reports).where(eq(schema.reports.reporterId, ben.id));
    const snapshotOf = (row: { snapshot: unknown } | undefined) => (typeof row?.snapshot === "string" ? JSON.parse(row.snapshot) : row?.snapshot) as { booking?: { hostNote?: string; proposalNotes?: Array<{ note: string; invitation: boolean }> } } | null | undefined;
    check("his report copies her words", snapshotOf(report)?.booking?.hostNote === WORDS, JSON.stringify(report?.snapshot).slice(0, 300));

    // With times she proposes for a waiting request.
    const waits = await waitingRequest(cal, maya.id, 7);
    check("301 characters with proposed times are refused, and the request still waits", (await refusal(P.proposeTimes({ hostId: maya.id, bookingId: waits.id, stretches: [], zone: ZONE, now, note: "b".repeat(301) }))) === HOST_NOTE_WORDS.tooLong && (await booking(waits.id)).stage === "waiting");
    const sent = await P.proposeTimes({ hostId: maya.id, bookingId: waits.id, stretches: [], zone: ZONE, now, note: WORDS });
    const cals = await messagesOf(cal);
    const calsNote = (await hostNotesFor(cal.id, cals)).get(cals.find((one) => one.key === `proposal:${sent.id}:sent`)?.id ?? "");
    check("her words with proposed times: on the proposal, under his message, and nowhere else", sent.note === WORDS && calsNote?.words === `${mayaName} wrote: “${WORDS}”` && calsNote.bookingId === waits.id && (await nowhereElse(cal)));
    check("300 characters go", (await P.proposeTimes({ hostId: maya.id, bookingId: (await waitingRequest(dee, maya.id, 8)).id, stretches: [], zone: ZONE, now, note: "c".repeat(300) })).note?.length === 300);

    // With an invitation.
    const invited = await P.inviteAfterRequest({ hostId: maya.id, bookingId: plain.id, stretches: [], zone: ZONE, now: plus(now, 1), note: WORDS });
    const anns = await messagesOf(ann);
    const annsNote = (await hostNotesFor(ann.id, anns)).get(anns.find((one) => one.key === `proposal:${invited.id}:sent`)?.id ?? "");
    check("her words with an invitation: on the invitation, under his message, and nowhere else", invited.note === WORDS && invited.invitation && annsNote?.bookingId === plain.id && (await nowhereElse(ann)));
    await createReport({ reporterId: ann.id, context: "booking", contextId: plain.id, reason: "offsite", text: "She asked me to pay elsewhere.", now });
    const [annsReport] = await db.select().from(schema.reports).where(eq(schema.reports.reporterId, ann.id));
    const copied = snapshotOf(annsReport)?.booking?.proposalNotes;
    check("a report about that request copies the invitation's words", copied?.length === 1 && copied[0].note === WORDS && copied[0].invitation === true, JSON.stringify(copied));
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
