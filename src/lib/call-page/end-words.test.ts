import { describe, expect, it } from "vitest";
import { reportNotice } from "@/lib/safety/report-words";
import { END_WORDS, endCostFor, endMoneyFor, reportIsNotMoneyFor, type EndMoney } from "./end-words";

const names = { host: "Maya", customer: "Sam" };

describe("what a press costs, for the question before it", () => {
  it("a customer on a booked call is told his whole booked time is still charged", () => {
    expect(endCostFor({ role: "customer", billing: "host", pricePer15Cents: 2000, wholeBookingSaid: true })).toBe("whole_booking");
    expect(END_WORDS.sure("whole_booking")).toBe("End this call for both of you? Nobody will be able to come back in. Your whole booked time is still charged, except time the host was not in the call.");
    // Before the booked start it is charged as a cancellation at that moment would be, and the question says that.
    expect(endCostFor({ role: "customer", billing: "host", pricePer15Cents: 2000, wholeBookingSaid: true, beforeStart: true })).toBe("before_start");
    // It also says what holds once the call has started, in case the question is answered a moment after the start.
    expect(END_WORDS.sure("before_start")).toContain("it is charged as cancelling it would be; once it has started, your whole booked time is charged");
    // No question says that nobody CAN come back in: that is only known once the room is confirmed closed.
    for (const cost of ["free", "together", "host_minutes", "whole_booking", "before_start", "customer_minutes"] as const) expect(END_WORDS.sure(cost)).not.toMatch(/Nobody can come back in/);
  });
  it("a customer whose booking was made under words that did not say so is asked with what he was told: the host's time", () => {
    expect(endCostFor({ role: "customer", billing: "host", pricePer15Cents: 2000, wholeBookingSaid: false })).toBe("customer_minutes");
    expect(END_WORDS.sure("customer_minutes")).toContain("You pay for the time the host was in the call up to now.");
    expect(END_WORDS.sure("customer_minutes")).not.toContain("whole booked time");
  });
  it("a host is told she is paid for her time up to now", () => {
    expect(endCostFor({ role: "host", billing: "host", pricePer15Cents: 2000, wholeBookingSaid: true })).toBe("host_minutes");
    expect(END_WORDS.sure("host_minutes")).toContain("You are paid for your time up to now.");
  });
  it('an "available now" call charges the time both were in, whoever asks', () => {
    expect(endCostFor({ role: "customer", billing: "together", pricePer15Cents: 2000, wholeBookingSaid: true })).toBe("together");
    expect(endCostFor({ role: "host", billing: "together", pricePer15Cents: 2000, wholeBookingSaid: true })).toBe("together");
    expect(END_WORDS.sure("together")).toContain("The time you were both in the call is charged.");
  });
  it("a free call says nothing about money", () => {
    expect(endCostFor({ role: "customer", billing: "host", pricePer15Cents: 0, wholeBookingSaid: true })).toBe("free");
    expect(END_WORDS.sure("free")).toBe("End this call for both of you? Nobody will be able to come back in.");
  });
});

