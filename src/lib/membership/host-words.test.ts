import { describe, expect, it, vi } from "vitest";

// The money formatter lives beside code that reads the database; nothing here reads anything.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import type { Part } from "@/lib/booking/book-words";
import { ENGLISH_HOST, HOST_APP_WORDS, HOST_WORDS, hostSaid } from "./host-words";

/** A sentence in parts as plain words: a moment as <its ISO time>, stressed words between stars. */
const plain = (parts: Part[]) => parts.map((part) => (typeof part === "string" ? part : "bold" in part ? `*${part.bold}*` : `<${part.time}>`)).join("");
const at = new Date("2026-12-01T10:00:00.000Z");
const later = new Date("2026-12-31T10:00:00.000Z");
const T = "<2026-12-01T10:00:00.000Z>";
const L = "<2026-12-31T10:00:00.000Z>";

/**
 * The website's host pages say these sentences exactly. They were written inside the three files
 * (src/app/host/membership.tsx, src/app/host/membership/page.tsx,
 * src/app/host/membership-actions.ts) until plans/45-phone-apps/13b-a-hosts-memberships.md moved
 * them here for the phone app to be sent the same ones: each is pinned as the page had it, in
 * every variant, so that the move changed no word and no figure.
 */
describe("the \"Membership\" part of Hosting, word for word as the website's page had it", () => {
  it("the heading, the introduction and the two ways memberships are not open", () => {
    expect(HOST_WORDS.title).toBe("Membership");
    expect(HOST_WORDS.notOpenYet).toBe("Memberships are not open yet.");
    // Reworded on 14 December 2026 (the founder, twice): who can be invited, what a member pays, and the time slots for members only.
    // The paragraph under the heading and the line under the button are gone (the founder, 21 December 2026: less to read).
    for (const gone of ["intro", "formSmall"]) expect(Object.keys(HOST_WORDS), gone).not.toContain(gone);
    expect(HOST_WORDS.notOpenNow).toBe("Memberships are not open at the moment. Months that have started go on, and you can still look after your members below. Nothing new can start: no invitations, and nobody can join, resume or renew.");
  });

  it("the two ways her offer stands", () => {
    expect(plain(HOST_WORDS.offerOn(6000, 120, 750, 8000))).toBe("*Your membership is on.* Members pay $60.00 a month for 2 hours ($7.50 per 15 minutes). Your regular price for 2 hours is $80.00.");
    expect(plain(HOST_WORDS.offerOn(6000, 120, 750, null))).toBe("*Your membership is on.* Members pay $60.00 a month for 2 hours ($7.50 per 15 minutes).");
    // (Left out only where she has no regular price: the page judged that by her price, never by the amount it comes to.)
    expect(plain(HOST_WORDS.offerOn(0, 0, 500, 0))).toBe("*Your membership is on.* Members pay $0.00 a month for 0 minutes ($5.00 per 15 minutes). Your regular price for 0 minutes is $0.00.");
    expect(HOST_WORDS.offerOff).toBe("Your membership is switched off. Nobody can be invited, join or resume.");
    // A host who has never offered one reads no line for it any more (the founder, 14 December 2026).
    expect("noOffer" in HOST_WORDS).toBe(false);
  });

  it("the room line, with places only while her offer is on", () => {
    expect(HOST_WORDS.room(600, 240, 3)).toBe("Your weekly hours offer 10 hours a month. Your members and invitations use 4 hours. Room for 3 more members.");
    expect(HOST_WORDS.room(600, 480, 1)).toBe("Your weekly hours offer 10 hours a month. Your members and invitations use 8 hours. Room for 1 more member.");
    expect(HOST_WORDS.room(600, 600, 0)).toBe("Your weekly hours offer 10 hours a month. Your members and invitations use 10 hours. Room for 0 more members.");
    expect(HOST_WORDS.room(600, 90, null)).toBe("Your weekly hours offer 10 hours a month. Your members and invitations use 1 hour 30 minutes.");
  });

  it("the three reasons she cannot offer one", () => {
    expect(HOST_WORDS.cannotOffer.no_page).toBe("Set up your host page first.");
    expect(HOST_WORDS.cannotOffer.free_calls).toBe("A host whose calls are free cannot offer a membership.");
    expect(HOST_WORDS.cannotOffer.payouts).toBe("Your payout account must be ready before you can offer a membership.");
  });

  it("the form: its labels, its button and its hint", () => {
    expect(HOST_WORDS.formOn).toBe("Offer a membership");
    expect(HOST_WORDS.formPrice(1000)).toBe("Member price per 15 minutes, in US dollars (your regular price is $10.00; it cannot be more)");
    expect(HOST_WORDS.formPrice(null)).toBe("Member price per 15 minutes, in US dollars");
    expect(HOST_WORDS.formPrice(0)).toBe("Member price per 15 minutes, in US dollars");
    expect(HOST_WORDS.formTime).toBe("Time included each month");
    // One button and no page between (plans/193): "Offer membership" until her membership is on, "Save" for a change of it.
    expect([HOST_WORDS.formOffer, HOST_WORDS.formSave]).toEqual(["Offer membership", "Save"]);
    expect([HOST_WORDS.formPriceShort, HOST_WORDS.formPer, HOST_WORDS.switchOffRow]).toEqual(["Member price", "per 15 minutes", "Switch off membership"]);
  });

  it("the way to hours for members only, under the two fields (plans/123)", () => {
    // (The founder's words for the button, 30 December 2026.)
    expect([HOST_WORDS.memberHoursAdd, HOST_WORDS.memberHoursTitle]).toEqual(["Add members-only hours", "Members-only hours"]);
    expect(HOST_WORDS.memberHoursNow(120)).toBe("Now: 2 hours a week.");
    expect(HOST_WORDS.memberHoursNow(90)).toBe("Now: 1 hour 30 minutes a week.");
  });

  it("her open invitations, counted", () => {
    expect(HOST_WORDS.invitations(1)).toBe("1 open invitation.");
    expect(HOST_WORDS.invitations(2)).toBe("2 open invitations.");
  });
});

