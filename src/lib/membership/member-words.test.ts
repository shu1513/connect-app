import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// The money formatter lives beside code that reads the database; nothing here reads anything.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import type { MembershipMonth } from "@/db/schema";
import type { Part } from "@/lib/booking/book-words";
import { APP_NAME } from "@/lib/home/app-name";
import { MEMBERSHIP_EMAIL } from "./email-sentences";
import { ENGLISH_MEMBER, MEMBER_BOOK_WORDS, MEMBER_WORDS, memberSaid, payBackState, standingWords } from "./member-words";

/** A sentence in parts as plain words: a moment as <its ISO time>, stressed words between stars. */
const plain = (parts: Part[]) => parts.map((part) => (typeof part === "string" ? part : "bold" in part ? `*${part.bold}*` : `<${part.time}>`)).join("");
const at = new Date("2026-12-01T10:00:00.000Z");
const later = new Date("2026-12-31T10:00:00.000Z");
const T = "<2026-12-01T10:00:00.000Z>";
const L = "<2026-12-31T10:00:00.000Z>";

const month = (over: Partial<MembershipMonth>): MembershipMonth =>
  ({ id: "m", number: 2, status: "running", endedHow: null, problem: null, pricePer15Cents: 750, includedMinutes: 120, totalCents: 6000, takenCents: 6000, takenAt: at, startsAt: at, endsAt: later, usedCents: 1500, setAsideCents: 750, freeCents: 3000, expiredCents: 0, paidBackCents: 500, toPayBackCents: 250, dispute: "none", ...over }) as MembershipMonth;

/**
 * The website's membership pages say these sentences exactly. They were written inside the pages
 * until plans/45-phone-apps/13-memberships.md moved them here for the phone app to be sent the
 * same ones: each is pinned as the page had it, so that the move changed no word and no figure.
 */