describe("how a call ended with the button is charged, from what is written on it", () => {
  const start = new Date("2027-01-10T20:00:00Z");
  const call = (over: Partial<Parameters<typeof endMoneyFor>[0]> = {}): Parameters<typeof endMoneyFor>[0] => ({ billing: "host", pricePer15Cents: 2000, endedNowBy: "customer", endReportEffect: null, startsAt: start, safetyEndedAt: new Date(start.getTime() + 600_000), freeCancelMinutes: 0, ...over });
  it("each case", () => {
    expect(endMoneyFor(call())).toBe("whole");
    expect(endMoneyFor(call({ endedNowBy: "host" }))).toBe("minutes");
    // The customer pressed without having been told that it costs the whole booking: by the host's time.
    expect(endMoneyFor(call({ endedNowBy: "customer_untold" }))).toBe("minutes");
    // A call that carries the mark of an earlier report (plans/57, decision 4: nothing writes it any more) still reads as it was charged.
    expect(endMoneyFor(call({ endReportEffect: "minutes" }))).toBe("lowered");
    expect(endMoneyFor(call({ endReportEffect: "minutes_uncounted" }))).toBe("lowered");
    expect(endMoneyFor(call({ endReportEffect: "whole" }))).toBe("not_lowered");
    expect(endMoneyFor(call({ billing: "together" }))).toBe("together");
    expect(endMoneyFor(call({ pricePer15Cents: 0 }))).toBe("free");
  });
  it("pressed before the booked start: as his cancelling at that moment would be charged", () => {
    const early = new Date(start.getTime() - 120_000);
    expect(endMoneyFor(call({ safetyEndedAt: early, freeCancelMinutes: 0 }))).toBe("free_early");
    expect(endMoneyFor(call({ safetyEndedAt: early, freeCancelMinutes: 60 }))).toBe("whole_early");
    // Free at the press for a reason the clock does not know, written down with the press (plans/155, rule 9a: she was paused for being away).
    expect(endMoneyFor(call({ safetyEndedAt: early, freeCancelMinutes: 60, endedNowFree: true }))).toBe("free_early");
    // A customer who was never told pays nothing there either; the host's own press is by her minutes, which are none.
    expect(endMoneyFor(call({ safetyEndedAt: early, freeCancelMinutes: 0, endedNowBy: "customer_untold" }))).toBe("free_early");
    expect(endMoneyFor(call({ safetyEndedAt: early, freeCancelMinutes: 60, endedNowBy: "customer_untold" }))).toBe("minutes");
    expect(endMoneyFor(call({ safetyEndedAt: early, freeCancelMinutes: 60, endedNowBy: "host" }))).toBe("minutes");
    // The mark of an earlier report on a late press before the start reads like any other.
    expect(endMoneyFor(call({ safetyEndedAt: early, freeCancelMinutes: 60, endReportEffect: "minutes" }))).toBe("lowered");
    expect(endMoneyFor(call({ safetyEndedAt: early, freeCancelMinutes: 60, endReportEffect: "whole" }))).toBe("not_lowered_early");
  });
  it("who is told that a report does not change the charge: the customer of a call that is charged, whoever pressed", () => {
    expect(reportIsNotMoneyFor("customer", call())).toBe(true);
    expect(reportIsNotMoneyFor("customer", call({ endedNowBy: "host" }))).toBe(true);
    expect(reportIsNotMoneyFor("customer", call({ endedNowBy: "customer_untold" }))).toBe(true);
    expect(reportIsNotMoneyFor("customer", call({ billing: "together" }))).toBe(true);
    expect(reportIsNotMoneyFor("customer", call({ endReportEffect: "minutes" }))).toBe(true);
    // Never a host: her page is as before.
    expect(reportIsNotMoneyFor("host", call())).toBe(false);
    expect(reportIsNotMoneyFor("host", call({ endedNowBy: "host" }))).toBe(false);
    // Not where nothing is charged: a free call, and a press before the start while cancelling was still free.
    expect(reportIsNotMoneyFor("customer", call({ pricePer15Cents: 0 }))).toBe(false);
    expect(reportIsNotMoneyFor("customer", call({ safetyEndedAt: new Date(start.getTime() - 120_000), freeCancelMinutes: 0 }))).toBe(false);
    // Not a call that simply ran to its end, and not one ended with the earlier button (a person decides its charge).
    expect(reportIsNotMoneyFor("customer", call({ safetyEndedAt: null, endedNowBy: null }))).toBe(false);
    expect(reportIsNotMoneyFor("customer", call({ endedNowBy: null }))).toBe(false);
  });
});