describe("a member in her list, word for word as the website's page had it", () => {
  it("the list's heading, the name's stand-in, the mark, and the member's own terms", () => {
    expect(HOST_WORDS.membersTitle).toBe("My members");
    expect(HOST_WORDS.noMembers).toBe("No members yet.");
    expect(HOST_WORDS.aMember).toBe("A member");
    expect(HOST_WORDS.pausedMark).toBe("Paused");
    expect(plain(HOST_WORDS.memberSince(at))).toBe(`Member since ${T}.`);
    expect(HOST_WORDS.ownTerms(120, 750)).toBe("2 hours a month at $7.50 per 15 minutes.");
  });

  it("paused: one sentence for a pause with an account, whichever of the two it was, and no reason for any other", () => {
    expect(HOST_WORDS.memberPaused(true)).toBe("Paused: they pay nothing and have no member time. It was paused because one of the two accounts was paused; they can resume by themselves once that is over and there is room. If you do not want them to come back, end the membership.");
    expect(HOST_WORDS.memberPaused(false)).toBe("Paused: they pay nothing and have no member time. They can resume by themselves when there is room. If you do not want them to come back, end the membership.");
    expect(HOST_WORDS.memberPaused(true)).not.toMatch(/your account|their account|the member's|the host's/i);
  });

  it("at the card step, a payment that did not go through, and one being taken right now", () => {
    expect(HOST_WORDS.atCardStep).toBe("Is at the card step right now.");
    expect(HOST_WORDS.unpaid).toBe("Their monthly payment did not go through. They have no member time until it does; it is tried again, and given up after 7 days. Pausing them cancels that payment and pauses them at once.");
    expect(HOST_WORDS.beingTaken).toBe("Their payment for the next month is being taken right now. Pausing them now cancels that payment and pauses them at once.");
  });

  it("the time left, and each of the four ways the month's end is said", () => {
    expect(plain(HOST_WORDS.timeLeft(90, later, "renews"))).toBe(`1 hour 30 minutes left this month. The month ends on ${L}, and renews then.`);
    expect(plain(HOST_WORDS.timeLeft(90, later, "stopped"))).toBe(`1 hour 30 minutes left this month. The month ends on ${L}, and does not renew.`);
    expect(plain(HOST_WORDS.timeLeft(90, later, "not_open"))).toBe(`1 hour 30 minutes left this month. The month ends on ${L}. It does not renew while memberships are not open.`);
    expect(plain(HOST_WORDS.timeLeft(90, later, "offer"))).toBe(`1 hour 30 minutes left this month. The month ends on ${L}. It renews then only if they accept the smaller time you offered; otherwise it is paused.`);
  });

  it("what stops a renewal: the member, her switch, a \"No thanks\", her own pause", () => {
    expect(HOST_WORDS.theyCancelled).toBe("They cancelled: their membership is paused when this month ends.");
    expect(HOST_WORDS.offerSwitchedOff).toBe("You switched your membership off during this month, so it does not renew unless they choose to keep it once it is on again.");
    expect(HOST_WORDS.saidNo).toBe("They said \"No thanks\" to the smaller time you offered. That stands: their membership is paused when this month ends, and they can resume later.");
    expect(HOST_WORDS.youPaused).toBe("You chose \"Pause after this month\".");
    expect(HOST_WORDS.undo).toBe("Undo");
    expect(HOST_WORDS.undoOtherStop).toBe("(Undoing your pause does not bring the renewal back while the other stop is there.)");
  });

  it("an offer of less time that is not answered, and the two ways of taking it back", () => {
    expect(HOST_WORDS.offered(60)).toBe("You offered them 1 hour a month instead. They have not answered yet.");
    expect(HOST_WORDS.takeBackKeep).toBe("Take the offer back and keep them at their time");
    expect(HOST_WORDS.takeBackPause).toBe("Take it back and pause them after this month");
  });

  it("the buttons of a row, and the question before \"End membership\", which names the member", () => {
    expect(HOST_WORDS.pauseAfterMonth).toBe("Pause after this month");
    expect(HOST_WORDS.pauseNow).toBe("Pause now");
    expect(HOST_WORDS.end).toBe("End membership");
    expect(HOST_WORDS.endAskTitle("Ben Carter")).toBe("Are you sure you want to end Ben Carter's membership?");
    expect(HOST_WORDS.endAskTitle(null)).toBe("Are you sure you want to end this member's membership?");
    expect(HOST_WORDS.endAsk).toBe("Their upcoming member calls would be cancelled, and their unused time paid back to their card. This cannot be undone.");
    expect(HOST_WORDS.endAskNo).toBe("Not yet");
  });
});

