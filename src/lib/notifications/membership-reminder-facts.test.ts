import { describe, expect, it } from "vitest";
import { OLD_WORDS, oldSentencesOf, PAUSE_REASONS, readReminderFacts, reminderFactsOf, reminderProblem, type ReminderFacts, type ReminderNow } from "./membership-reminder-facts";

const line = (facts: ReminderFacts) => JSON.stringify(facts);

/** The three kinds as they stand at the moment of writing. */
const RENEWAL: ReminderFacts = { kind: "renewal", totalCents: 6000, minutes: 120, goesBack: false };
const OFFER: ReminderFacts = { kind: "offer", offeredMinutes: 30, offeredTotalCents: 3000, offerId: "of_1", goesBack: false };
const PAUSE: ReminderFacts = { kind: "pause", reason: "member_cancelled", goesBack: false };

/** An English reminder as the code wrote it before the facts were kept: only what the old way reads of it. */
const oldEnglish = (facts: ReminderFacts) => ({
  subject: `Your membership with Maya Lopez${OLD_WORDS.subjectEnd[facts.kind]}`,
  body: `Hi Sam,\n\nYour month with Maya Lopez ends on Saturday, December 12 at 7:30 AM PST. As this is written you have 45 minutes left. ${facts.goesBack ? OLD_WORDS.unusedGoesBack : OLD_WORDS.unusedExpires}\n\n${oldSentencesOf(facts).join(" … ")}\n`,
  facts: null,
});

/** The same reminder written for a German member: made-up sentences, with not one English word of the old way in them. */
const german = (facts: ReminderFacts) => ({
  subject: "Deine Mitgliedschaft bei Maya Lopez: bald ist dein Monat zu Ende",
  body: "Hallo Sam,\n\ndein Monat bei Maya Lopez endet am Samstag, 12. Dezember um 07:30 GMT-8. Was dann kommt, steht auf der Seite deiner Mitgliedschaft.\n",
  facts: line(facts),
});

/** Both ways of asking: by the facts kept beside the email (in any language), and the old way, by English words. */
const WAYS = [
  ["by its facts, written in German", german],
  ["by its facts, written in English", (facts: ReminderFacts) => ({ ...oldEnglish(facts), facts: line(facts) })],
  ["the old way: no facts, by its English words", oldEnglish],
] as const;

describe("the facts of a reminder, worked out the same way when it is written and when it is sent", () => {
  const month = { pricePer15Cents: 1500, includedMinutes: 60, hostCallsPausedAt: null };
  const membership = { ownPricePer15Cents: null, ownMinutes: null, offeredMinutes: null, offerId: null };

  it("a renewal: the month's total in cents and its minutes, at the member's own price and time where they have one", () => {
    expect(reminderFactsOf({ kind: "renewal" }, membership, month)).toEqual({ kind: "renewal", totalCents: 6000, minutes: 60, goesBack: false });
    expect(reminderFactsOf({ kind: "renewal" }, { ...membership, ownPricePer15Cents: 1000, ownMinutes: 90 }, month)).toEqual({ kind: "renewal", totalCents: 6000, minutes: 90, goesBack: false });
  });

  it("an offer: the offered minutes, what they cost, and the offer's own id", () => {
    expect(reminderFactsOf({ kind: "offer" }, { ...membership, offeredMinutes: 30, offerId: "of_1" }, month)).toEqual({ kind: "offer", offeredMinutes: 30, offeredTotalCents: 3000, offerId: "of_1", goesBack: false });
    expect(reminderFactsOf({ kind: "offer" }, { ownPricePer15Cents: 2000, ownMinutes: 120, offeredMinutes: 45, offerId: "of_2" }, month)).toEqual({ kind: "offer", offeredMinutes: 45, offeredTotalCents: 6000, offerId: "of_2", goesBack: false });
  });

  it("a pause: its reason as a name, never as words", () => {
    for (const reason of PAUSE_REASONS) expect(reminderFactsOf({ kind: "pause", reason }, membership, month)).toEqual({ kind: "pause", reason, goesBack: false });
  });

  it("the month of a host who was paused for missed calls: unused time goes back", () => {
    expect(reminderFactsOf({ kind: "renewal" }, membership, { ...month, hostCallsPausedAt: new Date("2026-12-09T00:00:00Z") }).goesBack).toBe(true);
  });

  it("is kept as one short line, and read back as it was written", () => {
    for (const facts of [RENEWAL, OFFER, PAUSE, { ...RENEWAL, goesBack: true }]) expect(readReminderFacts(line(facts))).toEqual(facts);
    expect(line(RENEWAL)).toBe('{"kind":"renewal","totalCents":6000,"minutes":120,"goesBack":false}');
    expect(line(OFFER)).toBe('{"kind":"offer","offeredMinutes":30,"offeredTotalCents":3000,"offerId":"of_1","goesBack":false}');
    expect(line(PAUSE)).toBe('{"kind":"pause","reason":"member_cancelled","goesBack":false}');
  });

  it("no line, or a line that is not facts, is no facts: such an email is asked the old way", () => {
    for (const kept of [null, undefined, "", "not json", "[]", "null", '"renewal"', "{}", '{"kind":"renewal","totalCents":6000,"minutes":120}', '{"kind":"renewal","totalCents":"6000","minutes":120,"goesBack":false}', '{"kind":"renewal","totalCents":60.5,"minutes":120,"goesBack":false}', '{"kind":"offer","offeredMinutes":30,"offeredTotalCents":3000,"goesBack":false}', '{"kind":"pause","reason":"you cancelled it","goesBack":false}', '{"kind":"gift","goesBack":false}']) {
      expect(readReminderFacts(kept), String(kept)).toBeNull();
    }
  });
});

