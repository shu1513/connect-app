/**
 * Testing tool: plays "Propose another time" for a call that is already booked (plans/131-propose-all-free-times.md,
 * part 2: either of the call's two people offers times, the other one chooses, and the call moves) against a
 * database of its own, and against Stripe's test area for the paid calls. No real money moves.
 *
 * It only runs on a private database made for it (its name must end in "_check"), which is thrown away afterwards:
 * it makes its own people and deletes nothing in the database. What it made at Stripe it deletes again.
 *
 * Usage: DATABASE_URL=postgres://…/influencer_app_move_check npx tsx --conditions=react-server scripts/move-call-check.ts
 * (`--conditions=react-server`: one story reads what the phone apps are sent, and those files are the website's own.)
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { Temporal } from "@js-temporal/polyfill";
import { and, eq, like } from "drizzle-orm";
import { sendingMailbox } from "../src/lib/notifications/amazon-send";
import { TERMS_VERSION } from "../src/lib/terms";
import { isOwnEntry, isOwnFile, readCalendarFile } from "./calendar-file-facts";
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
  const M = await import("../src/lib/booking/move-call");
  const { MOVE_WORDS, PROPOSAL_WORDS } = await import("../src/lib/booking/proposal-words");
  const { CalendarError } = await import("../src/lib/booking/calendar");
  const { CARD_CONSENT_VERSION, payByAtYes } = await import("../src/lib/booking/rules");
  const { tryHoldOnce } = await import("../src/lib/booking/jobs");
  const { holdServesMove } = await import("../src/lib/payments/rules");
  const { startHold, syncHold } = await import("../src/lib/payments/hold");
  const { letGoForMovePlan } = await import("../src/lib/payments/actions");
  const { startMoneyOperation } = await import("../src/lib/payments/operations");
  const { reconcileOperations } = await import("../src/lib/payments/jobs");
  const { cancelCallWith } = await import("../src/lib/payments/cancel");
  const { ownPaymentOf } = await import("../src/lib/payments/own");
  const { writeCallReminders } = await import("../src/lib/notifications/reminders");
  const { deliverEmails } = await import("../src/lib/notifications/delivery");
  const { MoneyError } = await import("../src/lib/payments/operations");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const J = await import("../src/lib/membership/join");
  const C = await import("../src/lib/membership/charge");
  const MB = await import("../src/lib/membership/book");
  const { MEMBERSHIP_WORDING_VERSION: WORDING } = await import("../src/lib/membership/wording");
  const { BookingError } = B;

  const MIN = 60_000;
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;
  const RUN = randomUUID().slice(0, 8);
  const ZONE = "America/New_York";
  const now = new Date();
  type Person = { id: string; name: string; email: string };
  let made = 0;
  const named: string[] = [];

  async function person(kind: string): Promise<Person> {
    const id = `mv-${RUN}-${++made}-${kind}`;
    const stamp = new Date();
    const row = { id, name: `${kind[0].toUpperCase()}${kind.slice(1)} ${made}`, email: `movecheck-${RUN}-${made}@example.test` };
    await db.insert(schema.user).values({ ...row, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: TERMS_VERSION, timeZone: ZONE });
    await db.insert(schema.identityChecks).values({ userId: id, stripeSessionId: `vs_movecheck_${randomUUID()}`, status: "verified", adult: true, verifiedName: row.name, checkedAt: stamp });
    return row;
  }
  /**
   * A host with calls of 30 minutes, a 5-minute break, and weekly hours from 9 to 12 every day (New York time): her
   * open times are 9:00, 9:35, 10:10, 10:45 and 11:20. Free unless given a price.
   */
  async function host(opts: { price?: number; membership?: boolean } = {}): Promise<Person> {
    const p = await person("host");
    await db.insert(schema.hostProfiles).values({ userId: p.id, handle: `mv${RUN}${made}`, handleKey: `mv${RUN}${made}`, displayName: `Host ${made}`, pricePer15Cents: opts.price ?? 0, status: "approved", usConfirmedAt: new Date() });
    await db.insert(schema.hostSettings).values({ userId: p.id, payoutsReady: true, freeCancelMinutes: 0 });
    await db.insert(schema.hostCalendars).values({ userId: p.id, timeZone: ZONE, lengths: "30", noticeHours: 24, horizonWeeks: 2, breakMinutes: 5 });
    for (let weekday = 1; weekday <= 7; weekday++) await db.insert(schema.weeklyHours).values({ hostId: p.id, weekday, startMinute: 540, endMinute: 720 });
    if (opts.membership) {
      await db.insert(schema.membershipOffers).values({ hostId: p.id, on: true, pricePer15Cents: 750, includedMinutes: 120 });
      named.push(p.id);
      await setSwitches({ memberships: "named", membershipsHosts: named });
    }
    return p;
  }

  const today = Temporal.Now.zonedDateTimeISO(ZONE).toPlainDate();
  /** A moment so many days from today, at this time of day in New York. */
  const at = (days: number, hour: number, minute = 0) => new Date(today.add({ days }).toPlainDateTime({ hour, minute }).toZonedDateTime(ZONE).epochMilliseconds);
  /** The same moment as it is typed into the form: "2027-01-06T20:00". */
  const typed = (days: number, hour: number, minute = 0) => today.add({ days }).toPlainDateTime({ hour, minute }).toString().slice(0, 16);
  const plus = (moment: Date, minutes: number) => new Date(moment.getTime() + minutes * MIN);
  const refusal = (work: Promise<unknown>): Promise<string | null> =>
    work.then(
      () => null,
      (error: unknown) => (error instanceof BookingError || error instanceof CalendarError ? error.message : Promise.reject(error)),
    );
  const bookingOf = async (callId: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.callId, callId)))[0];
  const callRow = async (id: string) => (await db.select().from(schema.calls).where(eq(schema.calls.id, id)))[0];
  const proposalRow = async (id: string) => (await db.select().from(schema.timeProposals).where(eq(schema.timeProposals.id, id)))[0];
  const message = async (key: string) => (await db.select().from(schema.messages).where(eq(schema.messages.key, key)))[0];
  const busy = async (bookingId: string, userId: string) => (await db.select().from(schema.busyEntries).where(and(eq(schema.busyEntries.bookingId, bookingId), eq(schema.busyEntries.userId, userId))))[0];
  const operations = async (paymentId: string, kind: string) => db.select().from(schema.moneyOperations).where(and(eq(schema.moneyOperations.paymentId, paymentId), eq(schema.moneyOperations.kind, kind)));
  const same = (a: Date | null | undefined, b: Date) => a?.getTime() === b.getTime();
  /** Everything the pretend sender was handed, by the email's own number: its calendar file too (plans/145, part 1). */
  const handed = new Map<string, { calendarFile?: string | null }>();
  const emailRow = async (key: string) => (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, key)))[0];
  const fileOf = async (key: string) => readCalendarFile((await emailRow(key))?.calendarFile);
  /** Sends this person's waiting emails with a sender that only pretends, and says how the one with this key ended. */
  const delivered = async (who: Person, key: string) => {
    await deliverEmails(
      new Date(Date.now() + 1000),
      async (email) => {
        handed.set(email.id, { calendarFile: email.calendarFile });
        return { ok: true, providerId: "move-check" };
      },
      { toLike: who.email },
    );
    const [row] = await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, key));
    return row ? `${row.status}${row.lastError ? `: ${row.lastError}` : ""}` : "no such email";
  };

  /** A booked call of this customer with this host. Paid when the host charges: the card is saved, and she says yes. */
  async function bookedCall(customer: Person, hostPerson: Person, startsAt: Date, card = "pm_card_visa") {
    const offer = (await B.offerOf(hostPerson.id))!;
    const asked = await B.askForCall({
      customer,
      hostId: hostPerson.id,
      startsAt,
      lengthMinutes: 30,
      note: "",
      requestKey: randomUUID(),
      agreedToCardTerms: true,
      seen: { pricePer15Cents: offer.pricePer15Cents, freeCancelMinutes: offer.freeCancelMinutes, cardTermsVersion: CARD_CONSENT_VERSION },
      now,
    });
    if (asked.booking.stage === "card") {
      await stripe().setupIntents.confirm(asked.booking.stripeSetupIntentId!, { payment_method: card, return_url: "https://example.com/return" });
      await B.finishCardStep({ bookingId: asked.booking.id, customerId: customer.id, now });
    }
    const { callId } = await B.accept({ bookingId: asked.booking.id, hostId: hostPerson.id, now });
    return { callId, bookingId: asked.booking.id };
  }
  /** The one try with the saved card, as the helper makes it at this moment. */
  const tryHold = async (callId: string, moment: Date) => tryHoldOnce({ booking: await bookingOf(callId), call: await callRow(callId), payment: (await ownPaymentOf(callId))! }, moment);
  const propose = (who: Person, callId: string, stretches: Array<{ start: string; end: string }>, clock = now) => M.proposeForCall({ personId: who.id, callId, stretches, zone: ZONE, now: clock });
  const choose = (who: Person, proposalId: string, startsAt: Date, clock = now) => M.chooseMovedTime({ proposalId, personId: who.id, startsAt, now: clock });
  const offered = async (proposalId: string, start: Date, clock = now) => (await M.moveStarts(db, await proposalRow(proposalId), clock)).some((one) => one.startsAt.getTime() === start.getTime());
  const evening = (days: number) => [{ start: typed(days, 20), end: typed(days, 22) }];

  const journeys: Array<[string, () => Promise<void>]> = [];
  const journey = (title: string, run: () => Promise<void>) => journeys.push([title, run]);

  journey("A host proposes, the customer chooses, and the same call moves", async () => {
    const maya = await host();
    const sam = await person("sam");
    const bob = await person("bob");
    await db.insert(schema.appPhones).values({ userId: maya.id, sessionId: `movecheck-${RUN}`, address: `ExponentPushToken[movecheck-${RUN}-${maya.id}]`, platform: "ios" });
    const { callId, bookingId } = await bookedCall(sam, maya, at(5, 9));
    const facts = await M.moveFactsOf(await callRow(callId), maya.id, null, now);
    check("before: the call can be moved, and nothing is proposed", facts.canPropose && facts.mine === null && facts.theirs === null);

    const proposal = await propose(maya, callId, evening(6));
    check("proposing changes nothing about the call", same((await callRow(callId)).startsAt, at(5, 9)) && (await bookingOf(callId)).moves === 0);
    check("the proposal is about the call, sent by the host, and can be answered for 24 hours", proposal.callId === callId && proposal.bookingId === null && proposal.proposedBy === "host" && same(proposal.expiresAt, plus(now, 24 * 60)));
    const sent = await message(`proposal:${proposal.id}:sent`);
    check("the customer is told, and reads that the call stays where it is until he chooses", sent?.userId === sam.id && sent.body.includes("Until you choose, the call stays at") && sent.path === `/proposals/${proposal.id}`, sent?.body);
    check("the message is one that draws the times inside it", P.proposalOfMessage(sent.key) === proposal.id);
    const seen = await M.moveFactsOf(await callRow(callId), sam.id, null, now);
    check("his call's page knows there is a proposal for him", seen.theirs?.id === proposal.id && seen.mine === null);

    check("offered: her open hours on other days, and the evening she added", (await offered(proposal.id, at(6, 9))) && (await offered(proposal.id, at(6, 20))) && (await offered(proposal.id, at(6, 21, 30))));
    check("the call's own time counts as free for the move: the next open times of the same morning are offered", (await offered(proposal.id, at(5, 9, 35))) && (await offered(proposal.id, at(5, 10, 10))));
    check("not offered: the time the call has now, and a time she did not offer", !(await offered(proposal.id, at(5, 9))) && !(await offered(proposal.id, at(6, 19))));
    const page = await P.proposalPage(sam.id, proposal.id, now);
    check("his page of it is about a call, with the times to choose", page.kind === "found" && page.about === "call" && page.role === "chooser" && page.canChoose && page.starts.length > 0);

    check("the one who proposed cannot choose", (await refusal(choose(maya, proposal.id, at(6, 20)))) === PROPOSAL_WORDS.notOpen);
    check("a start that was not offered is refused", (await refusal(choose(sam, proposal.id, at(6, 19)))) === MOVE_WORDS.startGone);
    check("nothing moved so far", same((await callRow(callId)).startsAt, at(5, 9)));

    const moved = await choose(sam, proposal.id, at(6, 20));
    const call = await callRow(callId);
    const booking = await bookingOf(callId);
    check("choosing moves the call: 8:00 pm to 8:30 pm, six days ahead", same(moved.from, at(5, 9)) && same(call.startsAt, at(6, 20)) && same(call.endsAt, at(6, 20, 30)) && !moved.holdLetGo);
    const bookedEmail = await delivered(sam, `accepted:${bookingId}:customer`);
    check("an 'is booked for' email that had not gone out yet is not sent with the old time after the move", bookedEmail.startsWith("failed") && bookedEmail.includes("moved"), bookedEmail);
    // Calls in your own calendar (plans/145, part 1): the invitation for the old time was dropped with its email, and
    // the email about the move carries the invitation for the new time, so that is the first file his calendar sees.
    const dropped = await emailRow(`accepted:${bookingId}:customer`);
    const movedMail = await emailRow(`proposal:${proposal.id}:moved:customer`);
    const newTime = { kind: "invitation" as const, callId, count: 1, startsAt: at(6, 20), minutes: 30, sender: sendingMailbox() };
    check("the dropped email's calendar file, for the old time, never reached the sender", dropped?.calendarFile !== null && !handed.has(dropped.id));
    check("the email about the move went out with an invitation for the new time: his own entry, the same number, a count one higher", movedMail?.status === "sent" && isOwnFile(readCalendarFile(handed.get(movedMail.id)?.calendarFile), { ...newTime, role: "customer", otherName: "Host 1", to: sam.email }), movedMail?.calendarFile ?? "no file");
    check("the host's email about the move carries her own entry, which names the customer and no address but her own", isOwnFile(await fileOf(`proposal:${proposal.id}:moved:host`), { ...newTime, role: "host", otherName: sam.name, to: maya.email }));
    check("the email about the proposal, which moved nothing, carries no file", (await emailRow(`proposal:${proposal.id}:sent`))?.calendarFile === null);
    check("it is the same call and the same booking, moved once", booking.id === bookingId && same(booking.startsAt, at(6, 20)) && same(booking.endsAt, at(6, 20, 30)) && booking.moves === 1 && booking.stage === "accepted");
    const hers = await busy(bookingId, maya.id);
    const his = await busy(bookingId, sam.id);
    check("both are taken at the new time (she with her break after it)", same(hers?.startsAt, at(6, 20)) && same(hers?.endsAt, at(6, 20, 35)) && same(his?.startsAt, at(6, 20)));
    const after = await proposalRow(proposal.id);
    check("the proposal is answered, with the old and the new time", after.endedHow === "chosen" && same(after.movedFrom, at(5, 9)) && same(after.movedTo, at(6, 20)));
    const toHost = await message(`proposal:${proposal.id}:moved:host`);
    const toCustomer = await message(`proposal:${proposal.id}:moved:customer`);
    check("both are told once, with a link to the call", toHost?.userId === maya.id && toCustomer?.userId === sam.id && toHost.path === `/calls/${callId}` && toCustomer.subject.includes("moved to") && toCustomer.body.includes("It was at"), toCustomer?.body);
    check("a free call's message says nothing about a card", !toCustomer.body.includes("pending"));
    const [phone] = await db.select().from(schema.phoneNotices).where(eq(schema.phoneNotices.eventKey, `proposal:${proposal.id}:moved:host`));
    check("her phone is told too", phone?.userId === maya.id);

    check("choosing a second time is refused, and nothing moves again", (await refusal(choose(sam, proposal.id, at(6, 21)))) === PROPOSAL_WORDS.notOpen && (await bookingOf(callId)).moves === 1);
    const again = await P.proposalPage(sam.id, proposal.id, now);
    check("his page of it now leads to the call at its new time", again.kind === "found" && again.state === "chosen" && again.chosen?.href === `/calls/${callId}` && same(again.chosen.startsAt, at(6, 20)));

    const offer = (await B.offerOf(maya.id))!;
    const asked = await B.askForCall({ customer: bob, hostId: maya.id, startsAt: at(5, 9), lengthMinutes: 30, note: "", requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: offer.pricePer15Cents, freeCancelMinutes: offer.freeCancelMinutes, cardTermsVersion: CARD_CONSENT_VERSION }, now });
    check("the old time is free again: somebody else can ask for it", asked.booking.stage === "waiting");
    const bobs = await B.askForCall({ customer: bob, hostId: maya.id, startsAt: at(6, 9), lengthMinutes: 30, note: "", requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: offer.pricePer15Cents, freeCancelMinutes: offer.freeCancelMinutes, cardTermsVersion: CARD_CONSENT_VERSION }, now });
    check("and her other open times are as before", bobs.booking.stage === "waiting");
  });

  journey("A customer proposes; a newer one replaces it; none, taken back, and nobody answering leave the call as it is", async () => {
    const maya = await host();
    const sam = await person("sam");
    const bob = await person("bob");
    const { callId } = await bookedCall(sam, maya, at(5, 9));
    check("a customer must mark at least one time", (await refusal(propose(sam, callId, []))) === MOVE_WORDS.needOne(30));
    const first = await propose(sam, callId, [{ start: typed(7, 18), end: typed(7, 20) }]);
    const toHost = await message(`proposal:${first.id}:sent`);
    check("the host is told, by his name", first.proposedBy === "customer" && toHost?.userId === maya.id && toHost.subject.includes(sam.name), toHost?.subject);
    const second = await propose(sam, callId, [{ start: typed(7, 9), end: typed(7, 12) }]);
    check("a newer proposal of the same person replaces the earlier one", (await proposalRow(first.id)).endedHow === "replaced" && (await proposalRow(second.id)).endedAt === null);
    const replaced = await P.proposalPage(maya.id, first.id, now);
    check("the earlier one's message says its times can no longer be chosen (not that the call stays: it may have moved)", replaced.kind === "found" && replaced.state === "replaced");
    const hers = await propose(maya, callId, evening(6));
    const facts = await M.moveFactsOf(await callRow(callId), sam.id, null, now);
    check("both can have one open at the same time", facts.mine?.id === second.id && facts.theirs?.id === hers.id);

    // Bob has a call with her at 10:10 on that morning: 10:10 to 10:45 with her break.
    await bookedCall(bob, maya, at(7, 10, 10));
    check("from the customer's times, the host can choose only where she is free herself: 9:30 and 10:45, not 9:45, 10:15 or 10:30", (await offered(second.id, at(7, 9, 30))) && (await offered(second.id, at(7, 10, 45))) && !(await offered(second.id, at(7, 9, 45))) && !(await offered(second.id, at(7, 10, 15))) && !(await offered(second.id, at(7, 10, 30))));
    check("and choosing one where she is taken is refused", (await refusal(choose(maya, second.id, at(7, 10, 15)))) === MOVE_WORDS.startGone);

    const ended = await P.endProposal({ proposalId: second.id, personId: maya.id, how: "none", now });
    const none = await message(`proposal:${second.id}:none`);
    check("'None of these work': he is told that his call stays as it is, with a link to it", ended.about === "call" && none?.userId === sam.id && none.body.includes("Your call stays as it is") && none.path === `/calls/${callId}`, none?.body);
    await P.endProposal({ proposalId: hers.id, personId: maya.id, how: "taken_back", now });
    const back = await message(`proposal:${hers.id}:taken_back`);
    check("taking one back says the same", back?.userId === sam.id && back.body.includes("Your call stays as it is"), back?.body);
    check("the call has not moved", same((await callRow(callId)).startsAt, at(5, 9)) && (await bookingOf(callId)).moves === 0);

    const third = await propose(sam, callId, [{ start: typed(7, 18), end: typed(7, 20) }]);
    await M.closeUnansweredMoves(plus(third.expiresAt, -1));
    check("before its time is over nothing is closed", (await proposalRow(third.id)).endedAt === null);
    await M.closeUnansweredMoves(plus(third.expiresAt, 1));
    const ranOut = await message(`proposal:${third.id}:ran_out`);
    check("nobody answered in time: it is closed, and the sender is told once that the call stays", (await proposalRow(third.id)).endedHow === "ran_out" && ranOut?.userId === sam.id && ranOut.body.includes("Your call stays at") && ranOut.path === `/calls/${callId}`, ranOut?.body);
    await M.closeUnansweredMoves(plus(third.expiresAt, 2));
    check("and only once", (await db.select().from(schema.messages).where(eq(schema.messages.key, `proposal:${third.id}:ran_out`))).length === 1);
    const late = await P.proposalPage(sam.id, third.id, plus(third.expiresAt, 5));
    check("his page of it says nobody chose in time", late.kind === "found" && late.role === "sender" && late.state === "ran_out");

    const his = await propose(sam, callId, [{ start: typed(7, 18), end: typed(7, 20) }]);
    const other = await propose(maya, callId, evening(6));
    await choose(maya, his.id, at(7, 18));
    check("the host chooses from his times, and the call moves", same((await callRow(callId)).startsAt, at(7, 18)) && (await proposalRow(his.id)).endedHow === "chosen");
    check("her own open proposal was about a time the call no longer has: it is closed", (await proposalRow(other.id)).endedHow === "replaced");
    check("and can no longer be chosen from", (await refusal(choose(sam, other.id, at(6, 20)))) === PROPOSAL_WORDS.notOpen);

    // She proposes once more and then cancels the call: the times can no longer be answered.
    const last = await propose(maya, callId, evening(8));
    await cancelCallWith({ call: await callRow(callId), payment: null, by: "host", now });
    check("cancelling the call closes the times proposed for it", (await proposalRow(last.id)).endedHow === "replaced");
    const afterCancel = await P.proposalPage(sam.id, last.id, now);
    check("his message of them says they can no longer be chosen", afterCancel.kind === "found" && afterCancel.state === "replaced");
    const noneNow = await P.endProposal({ proposalId: last.id, personId: sam.id, how: "none", now }).then(() => "answered", (error: unknown) => (error instanceof CalendarError ? "refused" : Promise.reject(error)));
    check("and 'None of these work' no longer tells her that the call stays", noneNow === "refused" && (await message(`proposal:${last.id}:none`)) === undefined, noneNow);
  });

  journey("The phone apps: the same call is moved through the app's own answers", async () => {
    const A = await import("../src/lib/app-door/proposals");
    const maya = await host();
    const sam = await person("sam");
    const bob = await person("bob");
    const { callId } = await bookedCall(sam, maya, at(5, 9));
    const [{ hostName }] = await db.select({ hostName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, maya.id));

    // What the call's screen says about moving it (the screen itself is asked for in scripts/app-proposals-check.ts).
    const onScreen = async (who: Person, other: string) => A.moveForCallPage((await callRow(callId))!, who.id, null, other, now);

    // Each of the two has the button; nothing is proposed yet.
    const before = await onScreen(sam, hostName);
    check("the call's screen offers 'Propose another time' and names no proposal", before.propose?.label === MOVE_WORDS.button && before.theirs === null && before.mine === null);

    // The form: his own clock, the host's open hours in green, what he is taken for, and from when to when he can mark.
    const form = (await A.moveFormForApp(sam.id, callId, now))!;
    check("his form names the call's time as it is and until when the other one can choose", form.refused === null && form.nowAt.startsAt === at(5, 9).toISOString() && form.nowAt.minutes === 30 && form.until !== null);
    check("its calendar runs on his clock, with her open hours and the call's length", form.times !== null && form.times.timeZone === ZONE && form.times.minutes === 30 && form.times.open.length > 0 && form.times.words.keyOpen === MOVE_WORDS.keyOpen(hostName));
    check("his own call does not stand in his way on it", !form.times!.taken.some((one) => one.startsAt === at(5, 9).toISOString()));
    const hers = (await A.moveFormForApp(maya.id, callId, now))!;
    check("her form says her open hours are already included", hers.times !== null && hers.times.words.keyOpen === PROPOSAL_WORDS.keyOpen && hers.times.words.send === PROPOSAL_WORDS.send(sam.name));
    check("somebody else is sent no form", (await A.moveFormForApp(bob.id, callId, now)) === null);

    // She proposes; both screens say so, and his proposal screen has the times and the box's words.
    const proposal = await propose(maya, callId, evening(6));
    const sams = await onScreen(sam, hostName);
    const mayas = await onScreen(maya, sam.name);
    check("his call screen says she proposes and leads to the proposal", sams.theirs?.proposal === proposal.id && sams.theirs.words === MOVE_WORDS.theirs(hostName));
    check("her call screen says until when he can choose", mayas.mine?.proposal === proposal.id && mayas.mine.until === proposal.expiresAt.toISOString());
    const choosing = (await A.proposalForApp(sam.id, proposal.id, now))!;
    check("his proposal screen: the call as it is, the day to choose by, the times, the box and 'None of these work'", choosing.role === "chooser" && choosing.state === "open" && choosing.about === "call" && choosing.lines.length === 2 && choosing.lines[0].at === at(5, 9).toISOString() && choosing.starts.includes(at(6, 20).toISOString()) && choosing.move?.button === PROPOSAL_WORDS.chooseSend && choosing.book === null && choosing.none !== null && choosing.takeBack === null);
    const sent = (await A.proposalForApp(maya.id, proposal.id, now))!;
    check("her proposal screen: no times to press, and 'Take back'", sent.role === "sender" && sent.starts.length === 0 && sent.move === null && sent.none === null && sent.takeBack?.button === PROPOSAL_WORDS.takeBack && sent.link?.call === callId);
    check("somebody else is sent no proposal", (await A.proposalForApp(bob.id, proposal.id, now)) === null);

    // He chooses: both screens say where the call is now.
    await choose(sam, proposal.id, at(6, 20));
    const chosen = (await A.proposalForApp(sam.id, proposal.id, now))!;
    check("after the choice his screen says the call moved, with its new time, and leads to the call", chosen.state === "chosen" && chosen.starts.length === 0 && chosen.move === null && chosen.none === null && chosen.lines.length === 1 && chosen.lines[0].words === MOVE_WORDS.chose && chosen.lines[0].at === at(6, 20).toISOString() && chosen.link?.call === callId);
    const after = await onScreen(sam, hostName);
    check("and the call's screen names no open proposal any more", after.theirs === null && after.mine === null && same((await callRow(callId))?.startsAt, at(6, 20)));
  });

  journey("The break the call was booked with still counts, though she made her break shorter since", async () => {
    const maya = await host();
    const sam = await person("sam");
    const bob = await person("bob");
    const { callId, bookingId } = await bookedCall(sam, maya, at(5, 9));
    // The call was booked when her break was 30 minutes; since then she made it 5 (as the calendar of this check has it).
    await db.update(schema.bookings).set({ breakMinutes: 30 }).where(eq(schema.bookings.id, bookingId));
    await bookedCall(bob, maya, at(7, 10, 45));
    const proposal = await propose(maya, callId, []);
    check("a usual time whose longer break would run into her next call is not offered: 9:35 is, 10:10 is not", (await offered(proposal.id, at(7, 9, 35))) && !(await offered(proposal.id, at(7, 10, 10))));
  });

  journey("Close to the call: 2 hours to propose, an answer until 1 hour before it", async () => {
    const maya = await host();
    const sam = await person("sam");
    const { callId } = await bookedCall(sam, maya, at(5, 9));
    const start = at(5, 9);
    check("less than 2 hours before the call nobody can propose", (await refusal(propose(sam, callId, [{ start: typed(6, 18), end: typed(6, 20) }], plus(start, -119)))) === MOVE_WORDS.tooLate && (await refusal(propose(maya, callId, evening(6), plus(start, -119)))) === MOVE_WORDS.tooLate);
    const facts = await M.moveFactsOf(await callRow(callId), sam.id, null, plus(start, -119));
    check("and the call's page offers no button then", !facts.canPropose);
    const proposal = await propose(maya, callId, evening(6), plus(start, -180));
    check("three hours before the call she can, and the answer is due 1 hour before the call", same(proposal.expiresAt, plus(start, -60)));
    check("59 minutes before the call it can no longer be answered", (await refusal(choose(sam, proposal.id, at(6, 20), plus(start, -59)))) === PROPOSAL_WORDS.notOpen);
    await choose(sam, proposal.id, at(6, 20), plus(start, -61));
    check("61 minutes before it, it can: the call moves", same((await callRow(callId)).startsAt, at(6, 20)));
  });

  journey("A paid call whose money is not held yet", async () => {
    const maya = await host({ price: 1000 });
    const sam = await person("sam");
    const { callId, bookingId } = await bookedCall(sam, maya, at(5, 9));
    const before = (await ownPaymentOf(callId))!;
    check("before: $20.00, not held yet (the call is days away)", before.bookedCents === 2000 && before.status === "awaiting_payment");
    const proposal = await propose(maya, callId, evening(6));
    const staleLook = { booking: await bookingOf(callId), call: await callRow(callId), payment: before };
    const moved = await choose(sam, proposal.id, at(6, 20));
    const payment = (await ownPaymentOf(callId))!;
    const booking = await bookingOf(callId);
    check("the call moves and nothing is asked of the card", !moved.holdLetGo && payment.status === "awaiting_payment" && payment.stripePaymentIntentId === null && (await operations(payment.id, "release")).length === 0 && (await operations(payment.id, "hold")).length === 0);
    check("the payment is for the new time, at the same price", same(payment.coversFrom, at(6, 20)) && same(payment.coversUntil, at(6, 20, 30)) && payment.bookedCents === 2000 && payment.id === before.id);
    check("the moment the money must be held by follows the new time", same(booking.payBy, payByAtYes({ startsAt: at(6, 20), at: now })) && booking.holdTriedAt === null);
    check("his message says nothing about a pending amount", !(await message(`proposal:${proposal.id}:moved:customer`)).body.includes("pending"));

    const emails = (key: string) => db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, key));
    // A helper that read the call before it moved, and comes to its try only now: its look is old.
    const stale = await tryHoldOnce({ booking: staleLook.booking, call: staleLook.call, payment: staleLook.payment }, plus(at(5, 9), -47 * 60));
    check("a helper's look from before the move tries nothing: no hold by the old time", stale === "already_tried" && (await operations(payment.id, "hold")).length === 0 && (await bookingOf(callId)).holdTriedAt === null && (await ownPaymentOf(callId))!.stripePaymentIntentId === null, stale);
    const unpaid = await cancelCallWith({ call: staleLook.call, payment, by: "admin", now, reason: "unpaid" }).then(() => "cancelled", (error: unknown) => (error instanceof MoneyError ? error.message : Promise.reject(error)));
    check("nor is it cancelled as unpaid while its new time to pay by has not passed", unpaid !== "cancelled" && (await callRow(callId)).cancelledAt === null, unpaid);
    check("the helper holds the money 2 days before the new time", (await tryHold(callId, plus(at(6, 20), -47 * 60))) === "held" && (await ownPaymentOf(callId))!.status === "held");
    const tries = await operations(payment.id, "hold");
    check("under a label of the moved call's own", tries.length === 1 && tries[0].label.startsWith(`holdcard-m1:${payment.id}:`), tries.map((one) => one.label));
    check("nobody was told about a card", (await emails(`card_problem:${bookingId}:customer`)).length === 0 && (await emails(`card_problem:${bookingId}:customer:m1`)).length === 0);
  });

  journey("A paid call that is held, moved to a time the hold still covers", async () => {
    const maya = await host({ price: 1000 });
    const sam = await person("sam");
    const { callId } = await bookedCall(sam, maya, at(1, 9));
    check("before: the money is held (the call is tomorrow)", (await tryHold(callId, now)) === "held");
    const before = (await ownPaymentOf(callId))!;
    check("(the hold lasts long enough for an hour later)", holdServesMove({ holdExpiresAt: before.holdExpiresAt, newStartsAt: at(1, 10, 10) }), before.holdExpiresAt);
    const proposal = await propose(maya, callId, []);
    const moved = await choose(sam, proposal.id, at(1, 10, 10));
    const payment = (await ownPaymentOf(callId))!;
    check("the call moves and the hold is kept: the same hold at the bank, nothing let go", !moved.holdLetGo && payment.status === "held" && payment.stripePaymentIntentId === before.stripePaymentIntentId && same(payment.holdExpiresAt, before.holdExpiresAt!) && (await operations(payment.id, "release")).length === 0);
    check("at Stripe the hold still stands", (await stripe().paymentIntents.retrieve(payment.stripePaymentIntentId!)).status === "requires_capture");
    check("the payment is for the new time", same(payment.coversFrom, at(1, 10, 10)) && same(payment.coversUntil, at(1, 10, 40)));
    check("his message says nothing about a pending amount", !(await message(`proposal:${proposal.id}:moved:customer`)).body.includes("pending"));

    const done = await cancelCallWith({ call: await callRow(callId), payment, by: "customer", now });
    check("cancelling afterwards follows the new time: free, and the hold is let go", done.outcome === "free" && done.holdLetGo);
  });

  journey("A paid call that is held, moved further than the hold lasts", async () => {
    const maya = await host({ price: 1000 });
    const sam = await person("sam");
    const { callId, bookingId } = await bookedCall(sam, maya, at(1, 9));
    check("before: the money is held", (await tryHold(callId, now)) === "held");
    const before = (await ownPaymentOf(callId))!;
    check("(the hold does not last until 12 days ahead)", !holdServesMove({ holdExpiresAt: before.holdExpiresAt, newStartsAt: at(12, 20) }));
    const proposal = await propose(maya, callId, evening(12));

    // A step about this payment that has no answer yet: nothing may be decided on the payment meanwhile.
    const [waiting] = await db.insert(schema.moneyOperations).values({ paymentId: before.id, kind: "capture", label: `movecheck:${RUN}:${before.id}`, params: "{}", status: "started" }).returning();
    check("while a money step has no answer, the move is refused and nothing changes", (await refusal(choose(sam, proposal.id, at(12, 20)))) === MOVE_WORDS.moneyBusy && same((await callRow(callId)).startsAt, at(1, 9)) && (await ownPaymentOf(callId))!.status === "held");
    await db.delete(schema.moneyOperations).where(eq(schema.moneyOperations.id, waiting.id));

    const moved = await choose(sam, proposal.id, at(12, 20));
    const payment = (await ownPaymentOf(callId))!;
    const booking = await bookingOf(callId);
    check("the call moves, and the old hold is let go", moved.holdLetGo && same((await callRow(callId)).startsAt, at(12, 20)));
    check("at Stripe the old hold is cancelled", (await stripe().paymentIntents.retrieve(before.stripePaymentIntentId!)).status === "canceled");
    check("the payment waits again, it is not closed: same payment, same price, for the new time", payment.id === before.id && payment.status === "awaiting_payment" && payment.heldAt === null && payment.holdExpiresAt === null && payment.bookedCents === 2000 && same(payment.coversFrom, at(12, 20)), payment.status);
    const letGo = await operations(payment.id, "release");
    check("the letting go is one finished step, under a label of this move", letGo.length === 1 && letGo[0].status === "succeeded" && letGo[0].label.startsWith(`letgo-moved:${payment.id}:r0:`), letGo.map((one) => `${one.label} ${one.status}`));
    check("the saved card can be tried again: the earlier try no longer counts", booking.holdTriedAt === null && booking.holdFailedAt === null && booking.stripePaymentMethodId !== null && booking.moves === 1);
    const told = await message(`proposal:${proposal.id}:moved:customer`);
    check("he reads that the earlier $20.00 may show as pending, and that it is held again 2 days before the new time", told.body.includes("$20.00 as pending") && told.body.includes("held again 2 days before"), told.body);
    check("the host's message says nothing about his card", !(await message(`proposal:${proposal.id}:moved:host`)).body.includes("pending"));
    const looked = await syncHold(payment.id, now);
    check("a later look at Stripe (as its notice of the cancelled hold brings) leaves the payment waiting", looked.status === "awaiting_payment");

    const result = await tryHold(callId, plus(at(12, 20), -47 * 60));
    const held = (await ownPaymentOf(callId))!;
    check("2 days before the new time the saved card is held again, with a new hold at the bank", result === "held" && held.status === "held" && held.stripePaymentIntentId !== null && held.stripePaymentIntentId !== before.stripePaymentIntentId, `${result} ${held.status}`);
    const tries = await operations(payment.id, "hold");
    check("as a try of the moved call's own", tries.some((one) => one.label.startsWith(`holdcard-m1:${payment.id}:`)) && tries.some((one) => one.label.startsWith(`holdcard:${payment.id}:`)), tries.map((one) => one.label));
    check("nobody was told about a card problem", (await db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `card_problem:${bookingId}:%`))).length === 0);
    const done = await cancelCallWith({ call: await callRow(callId), payment: held, by: "host", now });
    check("(the call is cancelled again, free)", done.outcome === "free");
  });

  journey("A card form that was opened and not finished, and the call moves far ahead", async () => {
    const maya = await host({ price: 1000 });
    const sam = await person("sam");
    const { callId, bookingId } = await bookedCall(sam, maya, at(1, 9));
    // His booking has no saved card any more (he removed it from his account), so he confirms a card by hand: he
    // opens that page, which begins a card step at Stripe, and leaves it open.
    await db.update(schema.bookings).set({ stripePaymentMethodId: null }).where(eq(schema.bookings.id, bookingId));
    const [customer] = await db.select().from(schema.user).where(eq(schema.user.id, sam.id));
    const begun = await startHold({ payment: (await ownPaymentOf(callId))!, call: await callRow(callId), customer, now });
    const before = (await ownPaymentOf(callId))!;
    check("before: a card step is begun at Stripe and nothing is held", "clientSecret" in begun && before.stripePaymentIntentId !== null && before.status === "awaiting_payment");
    const proposal = await propose(maya, callId, evening(12));
    await choose(sam, proposal.id, at(12, 20));
    check("the call moves, and the unfinished card step is cancelled at Stripe: the open page can no longer place a hold that would run out before the call", same((await callRow(callId)).startsAt, at(12, 20)) && (await stripe().paymentIntents.retrieve(before.stripePaymentIntentId!)).status === "canceled" && (await ownPaymentOf(callId))!.status === "awaiting_payment");
    const later = plus(at(12, 20), -47 * 60);
    const again = await startHold({ payment: (await ownPaymentOf(callId))!, call: await callRow(callId), customer, now: later });
    const fresh = (await ownPaymentOf(callId))!;
    check("2 days before the new time he gets a fresh card step", "clientSecret" in again && fresh.stripePaymentIntentId !== null && fresh.stripePaymentIntentId !== before.stripePaymentIntentId);
    await stripe().paymentIntents.confirm(fresh.stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
    const held = await syncHold(fresh.id, later);
    check("and the money is held when he confirms his card on it", held.status === "held");
    await cancelCallWith({ call: await callRow(callId), payment: held, by: "host", now });
  });

  journey("The answer about letting a hold go never arrived: the helper finishes it", async () => {
    const maya = await host({ price: 1000 });
    const sam = await person("sam");
    const { callId } = await bookedCall(sam, maya, at(1, 9));
    await tryHold(callId, now);
    const before = (await ownPaymentOf(callId))!;
    // The step is written down as the move writes it, and then nothing more happens (as if the server stopped there).
    const started = await db.transaction((tx) => startMoneyOperation(tx, letGoForMovePlan({ paymentId: before.id, round: 0 })));
    check("the step is written down, and the payment is still held", started !== "already_done" && (await ownPaymentOf(callId))!.status === "held");
    if (started === "already_done") return;
    const proposal = await propose(maya, callId, evening(12));
    check("meanwhile nothing can be chosen", (await refusal(choose(sam, proposal.id, at(12, 20)))) === MOVE_WORDS.moneyBusy);
    await reconcileOperations(new Date(Date.now() + 5 * MIN), { operationIds: [started.operationId] });
    const payment = (await ownPaymentOf(callId))!;
    const [step] = await db.select().from(schema.moneyOperations).where(eq(schema.moneyOperations.id, started.operationId));
    check("the helper lets the hold go at Stripe and puts the payment back to waiting, not closed", step.status === "succeeded" && payment.status === "awaiting_payment" && payment.heldAt === null && (await stripe().paymentIntents.retrieve(before.stripePaymentIntentId!)).status === "canceled", `${step.status} ${payment.status}`);
    check("the saved card can be tried again", (await bookingOf(callId)).holdTriedAt === null);
  });

  journey("A card that failed must be confirmed before the call can move", async () => {
    const maya = await host({ price: 1000 });
    const sam = await person("sam");
    const { callId, bookingId } = await bookedCall(sam, maya, at(1, 9), "pm_card_chargeCustomerFail");
    check("before: the saved card was tried and refused", (await tryHold(callId, now)) === "not_held" && (await bookingOf(callId)).holdFailedAt !== null);
    check("he was told about his card once", (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, `card_problem:${bookingId}:customer`))).length === 1);
    const proposal = await propose(maya, callId, []);
    check("he cannot move the call before he confirms his card", (await refusal(choose(sam, proposal.id, at(1, 10, 10)))) === MOVE_WORDS.cardFirstMine);
    const his = await propose(sam, callId, [{ start: typed(2, 18), end: typed(2, 20) }]);
    check("nor can she, from his times", (await refusal(choose(maya, his.id, at(2, 18)))) === MOVE_WORDS.cardFirstTheirs);
    check("the call has not moved", same((await callRow(callId)).startsAt, at(1, 9)) && (await bookingOf(callId)).moves === 0);

    // The other way round: a call that moved first, and whose card then fails at the new time.
    const { callId: later, bookingId: laterBooking } = await bookedCall(sam, maya, at(5, 9), "pm_card_chargeCustomerFail");
    const second = await propose(maya, later, evening(6));
    await choose(sam, second.id, at(6, 20));
    check("a moved call whose card then fails: the one try is made for the new time", (await tryHold(later, plus(at(6, 20), -47 * 60))) === "not_held");
    check("and he is told under a key of the moved call's own, so an earlier email about the old time could not hide it", (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, `card_problem:${laterBooking}:customer:m1`))).length === 1);
    const cardEmail = await delivered(sam, `card_problem:${laterBooking}:customer:m1`);
    check("that email is sent while the card still has to be confirmed", cardEmail.startsWith("sent"), cardEmail);
  });

  journey("Reminders come again for the new time", async () => {
    const maya = await host();
    const sam = await person("sam");
    const { callId } = await bookedCall(sam, maya, at(5, 9));
    const keys = async () => (await db.select({ key: schema.emailOutbox.dedupeKey }).from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `reminder:${callId}:%`))).map((row) => row.key ?? "");
    await writeCallReminders(plus(at(5, 9), -23 * 60 - 30));
    const first = await keys();
    check("before: 'Tomorrow' was written for both, for the old time", first.length === 2 && first.every((key) => !key.includes(":m1")), first);
    const proposal = await propose(maya, callId, evening(6));
    await choose(sam, proposal.id, at(6, 20));
    const old = await delivered(sam, `reminder:${callId}:${sam.id}:day`);
    check("a 'Tomorrow' email that was written for the old time and not sent yet is not sent after the move", old.startsWith("failed") && old.includes("moved"), old);
    await writeCallReminders(plus(at(6, 20), -23 * 60 - 30));
    const fresh = await delivered(sam, `reminder:${callId}:${sam.id}:day:m1`);
    check("the one for the new time is sent", fresh.startsWith("sent"), fresh);
    const second = (await keys()).filter((key) => key.endsWith(":m1"));
    check("after the move it is written once more for both, for the new time", second.length === 2, await keys());
    await writeCallReminders(plus(at(6, 20), -23 * 60 - 20));
    check("and only once", (await keys()).length === 4);
  });

  journey("A member's call moves inside its month, and its time stays set aside", async () => {
    const maya = await host({ price: 1000, membership: true });
    const sam = await person("member");
    // The two have had a call, so she can invite him.
    const past = new Date(Date.now() - 2 * DAY);
    const [old] = await db.insert(schema.calls).values({ hostId: maya.id, customerId: sam.id, startsAt: past, endsAt: plus(past, 30), roomName: `movecheck-${randomUUID()}`, pricePer15Cents: 1000, closedAt: plus(past, 31) }).returning();
    await db.insert(schema.bookings).values({ hostId: maya.id, customerId: sam.id, startsAt: past, endsAt: old.endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 1000, totalCents: 2000, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), callId: old.id });
    for (const who of [maya.id, sam.id]) await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: old.id, type: "participant_joined", roomSessionId: "RM_movecheck", participantIdentity: who, participantSessionId: `PA_${randomUUID().slice(0, 8)}`, providerTime: past, payload: "{}" });
    const invitation = await J.invite({ hostId: maya.id, customerId: sam.id, now: new Date() });
    const joined = await J.join({ customerId: sam.id, inviteId: invitation.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: WORDING, now: new Date() });
    await C.payNow({ monthId: joined.monthId, memberId: sam.id });
    const monthRow = async () => (await db.select().from(schema.membershipMonths).where(eq(schema.membershipMonths.id, joined.monthId)))[0];
    await stripe().paymentIntents.confirm((await monthRow()).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
    await C.syncMonth(joined.monthId, new Date());
    await C.takeNow(joined.monthId, new Date());

    const view = (await MB.memberBookingView(sam.id, maya.id, now))!;
    const month = await monthRow();
    const result = await MB.bookAsMember({ customer: sam, hostId: maya.id, startsAt: at(5, 9), lengthMinutes: 30, requestKey: randomUUID(), seen: { pricePer15Cents: month.pricePer15Cents, freeCancelMinutes: view.offer.freeCancelMinutes, wordsVersion: CARD_CONSENT_VERSION }, now });
    const callId = "booking" in result && result.booking?.callId ? result.booking.callId : null;
    check("before: he booked a call from his membership", callId !== null, result);
    if (!callId) return;
    const before = (await ownPaymentOf(callId))!;
    const set = (await monthRow()).setAsideCents;
    check("its time is set aside in his month", before.kind === "member_call" && set > 0);

    const proposal = await propose(maya, callId, evening(6));
    await choose(sam, proposal.id, at(6, 20));
    const payment = (await ownPaymentOf(callId))!;
    const after = await monthRow();
    check("the call moves, and the month's money stands exactly as it did", same((await callRow(callId)).startsAt, at(6, 20)) && after.setAsideCents === set && after.freeCents === month.freeCents - set && payment.status === before.status && payment.monthId === joined.monthId);
    check("the payment is for the new time", same(payment.coversFrom, at(6, 20)));

    // The month now ends seven days ahead at midnight: nothing later can be chosen.
    await db.update(schema.membershipMonths).set({ endsAt: at(7, 0) }).where(eq(schema.membershipMonths.id, joined.monthId));
    const second = await propose(maya, callId, [{ start: typed(6, 21), end: typed(6, 23) }, { start: typed(8, 20), end: typed(8, 22) }]);
    check("a time after the month's end is not offered, one before it is", (await offered(second.id, at(6, 22))) && !(await offered(second.id, at(8, 20))) && !(await offered(second.id, at(8, 9))));
    check("and choosing it is refused", (await refusal(choose(sam, second.id, at(8, 20)))) === MOVE_WORDS.startGone);
  });

  journey("Calls in your own calendar: the entry follows the call (plans/145, part 1)", async () => {
    const maya = await host();
    const shown = `Host ${made}`;
    const sam = await person("sam");
    const { callId, bookingId } = await bookedCall(sam, maya, at(5, 9));
    const entry = { callId, minutes: 30, sender: sendingMailbox() };
    const his = { ...entry, role: "customer" as const, otherName: shown, to: sam.email };
    const hers = { ...entry, role: "host" as const, otherName: sam.name, to: maya.email };
    check("booked: each of the two has an invitation of their own, with the count 0", isOwnFile(await fileOf(`accepted:${bookingId}:customer`), { ...his, kind: "invitation", count: 0, startsAt: at(5, 9) }) && isOwnFile(await fileOf(`accepted:${bookingId}:host`), { ...hers, kind: "invitation", count: 0, startsAt: at(5, 9) }));

    const first = await propose(maya, callId, evening(6));
    await choose(sam, first.id, at(6, 20));
    const moved = await emailRow(`proposal:${first.id}:moved:customer`);
    check("moved once: both emails carry an invitation for the new time, the same numbers, the count 1", isOwnFile(readCalendarFile(moved?.calendarFile), { ...his, kind: "invitation", count: 1, startsAt: at(6, 20) }) && isOwnFile(await fileOf(`proposal:${first.id}:moved:host`), { ...hers, kind: "invitation", count: 1, startsAt: at(6, 20) }));
    const inApp = await message(`proposal:${first.id}:moved:customer`);
    check("the email's words are the message's, as before, and the message knows nothing of a file", Boolean(moved?.body.startsWith(`${inApp?.body}\n`)) && moved?.subject === inApp?.subject && !/BEGIN:VCALENDAR/.test(`${moved?.body}${inApp?.body}`));
    check("the booked email of the host, not sent yet, is dropped like the customer's: the call has moved", (await delivered(maya, `accepted:${bookingId}:host`)).includes("moved"));

    const second = await propose(sam, callId, [{ start: typed(7, 20), end: typed(7, 22) }]);
    await choose(maya, second.id, at(7, 20));
    check("moved a second time, by the customer's proposal: the count is 2", isOwnFile(await fileOf(`proposal:${second.id}:moved:customer`), { ...his, kind: "invitation", count: 2, startsAt: at(7, 20) }) && isOwnFile(await fileOf(`proposal:${second.id}:moved:host`), { ...hers, kind: "invitation", count: 2, startsAt: at(7, 20) }));

    // The "Add to calendar" button's file after the moves (plans/145, part 2a): the new time, the same number, the count of the moves.
    const { calendarFileOf } = await import("../src/lib/call-page/calendar-file");
    const hisButton = readCalendarFile(await calendarFileOf(callId, sam.id, new Date()));
    const herButton = readCalendarFile(await calendarFileOf(callId, maya.id, new Date()));
    check("the button's file gives the new time after the moves, with the entry's own number and the count 2, for each of the two", isOwnEntry(hisButton, { callId, role: "customer", otherName: shown, count: 2, startsAt: at(7, 20), minutes: 30 }) && isOwnEntry(herButton, { callId, role: "host", otherName: sam.name, count: 2, startsAt: at(7, 20), minutes: 30 }), hisButton?.text ?? "no file");

    await cancelCallWith({ call: await callRow(callId), payment: null, by: "customer", now });
    check("cancelled by the customer: the host's email takes her entry out, with a count above every invitation", isOwnFile(await fileOf(`cancelled_by_customer:${bookingId}:host`), { ...hers, kind: "cancellation", count: 3, startsAt: at(7, 20) }));
    const own = await emailRow(`cancelled_by_customer:${bookingId}:customer`);
    check("and he gets the one short email that takes his own entry out", Boolean(own?.body.includes("You cancelled this call. This email takes it out of your calendar.")) && isOwnFile(readCalendarFile(own?.calendarFile), { ...his, kind: "cancellation", count: 3, startsAt: at(7, 20) }), own?.body);

    console.log("   …someone who switched calendar invitations on only after the call was booked");
    const tom = await person("tom");
    await db.update(schema.user).set({ calendarEmails: false }).where(eq(schema.user.id, tom.id));
    const later = await bookedCall(tom, maya, at(5, 9, 35));
    check("booked with the switch off: his email carries no file", (await emailRow(`accepted:${later.bookingId}:customer`))?.calendarFile === null);
    await db.update(schema.user).set({ calendarEmails: true }).where(eq(schema.user.id, tom.id));
    const third = await propose(maya, later.callId, evening(8));
    await choose(tom, third.id, at(8, 20));
    const mine = { ...entry, callId: later.callId, role: "customer" as const, otherName: shown, to: tom.email };
    check("the email about the move is the first to carry his entry, at the new time", isOwnFile(await fileOf(`proposal:${third.id}:moved:customer`), { ...mine, kind: "invitation", count: 1, startsAt: at(8, 20) }));
    await cancelCallWith({ call: await callRow(later.callId), payment: null, by: "customer", now });
    check("so when he cancels, the short email is written: an invitation for this very call was written for him", isOwnFile(await fileOf(`cancelled_by_customer:${later.bookingId}:customer`), { ...mine, kind: "cancellation", count: 2, startsAt: at(8, 20) }));

    console.log("   …and someone who switched them off");
    const uma = await person("uma");
    const last = await bookedCall(uma, maya, at(5, 10, 10));
    await db.update(schema.user).set({ calendarEmails: false }).where(eq(schema.user.id, uma.id));
    const fourth = await propose(maya, last.callId, evening(9));
    await choose(uma, fourth.id, at(9, 20));
    const plain = await emailRow(`proposal:${fourth.id}:moved:customer`);
    check("with the switch off the email about the move is written as always, and carries no file", plain?.calendarFile === null && Boolean(plain.subject.includes("moved to")) && (await fileOf(`proposal:${fourth.id}:moved:host`)) !== null);
    await cancelCallWith({ call: await callRow(last.callId), payment: null, by: "customer", now });
    check("and no short email is written when she cancels", !(await emailRow(`cancelled_by_customer:${last.bookingId}:customer`)));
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
    for (const row of await db.select().from(schema.stripeCustomers).where(like(schema.stripeCustomers.userId, `mv-${RUN}-%`))) await stripe().customers.del(row.stripeCustomerId).catch(() => undefined);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
