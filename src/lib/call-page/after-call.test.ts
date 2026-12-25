import { describe, expect, it, vi } from "vitest";

// The form the code had before (`RESULTS_WORDS`) lives beside the receipt, whose money formatter stands with code
// that reads the database; nothing here reads anything.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { AFTER_CALL_WORDS } from "@/lib/home/after-call-words";
import { APP_NAME } from "@/lib/home/app-name";
import { END_NOW_TERMS_WORDS } from "@/lib/home/end-now-terms-words";
import { ENDED_WORDS } from "@/lib/home/ended-words";
import { isRefusal, Refusal } from "@/lib/home/refusal";
import { sentencesOf, translated } from "@/lib/home/translated";
import { AREAS } from "@/words/areas";
import { refusalAreas, refusalSaid } from "@/words/said";
import {
  bookedParts,
  byHandSaid,
  cancelledParts,
  emailWhenOnlineSaid,
  emailWhenOnlineSmallSaid,
  endedNowByOf,
  endedNowParts,
  endedOldParts,
  ENGLISH_AFTER_CALL,
  followingSaid,
  nextBookedCut,
  nextBookedParts,
  nextSentSaid,
  nextTitleSaid,
  ratedSaid,
  rateHintSaid,
  rateNotYetSaid,
  rateSureSaid,
  rateTitleSaid,
  recordForTwoSaid,
  recordSaid,
  starsSaid,
  type AfterCallSaid,
} from "./after-call";
import { AFTER_CALL_WEB_WORDS } from "./after-call-web-words";
import { END_WORDS, endedBySaid, endMoneySaid, endRateSaid, ENGLISH_END, sureSaid, whyWholeSaid, type EndCost, type EndMoney, type EndSaid } from "./end-words";
import { ENDED_REFUSALS } from "./ended-refusals";
import { RESULTS_WORDS } from "./results-words";

/** The words in English, as every function here is handed them. */
const E = ENGLISH_AFTER_CALL;
const at = new Date("2026-11-20T17:12:00.000Z");
const names = { host: "Maya", customer: "Sam" };

describe("the areas of piece 2n (plans/171)", () => {
  it("are the words objects themselves, and hold sentences only", () => {
    expect(AREAS.ended).toBe(ENDED_WORDS);
    expect(AREAS["end-now-terms"]).toBe(END_NOW_TERMS_WORDS);
    expect(AREAS["after-call"]).toBe(AFTER_CALL_WORDS);
    expect(AREAS["after-call-web"]).toBe(AFTER_CALL_WEB_WORDS);
    expect(AREAS["ended-refusals"]).toBe(ENDED_REFUSALS);
    // Every entry is a sentence, or a group of sentences: nothing the code reads, and no function.
    const count = (words: unknown): number => (typeof words === "string" ? 1 : Object.values(words as object).reduce((sum: number, one) => sum + count(one), 0));
    for (const words of [ENDED_WORDS, END_NOW_TERMS_WORDS, AFTER_CALL_WORDS, AFTER_CALL_WEB_WORDS, ENDED_REFUSALS]) expect(sentencesOf(words)).toHaveLength(count(words));
  });

  it("the link that opens the thank-you box is only in the website's area: the phone apps are never sent it", () => {
    expect(AFTER_CALL_WEB_WORDS).toEqual({ tipLink: "Send a thank-you" });
    expect(JSON.stringify([ENDED_WORDS, AFTER_CALL_WORDS, END_NOW_TERMS_WORDS, ENDED_REFUSALS])).not.toMatch(/thank-you|tip|contribution|project/i);
  });
});

