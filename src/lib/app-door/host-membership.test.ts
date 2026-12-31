import { describe, expect, it, vi } from "vitest";

// Only the plain building of the answers is tried here: nothing reads a database or asks Stripe.
vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({ db: {}, schema: {} }));
vi.mock("@/lib/payments/stripe", () => ({ stripeConfigured: () => true }));
vi.mock("@/lib/membership/host-page", () => ({ MEMBERSHIP_TIMES: [30, 60, 90, 120], gatherHostMembership: vi.fn(), gatherOfferChange: vi.fn() }));

import type { Membership, MembershipMonth, MembershipOffer } from "@/db/schema";
import type { HostMember, HostMembershipPage, OfferChangePage } from "@/lib/membership/host-page";
import { HOST_APP_WORDS, HOST_WORDS } from "@/lib/membership/host-words";
import { endSureFor, hostMembershipAnswer, offerChangeAnswer, pauseFor, pauseSureFor, shownName } from "./host-membership";
import type { AppHostMembership, AppPart } from "./types";

const ID = "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a70";
const MONTH = "1b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a71";
const OFFER = "2b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a72";
// Made-up account ids: neither may ever be in an answer.
const BENS_ACCOUNT = "account-of-ben-made-up";
const MAYAS_ACCOUNT = "account-of-maya-made-up";
const since = new Date("2026-10-01T10:00:00.000Z");
const endsAt = new Date("2026-12-31T10:00:00.000Z");

const plain = (parts: AppPart[]) => parts.map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : `<${part.time}>`)).join("");

/** Ben, a member whose paid month runs and renews. */
function member(over: Partial<HostMember> = {}, row: Partial<Membership> = {}): HostMember {
  const membership = { id: ID, hostId: MAYAS_ACCOUNT, customerId: BENS_ACCOUNT, status: "active", currentMonthId: MONTH, since, ownMinutes: 120, ownPricePer15Cents: 750, memberStoppedAt: null, hostStoppedAt: null, offerStoppedAt: null, pausedReason: null, ...row } as unknown as Membership;
  return { membership, currency: "usd", name: "Ben Carter", paused: false, pausedWithAccount: false, started: { id: MONTH, endsAt } as unknown as MembershipMonth, minutesLeft: 90, renewal: "renews", openPayment: false, saidNo: false, pause: "after_month", undo: null, offer: null, moreOffer: null, moreTimes: null, lessTimes: null, ...over };
}

const offer = { hostId: MAYAS_ACCOUNT, on: true, pricePer15Cents: 750, includedMinutes: 120, version: 1 } as unknown as MembershipOffer;

function page(members: HostMember[], over: Partial<Extract<HostMembershipPage, { closed: false }>> = {}): HostMembershipPage {
  return { closed: false, open: true, currency: "usd", offer, monthlyCents: 6000, regularMonthCents: 8000, room: { hoursMinutes: 600, promisedMinutes: 240, placesLeft: 3 }, cannotOffer: null, idNeeded: null, form: { on: true, price: "7.50", minutes: 120 }, memberHours: { weeklyMinutes: 120, before: false }, invitations: 2, members, ...over };
}

const answerIn = (position: "on" | "use_only" | "off", from: HostMembershipPage, hostPaused = false) => hostMembershipAnswer(from, { position, hostPaused, regularPricePer15Cents: 1000, notice: null });
const linesOf = (answer: AppHostMembership) => answer.lines.map((line) => plain(line.words));

// Ben with everything a row can carry at once: her own pause with "Undo", and an offer of less time he has not answered.
const STOPPED = new Date("2026-12-01T10:00:00.000Z");
const busy = member({ undo: { otherStop: true }, offer: { id: OFFER, minutes: 60 }, renewal: "offer" }, { hostStoppedAt: STOPPED, offerId: OFFER });