describe("the page that shows a change before it is saved, word for word as the website's page had it", () => {
  const change = { monthlyCents: 6000, minutes: 120, pricePer15Cents: 750, regularMonthCents: 8000 as number | null, newInvitations: false, invitationsTakenBack: 0, lowered: 0, loweredFromPer15Cents: null as number | null, lessPerMonthCents: 0, lessForHostCents: 0, paying: 0 };
  const points = (over: Partial<typeof change>) => HOST_WORDS.changePoints({ ...change, ...over }).map(plain);
  const off = (invitationsTakenBack: number, renewalsStopping: number, pausedAtOnce: number) => HOST_WORDS.offPoints({ invitationsTakenBack, renewalsStopping, pausedAtOnce }).map(plain);

  it("the headings, and a change that cannot be saved or changes nothing", () => {
    expect(HOST_WORDS.changeTitle("switch_off")).toBe("Switch your membership off?");
    expect(HOST_WORDS.changeTitle("change")).toBe("Change your membership?");
    expect(HOST_WORDS.changeTitle("first_offer")).toBe("Offer this membership?");
    expect(HOST_WORDS.cannotSaveTitle).toBe("This cannot be saved");
    expect(HOST_WORDS.enterPriceAndTime).toBe("Enter a member price and choose a time.");
    expect(HOST_WORDS.nothingChanged).toBe("Nothing was changed.");
    expect(HOST_WORDS.nothingToSave).toBe("This is your membership as it is now. There is nothing to save.");
    expect(HOST_WORDS.save).toBe("Save this change");
    expect(HOST_WORDS.doNotChange).toBe("Do not change anything");
  });

  it("switching off: the five points, each only where it applies, for one person and for several", () => {
    expect(off(0, 0, 0)).toEqual([
      "*Nobody can be invited, join or resume* while your membership is off.",
      "Switching it on again later charges nobody by itself: a member whose month is still running can choose to keep their membership, and a paused member can resume.",
    ]);
    expect(off(1, 1, 1)).toEqual([
      "*Nobody can be invited, join or resume* while your membership is off.",
      "1 open invitation is taken back, and the people are told.",
      "1 member keeps the month they paid for (also one whose money is still only held) and can use it to its end. Their renewal is stopped: they are paused when the month ends, and they are told by email.",
      "1 member whose payment was still open: that payment is cancelled and they are paused at once.",
      "Switching it on again later charges nobody by itself: a member whose month is still running can choose to keep their membership, and a paused member can resume.",
    ]);
    expect(off(2, 3, 4).slice(1, 4)).toEqual([
      "2 open invitations are taken back, and the people are told.",
      "3 members keep the month they paid for (also one whose money is still only held) and can use it to its end. Their renewal is stopped: they are paused when the month ends, and they are told by email.",
      "4 members whose payments were still open: that payment is cancelled and they are paused at once.",
    ]);
  });

  it("a first offer: what members pay, with her regular price beside it where she has one", () => {
    expect(points({})).toEqual(["*Members pay $60.00 a month for 2 hours* ($7.50 per 15 minutes). Your regular price for 2 hours is $80.00.", "A month that is already running, held or being paid for never changes."]);
    expect(points({ regularMonthCents: null })[0]).toBe("*Members pay $60.00 a month for 2 hours* ($7.50 per 15 minutes).");
  });

  it("a change: the six points, each only where it applies", () => {
    expect(points({ pricePer15Cents: 600, monthlyCents: 4800, newInvitations: true, invitationsTakenBack: 2, lowered: 1, loweredFromPer15Cents: 750, lessPerMonthCents: 1200, lessForHostCents: 1141, paying: 3 })).toEqual([
      "*Members pay $48.00 a month for 2 hours* ($6.00 per 15 minutes). Your regular price for 2 hours is $80.00.",
      "New invitations get this price and time.",
      "2 open invitations are taken back, because they were for the membership as it was, and the people are told. You can invite those people again.",
      "1 member pays $7.50 per 15 minutes now. From their next month they will pay $6.00, like new members, for good. Together they will pay $12.00 less a month. After our fee that is about $11.41 less for you. They are told by email.",
      "Nothing changes for your other members: they keep their time, and their price only ever goes down.",
      "A month that is already running, held or being paid for never changes.",
    ]);
    expect(points({ invitationsTakenBack: 1 })[1]).toBe("1 open invitation is taken back, because they were for the membership as it was, and the people are told. You can invite those people again.");
  });

  it("members who will pay less: one price said when they all pay the same now, and none when they do not", () => {
    expect(points({ pricePer15Cents: 600, lowered: 2, loweredFromPer15Cents: 750, lessPerMonthCents: 2400, lessForHostCents: 2282, paying: 2 })[1]).toBe(
      "2 members pay $7.50 per 15 minutes now. From their next month they will pay $6.00, like new members, for good. Together they will pay $24.00 less a month. After our fee that is about $22.82 less for you. They are told by email.",
    );
    expect(points({ pricePer15Cents: 600, lowered: 2, loweredFromPer15Cents: null, lessPerMonthCents: 3600, lessForHostCents: 3424, paying: 2 })[1]).toBe(
      "2 members pay more than this per 15 minutes now. From their next month they will pay $6.00, like new members, for good. Together they will pay $36.00 less a month. After our fee that is about $34.24 less for you. They are told by email.",
    );
  });

  it("members for whom nothing changes: said for all of them, for the others, or not at all", () => {
    expect(points({ paying: 2 })[1]).toBe("Nothing changes for the people who are already members: they keep their time, and their price only ever goes down.");
    expect(points({ lowered: 1, loweredFromPer15Cents: 800, paying: 2 })[2]).toBe("Nothing changes for your other members: they keep their time, and their price only ever goes down.");
    expect(points({ lowered: 2, loweredFromPer15Cents: 800, paying: 2 }).some((point) => point.startsWith("Nothing changes"))).toBe(false);
    expect(points({ paying: 0 }).some((point) => point.startsWith("Nothing changes"))).toBe(false);
  });
});

