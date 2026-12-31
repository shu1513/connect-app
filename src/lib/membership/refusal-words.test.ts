import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// Only the refusals are tried here: everything that asks the database is covered by the check scripts.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));
vi.mock("server-only", () => ({}));

// A made-up German for a few of the sentences, laid over the real area: no translation file is read. Its entries
// stand in another order than the English ones, and one sentence names its two lengths the other way round.
const made = vi.hoisted(() => ({
  german: {
    hoursTooFew: ["Your weekly hours offer {offered} a month. That is less than the {member} one member would get. Add weekly hours, or choose less time.", "Ein Mitglied bekäme {member}. Deine Wochenstunden bieten nur {offered} im Monat. Füge Stunden hinzu oder wähle weniger Zeit."],
    invitedTooOften: ["You have invited this person {times, plural, one {# time} other {# times}} in the last 30 days. Please wait before inviting them again.", "In den letzten 30 Tagen hast du diese Person {times, plural, one {# Mal} other {# Mal}} eingeladen. Bitte warte, bevor du sie wieder einlädst."],
    notFound: ["Membership not found.", "Mitgliedschaft nicht gefunden."],
    lessNotBelowOwn: ["Offer at least {least}: that is your membership's time.", "Das ist die Zeit deiner Mitgliedschaft: biete mindestens {least} an."],
  } as const,
  lengths: {
    hours: ["{hours, plural, one {# hour} other {# hours}}", "{hours, plural, one {# Stunde} other {# Stunden}}"],
    minutes: ["{minutes, plural, one {# minute} other {# minutes}}", "{minutes, plural, one {# Minute} other {# Minuten}}"],
  } as const,
}));
vi.mock("@/words/areas", async () => {
  const real = await vi.importActual<typeof import("@/words/areas")>("@/words/areas");
  const { translated } = await vi.importActual<typeof import("@/lib/home/translated")>("@/lib/home/translated");
  const german = { "membership-refusals": translated(real.AREAS["membership-refusals"], made.german), lengths: translated(real.AREAS.lengths, made.lengths) } as Record<string, unknown>;
  return { ...real, words: (language: string, area: string) => (language === "de" && area in german ? german[area] : real.words(language as never, area as never)) };
});

import { BOOKING_REFUSALS } from "@/lib/booking/refusal-words";
import { STOPPED_AFTER_LOSS, STOPPED_IN_APP, STOPPED_WHILE_OPEN } from "@/lib/disputes/stopped-words";
import { isRefusal, Refusal } from "@/lib/home/refusal";
import { sentencesOf } from "@/lib/home/translated";
import { ID_CHECK_REFUSALS } from "@/lib/safety/identity-words";
import { AREAS, words } from "@/words/areas";
import { refusalAreas, refusalSaid } from "@/words/said";
import { FOURTEEN_DAYS_REFUSALS } from "./fourteen-days-words";
import { stoppedRefusal } from "./join";
import { membershipRefusedFor } from "./refused";
import { MEMBERSHIP_REFUSALS } from "./refusal-words";
import { INVITATIONS_PER_PERSON, lengthFor, lessTimeProblem, lessTimeWhy, MembershipError, moreTimeProblem, moreTimeWhy, offerProblem, offerWhy, refusalOf, timeWords, why, whyText } from "./rules";

const NO = MEMBERSHIP_REFUSALS;