describe("a host's membership for the phone app, in 'on'", () => {
  const answer = answerIn("on", page([busy]));

  it("is the website's Membership part: the introduction, how her offer stands with its price, the room, the invitations, and the form", () => {
    expect(answer.title).toBe("Membership");
    expect(answer.closed).toBeNull();
    // No paragraph in front since 21 December 2026 (less to read).
    expect(linesOf(answer)).toEqual([
      "Your membership is on. Members pay $60.00 a month for 2 hours ($30.00 per hour). Your regular price for 2 hours is $80.00.",
      "Your weekly hours offer 10 hours a month. Your members and invitations use 4 hours. Room for 3 more members.",
      "2 open invitations.",
    ]);
    expect(answer.change).toEqual({
      on: { label: "Offer a membership", value: true },
      // "Switch off" is offered only while her membership is on, as here.
      switchOff: "Switch off",
      // No question before "Switch off" where no reading of it was handed in (the answer is built without one here).
      switchOffAsk: null,
      // The whole label for an older app and a screen reader; the short one, the money's sign and "per hour" stand around the field (plans/193; per hour since plans/194, part 4).
      price: { label: "Member price per hour, in US dollars (your regular price is $40.00 per hour; it cannot be more)", value: "7.50", short: "Member price", sign: "$", per: "per hour" },
      time: { label: "Time included each month", value: 120, choices: [{ minutes: 30, words: "30 minutes" }, { minutes: 60, words: "1 hour" }, { minutes: 90, words: "1 hour 30 minutes" }, { minutes: 120, words: "2 hours" }] },
      regularPricePer15Cents: 1000,
      // The two sentences of the line that says what a month costs a member, for the app to fill while she types (plans/171, piece 4d).
      total: { words: { membersPay: "Members pay {amount} a month and get {time} of talk time with me.", membersPayRegular: "Members pay {amount} a month and get {time} of talk time with me. Your regular price for {time} is {regular}." }, language: "en" },
      // Her membership is on: the one button changes it. Before she has one it reads "Create membership", and for one that is not on "Offer membership".
      button: "Save",
      small: "",
    });
    expect(answerIn("on", page([busy], { offer: null })).change?.button).toBe("Create membership");
    expect(answerIn("on", page([busy], { offer: { ...offer, on: false } as MembershipOffer })).change?.button).toBe("Offer membership");
    expect(answerIn("on", page([busy], { offer: null })).change?.switchOffAsk).toBeNull();
  });

  it("has the way to hours for members only, with how many her usual week has (plans/123)", () => {
    expect(answer.memberHours).toEqual({ button: "Add members-only hours", line: "Now: 2 hours a week." });
    expect(answerIn("on", page([busy], { memberHours: { weeklyMinutes: 0, before: false } })).memberHours).toEqual({ button: "Add members-only hours", line: null });
    // Before she has offered a membership the way stands under its own name: an app from before plan 193 would save what she paints there as hours for everyone.
    const first = answerIn("on", page([busy], { offer: null, memberHours: { weeklyMinutes: 0, before: true } }));
    expect(first.memberHours).toBeNull();
    expect(first.memberHoursBefore).toEqual({ button: "Add members-only hours", line: null });
    expect(answer.memberHoursBefore).toBeNull();
    // Not for a host who may not keep such hours, nor while the form is greyed out for the identity check.
    expect(answerIn("on", page([busy], { memberHours: null })).memberHours).toBeNull();
    expect(answerIn("on", page([busy], { offer: null, idNeeded: "to_do" })).memberHours).toBeNull();
    // Nor where the apps offer nothing, or her own account is paused: the app's calendar would not offer the choice.
    for (const position of ["use_only", "off"] as const) expect(answerIn(position, page([busy])).memberHours, position).toBeNull();
    expect(answerIn("on", page([busy]), true).memberHours).toBeNull();
  });

  it("gives a row the website's sentences and every button the row has", () => {
    const [row] = answer.members!.rows;
    expect(row.id).toBe(ID);
    expect(row.name).toBe("Ben Carter");
    expect(plain(row.terms!)).toBe("Member since <2026-10-01T10:00:00.000Z>. 2 hours a month at $30.00 per hour.");
    expect(row.lines.map(plain)).toEqual([
      "1 hour 30 minutes left this month. The month ends on <2026-12-31T10:00:00.000Z>. It renews then only if they accept the smaller time you offered; otherwise it is paused.",
      "You chose \"Pause after this month\".",
      "You offered them 1 hour a month instead. They have not answered yet.",
    ]);
    expect(row.pause?.button).toBe("Pause after this month");
    // The moment of her pause goes with "Undo", and the open offer with "Pause": each press is held to what the row showed.
    expect(row.undo).toEqual({ button: "Undo", small: HOST_WORDS.undoOtherStop, stopped: STOPPED.toISOString() });
    expect(row.pause?.offer).toBe(OFFER);
    expect(row.offer).toEqual({ offerId: OFFER, keep: HOST_WORDS.takeBackKeep, pause: HOST_WORDS.takeBackPause });
    expect(row.end?.button).toBe("End membership");
    // The offer of more time (plans/133): the list of times with their amounts; once offered, the line and "Cancel offer".
    const canOffer = answerIn("on", page([member({ moreTimes: [{ minutes: 240, monthlyCents: 12000 }] })])).members!.rows[0];
    expect(canOffer.offerMore).toEqual({ button: "Offer more time", label: "Time a month", choices: [{ value: 240, words: "4 hours, $120.00 a month" }], send: "Offer", what: HOST_WORDS.moreWhat, none: null });
    expect(canOffer.more).toBeNull();
    expect(answerIn("on", page([member({ moreTimes: [] })])).members!.rows[0].offerMore?.none).toBe(HOST_WORDS.moreNoRoom);
    const offered = answerIn("on", page([member({ moreOffer: { id: OFFER, minutes: 240, minutesNow: 120 } })])).members!.rows[0];
    expect(offered.more).toEqual({ offerId: OFFER, cancel: "Cancel offer" });
    expect(offered.lines.map(plain)).toContain("You offered them 4 hours a month instead of 2 hours. They have not answered yet.");
    // A pause closes her open offer, and "Undo" does not bring it back: the pause asks first, and says so.
    expect(plain(answerIn("on", page([member({ moreOffer: { id: OFFER, minutes: 240, minutesNow: 120 } })])).members!.rows[0].pause!.sure!.words)).toBe(`Ben Carter. ${HOST_APP_WORDS.pauseAfterMonth} ${HOST_APP_WORDS.pauseClosesMore}`);
    // Offering sets what a member would pay: not where the apps only let memberships be used. Cancelling her offer stays.
    expect(answerIn("use_only", page([member({ moreTimes: [{ minutes: 240, monthlyCents: 12000 }] })])).members!.rows[0].offerMore).toBeNull();
    // "Offer less time" (plans/134), for a member who has more than her membership's time: the smaller times, the biggest first.
    const less = [{ minutes: 180, monthlyCents: 9000 }, { minutes: 120, monthlyCents: 6000 }];
    expect(answerIn("on", page([member({ lessTimes: less })])).members!.rows[0].offerLess).toEqual({ button: "Offer less time", label: "Time a month", choices: [{ value: 180, words: "3 hours, $90.00 a month" }, { value: 120, words: "2 hours, $60.00 a month" }], send: "Yes, offer", what: HOST_WORDS.lessWhat });
    // A member with her membership's time has no such button; and a "no" pauses the member, which she cannot undo, so not where the apps only let memberships be used.
    expect(answerIn("on", page([member()])).members!.rows[0].offerLess).toBeNull();
    expect(answerIn("use_only", page([member({ lessTimes: less })])).members!.rows[0].offerLess).toBeNull();
    expect(answerIn("use_only", page([member({ moreOffer: { id: OFFER, minutes: 240, minutesNow: 120 } })])).members!.rows[0].more).toEqual({ offerId: OFFER, cancel: "Cancel offer" });
    // The sentence about what the two buttons do is gone (the founder, 16 December 2026); the key is still sent.
    expect(answer.members?.small).toBeNull();
  });

  it("says a payout account that is not ready as what was last known", () => {
    const notReady = answerIn("on", page([], { offer: null, monthlyCents: null, regularMonthCents: null, room: null, cannotOffer: "payouts", form: null, invitations: 0, members: null }));
    expect(linesOf(notReady)).toEqual([HOST_APP_WORDS.payoutsLastKnown]);
    expect(notReady.change).toBeNull();
    expect(notReady.members).toBeNull();
  });
});