describe("what a host is told after each button, word for word as the website's actions had it", () => {
  it("saving her membership", () => {
    expect(HOST_WORDS.savedSwitchedOff).toBe("Your membership is switched off. Nothing new can start; months that have started go on to their end.");
    expect(HOST_WORDS.saved).toBe("Your membership was saved.");
    expect(HOST_WORDS.savedStillOff).toBe("Saved.");
  });

  it("pausing a member, in the three ways it can come out, and undoing it", () => {
    expect(HOST_WORDS.pausedAfterMonth).toBe("Done. They keep the month they paid for and are paused when it ends. They were told by email. You can undo this until then.");
    expect(HOST_WORDS.pausedNotRead).toBe("Done. Their renewal is stopped, and they were told by email. Your member list shows how it stands.");
    expect(HOST_WORDS.pausedAtOnce).toBe("Done. They had no month that had started, so their open payment was cancelled and they are paused now. They were told by email. They can resume when there is room.");
    expect(HOST_WORDS.undone).toBe("Your pause was undone. They were told by email.");
  });

  it("ending a membership, with and without the \"yes\" of its question", () => {
    expect(HOST_WORDS.ended).toBe("The membership has ended. Their upcoming member calls are cancelled and the time they had not used is paid back to their card. They were told by email.");
    expect(HOST_WORDS.confirmFirst).toBe("Nothing was ended. Press \"End membership\" and answer the question first.");
  });

  it("taking an offer of less time back, both ways, and when something went wrong", () => {
    expect(HOST_WORDS.tookBackKept).toBe("The offer was taken back. They go on with the time they had. They were told by email.");
    expect(HOST_WORDS.tookBackPaused).toBe("The offer was taken back. They are paused when this month ends. They were told by email.");
    expect(HOST_WORDS.wrong).toBe("Something went wrong. Nothing was changed. Please try again.");
  });
});