describe("what a membership refuses with, in English, word for word (plans/171, part 4, piece 4b)", () => {
  it("every sentence, to the letter, as it stood in the steps that throw it", () => {
    expect(NO).toEqual({
    notFound: "Membership not found.",
    notOpenNow: "Memberships are not open at the moment.",
    alreadyPaused: "This membership is already paused.",
    cannotCancelNow: "This membership cannot be cancelled at the moment.",
    cannotSwitchBack: "This membership can no longer be switched back on. If it is paused, it can be resumed.",
    monthEnded: "The month has ended. A paused membership can be resumed.",
    offerNotOpen: "This offer is no longer open.",
    invitationNotOpen: "This invitation is no longer open.",
    notAvailable: "This membership is not available at the moment.",
    hostNotTakingCalls: "This host is not taking calls at the moment.",
    hostNotOffering: "This host is not offering a membership at the moment.",
    idNeeded: "This host only takes members who have confirmed their ID. Please confirm who you are on your account page.",
    openAgain: "Please open the page again.",
    tickToJoin: "Please tick the box to agree before you join.",
    tickToResume: "Please tick the box to agree before you resume.",
    wordingChanged: "The wording of this page has changed since you opened it. Please read it again before you agree.",
    invitationRanOut: "This invitation has run out. Ask the host to invite you again.",
    endedNoResume: "This membership has ended. Coming back needs a new invitation from the host.",
    notPaused: "This membership is not paused.",
    stillSettling: "This membership is still being settled after its pause. Please try again in a few minutes.",
    hostChangedIt: "The host changed the membership while this page was open. Please look at it again before you resume.",
    termsChanged: "What you would come back with has changed since this page was opened. Please look at it again before you resume.",
    noRoomToResume: "The host's hours have no room for another member at the moment. Please try again later.",
    keepAmountUnseen: "The monthly amount of this membership has changed. Please update the app to keep it.",
    keepAmountChanged: "The monthly amount has changed since this page was opened. Look at it again. Nothing was changed.",
    noRoomToKeep: "The host's hours have no room for your next month, so the membership cannot be switched back on. It will be paused when this month ends, and you can resume it when there is room.",
    movedOnCancel: "Your membership has moved on to another month since this page was opened. Nothing was changed. Please look at it again.",
    alreadyTaken: "This month's payment has already been taken, so it can no longer be cancelled at no charge. You can still cancel at the end of the month.",
    beingTaken: "This month's payment is being taken at this moment. Please try again in a minute.",
    offerGone: "This offer cannot be accepted any more. Nothing was changed.",
    offerNotNow: "This offer cannot be accepted at the moment. Nothing was changed.",
    noRoomForMore: "There is no room for this much time any more. Nothing was changed.",
    moreAmountChanged: "The amount has changed. Look at the offer again. Nothing was changed.",
    renewalNotBack: "This person's renewal cannot be switched back on at the moment.",
    cannotBecomeMember: "This person cannot become a member at the moment.",
    hostNotReady: "Your host page must be approved and your payout account ready before you can have members.",
    youNotTakingCalls: "You are not taking calls at the moment, so nobody can become your member.",
    switchOnFirst: "Switch your membership on first.",
    personIdNeeded: "You only take calls from people who have confirmed their ID, and this person has not yet.",
    inviteYourself: "You cannot invite yourself.",
    inviteAfterCall: "You can invite people you have already had a call with.",
    pausedMember: "This person is a paused member. They can resume by themselves; no invitation is needed.",
    alreadyMember: "This person is already a member.",
    invitedTooOften: "You have invited this person {times, plural, one {# time} other {# times}} in the last 30 days. Please wait before inviting them again.",
    noRoomToInvite: "Your weekly hours have no room for another member: a member needs {need} a month, and {free} is free. Add weekly hours first.",
    inviteMessageTooLong: "The invitation was not sent. Please keep your message under {max} characters.",
    inviteMessageNotAllowed: "The invitation was not sent. Your message has words that {app} does not allow. Please take them out and invite again.",
    inviteMessageOff: "The invitation was not sent. Messages are switched off for the moment. Please invite again without a message.",
    endMessageTooLong: "The membership was not ended. Please keep your message under {max} characters.",
    endMessageNotAllowed: "The membership was not ended. Your message has words that {app} does not allow. Please take them out and try again.",
    endMessageOff: "The membership was not ended. Messages are switched off for the moment. Please end it again without a message.",
    invitationNotFound: "Invitation not found.",
    invitationAnswered: "This invitation was already accepted, or is no longer open.",
    movedOn: "This member's month has moved on since you looked. Nothing was changed. Please look again.",
    noThanksStands: "This member said \"No thanks\" to the smaller time, and that stands. Their membership is paused when this month ends; they can resume it later.",
    noRoomForNextMonth: "Your weekly hours have no room for this member's next month.",
    noRoomForFullTime: "Your weekly hours have no room for this member's full time. Add hours first, or pause them after this month.",
    nextMonthStarting: "Their next month is being started right now. Please try again in a minute.",
    lessAfterPayment: "Their payment did not go through. You can offer less time once it has.",
    lessOnlyStarted: "You can offer less time only to a member whose month has started.",
    lessNoNextMonth: "Their membership is set to pause when this month ends, so there is no next month to offer less time for.",
    lessAlreadyOffered: "You already offered this member less time.",
    lessNotNow: "Less time cannot be offered to this member at the moment.",
    lessAfterMore: "You offered this member more time. Cancel that offer first.",
    lessOnlyAboveOwn: "Less time can be offered only to a member who has more than your membership's time.",
    moreAfterPayment: "Their payment did not go through. You can offer more time once it has.",
    moreOnlyStarted: "You can offer more time only to a member whose month has started.",
    moreNoNextMonth: "Their membership is set to pause when this month ends, so there is no next month to offer more time for.",
    moreAfterLess: "You offered this member less time. Take that offer back first.",
    moreNotNow: "More time cannot be offered to this member at the moment.",
    moreAlreadyOffered: "You already offered this member more time. Cancel that offer first.",
    noRoomForThisMuch: "Your weekly hours have no room for this much time. Add hours first, or offer less.",
    lessAtLeast: "Offer at least 30 minutes, in steps of 30 minutes.",
    lessThanNow: "The time you offer must be less than the member has now.",
    lessNotBelowOwn: "Offer at least {least}: that is your membership's time.",
    shortestCallOffer: "Your shortest call is {minutes, plural, one {# minute} other {# minutes}}, so offer at least {minutes, plural, one {# minute} other {# minutes}}.",
    moreFromList: "Choose the time from the list: up to 100 hours, in steps of 30 minutes.",
    moreThanNow: "The time you offer must be more than the member has now.",
    monthTooDearMore: "A month can cost up to {most}. Choose less time.",
    priceTooLow: "The member price must be at least {price} per hour.",
    callsFree: "A host whose calls are free cannot offer a membership.",
    priceAboveRegular: "The member price cannot be more than your regular price.",
    timeFromList: "Choose the time included from the list: from 30 minutes to 100 hours, in steps of 30 minutes.",
    monthTooDear: "A month can cost up to {most}. Choose less time, or a lower member price.",
    shortestCall: "Your shortest call is {minutes, plural, one {# minute} other {# minutes}}, so a membership needs at least {minutes, plural, one {# minute} other {# minutes}} included.",
    noHostPage: "You do not have a host page yet.",
    nothingToSwitchOff: "There is no membership to switch off.",
    payoutsNotReady: "Your payout account must be ready before you can offer a membership.",
    pageNotApproved: "Your host page must be approved before you can offer a membership.",
    hoursTooFew: "Your weekly hours offer {offered} a month. That is less than the {member} one member would get. Add weekly hours, or choose less time.",
    changedMeanwhile: "Something about your membership or your members changed while this page was open. Nothing was saved. Please look at it again.",
    couldNotCheck: "Could not check the payment. Please try again.",
    });
  });

  it("the ones with a number or a length read as they always did", () => {
    expect(new MembershipError(NO.invitedTooOften, { times: INVITATIONS_PER_PERSON }).message).toBe("You have invited this person 3 times in the last 30 days. Please wait before inviting them again.");
    // The three with a length, as the library glued them until this piece: with `timeWords`, for a few lengths.
    for (const [first, second] of [[120, 90], [30, 0], [90, 15], [600, 585], [60, 60]]) {
      expect(new MembershipError(NO.noRoomToInvite, { ...lengthFor("need", first), ...lengthFor("free", second) }).message).toBe(
        `Your weekly hours have no room for another member: a member needs ${timeWords(first)} a month, and ${timeWords(second)} is free. Add weekly hours first.`,
      );
      expect(whyText(why(NO.hoursTooFew, { ...lengthFor("offered", second), ...lengthFor("member", first) }))).toBe(
        `Your weekly hours offer ${timeWords(second)} a month. That is less than the ${timeWords(first)} one member would get. Add weekly hours, or choose less time.`,
      );
    }
    expect(new MembershipError(NO.noRoomToInvite, { ...lengthFor("need", 120), ...lengthFor("free", 90) }).message).toBe("Your weekly hours have no room for another member: a member needs 2 hours a month, and 1 hour 30 minutes is free. Add weekly hours first.");
    expect(lengthFor("need", 120)).toEqual({ need: "2 hours", needMinutes: 120 });
  });

  it("the price and the time a host may offer: the same English from the rule, and the refusal that knows its sentence", () => {
    const ok = { pricePer15Cents: 750, includedMinutes: 120, regularPricePer15Cents: 1000 };
    const high = { pricePer15Cents: 250_000, includedMinutes: 40 * 60, regularPricePer15Cents: 250_000 };
    const asked: Array<[string | null, string | null, string]> = [
      [offerProblem({ ...ok, pricePer15Cents: 99 }), offerWhy({ ...ok, pricePer15Cents: 99 })?.sentence ?? null, "The member price must be at least $4.00 per hour."],
      [offerProblem({ ...ok, regularPricePer15Cents: 0 }), NO.callsFree, "A host whose calls are free cannot offer a membership."],
      [offerProblem({ ...ok, pricePer15Cents: 1001 }), NO.priceAboveRegular, "The member price cannot be more than your regular price."],
      [offerProblem({ ...ok, includedMinutes: 45 }), NO.timeFromList, "Choose the time included from the list: from 30 minutes to 100 hours, in steps of 30 minutes."],
      [offerProblem({ ...high, includedMinutes: 40 * 60 + 30 }), offerWhy({ ...high, includedMinutes: 40 * 60 + 30 })?.sentence ?? null, "A month can cost up to $400,000.00. Choose less time, or a lower member price."],
      [offerProblem({ ...ok, includedMinutes: 30, shortestCallMinutes: 60 }), offerWhy({ ...ok, includedMinutes: 30, shortestCallMinutes: 60 })?.sentence ?? null, "Your shortest call is 60 minutes, so a membership needs at least 60 minutes included."],
      [lessTimeProblem({ offeredMinutes: 0, minutesNow: 120 }), NO.lessAtLeast, "Offer at least 30 minutes, in steps of 30 minutes."],
      [lessTimeProblem({ offeredMinutes: 120, minutesNow: 120 }), NO.lessThanNow, "The time you offer must be less than the member has now."],
      [lessTimeProblem({ offeredMinutes: 90, minutesNow: 240, lowestMinutes: 150 }), lessTimeWhy({ offeredMinutes: 90, minutesNow: 240, lowestMinutes: 150 })?.sentence ?? null, "Offer at least 2 hours 30 minutes: that is your membership's time."],
      [lessTimeProblem({ offeredMinutes: 30, minutesNow: 90, shortestCallMinutes: 60 }), lessTimeWhy({ offeredMinutes: 30, minutesNow: 90, shortestCallMinutes: 60 })?.sentence ?? null, "Your shortest call is 60 minutes, so offer at least 60 minutes."],
      [moreTimeProblem({ offeredMinutes: 6030, minutesNow: 120, pricePer15Cents: 750 }), NO.moreFromList, "Choose the time from the list: up to 100 hours, in steps of 30 minutes."],
      [moreTimeProblem({ offeredMinutes: 120, minutesNow: 120, pricePer15Cents: 750 }), NO.moreThanNow, "The time you offer must be more than the member has now."],
      [moreTimeProblem({ offeredMinutes: 6000, minutesNow: 120, pricePer15Cents: 250_000 }), moreTimeWhy({ offeredMinutes: 6000, minutesNow: 120, pricePer15Cents: 250_000 })?.sentence ?? null, "A month can cost up to $400,000.00. Choose less time."],
      [moreTimeProblem({ offeredMinutes: 60, minutesNow: 30, pricePer15Cents: 750, shortestCallMinutes: 90 }), moreTimeWhy({ offeredMinutes: 60, minutesNow: 30, pricePer15Cents: 750, shortestCallMinutes: 90 })?.sentence ?? null, "Your shortest call is 90 minutes, so offer at least 90 minutes."],
    ];
    const all = new Set(sentencesOf(NO).map((one) => one.english));
    for (const [english, sentence, expected] of asked) {
      expect(english).toBe(expected);
      // Each is an entry of the area, so whoever catches its refusal can say it in the reader's language.
      expect(sentence !== null && all.has(sentence), expected).toBe(true);
    }
    expect([offerWhy(ok), lessTimeWhy({ offeredMinutes: 60, minutesNow: 120 }), moreTimeWhy({ offeredMinutes: 150, minutesNow: 120, pricePer15Cents: 750 })]).toEqual([null, null, null]);

    const thrown = refusalOf(offerWhy({ ...ok, includedMinutes: 30, shortestCallMinutes: 60 })!);
    expect(thrown).toBeInstanceOf(MembershipError);
    expect(isRefusal(thrown, NO.shortestCall)).toBe(true);
    expect(thrown.values).toEqual({ minutes: 60 });
    expect(thrown.message).toBe("Your shortest call is 60 minutes, so a membership needs at least 60 minutes included.");
    // One without a blank is thrown as it stands.
    expect(refusalOf(why(NO.callsFree)).message).toBe(NO.callsFree);
    expect(isRefusal(refusalOf(why(NO.callsFree)), NO.callsFree)).toBe(true);
  });

  it("a customer with a bank dispute is told the sentence that stands among booking's refusals, not a copy", () => {
    for (const [text, sentence] of [[STOPPED_WHILE_OPEN, BOOKING_REFUSALS.stoppedWhileOpen], [STOPPED_AFTER_LOSS, BOOKING_REFUSALS.stoppedAfterLoss], [STOPPED_IN_APP, BOOKING_REFUSALS.stoppedInApp]]) {
      const refused = stoppedRefusal(text);
      expect(refused).toBeInstanceOf(MembershipError);
      expect(refused.message).toBe(text);
      expect(isRefusal(refused, sentence)).toBe(true);
    }
    // A text it does not know is thrown as it came.
    expect(stoppedRefusal("Something else.").sentence).toBe("Something else.");
  });
});