describe("where the apps offer nothing ('use only' and 'off')", () => {
  for (const position of ["use_only", "off"] as const) {
    const answer = answerIn(position, page([busy]));
    const [row] = answer.members!.rows;

    it(`${position}: how her offer stands is one short sentence with no price and no time, and there is no form`, () => {
      expect(linesOf(answer)).toEqual(["Your membership is on."]);
      expect(answer.change).toBeNull();
      expect(linesOf(answerIn(position, page([], { offer: { ...offer, on: false } as MembershipOffer })))).toEqual(["Your membership is switched off."]);
      expect(linesOf(answerIn(position, page([], { offer: null })))).toEqual(["You do not offer a membership."]);
      // The founder's switch off while she has members: said here too, above how her offer stands.
      expect(linesOf(answerIn(position, page([busy], { open: false })))).toEqual([HOST_WORDS.notOpenNow, "Your membership is on."]);
    });

    it(`${position}: a row keeps "Pause" and "End membership", and has no "Undo" and no way to take an offer back`, () => {
      expect(row.pause).not.toBeNull();
      expect(row.end).not.toBeNull();
      expect(row.undo).toBeNull();
      expect(row.offer).toBeNull();
      expect(JSON.stringify(answer)).not.toContain("Undoing your pause");
    });

    it(`${position}: what is so stays on the row: the member's own terms, her own pause, and the offer she made`, () => {
      expect(plain(row.terms!)).toContain("2 hours a month at $30.00 per hour.");
      expect(row.lines.map(plain)).toContain("You chose \"Pause after this month\".");
      expect(row.lines.map(plain)).toContain("You offered them 1 hour a month instead. They have not answered yet.");
    });

    it(`${position}: nothing outside a member's own row names a price, a room or an invitation`, () => {
      const outside = JSON.stringify({ ...answer, members: null });
      expect(outside).not.toMatch(/\$|per 15 minutes|Room for|invitation|invite/i);
    });

    it(`${position}: a host for whom memberships were never opened reads the short sentence, with no word of what is to come`, () => {
      const closed = answerIn(position, { closed: true });
      expect(closed.closed).toBeNull();
      expect(linesOf(closed)).toEqual(["You do not offer a membership."]);
      expect(closed.members).toBeNull();
      expect(closed.change).toBeNull();
    });
  }

  it("in 'on' the same host reads the website's sentence, and nothing else", () => {
    const closed = answerIn("on", { closed: true });
    expect(closed.closed).toBe("Memberships are not open yet.");
    expect(closed.lines).toEqual([]);
    expect(closed.members).toBeNull();
  });
});