/**
 * The sentences that are the phone app's alone (plans/45-phone-apps/13b-a-hosts-memberships.md,
 * second piece). The website says none of them: everything pinned above is as it was.
 */
describe("the phone app's own sentences for a host", () => {
  it("how her offer stands where the apps offer nothing: no price, no time, nothing about inviting or filling it", () => {
    expect(HOST_APP_WORDS.offerOn).toBe("Your membership is on.");
    expect(HOST_APP_WORDS.offerOff).toBe("Your membership is switched off.");
    expect(HOST_APP_WORDS.noOffer).toBe("You do not offer a membership.");
    for (const standing of [HOST_APP_WORDS.offerOn, HOST_APP_WORDS.offerOff, HOST_APP_WORDS.noOffer]) expect(standing).not.toMatch(/\$|\d|invit|join|resume|room|price|month/i);
    expect(HOST_APP_WORDS.payoutsLastKnown).toBe("Your payout account was not ready when it was last checked. It must be ready before you can offer a membership.");
  });

  it("the questions: pausing says what cannot be undone", () => {
    expect(HOST_APP_WORDS.surePauseNowTitle).toBe("Pause now?");
    expect(HOST_APP_WORDS.pauseNowStands).toBe("You cannot undo this. They can resume by themselves when there is room.");
    expect(HOST_APP_WORDS.surePauseTitle).toBe("Pause after this month?");
    expect(HOST_APP_WORDS.pauseAfterMonth).toBe("They keep the month they paid for and are paused when it ends.");
    expect(HOST_APP_WORDS.pauseClosesOffer).toBe("This also takes back the smaller time you offered them, and \"Undo\" does not bring that offer back.");
  });

  it("after a step: only what the record says at that moment, with no word of calls cancelled, money paid back or an email sent", () => {
    expect(HOST_APP_WORDS.pausedNow).toBe("They are paused now.");
    expect(HOST_APP_WORDS.pausedAfterMonth).toBe("Their renewal is stopped. They are paused when this month ends.");
    expect(HOST_APP_WORDS.renewalStopped).toBe("Their renewal is stopped.");
    expect(HOST_APP_WORDS.undone).toBe("Your pause was undone.");
    expect(HOST_APP_WORDS.ended).toBe("The membership has ended.");
    expect(HOST_APP_WORDS.tookBackKept).toBe("The offer was taken back. They go on with the time they had.");
    expect(HOST_APP_WORDS.tookBackPaused).toBe("The offer was taken back. They are paused when this month ends.");
    for (const after of [HOST_APP_WORDS.pausedNow, HOST_APP_WORDS.pausedAfterMonth, HOST_APP_WORDS.renewalStopped, HOST_APP_WORDS.undone, HOST_APP_WORDS.ended, HOST_APP_WORDS.tookBackKept, HOST_APP_WORDS.tookBackPaused]) {
      expect(after).not.toMatch(/email|paid back|cancelled|told/i);
    }
  });

  it("the refusals of the app's own addresses each say that nothing was changed, and a typed price says what it was taken as", () => {
    expect(HOST_APP_WORDS.movedOn).toBe("This member's month has moved on since you looked. Nothing was changed. Please look again.");
    expect(HOST_APP_WORDS.chooseHow).toBe("Choose whether to keep them at their time or to pause them after this month. Nothing was changed.");
    expect(HOST_APP_WORDS.lookAtChangeAgain).toBe("This change could not be read. Nothing was saved. Please look at it again.");
    expect(HOST_APP_WORDS.priceTakenAs(750)).toBe("The price you typed is taken as $7.50 per 15 minutes.");
  });

  it("none of them says what a host is never told: a bank, a dispute, which account, an address", () => {
    const said: string[] = [...Object.values(HOST_APP_WORDS).flatMap((entry) => (typeof entry === "string" ? [entry] : [])), HOST_WORDS.endAskTitle("Ben"), HOST_WORDS.endAskTitle(null), HOST_WORDS.endAsk, HOST_APP_WORDS.priceTakenAs(750)];
    expect(said.length).toBeGreaterThan(18);
    for (const sentence of said) expect(sentence).not.toMatch(/bank|dispute|your account|their account|@|project|contribut|diary|\btips?\b|gift|website/i);
  });
});