describe("a sentence stands once, and nothing a person reads is thrown as a plain text any more", () => {
  it("no sentence of the two membership areas for refusals stands in another area for refusals", () => {
    const mine = ["membership-refusals", "fourteen-days-refusals"] as const;
    expect(refusalAreas()).toEqual(expect.arrayContaining([...mine]));
    const theirs = new Set(refusalAreas().filter((area) => !(mine as readonly string[]).includes(area)).flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)));
    for (const one of [...sentencesOf(NO), ...sentencesOf(FOURTEEN_DAYS_REFUSALS)]) expect(theirs.has(one.english), one.english).toBe(false);
    // And none stands twice among the two.
    const both = [...sentencesOf(NO), ...sentencesOf(FOURTEEN_DAYS_REFUSALS)].map((one) => one.english);
    expect(new Set(both).size).toBe(both.length);
    // The two it borrows are entries of their own areas.
    expect(sentencesOf(AREAS["id-check-refusals"]).map((one) => one.english)).toContain(ID_CHECK_REFUSALS.beforeMembership);
    expect(sentencesOf(AREAS["booking-refusals"]).map((one) => one.english)).toContain(BOOKING_REFUSALS.stoppedWhileOpen);
  });

  it("the steps a person takes throw no text written in the step itself", () => {
    // What only the founder or the helper reads (a `MoneyError` of a month or a card) is not a `MembershipError`.
    for (const file of ["join.ts", "ending.ts", "offers.ts", "rules.ts"]) {
      const source = readFileSync(`src/lib/membership/${file}`, "utf8");
      expect(source.match(/new Membership(Error|NotFound)(<[^>]*>)?\(\s*["`]/g), file).toBeNull();
    }
  });
});

describe("said in the reader's language by whoever catches it", () => {
  it("a made-up German, with its entries in another order, is found for the refusal", () => {
    expect(refusalSaid(new MembershipError(NO.notFound), "de", ["membership-refusals"])).toBe("Mitgliedschaft nicht gefunden.");
    expect(refusalSaid(new MembershipError(NO.invitedTooOften, { times: 3 }), "de", ["membership-refusals"])).toBe("In den letzten 30 Tagen hast du diese Person 3 Mal eingeladen. Bitte warte, bevor du sie wieder einlädst.");
    // A sentence that still waits for its translation is said in English, whole.
    expect(refusalSaid(new MembershipError(NO.alreadyMember), "de", ["membership-refusals"])).toBe("This person is already a member.");
    // An English reader gets the message as it is.
    expect(refusalSaid(new MembershipError(NO.invitedTooOften, { times: 3 }), "en", ["membership-refusals"])).toBe("You have invited this person 3 times in the last 30 days. Please wait before inviting them again.");
  });

  it("a length in a refusal is written again in the reader's language before it is said", () => {
    const thrown = refusalOf(why(NO.hoursTooFew, { ...lengthFor("offered", 60), ...lengthFor("member", 150) }));
    expect(thrown.message).toBe("Your weekly hours offer 1 hour a month. That is less than the 2 hours 30 minutes one member would get. Add weekly hours, or choose less time.");
    const german = membershipRefusedFor(thrown, "de");
    expect(german.sentence).toBe(NO.hoursTooFew);
    expect(refusalSaid(german, "de", ["membership-refusals"])).toBe("Ein Mitglied bekäme 2 Stunden 30 Minuten. Deine Wochenstunden bieten nur 1 Stunde im Monat. Füge Stunden hinzu oder wähle weniger Zeit.");
    expect(refusalSaid(membershipRefusedFor(refusalOf(lessTimeWhy({ offeredMinutes: 90, minutesNow: 240, lowestMinutes: 120 })!), "de"), "de", ["membership-refusals"])).toBe("Das ist die Zeit deiner Mitgliedschaft: biete mindestens 2 Stunden an.");
    // Handed its own areas, as a test or a page that already holds them does.
    expect(membershipRefusedFor(thrown, "de", { refusals: words("de", "membership-refusals"), lengths: words("de", "lengths") }).values).toMatchObject({ offered: "1 Stunde", member: "2 Stunden 30 Minuten", offeredMinutes: 60, memberMinutes: 150 });

    // While the sentence still waits for its translation, its lengths stay English too: never half one language.
    const waiting = new MembershipError(NO.noRoomToInvite, { ...lengthFor("need", 120), ...lengthFor("free", 90) });
    expect(membershipRefusedFor(waiting, "de")).toBe(waiting);
    expect(refusalSaid(membershipRefusedFor(waiting, "de"), "de", ["membership-refusals"])).toBe("Your weekly hours have no room for another member: a member needs 2 hours a month, and 1 hour 30 minutes is free. Add weekly hours first.");
    // An English reader, a refusal without a length, and a refusal of another kind are handed back as they came.
    expect(membershipRefusedFor(thrown, "en")).toBe(thrown);
    const plain = new MembershipError(NO.notFound);
    expect(membershipRefusedFor(plain, "de")).toBe(plain);
    const other = new Refusal("Something with {need}.", { need: "2 hours", needMinutes: 120 });
    expect(membershipRefusedFor(other, "de")).toBe(other);
  });
});