describe('the question before "End call now" (the area "end-now-terms")', () => {
  it("is one whole question for each cost, word for word", () => {
    const base = "End this call for both of you? Nobody will be able to come back in.";
    const said: Record<EndCost, string> = {
      free: base,
      whole_booking: `${base} Your whole booked time is still charged, except time the host was not in the call.`,
      before_start: `${base} The call has not started yet. Ended before its start, it is charged as cancelling it would be; once it has started, your whole booked time is charged.`,
      host_minutes: `${base} You are paid for your time up to now.`,
      together: `${base} The time you were both in the call is charged.`,
      customer_minutes: `${base} You pay for the time the host was in the call up to now.`,
    };
    for (const cost of Object.keys(said) as EndCost[]) {
      expect(sureSaid(END_NOW_TERMS_WORDS, cost)).toBe(said[cost]);
      // The form the code had before says the same.
      expect(END_WORDS.sure(cost)).toBe(said[cost]);
    }
    expect(Object.keys(END_NOW_TERMS_WORDS)).toHaveLength(6);
  });

  it("is asked in the reader's language", () => {
    const german = translated(END_NOW_TERMS_WORDS, { hostMinutes: [END_NOW_TERMS_WORDS.hostMinutes, "Für beide beenden? Deine Zeit bis jetzt wird bezahlt."] });
    expect(sureSaid(german, "host_minutes")).toBe("Für beide beenden? Deine Zeit bis jetzt wird bezahlt.");
    // What is not translated yet is asked in English.
    expect(sureSaid(german, "together")).toBe(END_NOW_TERMS_WORDS.together);
  });
});

describe('the screen after "End call now" (the area "ended")', () => {
  it("says who ended the call, word for word", () => {
    expect(endedBySaid(ENGLISH_END, null, true)).toBe("You ended this call for both of you.");
    expect(endedBySaid(ENGLISH_END, null, false)).toBe("You ended this call. It is being closed for both of you.");
    expect(endedBySaid(ENGLISH_END, "Maya", true)).toBe("Maya ended this call for both of you.");
    expect(endedBySaid(ENGLISH_END, "Maya", false)).toBe("Maya ended this call. It is being closed for both of you.");
    expect([ENDED_WORDS.button, ENDED_WORDS.yes, ENDED_WORDS.no, ENDED_WORDS.title, ENDED_WORDS.alreadyOver, ENDED_WORDS.what, ENDED_WORDS.neither, ENDED_WORDS.toResults]).toEqual([
      "End call now",
      "Yes, end the call",
      "No",
      "The call has ended",
      "This call was already over.",
      "Is there anything else you want to do?",
      "Neither",
      "See the call's page",
    ]);
    expect(ENDED_WORDS.notHere).toBe("There is no ended call here, or it is not yours.");
    expect(ENDED_WORDS.decidedByPerson).toBe("The charge for this call is decided by a person at {app}.");
  });

  it("says when the stars can be given", () => {
    expect(endRateSaid(ENGLISH_END, "Maya", true)).toBe("You can also rate Maya on the call's page. Maya never sees what you gave.");
    expect(endRateSaid(ENGLISH_END, "Maya", false)).toBe(
      "You can also rate Maya on the call's page, if the two of you were in the call together for at least 2 minutes of its booked time. That is known for certain a few minutes after its booked end. Maya never sees what you gave.",
    );
  });

  it("says the same about the money as the form the code had before, to the customer and to the host", () => {
    const every: EndMoney[] = ["free", "together", "minutes", "whole", "free_early", "whole_early", "lowered", "not_lowered", "not_lowered_early"];
    for (const viewer of ["customer", "host"] as const) for (const money of every) expect(endMoneySaid(ENGLISH_END, viewer, money, names)).toBe(END_WORDS.money(viewer, money, names));
    expect(endMoneySaid(ENGLISH_END, "customer", "free", names)).toBeNull();
    expect(endMoneySaid(ENGLISH_END, "customer", "minutes", names)).toBe("You pay only for the time Maya was in the call up to that moment.");
    expect(endMoneySaid(ENGLISH_END, "customer", "whole", names)).toBe(
      "Because you ended it, your whole booked time is charged: the time Maya was in the call, and the rest of the booking. Time you waited for Maya is not charged, and if Maya was not in the call when you ended it, neither is the rest.",
    );
    expect(endMoneySaid(ENGLISH_END, "host", "whole", names)).toBe("Because Sam ended it, the whole booked time is charged: your time in the call and, if you were in the call at that moment, the rest of the booking.");
    expect(endMoneySaid(ENGLISH_END, "host", "minutes", names)).toBe("Only your time in the call up to that moment is charged.");
    // A host is never told that she was reported: her sentences are those of a call nobody reported.
    expect(endMoneySaid(ENGLISH_END, "host", "lowered", names)).toBe("It is charged for your time in the call up to that moment.");
    expect(endMoneySaid(ENGLISH_END, "host", "not_lowered", names)).toBe(endMoneySaid(ENGLISH_END, "host", "whole", names));
    expect(endMoneySaid(ENGLISH_END, "host", "not_lowered_early", names)).toBe(endMoneySaid(ENGLISH_END, "host", "whole_early", names));
    // The founder's own view stays English, written in the code.
    expect(END_WORDS.money("admin", "minutes", names)).toBe("Only the host's time in the call up to that moment is charged.");
  });

  it("why a charge includes the rest of the booking, on the receipt", () => {
    expect(whyWholeSaid(ENDED_WORDS, "customer")).toBe("You ended the call: the time the host was in the call, and the rest of the booked time");
    expect(whyWholeSaid(ENDED_WORDS, "host")).toBe("The customer ended the call: the time the host was in the call, and the rest of the booked time");
    expect(END_WORDS.whyWhole("admin")).toBe(whyWholeSaid(ENDED_WORDS, "host"));
  });

  it("a translation puts the name where its language puts it", () => {
    const german: EndSaid = {
      ...ENGLISH_END,
      language: "de",
      ended: translated(ENDED_WORDS, {
        byOther: [ENDED_WORDS.byOther, "Für euch beide beendet von {name}."],
        rate: [ENDED_WORDS.rate, "Was du gibst, sieht {name} nie. Bewerten kannst du {name} auf der Seite des Gesprächs."],
        "customer.minutes": [ENDED_WORDS.customer.minutes, "Nur die Zeit, in der {host} dabei war, wird berechnet."],
        "host.freeEarly": [ENDED_WORDS.host.freeEarly, "Nichts wird berechnet: vor dem Beginn beendet von {customer}."],
      }),
    };
    expect(endedBySaid(german, "Maya", true)).toBe("Für euch beide beendet von Maya.");
    expect(endRateSaid(german, "Maya", true)).toBe("Was du gibst, sieht Maya nie. Bewerten kannst du Maya auf der Seite des Gesprächs.");
    expect(endMoneySaid(german, "customer", "minutes", names)).toBe("Nur die Zeit, in der Maya dabei war, wird berechnet.");
    expect(endMoneySaid(german, "host", "free_early", names)).toBe("Nichts wird berechnet: vor dem Beginn beendet von Sam.");
    // What is not translated yet stays English.
    expect(endedBySaid(german, null, true)).toBe("You ended this call for both of you.");
  });
});