describe("the rule above all others", () => {
  it("nothing a host is told about her membership is about a project, a contribution, a diary or a tip", () => {
    const said: string[] = [];
    const collect = (value: unknown): void => {
      if (typeof value === "string") said.push(value);
      else if (Array.isArray(value)) value.forEach(collect);
      else if (value && typeof value === "object") Object.values(value).forEach(collect);
    };
    collect(Object.values(HOST_WORDS).filter((entry) => typeof entry !== "function"));
    collect(HOST_WORDS.offPoints({ invitationsTakenBack: 2, renewalsStopping: 2, pausedAtOnce: 2 }));
    collect(HOST_WORDS.changePoints({ monthlyCents: 6000, minutes: 120, pricePer15Cents: 750, regularMonthCents: 8000, newInvitations: true, invitationsTakenBack: 2, lowered: 1, loweredFromPer15Cents: 800, lessPerMonthCents: 400, lessForHostCents: 380, paying: 3 }));
    collect([HOST_WORDS.memberPaused(true), HOST_WORDS.memberPaused(false), HOST_WORDS.room(600, 240, 3), HOST_WORDS.offered(60)]);
    expect(said.length).toBeGreaterThan(40);
    for (const sentence of said) expect(sentence).not.toMatch(/project|contribut|diary|\btips?\b|gift/i);
  });
});