describe("the sentences of a member's own membership, word for word as the website's pages had them", () => {
  it("names it for the website, and for the app as what it is", () => {
    expect(MEMBER_WORDS.title("Maya")).toBe("My membership with Maya");
    expect(MEMBER_WORDS.appName("Maya")).toBe("Membership: monthly talk time with Maya");
  });

  it("an invitation, the card step and the end", () => {
    expect(plain(MEMBER_WORDS.invitedOpen("Maya", at))).toBe(`Maya has invited you. The invitation is open until ${T}.`);
    expect(MEMBER_WORDS.invitationOver).toBe("The invitation has run out. You are not a member, and nothing was charged.");
    expect(MEMBER_WORDS.joining).toBe("You are at the card step: you are not a member until your card is entered and the first month is held on it.");
    expect(plain(MEMBER_WORDS.ended("one of the two accounts was closed", "Maya"))).toBe("*Ended: one of the two accounts was closed.* You are not charged for it again. It cannot be resumed or switched back on; coming back needs a new invitation from Maya. Your receipts, and anything paid back, are below.");
    // Her own "End membership" is given as no reason (plans/196): the line says "Ended." alone.
    expect(plain(MEMBER_WORDS.ended("the host ended it", "Maya"))).toBe("*Ended.* You are not charged for it again. It cannot be resumed or switched back on; coming back needs a new invitation from Maya. Your receipts, and anything paid back, are below.");
    expect(plain(MEMBER_WORDS.ended(null, "Maya"))).toContain("*Ended.* You are not charged");
  });

  it("a month that has started: the time left, a hold and its deadline", () => {
    expect(plain(MEMBER_WORDS.timeLeft(120, later))).toBe(`*2 hours left this month*, until ${L}.`);
    expect(plain(MEMBER_WORDS.held(6000, at))).toBe(`This month's $60.00 is *held on your card, not yet taken*. It is taken when you make your first booking of the month, or on ${T}, whichever comes first.`);
    expect(plain(MEMBER_WORDS.held(6000, null))).toBe("This month's $60.00 is *held on your card, not yet taken*. It is taken when you make your first booking of the month.");
    expect(plain(MEMBER_WORDS.troubled(later))).toBe(`There is a problem with this month's payment, and we are looking into it. Until it is settled, this month's time cannot be booked. You do not need to do anything; we will write to you. The month runs until ${L}.`);
    expect(MEMBER_WORDS.frozen).toBe("This month is frozen, because its payment is disputed with your bank. Until that is settled its time cannot be booked, used or paid back.");
    expect(MEMBER_WORDS.cannotBook("Maya")).toBe("No new bookings can be made at the moment, because Maya's page is being checked. Your membership, your time and your receipts stay as they are.");
  });

  it("whether it renews, and what stops it", () => {
    expect(MEMBER_WORDS.nextTitle(false)).toBe("My next payment");
    expect(MEMBER_WORDS.nextTitle(true)).toBe("It does not renew");
    // Under "My next payment": the amount and the moment this month ends, which the page writes as a day (plans/194, part 4).
    expect(plain(MEMBER_WORDS.nextPayment(6000, later))).toBe(`$60.00 on ${L}.`);
    expect(MEMBER_WORDS.renewsIfAccepted("Maya")).toBe("Your membership renews on that day only if you accept the smaller time Maya offered (below). Otherwise it is paused then.");
    const { before, stress, after } = MEMBER_WORDS.youCancelled;
    expect(`${before}${stress}X${after}`).toBe("You cancelled. Your membership ends on X and is then paused. Until then nothing changes: your bookings stay, and the time you have left can still be booked and used. No new month is charged.");
    expect(MEMBER_WORDS.hostPaused("Maya")).toBe("Maya has paused your membership after this month. Only Maya can take that back. You can resume by yourself afterwards, when there is room.");
    expect(MEMBER_WORDS.keepClosed("Maya", false)).toBe("\"Keep my membership\" is not open at the moment, because Maya is not offering a membership right now. If that changes before this month ends, the button is here again. Otherwise your membership is paused then, and you can resume it later.");
    expect(MEMBER_WORDS.keepClosed("Maya", true)).toContain("because memberships are not being renewed at the moment.");
    expect(MEMBER_WORDS.offerSwitchedOff("Maya")).toBe("Maya switched the membership off during this month, so it does not renew. Once it is on again, \"Keep my membership\" brings your renewal back.");
    expect(MEMBER_WORDS.offerSwitchedOff("Maya", false)).toBe(MEMBER_WORDS.offerSwitchedOff("Maya"));
    // A member from before the money of the host's price changed (plans/182, part 14): the button never comes back for
    // them, so the sentence stops before it, and the one about the closed button is not said to them at all.
    expect(MEMBER_WORDS.offerSwitchedOff("Tom", true)).toBe("Tom switched the membership off during this month, so it does not renew.");
    expect(MEMBER_WORDS.offerSwitchedOff("Maya").startsWith(MEMBER_WORDS.offerSwitchedOff("Maya", true))).toBe(true);
    for (const file of ["src/app/memberships/[id]/page.tsx", "src/lib/app-door/membership.ts"]) {
      const source = readFileSync(file, "utf8");
      expect(source, file).toMatch(/said\.offerSwitchedOff\(hostName, (props|page)\.otherMoney\)/);
      expect(source, file).toMatch(/!(props|page)\.otherMoney\)? (&& <p className="mt-3">\{|renews\.push\(\[)said\.keepClosed\(/);
    }
    expect(plain(MEMBER_WORDS.keepNext(6000, 120, later, "Maya"))).toBe(`Your next payment would be $60.00 for 2 hours, on ${L}. It needs room in Maya's hours for your next month.`);
  });

  it("cancelling, both ways, with what each does", () => {
    expect(MEMBER_WORDS.cancelIntro("Maya")).toBe("If you cancel and come back later, you get Maya's membership rate at that time.");
    expect(plain(MEMBER_WORDS.cancelAtEndWhat(later, true))).toBe(`"Cancel at the end of the month" stops the renewal. Until ${L} nothing changes; that day your membership is paused. The amount held for this month is still taken: the month is yours.`);
    expect(plain(MEMBER_WORDS.cancelAtEndWhat(later, false))).toBe(`"Cancel at the end of the month" stops the renewal. Until ${L} nothing changes; that day your membership is paused.`);
    expect(plain(MEMBER_WORDS.cancelNowWhat(at))).toBe(`"Cancel now" lets the hold on your card go and pauses your membership today. Nothing is charged for this month. It is offered until ${T}, and only while nothing has been booked from this month.`);
    expect(MEMBER_WORDS.cancelAtEnd).toBe("Cancel at the end of the month");
    expect(MEMBER_WORDS.cancelNow).toBe("Cancel now, nothing is charged");
  });

  it("a payment that did not go through, and a pause with its reason", () => {
    expect(plain(MEMBER_WORDS.unpaid(true))).toBe("*Your monthly payment did not go through.* Your bank wants you to approve it yourself. Until it does you have no member time and cannot book as a member.");
    expect(plain(MEMBER_WORDS.unpaid(false))).toBe("*Your monthly payment did not go through.* Until it does you have no member time and cannot book as a member.");
    expect(MEMBER_WORDS.payNow(6000)).toBe("Pay now: $60.00");
    expect(plain(MEMBER_WORDS.unpaidUntil(at, later))).toBe(`We also try your card again on ${T}. If no payment has gone through by ${L}, your membership is paused. Nothing is charged while it is paused.`);
    expect(plain(MEMBER_WORDS.unpaidUntil(null, later))).toBe(`If no payment has gone through by ${L}, your membership is paused. Nothing is charged while it is paused.`);
    expect(plain(MEMBER_WORDS.paused("payment", "Maya"))).toBe("*Paused, because the monthly payment did not go through.*");
    expect(plain(MEMBER_WORDS.paused("no_room", "Maya Chen"))).toBe("*Paused because of Maya Chen's availability.*");
    expect(MEMBER_WORDS.pausedNote("Maya Chen", "I am away that Monday.")).toBe("Maya Chen's message: “I am away that Monday.”");
    expect(plain(MEMBER_WORDS.paused(null, "Maya"))).toBe("*Paused.*");
  });

  it("paused with an account: the same sentence whichever of the two accounts it was, and what resuming brings back", () => {
    expect(plain(MEMBER_WORDS.paused("account", "Maya"))).toBe("*Paused, because one of the two accounts was paused.* You can resume once that pause is over; we write to you then.");
    // The host was paused for missed calls (plans/99): the page says the truth of the moment, and never why she was paused.
    expect(plain(MEMBER_WORDS.paused("host_calls", "Maya", false))).toBe("*Paused, because the host is not taking calls at the moment.* You can resume once Maya takes calls again; we write to you then.");
    expect(plain(MEMBER_WORDS.paused("host_calls", "Maya", true))).toBe("*Paused, because Maya was not taking calls for a while.* Maya is taking calls again.");
    expect(plain(MEMBER_WORDS.paused("payment", "Maya", true))).toBe(plain(MEMBER_WORDS.paused("payment", "Maya")));
    expect(MEMBER_WORDS.resumeNotTakingCalls("Maya", "host_calls")).toBe("Maya is not taking calls at the moment, so your membership cannot be resumed now. It stays paused and costs nothing. We write to you when Maya takes calls again.");
    // A membership paused for another reason is not written to when she starts again, so nothing is promised.
    expect(MEMBER_WORDS.resumeNotTakingCalls("Maya", "payment")).toBe("Maya is not taking calls at the moment, so your membership cannot be resumed now. It stays paused and costs nothing.");
    expect(MEMBER_WORDS.resumeKept("Maya", "host_calls")).toBe("Your membership was paused because Maya was not taking calls, so you come back as you were: with the time you had, at the price you had (or at Maya's member price of today, if that is lower). A new month starts today.");
    expect(MEMBER_WORDS.pausedResuming("account", "Maya")).toBe("When you resume, you get your membership at the price you had.");
    expect(MEMBER_WORDS.pausedResuming("payment", "Maya")).toBe("When you resume, you get Maya's membership as it is on that day.");
    expect(MEMBER_WORDS.pausedResuming("host", "Maya")).toBe(MEMBER_WORDS.pausedResuming("offer", "Maya"));
    expect(MEMBER_WORDS.pausedResuming("member", "Maya")).toBe(MEMBER_WORDS.pausedResuming("payment", "Maya"));
    expect(MEMBER_WORDS.pausedResuming("offer", "Maya")).toBe("When you resume, you get your membership at the price you had.");
    expect(MEMBER_WORDS.resumeOwnPrice("Maya")).toBe("You come back with Maya's membership time of today, at the price you had (or at Maya's member price of today, if that is lower). A new month starts today.");
    // A member from before the money of the host's price changed (plans/182, part 11) keeps nothing, whatever paused them: the line that says so.
    for (const reason of ["offer_off", "offer", "host", "no_room", "switch", "account", "host_calls", "payment", null]) {
      expect(MEMBER_WORDS.pausedResuming(reason, "Tom", true), String(reason)).toBe("When you resume, you get Tom's membership as it is on that day.");
    }
    expect(MEMBER_WORDS.pausedResuming("offer_off", "Tom", true)).not.toMatch(/price you had/);
    expect(MEMBER_WORDS.pausedResuming("offer_off", "Tom", false)).toBe(MEMBER_WORDS.pausedResuming("offer_off", "Tom"));
    expect(MEMBER_WORDS.resumeKept("Maya")).toBe("Your membership was paused because one of the two accounts was paused, so you come back as you were: with the time you had, at the price you had (or at Maya's member price of today, if that is lower). A new month starts today.");
    // Why it is paused with an account, as the email says it to either of the two: never which of the two.
    expect(MEMBERSHIP_EMAIL.pausedMember.account.split("because ")[1]).not.toMatch(/your|the host's|member's/);
    expect(MEMBERSHIP_EMAIL.pausedHost.account.split("because ")[1]).not.toMatch(/your|the host's|member's/);
  });

  it("an offer of less time", () => {
    expect(plain(MEMBER_WORDS.offer(60, 120, 3000, 6000))).toBe("1 hour a month for $30.00, instead of 2 hours for $60.00, from your next month. This month does not change.");
    expect(plain(MEMBER_WORDS.offerPause(later))).toBe(`With "No thanks" or no answer before ${L}, your membership pauses after this month.`);
    expect(MEMBER_WORDS.offerSmall(120)).toBe("You can resume later at the regular 2 hours a month, if there is room.");
    expect(MEMBER_WORDS.offerSmall(null)).toBe("You can resume later, if there is room.");
    expect(MEMBER_WORDS.offerAcceptSure(60, 3000)).toBe("1 hour a month for $30.00, from your next month.");
    expect(MEMBER_WORDS.offerDeclineSure("Maya")).toBe("Your membership pauses when this month ends. Maya cannot undo that.");
    expect(MEMBER_WORDS.offerAccept(60)).toBe("Accept 1 hour a month");
    expect(MEMBER_WORDS.offerDecline).toBe("No thanks");
  });

  it("a month's receipt in each state", () => {
    expect(plain(MEMBER_WORDS.receiptHead(month({})))).toBe(`Month 2: ${T} to ${L}`);
    expect(plain(MEMBER_WORDS.receipt(month({})))).toBe(`2 hours of talk time: $60.00. $60.00 paid on ${T}.`);
    expect(plain(MEMBER_WORDS.receipt(month({ status: "held", takenCents: null, takenAt: null })))).toBe(`2 hours of talk time: $60.00. Held on your card, not yet taken.`);
    expect(plain(MEMBER_WORDS.receipt(month({ status: "to_pay", takenCents: null })))).toBe("2 hours of talk time: $60.00. Not paid yet.");
    expect(plain(MEMBER_WORDS.receipt(month({ status: "given_up", endedHow: "cancel_now", takenCents: null })))).toBe("2 hours of talk time: $60.00. Nothing was charged, because you chose \"Cancel now\".");
    expect(plain(MEMBER_WORDS.receipt(month({ status: "given_up", endedHow: "account_paused", takenCents: null })))).toContain("because the membership was paused with one of the two accounts.");
    expect(plain(MEMBER_WORDS.receipt(month({ status: "given_up", endedHow: "something new", takenCents: null })))).toBe("2 hours of talk time: $60.00. Nothing was charged.");
    expect(plain(MEMBER_WORDS.receipt(month({ problem: "x", takenCents: 100 })))).toBe("2 hours of talk time: $60.00. This month's payment has a problem that we are looking into; $1.00 was taken so far.");
    expect(MEMBER_WORDS.receiptPlaces(month({}))).toBe("Used on calls: $15.00. Set aside for booked calls: $7.50. Not used yet: $30.00. Expired: $0.00. Paid back: $5.00, and $2.50 is still to be paid back.");
    expect(MEMBER_WORDS.receiptPlaces(month({ toPayBackCents: 0 }))).toBe("Used on calls: $15.00. Set aside for booked calls: $7.50. Not used yet: $30.00. Expired: $0.00. Paid back: $5.00.");
  });

  it("the invitation, the card step, resuming and paying", () => {
    expect(plain(MEMBER_WORDS.inviteWhat(at))).toBe(`This invitation is open until ${T}.`);
    expect(MEMBER_WORDS.inviteWhat(null)).toEqual([]);
    // The box that shows an invitation (plans/195-invite-with-a-message.md): how much cheaper, only where it is cheaper.
    expect(plain(MEMBER_WORDS.popWhat(6000, 120, at, 70))).toBe(`The membership is $60.00 a month for 2 hours of talk time (70% off the regular price), and your bookings do not need approval. This invitation is open until ${T}.`);
    expect(plain(MEMBER_WORDS.popWhat(6000, 120, at, null))).toBe(`The membership is $60.00 a month for 2 hours of talk time, and your bookings do not need approval. This invitation is open until ${T}.`);
    expect(MEMBER_WORDS.terms(6000, 120, "Maya")).toBe("$60.00 a month for 2 hours of talk time with Maya");
    // The founder's line (30 December 2026). The percentage is whole and rounded down: it never promises more than is true.
    expect(MEMBER_WORDS.termsPrices(750, "Maya", 2500)).toBe("70% off Maya's regular price and you do not need approval to book calls with Maya.");
    expect(MEMBER_WORDS.termsPrices(667, "Maya", 1000)).toBe("33% off Maya's regular price and you do not need approval to book calls with Maya.");
    // No discount, or one that rounds down to nothing: no "% off".
    expect(MEMBER_WORDS.termsPrices(1000, "Maya", 1000)).toBe("You do not need approval to book calls with Maya.");
    expect(MEMBER_WORDS.termsPrices(2499, "Maya", 2500)).toBe("You do not need approval to book calls with Maya.");
    expect(MEMBER_WORDS.termsPrices(750, "Maya", 0)).toBe("You do not need approval to book calls with Maya.");
    expect(plain(MEMBER_WORDS.cardWhat(6000, 120, "Maya", false))).toBe("*$60.00 a month for 2 hours* of talk time with Maya. Enter your card: the first month's amount is then held on it, and your membership starts at that moment.");
    expect(plain(MEMBER_WORDS.cardWhat(6000, 120, "Maya", true))).toBe("*$60.00 a month for 2 hours* of talk time with Maya.");
    expect(MEMBER_WORDS.cardOver.startsWith("The time for the card step is over. We are checking with the bank")).toBe(true);
    expect(MEMBER_WORDS.cardButton(6000)).toBe("Hold $60.00 and start my membership");
    expect(plain(MEMBER_WORDS.payWhat(6000, 120, "Maya", false))).toBe("*$60.00 for 2 hours* of talk time with Maya: your next month. The payment did not go through. Until it does you have no member time.");
    expect(MEMBER_WORDS.nothingToPay("paused")).toBe("There is nothing to pay here at the moment. Your membership is paused; nothing is charged while it is paused, and you can resume it from its page.");
    expect(MEMBER_WORDS.payButton(6000)).toBe("Hold $60.00 for this month");
  });
});

/**
 * "Cancel within 14 days" was written inside the website's membership page until
 * plans/45-phone-apps/13c-cancelling-within-14-days.md moved it here for the phone app to be sent
 * the same sentences. Each is pinned as the page had it, in every variant the page could show.
 * (The page puts one space between how the explanation begins and the rest; the app is sent the same.)
 */
describe("\"Cancel within 14 days\", word for word as the website's page had it", () => {
  const WHAT_HELD =
    "It *ends your membership at once, for good*: to come back you would need a new invitation from Maya. If this month's amount is still only held on your card at that moment, it is let go and nothing is charged; if it has been taken by then, what you have not used goes back to your card. Calls you have booked from your membership that are still to come are cancelled; one that has already begun is worked out as usual.";
  const WHAT_TAKEN =
    "It *ends your membership at once, for good*: to come back you would need a new invitation from Maya. What you paid for this month goes back to your card, except for time you have used and for a call you cancelled late or missed that was already charged; those stay paid for at the member price. Calls you have booked from your membership that are still to come are cancelled; one that has already begun is worked out as usual.";
  const pressed = { day: "2026-12-05", inWriting: false };
  const written = { day: "2026-12-05", inWriting: true };
  /** The whole explanation as the page's list item reads, and as the app is sent it. */
  const whole = (lastDay: string, asked: typeof pressed | null, held: boolean) => `${MEMBER_WORDS.fourteenFor(lastDay, asked)} ${plain(MEMBER_WORDS.fourteenWhat("Maya", held))}`;

  it("the button, the app's question, and what is said when it is done", () => {
    expect(MEMBER_WORDS.fourteenButton).toBe("Cancel within 14 days");
    expect(MEMBER_WORDS.sureFourteenTitle).toBe("Cancel within 14 days?");
    expect(MEMBER_WORDS.fourteenDone).toBe("Your membership is cancelled and has ended. You will not be charged for it again. What goes back to your card is on its way, and an email tells you each amount; an amount that was only held is let go.");
  });

  it("with no request on record: until the end of which day (UTC), for a month that is only held and for one that was taken", () => {
    expect(whole("2026-12-09", null, true)).toBe(`"Cancel within 14 days" is for a new membership, until the end of Dec 9, 2026 (UTC). ${WHAT_HELD}`);
    expect(whole("2026-12-09", null, false)).toBe(`"Cancel within 14 days" is for a new membership, until the end of Dec 9, 2026 (UTC). ${WHAT_TAKEN}`);
  });

  it("with the member's own press on record: the day it counts from, never the last day", () => {
    const begins = "You pressed \"Cancel within 14 days\" on 2026-12-05 (UTC), in time, and it could not be finished yet. It is on record, so the 14 days cannot run out on it: we keep trying to finish it by ourselves, and you can press the button again here.";
    expect(MEMBER_WORDS.fourteenFor("2026-12-09", pressed)).toBe(begins);
    expect(whole("2026-12-09", pressed, true)).toBe(`${begins} ${WHAT_HELD}`);
    expect(whole("2026-12-09", pressed, false)).toBe(`${begins} ${WHAT_TAKEN}`);
  });

  it("with a request in writing on record: the day it reached us", () => {
    expect(MEMBER_WORDS.fourteenFor("2026-12-09", written)).toBe(
      "Your request to cancel within 14 days reached us on 2026-12-05 (UTC), in time, and it could not be finished yet. It is on record, so the 14 days cannot run out on it: we keep trying to finish it by ourselves, and you can press the button again here.",
    );
  });

  it("a request on record that a payment problem or a bank stops: on record, the rule's own sentence, and nothing about pressing", () => {
    // (The two sentences are fourteen-days.ts's own, BLOCKED_FOR_MEMBER: its tests pin them.)
    const problem = "It cannot be finished while there is a problem with this month's payment, which we are looking into. You do not need to do anything: your request stays on record, and we will write to you.";
    const bank = "It cannot be finished while your bank is looking at this month's payment. Your request stays on record.";
    expect(MEMBER_WORDS.fourteenBlocked(pressed, problem)).toBe(`You pressed "Cancel within 14 days" on 2026-12-05 (UTC), in time, and it could not be finished yet. It is on record, so the 14 days cannot run out on it. ${problem}`);
    expect(MEMBER_WORDS.fourteenBlocked(written, bank)).toBe(`Your request to cancel within 14 days reached us on 2026-12-05 (UTC), in time, and it could not be finished yet. It is on record, so the 14 days cannot run out on it. ${bank}`);
    expect(MEMBER_WORDS.fourteenBlocked(pressed, bank)).not.toMatch(/press the button/);
  });
});

describe("money on its way back to a member's card, line by line", () => {
  const line = { amountCents: 500, reason: "Your membership ended, so the time you had not used is paid back.", finishedAt: at };

  it("is 'paid' only once the bank has called it paid", () => {
    expect(payBackState({ status: "done", lastFailedAt: null }, { dispute: "none" })).toBe("paid");
    expect(payBackState({ status: "at_stripe", lastFailedAt: null }, { dispute: "none" })).toBe("on_its_way");
    expect(payBackState({ status: "owed", lastFailedAt: null }, { dispute: "none" })).toBe("owed");
  });

  it("waits for a person when a try failed, or while the month's payment is disputed", () => {
    expect(payBackState({ status: "owed", lastFailedAt: at }, { dispute: "none" })).toBe("waiting");
    expect(payBackState({ status: "owed", lastFailedAt: null }, { dispute: "open" })).toBe("waiting");
    expect(payBackState({ status: "owed", lastFailedAt: null }, { dispute: "lost" })).toBe("waiting");
    expect(payBackState({ status: "owed", lastFailedAt: null }, { dispute: "won" })).toBe("owed");
    // A line that is paid stays paid, whatever happens to the month afterwards.
    expect(payBackState({ status: "done", lastFailedAt: at }, { dispute: "open" })).toBe("paid");
  });

  it("says each state in its own sentence, and never 'paid back' for one that is not", () => {
    expect(plain(MEMBER_WORDS.payBack(line, "paid"))).toBe(`$5.00 paid back to your card on ${T}. Your membership ended, so the time you had not used is paid back.`);
    for (const state of ["owed", "on_its_way"] as const) {
      expect(plain(MEMBER_WORDS.payBack(line, state))).toBe("$5.00 is being paid back to your card. Your membership ended, so the time you had not used is paid back.");
    }
    const waiting = plain(MEMBER_WORDS.payBack(line, "waiting"));
    expect(waiting.startsWith("$5.00 is to be paid back to your card, and could not be sent yet.")).toBe(true);
    for (const state of ["owed", "on_its_way", "waiting"] as const) expect(plain(MEMBER_WORDS.payBack(line, state)).startsWith("$5.00 paid back")).toBe(false);
  });

  it("says of a pay-back whose tries ended for good that it is paid another way, and no longer that it is tried again", () => {
    const stopped = plain(MEMBER_WORDS.payBack({ ...line, stoppedAt: at }, "waiting"));
    expect(stopped.startsWith("$5.00 is to be paid back to you, and it could not be paid to your card.")).toBe(true);
    expect(stopped).toContain("will write to you about another way to pay it");
    expect(stopped).not.toContain("keep trying");
    // One that only waits (a refusal for another reason, a disputed month) still says that it is tried again.
    expect(plain(MEMBER_WORDS.payBack({ ...line, stoppedAt: null }, "waiting"))).toContain("We keep trying");
  });
});

describe("a pay-back that could not go to the card and was closed by the founder (plan 127)", () => {
  const line = { amountCents: 500, reason: "Your membership ended, so the time you had not used is paid back.", finishedAt: at, stoppedAt: at };

  it("counts as paid in the list of states the phone apps know, whichever way it was closed", () => {
    expect(payBackState({ status: "done", lastFailedAt: at }, { dispute: "none" })).toBe("paid");
  });

  it("says that it was paid another way, and never that it went to the card", () => {
    const paid = plain(MEMBER_WORDS.payBack({ ...line, byHand: "paid" }, "paid"));
    expect(paid).toBe(`$5.00 paid back to you on ${T}. It could not go to your card, so ${APP_NAME} paid it another way. Your membership ended, so the time you had not used is paid back.`);
    expect(paid).not.toContain("to your card on");
    expect(paid).not.toContain("will write to you");
  });

  it("says of one closed as not owed that nothing was paid, and where to write if that is wrong", () => {
    const notOwed = plain(MEMBER_WORDS.payBack({ ...line, byHand: "not_owed" }, "paid"));
    expect(notOwed.startsWith(`$5.00 was to be paid back to you. ${APP_NAME} closed this on ${T} with nothing paid: it is not owed any more. If that is wrong, write to `)).toBe(true);
    expect(notOwed).not.toContain("$5.00 paid back");
    // The line's own reason promises a payment ("... is paid back."), so it is not said here.
    expect(notOwed).not.toContain("is paid back");
  });

  it("leaves a pay-back that Stripe paid as it was", () => {
    expect(plain(MEMBER_WORDS.payBack({ ...line, stoppedAt: null, byHand: null }, "paid"))).toBe(`$5.00 paid back to your card on ${T}. Your membership ended, so the time you had not used is paid back.`);
  });

  it("the month's receipt does not count as paid back what was closed with nothing paid", () => {
    const settled = month({ usedCents: 1500, setAsideCents: 0, freeCents: 0, expiredCents: 3000, paidBackCents: 1500, toPayBackCents: 0 });
    const byCard = { amountCents: 500, byHand: null };
    expect(MEMBER_WORDS.receiptPlaces(settled, [byCard, { amountCents: 1000, byHand: "paid" }])).toBe("Used on calls: $15.00. Set aside for booked calls: $0.00. Not used yet: $0.00. Expired: $30.00. Paid back: $15.00.");
    expect(MEMBER_WORDS.receiptPlaces(settled, [byCard, { amountCents: 1000, byHand: "not_owed" }])).toBe("Used on calls: $15.00. Set aside for booked calls: $0.00. Not used yet: $0.00. Expired: $30.00. Paid back: $5.00. Closed with nothing paid: $10.00.");
    // Without the lines (as before this plan) the figures are the month's own.
    expect(MEMBER_WORDS.receiptPlaces(settled)).toContain("Paid back: $15.00.");
  });
});

describe("what a member reads before booking from their membership's time", () => {
  const points = (heldCents: number | null, hostToo: boolean) => MEMBER_BOOK_WORDS.points({ hostName: "Maya", minutes: 30, heldCents, freeCancelMinutes: 60, monthEndsAt: later, hostToo }).map(plain);

  it("says the points as the website's page had them", () => {
    expect(points(null, false)).toEqual([
      "*The call is booked at once.* Maya does not need to accept it.",
      "After the call, your membership time is used for the time Maya was in the call during the booked time, never more than these 30 minutes. *That includes time they spend waiting if you are late or do not join.* If they are late, leave early or do not show up, that time comes back to you.",
      expect.stringContaining("End call now"),
      "You can cancel for free until 1 hour before the call starts, and the time goes back to your membership. After that, cancelling uses all the time you booked.",
      `The call must end before your month ends, on ${L}.`,
    ]);
    expect(MEMBER_BOOK_WORDS.paid(30, 1500, 6000)).toBe("Uses 30 minutes of your membership ($15.00 of the $60.00 you have left)");
  });

  it("says that a first booking takes a month's held money, and only then", () => {
    expect(points(6000, false)[1]).toBe("This is your first booking of this month, so the $60.00 that is held on your card is *taken now*, before the call is booked. After that, \"Cancel now\" is no longer possible for this month.");
    expect(points(null, false).some((point) => point.includes("taken now"))).toBe(false);
    expect(points(null, true).at(-1)).toBe("*You are a host too:* nobody can book you during this call, and you can no longer accept requests for that time.");
  });
});

describe("the rule above all others", () => {
  it("nothing a member is told about a membership is about a project, a contribution, a diary or a tip", () => {
    const said: string[] = [];
    const collect = (value: unknown): void => {
      if (typeof value === "string") said.push(value);
      else if (Array.isArray(value)) value.forEach(collect);
      else if (value && typeof value === "object") Object.values(value).forEach(collect);
    };
    collect(Object.values(MEMBER_WORDS).filter((entry) => typeof entry !== "function"));
    collect(Object.values(MEMBER_BOOK_WORDS).filter((entry) => typeof entry !== "function"));
    collect(Object.values(MEMBERSHIP_EMAIL.pausedMember));
    // (Sentences that are functions are passed over above. Those of "Cancel within 14 days" are fed in as they read, in every variant.)
    for (const asked of [null, { day: "2026-12-05", inWriting: false }, { day: "2026-12-05", inWriting: true }]) {
      collect(MEMBER_WORDS.fourteenFor("2026-12-09", asked));
      if (asked) collect(MEMBER_WORDS.fourteenBlocked(asked, "It cannot be finished while your bank is looking at this month's payment. Your request stays on record."));
    }
    for (const held of [true, false]) collect(plain(MEMBER_WORDS.fourteenWhat("Maya", held)));
    collect(["invited", "joining", "active", "unpaid", "paused", "ended"].map((status) => standingWords({ status, memberStoppedAt: null })));
    expect(said.filter((sentence) => sentence.includes("14 days")).length).toBeGreaterThan(5);
    expect(said.length).toBeGreaterThan(40);
    for (const sentence of said) expect(sentence).not.toMatch(/project|contribut|diary|\btips?\b|gift/i);
  });
});

describe("a membership in another money (plans/182-a-hosts-own-currency.md, part 7)", () => {
  const NO_PLAIN_DOLLAR = /(?<!A)\$\d/;
  const aud = memberSaid(ENGLISH_MEMBER, "en", "aud");
  const usd = memberSaid(ENGLISH_MEMBER, "en", "usd");

  it("what is agreed to, the card step and the payment are written in the money the sentences were made for", () => {
    expect(aud.terms(6000, 120, "Maya")).toBe("A$60.00 a month for 2 hours of talk time with Maya");
    expect(aud.termsPrices(750, "Maya", 1000)).toBe("25% off Maya's regular price and you do not need approval to book calls with Maya.");
    expect(plain(aud.cardWhat(6000, 120, "Maya", true))).toBe("*A$60.00 a month for 2 hours* of talk time with Maya.");
    expect(aud.cardButton(6000)).toBe("Hold A$60.00 and start my membership");
    expect(aud.payButton(6000)).toContain("A$60.00");
    expect(plain(aud.held(6000, null))).toContain("A$60.00");
    // US dollars, said or not said, read as they always did.
    expect(usd.terms(6000, 120, "Maya")).toBe(MEMBER_WORDS.terms(6000, 120, "Maya"));
    expect(usd.termsPrices(750, "Maya", 1000)).toBe(MEMBER_WORDS.termsPrices(750, "Maya", 1000));
    expect(usd.cardButton(6000)).toBe("Hold $60.00 and start my membership");
    expect(memberSaid(ENGLISH_MEMBER, "en").cardButton(6000)).toBe("Hold $60.00 and start my membership");
  });

  it("a month's receipt, its six places and a pay-back are written in that month's own money", () => {
    // Sentences made for US dollars, and a month in Australian dollars: the month decides.
    expect(plain(usd.receipt(month({ currency: "aud" })))).toBe(`2 hours of talk time: A$60.00. A$60.00 paid on ${T}.`);
    expect(usd.receiptPlaces(month({ currency: "aud" }))).not.toMatch(NO_PLAIN_DOLLAR);
    expect(usd.receiptPlaces(month({ currency: "aud" }))).toContain("A$30.00");
    // And the other way round: a US-dollar month on a page whose membership is in Australian dollars now.
    expect(plain(aud.receipt(month({ currency: "usd" })))).toBe(plain(MEMBER_WORDS.receipt(month({ currency: "usd" }))));
    expect(aud.receiptPlaces(month({ currency: "usd" }))).not.toContain("A$");
    const line = { amountCents: 750, reason: "The host cancelled the booking.", finishedAt: at };
    expect(plain(usd.payBack(line, "paid", "Maya", "aud"))).toBe(`A$7.50 paid back to your card on ${T}. Maya cancelled the booking.`);
    expect(plain(aud.payBack(line, "paid", "Maya", "usd"))).toBe(`$7.50 paid back to your card on ${T}. Maya cancelled the booking.`);
    expect(plain(usd.payBack(line, "paid", "Maya"))).toBe(`$7.50 paid back to your card on ${T}. Maya cancelled the booking.`);
  });
});