describe('the page after a call (the area "after-call")', () => {
  it("the stars, word for word", () => {
    expect(rateTitleSaid(E, "Sam")).toBe("How was your call with Sam?");
    expect(ratedSaid(E, "Maya", 1)).toBe("You gave Maya 1 star.");
    expect(ratedSaid(E, "Maya", 5)).toBe("You gave Maya 5 stars.");
    expect([1, 2, 5].map((stars) => starsSaid(E, stars))).toEqual(["1 star", "2 stars", "5 stars"]);
    expect(rateHintSaid(E, "Maya")).toBe("Maya never sees what you gave, and you never see what they gave. You have 7 days from the call.");
    expect(rateSureSaid(E, "Maya", 4)).toBe("Give Maya 4 stars?");
    expect(rateSureSaid(E, "Maya", 1)).toBe("Give Maya 1 star?");
    expect(rateNotYetSaid(E, "running")).toBe("You can rate this call as soon as it is over.");
    expect(rateNotYetSaid(E, "record")).toBe("This call can be rated if the two of you were in it together for at least 2 minutes. That is known for certain a few minutes after its booked end.");
    expect([AFTER_CALL_WORDS.rateSend, AFTER_CALL_WORDS.rateNo, AFTER_CALL_WORDS.rateTooLate]).toEqual(["Send rating", "Not yet", "The time to rate this call is over."]);
    expect(AFTER_CALL_WORDS.rateNever).toBe("This call cannot be rated: the two of you were not in it together for long enough, or its record is not clear.");
    expect(AFTER_CALL_WORDS.rateSaved).toBe("Thank you. Your rating was saved. The other person never sees what you gave.");
    expect(AFTER_CALL_WORDS.rateNotSaved).toBe("Something went wrong. Your rating was not saved. Please try again.");
  });

  it('the follow box and "Next call with …", word for word', () => {
    expect(followingSaid(E, "Maya")).toBe("You follow Maya.");
    expect(emailWhenOnlineSaid(E, "Maya")).toBe("Email me when Maya is available now");
    expect(emailWhenOnlineSmallSaid(E)).toBe("No more than one every 20 hours. You can choose hours later.");
    expect([E.follow.follow, E.follow.following, E.follow.unfollow]).toEqual(["Follow", "Following", "Unfollow"]);
    expect(nextTitleSaid(E, "Maya Chen")).toBe("Next call with Maya Chen");
    expect(nextSentSaid(E, "Maya Chen")).toBe("Your request was sent to Maya Chen.");
    expect([AFTER_CALL_WORDS.nextTab, AFTER_CALL_WORDS.nextSkip, AFTER_CALL_WORDS.title, AFTER_CALL_WORDS.more, AFTER_CALL_WORDS.payOwed]).toEqual(["Next call", "Skip", "Call summary", "More", "Pay what I owe for this call"]);
    // The call he already has with her: the moment ends the sentence in English.
    expect(nextBookedParts(E, "Maya", at)).toEqual(["My next call with Maya is on ", { time: at.toISOString() }]);
    expect(nextBookedCut(E, "Maya")).toEqual({ before: "My next call with Maya is on", after: "" });
  });

  it('a call ended with "End call now": who ended it, when, and then the rule its charge follows', () => {
    const money = "Only your time in the call up to that moment is charged.";
    expect(endedNowParts(E, "you", at, money)).toEqual(["You ended this call on ", { time: at.toISOString() }, `, with "End call now". ${money}`]);
    expect(endedNowParts(E, { name: "Maya" }, at, null)).toEqual(["Maya ended this call on ", { time: at.toISOString() }, ', with "End call now".']);
    expect(endedNowParts(E, "host", at, null)[0]).toBe("The host ended this call on ");
    expect(endedNowParts(E, "customer", at, null)[0]).toBe("The customer ended this call on ");
    // The form the code had before, which is handed the words "You", a name, "The host" or "The customer".
    expect(RESULTS_WORDS.endedNow("You", at, money)).toEqual(endedNowParts(E, "you", at, money));
    expect(RESULTS_WORDS.endedNow("The host", at, null)).toEqual(endedNowParts(E, "host", at, null));
    expect(endedOldParts(E, at)).toEqual(['This call was ended with "End call and report" on ', { time: at.toISOString() }, ". Time after that is not counted, and the charge is decided by a person."]);
  });

  it("who pressed is read from the call: the reader, the other person by name, or the role when no name is known", () => {
    const nameOf = new Map([["h", "Maya"]]);
    expect(endedNowByOf({ safetyEndedBy: "c", endedNowBy: "customer" }, "c", nameOf)).toBe("you");
    expect(endedNowByOf({ safetyEndedBy: "h", endedNowBy: "host" }, "c", nameOf)).toEqual({ name: "Maya" });
    expect(endedNowByOf({ safetyEndedBy: "x", endedNowBy: "host" }, "c", nameOf)).toBe("host");
    expect(endedNowByOf({ safetyEndedBy: null, endedNowBy: "customer" }, "h", nameOf)).toBe("customer");
  });

  it("a cancelled call: the sentence is looked up from what is written on the call", () => {
    expect(cancelledParts(E, { cancelledAt: at, cancelledBy: "admin", cancelledLate: false })).toEqual([`This call was cancelled by ${APP_NAME} on `, { time: at.toISOString() }, "."]);
    expect(cancelledParts(E, { cancelledAt: at, cancelledBy: "customer", cancelledLate: true })).toEqual(["This call was cancelled by the customer on ", { time: at.toISOString() }, ", after the free cancelling period."]);
    expect(cancelledParts(E, { cancelledAt: at, cancelledBy: "host", cancelledLate: false })).toEqual(["This call was cancelled by the host on ", { time: at.toISOString() }, "."]);
    expect(cancelledParts(E, { cancelledAt: at, cancelledBy: "host", cancelledLate: true })?.at(-1)).toBe(", after the free cancelling period.");
    expect(cancelledParts(E, { cancelledAt: at, cancelledBy: "admin", cancelledLate: true })?.[0]).toBe(`This call was cancelled by ${APP_NAME} on `);
    // A call that names nobody these sentences know: the page says it as it always did.
    expect(cancelledParts(E, { cancelledAt: at, cancelledBy: null, cancelledLate: false })).toBeNull();
    expect(RESULTS_WORDS.cancelled({ cancelledAt: at, cancelledBy: null, cancelledLate: false })).toEqual(["This call was cancelled by the null on ", { time: at.toISOString() }, "."]);
  });

  it("the booked times, and time that was added", () => {
    const call = { startsAt: new Date("2026-11-20T17:00:00.000Z"), endsAt: new Date("2026-11-20T17:30:00.000Z") };
    expect(bookedParts(E, call, 0)).toEqual(["Booked ", { time: "2026-11-20T17:00:00.000Z" }, " to ", { time: "2026-11-20T17:30:00.000Z" }, " (30 minutes)."]);
    expect(bookedParts(E, call, 10)).toEqual(["Booked ", { time: "2026-11-20T17:00:00.000Z" }, " to ", { time: "2026-11-20T17:30:00.000Z" }, " (30 minutes).", " That includes 10 minutes added during the call."]);
    expect(bookedParts(E, { ...call, endsAt: new Date("2026-11-20T17:01:00.000Z") }, 0).at(-1)).toBe(" (1 minute).");
    // A call now that is paid for afterwards ends on any second, and was never booked for a length.
    const now = { startsAt: new Date("2026-12-06T10:00:00.000Z"), endsAt: new Date("2026-12-06T10:21:13.000Z"), payAfter: true };
    expect(bookedParts(E, now, 60)).toEqual(["A call now, from ", { time: "2026-12-06T10:00:00.000Z" }, " to ", { time: "2026-12-06T10:21:13.000Z" }, " (21:13)."]);
    expect(bookedParts(E, now, 0, new Date("2026-12-06T10:05:00.000Z"))).toEqual(["A call now, started ", { time: "2026-12-06T10:00:00.000Z" }, ". No fixed length."]);
  });

  it("where the call's record stands", () => {
    expect(recordSaid(E, { status: "complete", stillConnected: false })).toEqual({ label: "Complete", note: "The call is over and the record is consistent." });
    expect(recordSaid(E, { status: "needs_review", stillConnected: false })).toEqual({ label: "Needs review", note: "The record is incomplete or contradicts itself, so no totals are shown." });
    expect(recordSaid(E, { status: "in_progress", stillConnected: true })).toEqual({ label: "Not final yet", note: "Someone is still connected. Totals appear once they disconnect. Refresh this page to update." });
    expect(recordSaid(E, { status: "in_progress", stillConnected: true }, true).note).toBe("Someone is still connected. Totals appear once they disconnect. Pull this page down to update.");
    expect(recordSaid(E, { status: "in_progress", stillConnected: false }).note).toBe("The call is still running or has only just ended. Refresh this page to update.");
    expect(recordSaid(E, { status: "in_progress", stillConnected: false }, true).note).toBe("The call is still running or has only just ended. Pull this page down to update.");
    expect(recordForTwoSaid(E, { status: "complete", stillConnected: false, totals: { togetherSeconds: 600 } }, false)).toEqual({ label: null, note: null, together: "10:00" });
    expect(byHandSaid(E)).toBe(`A person at ${APP_NAME} looks at records like this one by hand.`);
    expect([AFTER_CALL_WORDS.timeTogether, AFTER_CALL_WORDS.free]).toEqual(["Time together", "This was a free call. Nothing is charged."]);
  });

  it("a translation moves the name, the stars and the moment to where its language puts them", () => {
    const german: AfterCallSaid = {
      ...E,
      language: "de",
      // How two sentences follow one another in one line, as this language writes it.
      row: "{before} – {next}",
      call: translated({ stars: E.call.stars, rowDetails: E.call.rowDetails }, { stars: [E.call.stars, "{stars, plural, one {# Stern} other {# Sterne}}"] }),
      after: translated(AFTER_CALL_WORDS, {
        rated: [AFTER_CALL_WORDS.rated, "{stars, plural, one {# Stern} other {# Sterne}} für {name}."],
        rateHint: [AFTER_CALL_WORDS.rateHint, "{days, plural, one {# Tag} other {# Tage}} Zeit. {name} sieht es nie."],
        nextBooked: [AFTER_CALL_WORDS.nextBooked, "Am <when></when> spreche ich wieder mit {name}"],
        endedByOther: [AFTER_CALL_WORDS.endedByOther, 'Am <at></at> hat {name} mit „Jetzt beenden“ aufgelegt.'],
        cancelledByAppLate: [AFTER_CALL_WORDS.cancelledByAppLate, "Nach der kostenlosen Frist, am <at></at>, von {app} abgesagt."],
        booked: [AFTER_CALL_WORDS.booked, "{length}: von <start></start> bis <end></end> gebucht."],
        bookedAdded: [AFTER_CALL_WORDS.bookedAdded, "Davon {added, plural, one {# Minute} other {# Minuten}} verlängert."],
        emailWhenOnlineSmall: [AFTER_CALL_WORDS.emailWhenOnlineSmall, "Höchstens alle {hours, plural, one {# Stunde} other {# Stunden}}."],
      }),
    };
    expect(ratedSaid(german, "Maya", 1)).toBe("1 Stern für Maya.");
    expect(ratedSaid(german, "Maya", 4)).toBe("4 Sterne für Maya.");
    expect(starsSaid(german, 3)).toBe("3 Sterne");
    expect(rateHintSaid(german, "Maya")).toBe("7 Tage Zeit. Maya sieht es nie.");
    expect(emailWhenOnlineSmallSaid(german)).toBe("Höchstens alle 20 Stunden.");
    // The moment stands in the middle: the page writes it there, and the phone apps are sent both halves.
    expect(nextBookedParts(german, "Maya", at)).toEqual(["Am ", { time: at.toISOString() }, " spreche ich wieder mit Maya"]);
    expect(nextBookedCut(german, "Maya")).toEqual({ before: "Am", after: "spreche ich wieder mit Maya" });
    expect(endedNowParts(german, { name: "Maya" }, at, "Nur deine Zeit wird berechnet.")).toEqual(["Am ", { time: at.toISOString() }, " hat Maya mit „Jetzt beenden“ aufgelegt. – Nur deine Zeit wird berechnet."]);
    expect(cancelledParts(german, { cancelledAt: at, cancelledBy: "admin", cancelledLate: true })).toEqual(["Nach der kostenlosen Frist, am ", { time: at.toISOString() }, `, von ${APP_NAME} abgesagt.`]);
    const call = { startsAt: new Date("2026-11-20T17:00:00.000Z"), endsAt: new Date("2026-11-20T17:30:00.000Z") };
    expect(bookedParts(german, call, 1)).toEqual(["30 minutes: von ", { time: "2026-11-20T17:00:00.000Z" }, " bis ", { time: "2026-11-20T17:30:00.000Z" }, " gebucht.", " – Davon 1 Minute verlängert."]);
    // What is not translated yet stays English.
    expect(rateTitleSaid(german, "Sam")).toBe("How was your call with Sam?");
  });
});