describe("what the call's page says about the money", () => {
  const all: EndMoney[] = ["free", "together", "minutes", "whole", "free_early", "whole_early", "lowered", "not_lowered", "not_lowered_early"];
  it("a host is never told that she was reported: a lowered charge reads like any charge by the minutes", () => {
    for (const money of all) expect(END_WORDS.money("host", money, names) ?? "").not.toMatch(/report/i);
    expect(END_WORDS.money("host", "lowered", names)).toBe("It is charged for your time in the call up to that moment.");
    // And a report that did not lower the charge leaves her page exactly as it was, also for a press before the start.
    expect(END_WORDS.money("host", "not_lowered", names)).toBe(END_WORDS.money("host", "whole", names));
    expect(END_WORDS.money("host", "not_lowered_early", names)).toBe(END_WORDS.money("host", "whole_early", names));
  });
  it("the customer of a call that an earlier report did lower still reads what that report did", () => {
    expect(END_WORDS.money("customer", "lowered", names)).toContain("You reported Maya after ending it");
    expect(END_WORDS.money("customer", "not_lowered", names)).toContain("It does not change what this call is charged");
    expect(END_WORDS.money("customer", "whole", names)).toContain("Time you waited for Maya is not charged");
  });
  it("no sentence promises the whole booking where the host may not have been in the call, or where the money can come to nothing", () => {
    // While it is not known whether she was there at that moment, both people read the condition.
    expect(END_WORDS.money("customer", "whole", names)).toContain("if Maya was not in the call when you ended it, neither is the rest");
    expect(END_WORDS.money("host", "whole", names)).toContain("if you were in the call at that moment");
    // A report that was not lowered says only that it changes nothing, never an amount.
    expect(`${END_WORDS.reportNoMoney} ${END_WORDS.thanksNoMoney("now")} ${END_WORDS.money("customer", "not_lowered", names)}`).not.toMatch(/still charged for (the|your) whole booked time/);
    expect(END_WORDS.money("customer", "free_early", names)).toContain("nothing is charged");
  });
  it("no sentence accuses anybody", () => {
    for (const viewer of ["host", "customer", "admin"] as const) for (const money of all) expect(END_WORDS.money(viewer, money, names) ?? "").not.toMatch(/abus|fraud|cheat|false|lie/i);
    expect(`${END_WORDS.reportNoMoney} ${END_WORDS.thanksNoMoney("now")} ${END_WORDS.thanksNoMoney("later")}`).not.toMatch(/abus|fraud|cheat|false|lie/i);
  });
  it("a free call has no money line", () => {
    for (const viewer of ["host", "customer", "admin"] as const) expect(END_WORDS.money(viewer, "free", names)).toBeNull();
  });
});

describe("what blocking ends, said before it is done (plans/203, part D: only what stands between the two)", () => {
  const all = { calls: true, charged: true, theirMembership: true, myMembership: true, theirContribution: true, myContribution: true };
  it("with nothing between them: who can no longer reach whom, and that the other is not told", () => {
    expect(END_WORDS.blockWhat("Maya")).toBe("Maya can no longer request calls from you or write to you. Maya is not told that you blocked them.");
    // A customer who blocks a host is told it the other way round: a host does not ask a customer for calls (plans/61).
    expect(END_WORDS.blockWhat("Hana", undefined, "host")).toBe("You will have no more calls with Hana, and Hana can no longer write to you. Hana is not told that you blocked them.");
  });
  it("the website's names booked calls, a call that is charged, a membership and a monthly contribution, each only when it is there", () => {
    expect(END_WORDS.blockWhat("Maya", undefined, "customer", { calls: true, theirMembership: true })).toBe("Maya can no longer request calls from you or write to you. Your booked calls with Maya are cancelled. Maya's membership with you ends. Maya is not told that you blocked them.");
    // His calls with her are his own cancellations (plans/143): one past its free time is said before he blocks.
    expect(END_WORDS.blockWhat("Hana", undefined, "host", all)).toBe(
      "You will have no more calls with Hana, and Hana can no longer write to you. Your booked calls with Hana are cancelled. A call you can no longer cancel for free is charged in full. Hana's membership with you ends. Your membership with Hana ends. Hana's monthly contribution to you ends. Your monthly contribution to Hana ends. Hana is not told that you blocked them.",
    );
    expect(END_WORDS.blockWhat("Hana", undefined, "host", { calls: true })).not.toContain("charged");
  });
  it("the phone app's never names a contribution, and a membership only while memberships are on for the apps", () => {
    const on = END_WORDS.blockWhat("Maya", { memberships: true }, "customer", all);
    const off = END_WORDS.blockWhat("Maya", { memberships: false }, "customer", all);
    expect(on).toBe("Maya can no longer request calls from you or write to you. Your booked calls with Maya are cancelled. A call you can no longer cancel for free is charged in full. Maya's membership with you ends. Your membership with Maya ends. Maya is not told that you blocked them.");
    expect(off).toBe("Maya can no longer request calls from you or write to you. Your booked calls with Maya are cancelled. A call you can no longer cancel for free is charged in full. Maya is not told that you blocked them.");
  });
});