describe("a host whose price is in another money (plans/182-a-hosts-own-currency.md, part 7)", () => {
  const change = { monthlyCents: 4000, minutes: 120, pricePer15Cents: 500, regularMonthCents: 8000, newInvitations: false, invitationsTakenBack: 0, lowered: 2, loweredFromPer15Cents: 750, lessPerMonthCents: 4000, lessForHostCents: 3200, paying: 2 };
  const NO_PLAIN_DOLLAR = /(?<!A)\$\d/;

  it("every amount of her membership is written in the money the sentences were made for, and US dollars read as they did", () => {
    const aud = hostSaid(ENGLISH_HOST, "en", "aud");
    const usd = hostSaid(ENGLISH_HOST, "en", "usd");
    expect(plain(aud.offerOn(6000, 120, 750, 8000))).toBe("*Your membership is on.* Members pay A$60.00 a month for 2 hours (A$7.50 per 15 minutes). Your regular price for 2 hours is A$80.00.");
    expect(plain(usd.offerOn(6000, 120, 750, 8000))).toBe(plain(HOST_WORDS.offerOn(6000, 120, 750, 8000)));
    expect(aud.formPrice(1000)).toContain("your regular price is A$10.00");
    expect(aud.ownTerms(120, 750)).toBe("2 hours a month at A$7.50 per 15 minutes.");
    expect(usd.ownTerms(120, 750)).toBe(HOST_WORDS.ownTerms(120, 750));
    expect(aud.moreChoice(150, 7500)).toBe("2 hours 30 minutes, A$75.00 a month");
    expect(usd.moreChoice(150, 7500)).toBe(HOST_WORDS.moreChoice(150, 7500));
    expect(aud.app.priceTakenAs(750)).toContain("A$7.50");
    const points = aud.changePoints(change).map(plain).join(" ");
    for (const amount of ["A$40.00", "A$5.00", "A$80.00", "A$7.50", "A$32.00"]) expect(points, amount).toContain(amount);
    expect(points).not.toMatch(NO_PLAIN_DOLLAR);
    expect(usd.changePoints(change).map(plain)).toEqual(HOST_WORDS.changePoints(change).map(plain));
    expect(usd.changePoints(change).map(plain).join(" ")).not.toContain("A$");
  });

  it("what is about one member, or about her offer as it stands, can be written in its own money, whatever the sentences were made for", () => {
    // (The Hosting page and the people list: each row in the money of that member's own price.)
    expect(HOST_WORDS.ownTerms(120, 750, "aud")).toBe("2 hours a month at A$7.50 per 15 minutes.");
    expect(HOST_WORDS.moreChoice(150, 7500, "aud")).toBe("2 hours 30 minutes, A$75.00 a month");
    expect(HOST_WORDS.formPrice(1000, "aud")).toContain("your regular price is A$10.00");
    // The label says "in US dollars" only of a price that is in US dollars.
    expect(HOST_WORDS.formPrice(1000, "aud")).toBe("Member price per 15 minutes (your regular price is A$10.00; it cannot be more)");
    expect(HOST_WORDS.formPrice(null, "aud")).toBe("Member price per 15 minutes");
    expect(plain(HOST_WORDS.offerOn(6000, 120, 750, null, "aud"))).toBe("*Your membership is on.* Members pay A$60.00 a month for 2 hours (A$7.50 per 15 minutes).");
    expect(plain(HOST_WORDS.offerOn(6000, 120, 750, 8000, "aud"))).not.toMatch(NO_PLAIN_DOLLAR);
    // Nothing handed in: US dollars, as before.
    expect(HOST_WORDS.ownTerms(120, 750, undefined)).toBe("2 hours a month at $7.50 per 15 minutes.");
  });
});