describe('what the server refuses with (the area "ended-refusals")', () => {
  it("word for word", () => {
    expect(ENDED_REFUSALS).toEqual({
      notStarted: "This call has not started yet.",
      chooseStars: "Choose 1 to 5 stars.",
      callNotFound: "Call not found.",
      rateNotYet: "This call can be rated as soon as it is over.",
      rateTooLate: "The {days, plural, one {# day} other {# days}} to rate this call are over.",
      rateNever: "This call cannot be rated.",
      rateAlready: "You have already rated this call. A rating can no longer be changed.",
    });
  });

  it("a refusal knows which sentence it is, and its message is that sentence in English", () => {
    const late = new Refusal(ENDED_REFUSALS.rateTooLate, { days: 7 });
    expect(late.message).toBe("The 7 days to rate this call are over.");
    expect(isRefusal(late, ENDED_REFUSALS.rateTooLate)).toBe(true);
    expect(isRefusal(late, ENDED_REFUSALS.callNotFound)).toBe(false);
    expect(isRefusal(new Refusal(ENDED_REFUSALS.callNotFound), ENDED_REFUSALS.callNotFound)).toBe(true);
    // It is looked for where refusals are looked for, and said in English to an English reader.
    expect(refusalAreas()).toContain("ended-refusals");
    expect(refusalSaid(late, "en")).toBe("The 7 days to rate this call are over.");
    // With no translation written yet, a German reader gets the English sentence, filled in.
    expect(refusalSaid(late, "de", ["ended-refusals"])).toBe("The 7 days to rate this call are over.");
  });
});