describe("a report is about safety, not about money (plans/57)", () => {
  it("no sentence promises a lower charge for a report", () => {
    const said = [END_WORDS.reportWhat("Maya"), END_WORDS.reportNoMoney, END_WORDS.thanksNoMoney("no"), END_WORDS.thanksNoMoney("now"), END_WORDS.thanksNoMoney("later"), END_WORDS.neitherWhat("Maya")];
    for (const cost of ["free", "together", "host_minutes", "whole_booking", "before_start", "customer_minutes"] as const) said.push(END_WORDS.sure(cost));
    // (The money lines of a call that is charged today; "lowered" is only read from a call an earlier report did lower.)
    for (const viewer of ["host", "customer", "admin"] as const) for (const money of ["together", "minutes", "whole", "free_early", "whole_early"] as const) said.push(END_WORDS.money(viewer, money, names) ?? "");
    for (const sentence of said) expect(sentence).not.toMatch(/if you report|report.*(lower|only for the time)/i);
    expect(END_WORDS.reportNoMoney).toBe("A report does not change what this call is charged.");
  });
  it("the thank-you says the same after the usual thank-you; any other report says nothing about money", () => {
    const base = { reference: 9, block: "done" as const, callsNotCancelled: 0 };
    const usual = reportNotice(base).notice;
    expect(reportNotice(base, null).notice).toBe(usual);
    expect(reportNotice(base, END_WORDS.thanksNoMoney("no")).notice).toBe(`${usual} A report does not change what this call is charged.`);
    // The receipt (with its Block button) is still decided by the block alone.
    expect(reportNotice({ ...base, block: "not_done" }, END_WORDS.thanksNoMoney("no")).needsReceipt).toBe(true);
    expect(reportNotice(base, END_WORDS.thanksNoMoney("no")).needsReceipt).toBe(false);
  });
  it("the one exception (plans 62 and 179): where he may report that someone else took the call, the sentence says the rule itself", () => {
    expect(END_WORDS.reportNoMoneyBut).toBe(`A report does not change what this call is charged, with one exception: if you report that someone else took your call and you were in the call together for 3 minutes or less, you are not charged.`);
    // It starts as the plain sentence does, and promises no lower bill for any other report.
    expect(END_WORDS.reportNoMoneyBut.startsWith(END_WORDS.reportNoMoney.slice(0, -1))).toBe(true);
    expect(END_WORDS.reportNoMoneyBut).not.toMatch(/lower|only for the time|refund/i);
  });
  it("a refund is named only while one can be asked for, now or once the booked time is over, in one sentence for the website and the app", () => {
    expect(END_WORDS.thanksNoMoney("no")).not.toMatch(/refund/i);
    expect(END_WORDS.thanksNoMoney("now")).toBe("A report does not change what this call is charged. If something went wrong on this call, you can ask for a refund on its results page.");
    expect(END_WORDS.thanksNoMoney("later")).toBe("A report does not change what this call is charged. If something went wrong on this call, you can ask for a refund on its results page, once its booked time is over.");
  });
});