describe("a host whose own account is paused", () => {
  it("reads, and is sent no button at all, in any position", () => {
    for (const position of ["on", "use_only", "off"] as const) {
      const answer = answerIn(position, page([busy, member({ paused: true, pausedWithAccount: true, started: null, pause: null }, { status: "paused", currentMonthId: null })]), true);
      expect(answer.change, position).toBeNull();
      expect(answer.members?.small, position).toBeNull();
      for (const row of answer.members!.rows) {
        expect([row.pause, row.undo, row.offer, row.end], position).toEqual([null, null, null, null]);
        expect(row.lines.length, position).toBeGreaterThan(0);
      }
    }
  });
});

describe("what a host is never sent", () => {
  it("an account id of anyone", () => {
    for (const position of ["on", "use_only", "off"] as const) {
      const sent = JSON.stringify(answerIn(position, page([busy])));
      expect(sent).not.toContain(BENS_ACCOUNT);
      expect(sent).not.toContain(MAYAS_ACCOUNT);
    }
  });

  it("an email address that a member saved as their name: the row and both questions say \"A member\"", () => {
    expect(shownName("Ben Carter")).toBe("Ben Carter");
    expect(shownName(null)).toBeNull();
    expect(shownName("   ")).toBeNull();
    for (const name of ["ben.made-up@example.test", "Ben <ben.made-up@example.test>", "write to ben.made-up@example.test please"]) {
      expect(shownName(name), name).toBeNull();
      const unpaid = member({ name, started: null, openPayment: true, pause: "now" }, { status: "unpaid" });
      const sent = JSON.stringify(answerIn("on", page([unpaid])));
      expect(sent, name).not.toContain("example.test");
      expect(sent, name).not.toContain("@");
      expect(answerIn("on", page([unpaid])).members?.rows[0].name).toBe("A member");
      expect(plain(pauseSureFor(unpaid)!.words)).toMatch(/^A member\. /);
      expect(endSureFor(unpaid).title).toBe("Are you sure you want to end this member's membership?");
    }
  });

  it("which of the two accounts was paused: one sentence for both, and only \"End membership\"", () => {
    const paused = member({ paused: true, pausedWithAccount: true, started: null, pause: null }, { status: "paused", currentMonthId: null });
    const [row] = answerIn("off", page([paused])).members!.rows;
    expect(row.paused).toBe("Paused");
    expect(row.lines.map(plain)).toEqual([HOST_WORDS.memberPaused(true)]);
    expect(row.lines.map(plain).join(" ")).not.toMatch(/your account|their account|his account|her account/i);
    expect([row.pause, row.undo, row.offer]).toEqual([null, null, null]);
    expect(row.end?.button).toBe("End membership");
  });
});

