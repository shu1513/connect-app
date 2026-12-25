import { describe, expect, it, vi } from "vitest";

// The sentences are plain; the file that throws them also talks to the database and to Stripe.
vi.mock("@/db", () => ({ db: {}, schema: {} }));
vi.mock("@/lib/safety/audit", () => ({}));
vi.mock("@/lib/booking/emails", () => ({}));
vi.mock("./ending", () => ({}));
vi.mock("./join", () => ({}));
vi.mock("./locks", () => ({}));
vi.mock("./state", () => ({}));
vi.mock("server-only", () => ({}));

// A made-up German for a few of the sentences, laid over the real areas: no translation file is read. Its entries
// stand in another order than the English ones, and the app's name stands first where the English has it later.
const made = vi.hoisted(() => ({
  refusals: {
    beingTaken: ["This month's payment is being taken at this moment, so the membership was not cancelled yet. The request is on record with the moment it was first made, so the 14 days cannot run out on it. {app} keeps trying to finish it by itself; you can also press again in a minute.", "{app} versucht es weiter: die Zahlung dieses Monats wird gerade eingezogen."],
    bankMeanwhile: ["Your bank is looking at this month's payment. Until that is settled, nothing of this month can be changed here. This came up while the cancelling was under way: calls booked from this membership that were still to come may already have been cancelled. The request stays on record.", "Deine Bank prüft die Zahlung. Das kam während der Kündigung dazwischen."],
    daysOver: ["The 14 days after joining are over. The normal way of cancelling is still there: your membership then runs to the end of the month you paid for.", "Die 14 Tage sind vorbei."],
  } as const,
  terms: {
    bank: ["It cannot be finished while your bank is looking at this month's payment. Your request stays on record.", "Solange deine Bank die Zahlung prüft, geht es nicht weiter."],
  } as const,
}));
vi.mock("@/words/areas", async () => {
  const real = await vi.importActual<typeof import("@/words/areas")>("@/words/areas");
  const { translated } = await vi.importActual<typeof import("@/lib/home/translated")>("@/lib/home/translated");
  const german = { "fourteen-days-refusals": translated(real.AREAS["fourteen-days-refusals"], made.refusals), "fourteen-days-terms": translated(real.AREAS["fourteen-days-terms"], made.terms) } as Record<string, unknown>;
  return { ...real, words: (language: string, area: string) => (language === "de" && area in german ? german[area] : real.words(language as never, area as never)) };
});

import { APP_NAME } from "@/lib/home/app-name";
import { isRefusal } from "@/lib/home/refusal";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { BEING_TAKEN, BLOCKED_FOR_MEMBER, CALLS_NOT_CANCELLED, DAYS_OVER_FOR_MEMBER, MOVED_ON, NotFinishedYet, STOPPED_MEANWHILE, stoppedMeanwhile, WHY_FOR_FOUNDER, WHY_FOR_MEMBER } from "./fourteen-days";
import { FOURTEEN_DAYS_REFUSALS, FOURTEEN_DAYS_TERMS } from "./fourteen-days-words";
import { MembershipError } from "./rules";

const NO = FOURTEEN_DAYS_REFUSALS;
const NORMAL_WAY = "The normal way of cancelling is still there: your membership then runs to the end of the month you paid for.";
const ON_RECORD = `The request is on record with the moment it was first made, so the 14 days cannot run out on it. ${APP_NAME} keeps trying to finish it by itself; you can also press again in a minute.`;