describe("is a reminder still true when its turn to be sent comes?", () => {
  for (const [way, written] of WAYS) {
    describe(way, () => {
      const kinds: Array<[string, ReminderFacts]> = [["a renewal", RENEWAL], ["an offer", OFFER], ["a pause", PAUSE]];

      it("nothing changed: it is sent", () => {
        for (const [name, facts] of kinds) expect(reminderProblem(written(facts), facts), name).toBeNull();
        for (const reason of PAUSE_REASONS) expect(reminderProblem(written({ kind: "pause", reason, goesBack: false }), { kind: "pause", reason, goesBack: false }), reason).toBeNull();
      });

      it("the month is gone", () => {
        for (const [name, facts] of kinds) expect(reminderProblem(written(facts), "gone"), name).toBe("the month is gone");
      });

      it("the membership is paused, ended or in a later month", () => {
        for (const [name, facts] of kinds) expect(reminderProblem(written(facts), "not current"), name).toBe("the membership is paused, ended or in a later month");
      });

      it("the host is not taking calls, so no new month is charged", () => {
        for (const [name, facts] of kinds) expect(reminderProblem(written(facts), "host not taking calls"), name).toBe("the host is not taking calls, so no new month is charged");
      });

      it("the host was paused for missed calls after it was written: it says unused time expires, and that is no longer so", () => {
        for (const [name, facts] of kinds) expect(reminderProblem(written(facts), { ...facts, goesBack: true }), name).toBe("the host was paused for missed calls after this reminder was written, so its unused time is paid back");
        // One that already said "goes back" is sent.
        for (const [name, facts] of kinds) expect(reminderProblem(written({ ...facts, goesBack: true }), { ...facts, goesBack: true }), name).toBeNull();
      });

      it("the membership changed: what the month's end brings is another kind of thing", () => {
        const changed = "the membership changed after this reminder was written";
        expect(reminderProblem(written(RENEWAL), PAUSE)).toBe(changed);
        expect(reminderProblem(written(RENEWAL), OFFER)).toBe(changed);
        expect(reminderProblem(written(OFFER), RENEWAL)).toBe(changed);
        expect(reminderProblem(written(OFFER), { kind: "pause", reason: "said_no_to_offer", goesBack: false })).toBe(changed);
        expect(reminderProblem(written(PAUSE), RENEWAL)).toBe(changed);
      });

      it("what it says about the payment, the offer or the pause is no longer so", () => {
        const noLonger = "what this reminder says about the payment is no longer so";
        // The price was lowered; the member's time changed.
        expect(reminderProblem(written(RENEWAL), { ...RENEWAL, totalCents: 4800 })).toBe(noLonger);
        expect(reminderProblem(written(RENEWAL), { ...RENEWAL, minutes: 90 })).toBe(noLonger);
        // Another offer replaced this one: other minutes, another amount, or only another id.
        expect(reminderProblem(written(OFFER), { ...OFFER, offeredMinutes: 45 })).toBe(noLonger);
        expect(reminderProblem(written(OFFER), { ...OFFER, offeredTotalCents: 2400 })).toBe(noLonger);
        expect(reminderProblem(written(OFFER), { ...OFFER, offerId: "of_2" })).toBe(noLonger);
        // It is paused for another reason.
        expect(reminderProblem(written(PAUSE), { ...PAUSE, reason: "host_paused" })).toBe(noLonger);
        for (const reason of PAUSE_REASONS.filter((one) => one !== "member_cancelled")) expect(reminderProblem(written(PAUSE), { ...PAUSE, reason }), reason).toBe(noLonger);
      });

      it("the pause for missed calls is asked first, then the kind, then the numbers", () => {
        const all: ReminderNow = { kind: "pause", reason: "host_paused", goesBack: true };
        expect(reminderProblem(written(RENEWAL), all)).toBe("the host was paused for missed calls after this reminder was written, so its unused time is paid back");
        expect(reminderProblem(written({ ...RENEWAL, goesBack: true }), all)).toBe("the membership changed after this reminder was written");
      });
    });
  }

  it("a reminder written for a German member is judged by its facts: not one English sentence is in it", () => {
    const email = german(RENEWAL);
    for (const words of [OLD_WORDS.subjectEnd.renewal, OLD_WORDS.unusedExpires, ...oldSentencesOf(RENEWAL)]) expect(`${email.subject}\n${email.body}`).not.toContain(words);
    expect(reminderProblem(email, RENEWAL)).toBeNull();
    // The same German words with no facts beside them would be dropped, as before this change: that is why the facts are kept.
    expect(reminderProblem({ ...email, facts: null }, RENEWAL)).toBe("the membership changed after this reminder was written");
  });

  it("with facts, no word of the subject or the body is read: English words that say something else change nothing", () => {
    const lying = { subject: `Your membership with Maya${OLD_WORDS.subjectEnd.pause}`, body: `${OLD_WORDS.unusedGoesBack} ${oldSentencesOf(PAUSE)[0]}`, facts: line(RENEWAL) };
    expect(reminderProblem(lying, RENEWAL)).toBeNull();
    expect(reminderProblem(lying, PAUSE)).toBe("the membership changed after this reminder was written");
    expect(reminderProblem(lying, { ...RENEWAL, goesBack: true })).toBe("the host was paused for missed calls after this reminder was written, so its unused time is paid back");
  });

  it("the old way is exactly the old check: the subject's end, and the English sentence about today's facts", () => {
    expect(oldSentencesOf(RENEWAL)).toEqual(["Your next payment: $60.00 for 2 hours"]);
    expect(oldSentencesOf(OFFER)).toEqual(["go on with 30 minutes a month for $30.00", "?offer=of_1"]);
    expect(oldSentencesOf(PAUSE)).toEqual(["Your membership is paused then, because you cancelled it."]);
    expect(oldSentencesOf({ kind: "pause", reason: "said_no_to_offer", goesBack: false })).toEqual(['Your membership is paused then, because you said "No thanks" to the smaller time that was offered.']);
    expect(OLD_WORDS.pausedBecause).toEqual({
      member_cancelled: "you cancelled it",
      said_no_to_offer: 'you said "No thanks" to the smaller time that was offered',
      host_paused: "the host paused it after this month",
      host_switched_off: "the host switched the membership off during this month",
      host_not_offering: "the host is not offering a membership at the moment",
      not_renewed: "memberships are not being renewed at the moment",
    });
    expect(OLD_WORDS.subjectEnd).toEqual({ renewal: " renews soon", offer: ": an offer to answer before your month ends", pause: " will be paused when your month ends" });
    expect([OLD_WORDS.unusedExpires, OLD_WORDS.unusedGoesBack]).toEqual(["Time you have not used by then expires and is not paid back.", "Time you have not used by then goes back to your card."]);
    // A host who changed her name does not lose her member the reminder: only the subject's end is read.
    expect(reminderProblem({ ...oldEnglish(RENEWAL), subject: "Your membership with Renamed Host renews soon" }, RENEWAL)).toBeNull();
  });

  it("an email whose facts cannot be read is asked the old way, which sends only an English reminder that is still true", () => {
    expect(reminderProblem({ ...oldEnglish(RENEWAL), facts: "{broken" }, RENEWAL)).toBeNull();
    expect(reminderProblem({ ...german(RENEWAL), facts: "{broken" }, RENEWAL)).not.toBeNull();
  });
});