describe("the questions a host is asked once more", () => {
  it("\"Pause now\" always asks, names the member, and carries the month and the effect that go back with the yes", () => {
    const unpaid = member({ started: null, openPayment: true, pause: "now" }, { status: "unpaid" });
    const beingTaken = member({ started: null, openPayment: true, pause: "now" });
    expect(pauseFor(unpaid)).toEqual({ month: MONTH, effect: "now", offer: null });
    expect(pauseSureFor(unpaid)).toEqual({ title: "Pause now?", words: [{ bold: "Ben Carter" }, `. ${HOST_WORDS.unpaid} You cannot undo this. They can resume by themselves when there is room.`], yes: "Pause now", no: "Not yet" });
    expect(plain(pauseSureFor(beingTaken)!.words)).toBe(`Ben Carter. ${HOST_WORDS.beingTaken} You cannot undo this. They can resume by themselves when there is room.`);
    const [row] = answerIn("off", page([unpaid])).members!.rows;
    expect(row.pause).toEqual({ month: MONTH, effect: "now", offer: null, button: "Pause now", sure: pauseSureFor(unpaid) });
  });

  it("\"Pause after this month\" can be undone in full and asks nothing, unless an offer of less time is open: the pause closes it", () => {
    expect(pauseFor(member())).toEqual({ month: MONTH, effect: "after_month", offer: null });
    expect(pauseSureFor(member())).toBeNull();
    const withOffer = pauseSureFor(member({ offer: { id: OFFER, minutes: 60 } }));
    expect(withOffer?.title).toBe("Pause after this month?");
    expect(plain(withOffer!.words)).toBe("Ben Carter. They keep the month they paid for and are paused when it ends. This also takes back the smaller time you offered them, and \"Undo\" does not bring that offer back.");
    expect(withOffer?.yes).toBe("Pause after this month");
  });

  it("a row with no \"Pause\" has no question and nothing to hand back", () => {
    for (const none of [member({ pause: null }), member({ pause: "after_month" }, { currentMonthId: null })]) {
      expect(pauseFor(none)).toBeNull();
      expect(pauseSureFor(none)).toBeNull();
    }
  });

  it("\"End membership\" always asks, and its question names the member", () => {
    // (With the box for a few words to him, plans/196: its hint names him, and a message is at most 300 characters.)
    expect(endSureFor(member())).toEqual({ title: "Are you sure you want to end Ben Carter's membership?", words: [HOST_WORDS.endAsk], yes: "End membership", no: "Not yet", message: { hint: "Add a message to Ben Carter (optional)", max: 300 } });
    expect(endSureFor(member({ name: null })).message).toEqual({ hint: "Add a message (optional)", max: 300 });
    expect(answerIn("use_only", page([member()])).members?.rows[0].end).toEqual({ button: "End membership", sure: endSureFor(member()) });
  });
});