describe("what a member reads about cancelling within 14 days, in English, word for word (plans/171, part 4, piece 4b)", () => {
  it("why it is not open, as each sentence stood", () => {
    expect(WHY_FOR_MEMBER).toEqual({
      ended: "This membership has already ended.",
      paused: "This membership is paused: nothing is being charged for it.",
      not_joined: "This membership has not started yet: nothing was held on your card or charged.",
      resumed: `Cancelling within 14 days is for the first 14 days of a new membership, and this one was resumed. ${NORMAL_WAY}`,
      not_first_month: `Cancelling within 14 days is for the first 14 days of a new membership. ${NORMAL_WAY}`,
      month_over: `Cancelling within 14 days is for the first 14 days of a new membership. ${NORMAL_WAY}`,
      problem: "There is a problem with this month's payment, and we are looking into it. To cancel within the 14 days, please write to us: we will do it for you.",
      bank: "Your bank is looking at this month's payment. Until that is settled, nothing of this month can be changed here.",
      earlier: `Cancelling within 14 days is for your first membership with this host. ${NORMAL_WAY}`,
    });
    expect(DAYS_OVER_FOR_MEMBER).toBe(`The 14 days after joining are over. ${NORMAL_WAY}`);
    expect(MOVED_ON).toBe("This membership has moved on since this page was opened. Nothing was changed. Please look at it again.");
    // Each is an entry of the area, so whoever catches its refusal can say it in the member's language.
    const all: string[] = Object.values(NO);
    for (const sentence of [...Object.values(WHY_FOR_MEMBER), DAYS_OVER_FOR_MEMBER, MOVED_ON]) expect(all).toContain(sentence);
  });

  it("what whoever pressed is told when it could not be finished, with the app's name in it", () => {
    expect(CALLS_NOT_CANCELLED).toBe(`One of the calls booked from this membership could not be cancelled just now, so the membership was not cancelled yet. ${ON_RECORD}`);
    expect(BEING_TAKEN).toBe(`This month's payment is being taken at this moment, so the membership was not cancelled yet. ${ON_RECORD}`);
    const thrown = new NotFinishedYet(NO.beingTaken, { app: APP_NAME });
    expect(thrown.message).toBe(BEING_TAKEN);
    expect(isRefusal(thrown, NO.beingTaken)).toBe(true);
    expect(new NotFinishedYet(NO.callsNotCancelled, { app: APP_NAME }).message).toBe(CALLS_NOT_CANCELLED);
  });

  it("a rule that stops a cancelling under way: the rule's sentence and what that means now, as one whole sentence", () => {
    expect(STOPPED_MEANWHILE).toBe("This came up while the cancelling was under way: calls booked from this membership that were still to come may already have been cancelled. The request stays on record.");
    const pairs: Array<[rule: string, whole: string]> = [
      [NO.ended, NO.endedMeanwhile],
      [NO.paused, NO.pausedMeanwhile],
      [NO.firstDaysOnly, NO.firstDaysOnlyMeanwhile],
      [NO.problem, NO.problemMeanwhile],
      [NO.bank, NO.bankMeanwhile],
    ];
    for (const [rule, whole] of pairs) {
      // The same English as when the two were put together.
      expect(whole).toBe(`${rule} ${STOPPED_MEANWHILE}`);
      const stopped = stoppedMeanwhile(new MembershipError(rule));
      expect(stopped).toBeInstanceOf(NotFinishedYet);
      expect(stopped.message).toBe(`${rule} ${STOPPED_MEANWHILE}`);
      expect(isRefusal(stopped, whole)).toBe(true);
    }
    // Anything else reads the same in English, put together as before: the founder's sentence, a sentence with a blank.
    const founder = stoppedMeanwhile(new MembershipError(WHY_FOR_FOUNDER.problem));
    expect(founder).toBeInstanceOf(NotFinishedYet);
    expect(founder.message).toBe(`${WHY_FOR_FOUNDER.problem} ${STOPPED_MEANWHILE}`);
    expect(stoppedMeanwhile(new MembershipError(NO.movedOn)).message).toBe(`${MOVED_ON} ${STOPPED_MEANWHILE}`);
  });

  it("what the member's page says while a request on record waits for a rule", () => {
    expect(FOURTEEN_DAYS_TERMS).toEqual({
      problem: "It cannot be finished while there is a problem with this month's payment, which we are looking into. You do not need to do anything: your request stays on record, and we will write to you.",
      bank: "It cannot be finished while your bank is looking at this month's payment. Your request stays on record.",
    });
    expect(BLOCKED_FOR_MEMBER).toEqual(FOURTEEN_DAYS_TERMS);
  });

  it("a made-up German, in another order, is found for a refusal and for the page's line", () => {
    expect(refusalSaid(new MembershipError(DAYS_OVER_FOR_MEMBER), "de", ["fourteen-days-refusals"])).toBe("Die 14 Tage sind vorbei.");
    expect(refusalSaid(new NotFinishedYet(NO.beingTaken, { app: APP_NAME }), "de", ["fourteen-days-refusals"])).toBe(`${APP_NAME} versucht es weiter: die Zahlung dieses Monats wird gerade eingezogen.`);
    expect(refusalSaid(stoppedMeanwhile(new MembershipError(WHY_FOR_MEMBER.bank)), "de", ["fourteen-days-refusals"])).toBe("Deine Bank prüft die Zahlung. Das kam während der Kündigung dazwischen.");
    // One that still waits for its translation is said in English, whole.
    expect(refusalSaid(new MembershipError(WHY_FOR_MEMBER.ended), "de", ["fourteen-days-refusals"])).toBe("This membership has already ended.");
    expect(words("de", "fourteen-days-terms").bank).toBe("Solange deine Bank die Zahlung prüft, geht es nicht weiter.");
    expect(words("de", "fourteen-days-terms").problem).toBe(FOURTEEN_DAYS_TERMS.problem);
  });
});