describe("what a change would do, for the phone app", () => {
  const ok: Extract<OfferChangePage, { kind: "ok" }> = {
    kind: "ok",
    what: "change",
    nothingChanges: false,
    save: { on: true, priceCents: 750, minutes: 120, mark: "a-made-up-mark" },
    currency: "usd",
    pricePer15Cents: 750,
    minutes: 120,
    monthlyCents: 6000,
    regularMonthCents: 8000,
    newInvitations: true,
    invitationsTakenBack: 0,
    renewalsStopping: 0,
    pausedAtOnce: 0,
    lowered: 1,
    loweredFromPer15Cents: 800,
    lessPerMonthCents: 400,
    lessForHostCents: 380,
    paying: 2,
  };

  it("the points are the website's, and \"Save this change\" carries the values and the mark as they came", () => {
    const answer = offerChangeAnswer(ok, "7.50");
    expect(answer.kind === "ok" && answer.title).toBe("Change your membership?");
    expect(answer.kind === "ok" && answer.points.map(plain)).toEqual(HOST_WORDS.changePoints(ok).map(plain));
    expect(answer.kind === "ok" && answer.save).toEqual({ on: true, priceCents: 750, minutes: 120, mark: "a-made-up-mark", button: "Save this change" });
    expect(answer.kind === "ok" && answer.back).toBe("Do not change anything");
    // One member's price would go down for good: the points are shown first. A change that touches nobody is saved at once (plans/193).
    expect(answer.kind === "ok" && answer.atOnce).toBe(false);
    const nobody = offerChangeAnswer({ ...ok, lowered: 0, loweredFromPer15Cents: null }, "30.00");
    expect(nobody.kind === "ok" && nobody.atOnce).toBe(true);
    // A price that was taken as another one is shown first, also when the change touches nobody.
    const rounded = offerChangeAnswer({ ...ok, lowered: 0, loweredFromPer15Cents: null }, "30.009");
    expect(rounded.kind === "ok" && rounded.takenAs !== null && rounded.atOnce).toBe(false);
    const off = offerChangeAnswer({ ...ok, what: "switch_off", save: { ...ok.save, on: false }, renewalsStopping: 1 }, "7.505");
    expect(off.kind === "ok" && off.title).toBe("Switch your membership off?");
    expect(off.kind === "ok" && off.points.map(plain)).toEqual(HOST_WORDS.offPoints({ invitationsTakenBack: 0, renewalsStopping: 1, pausedAtOnce: 0 }).map(plain));
  });

  it("a price that was not typed in whole cents is said as what it was taken as, before anything is saved", () => {
    // (She types her price per hour, plans/194, part 4: "30.00" is the $7.50 for 15 minutes that is saved. "29.99" is in whole cents and still taken as another price.)
    for (const typed of ["30.005", "30.0049", "30,005", "30.00 ", "$30.00", "1e1", "", "29.99", "30.01"]) {
      const answer = offerChangeAnswer(ok, typed);
      expect(answer.kind === "ok" && answer.takenAs, `"${typed}"`).toBe(typed.trim() === "30.00" ? null : "The price you typed is taken as $30.00 per hour.");
    }
    // (A comma is the decimal point of a phone that has no dot key.)
    for (const typed of ["30.00", "30.0", "30", "030.00", " 30,00", "30,0"]) {
      const answer = offerChangeAnswer(ok, typed);
      expect(answer.kind === "ok" && answer.takenAs, typed).toBeNull();
    }
    // Switching off keeps the price as it is: nothing was taken from what was typed.
    const off = offerChangeAnswer({ ...ok, what: "switch_off", save: { ...ok.save, on: false } }, "7.505");
    expect(off.kind === "ok" && off.takenAs).toBeNull();
  });

  it("a change that cannot be saved says the server's reason, and one that changes nothing says so", () => {
    expect(offerChangeAnswer({ kind: "cannot_save", problem: "The member price cannot be more than your regular price." }, "12")).toMatchObject({ kind: "cannot_save", title: "This cannot be saved", problem: "The member price cannot be more than your regular price.", small: "Nothing was changed." });
    expect(offerChangeAnswer({ kind: "cannot_save", problem: null }, null)).toMatchObject({ kind: "cannot_save", problem: "Enter a member price and choose a time." });
    expect(offerChangeAnswer({ ...ok, nothingChanges: true }, "30.00")).toMatchObject({ kind: "nothing", title: "Change your membership?", words: HOST_WORDS.nothingToSave });
    // A price that is taken as the one she has ($29.99 beside her $30.00 per hour): she is told so, and that nothing changes.
    expect(offerChangeAnswer({ ...ok, nothingChanges: true }, "29.99")).toMatchObject({ kind: "nothing", words: `The price you typed is taken as $30.00 per hour. ${HOST_WORDS.nothingToSave}` });
  });

  it("is answered in the asker's language: with nothing translated yet, every sentence is English, whole (plans/171, piece 4d)", () => {
    const german = hostMembershipAnswer(page([busy]), { position: "on", hostPaused: false, regularPricePer15Cents: 1000, notice: null }, "de");
    expect(linesOf(german)).toEqual(linesOf(answerIn("on", page([busy]))));
    expect(german.change?.total?.language).toBe("de");
    // A time of the form's list: `words` stays English whoever asks, because an app from before piece 4d puts it into its
    // own English sentence ("Your regular price for 2 hours is $160.00."); the asker's form travels beside it (a length of
    // time has its German already), for an app since then to draw alone. An English answer carries no second form.
    expect(german.change?.time.choices.map((choice) => choice.words)).toEqual(["30 minutes", "1 hour", "1 hour 30 minutes", "2 hours"]);
    expect(german.change?.time.choices.map((choice) => choice.said)).toEqual(["30 Minuten", "1 Stunde", "1 Stunde 30 Minuten", "2 Stunden"]);
    expect(german.change?.time.choices.map((choice) => choice.words)).toEqual(answerIn("on", page([busy])).change?.time.choices.map((choice) => choice.words));
    expect(answerIn("on", page([busy])).change?.time.choices.every((choice) => !("said" in choice))).toBe(true);
    expect(german.members?.rows[0].lines.map(plain)).toEqual(answerIn("on", page([busy])).members?.rows[0].lines.map(plain));
    expect(pauseSureFor(busy, "de")).toEqual(pauseSureFor(busy));
    expect(endSureFor(busy, "de")).toEqual(endSureFor(busy));
    expect(offerChangeAnswer({ kind: "cannot_save", problem: null }, null, "de")).toEqual(offerChangeAnswer({ kind: "cannot_save", problem: null }, null));
    // The server's reason is said from the sentence it is, when the reading hands it over.
    const why = { sentence: "Your weekly hours offer {offered} a month. That is less than the {member} one member would get. Add weekly hours, or choose less time.", values: { offered: "1 hour", offeredMinutes: 60, member: "2 hours", memberMinutes: 120 } };
    expect(offerChangeAnswer({ kind: "cannot_save", problem: "(the English text)", why }, "12", "de")).toMatchObject({ problem: "Your weekly hours offer 1 hour a month. That is less than the 2 hours one member would get. Add weekly hours, or choose less time." });
  });

  it("every answer says how \"not known\" is said", () => {
    for (const answer of [offerChangeAnswer(ok, "7.50"), offerChangeAnswer({ kind: "cannot_save", problem: null }, null), offerChangeAnswer({ ...ok, nothingChanges: true }, "7.50")]) {
      expect(answer.notKnown).toMatch(/^We could not confirm what happened/);
      expect(answer.lookAgain).toBe("Look again");
    }
  });
});

describe("a host whose price is in another money, for the phone app (plans/182-a-hosts-own-currency.md, part 7)", () => {
  const NO_PLAIN_DOLLAR = /(?<!A)\$\d/;
  const audOffer = { ...offer, currency: "aud" } as unknown as MembershipOffer;
  const choices = [{ minutes: 150, monthlyCents: 7500 }];

  it("her offer, her form and the line of what a month costs are in the money of her price", () => {
    const answer = answerIn("on", page([], { currency: "aud", offer: audOffer }));
    expect(linesOf(answer)[0]).toBe("Your membership is on. Members pay A$60.00 a month for 2 hours (A$30.00 per hour). Your regular price for 2 hours is A$80.00.");
    expect(answer.change?.price.label).toContain("your regular price is A$40.00 per hour");
    // The app writes "Members pay … a month" itself while she types: it is sent the money for it.
    expect(answer.change?.total).toEqual({ words: { membersPay: "Members pay {amount} a month and get {time} of talk time with me.", membersPayRegular: "Members pay {amount} a month and get {time} of talk time with me. Your regular price for {time} is {regular}." }, language: "en", currency: "aud" });
    // US dollars: nothing more is sent than before.
    expect(answerIn("on", page([])).change?.total).not.toHaveProperty("currency");
  });

  it("each member's row is in the money of that member's own price, also on one screen with rows in two moneys", () => {
    const inAud = member({ currency: "aud", moreTimes: choices, lessTimes: choices });
    const inUsd = member({ moreTimes: choices, lessTimes: choices }, { id: "another-made-up-membership" });
    const rows = answerIn("on", page([inAud, inUsd], { currency: "aud", offer: audOffer })).members?.rows ?? [];
    expect(JSON.stringify(rows[0])).toContain("A$30.00 per hour");
    expect(JSON.stringify(rows[0])).toContain("A$75.00 a month");
    expect(JSON.stringify(rows[0])).not.toMatch(NO_PLAIN_DOLLAR);
    expect(JSON.stringify(rows[1])).toContain("$30.00 per hour");
    expect(JSON.stringify(rows[1])).not.toContain("A$");
    // And a US-dollar row reads the same whatever the page's money is.
    expect(rows[1]).toEqual(answerIn("on", page([inUsd])).members?.rows[0]);
  });

  it("what a change would do is said in the money of her price", () => {
    const ok: Extract<OfferChangePage, { kind: "ok" }> = { kind: "ok", what: "change", nothingChanges: false, save: { on: true, priceCents: 750, minutes: 120, mark: "a-made-up-mark" }, currency: "aud", pricePer15Cents: 750, minutes: 120, monthlyCents: 6000, regularMonthCents: 8000, newInvitations: true, invitationsTakenBack: 0, renewalsStopping: 0, pausedAtOnce: 0, lowered: 1, loweredFromPer15Cents: 800, lessPerMonthCents: 400, lessForHostCents: 380, paying: 2 };
    const answer = offerChangeAnswer(ok, "30.005");
    const said = answer.kind === "ok" ? [...answer.points.map(plain), answer.takenAs ?? ""].join(" ") : "";
    for (const amount of ["A$60.00", "A$30.00", "A$80.00", "A$32.00", "A$4.00", "A$3.80"]) expect(said, amount).toContain(amount);
    expect(said).not.toMatch(NO_PLAIN_DOLLAR);
    const usd = offerChangeAnswer({ ...ok, currency: "usd" }, "30.005");
    expect(said.replaceAll("A$", "$")).toBe(usd.kind === "ok" ? [...usd.points.map(plain), usd.takenAs ?? ""].join(" ") : "");
  });
});
