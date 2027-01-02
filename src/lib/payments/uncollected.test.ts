import { describe, expect, it, vi } from "vitest";

// The rules below are plain; the file they live in also talks to the database and to Stripe.
vi.mock("@/db", () => ({ db: {}, schema: {} }));
vi.mock("./collect", () => ({}));
vi.mock("./hosts", () => ({}));
vi.mock("@/lib/messages/messages", () => ({}));
vi.mock("@/lib/email", () => ({}));

import { nextTryAt, TELL_ANYWAY_AFTER_MS } from "./uncollected";
import { couldNotSendWords, STARTED_BY_CONNECT, STARTED_BY_CONNECT_OWN_ACCOUNT, uncollectedWords, weeklyCouldNotSendWords } from "./uncollected-words";
import { APP_NAME } from "@/lib/home/app-name";

const at = (iso: string) => new Date(iso);

// The helper collects for a host who deleted her account, and for a host with an open account who has given no
// sign of life for 90 days (plans/79-silent-host-is-sent-her-earnings.md; scripts/payments-check.ts, 29).
describe("the helper's tries", () => {
  it("for a host who deleted her account the next try is a day after the last one, and at once when there was none", () => {
    expect(nextTryAt(null)).toBeNull();
    expect(nextTryAt(at("2027-11-21T10:00:00Z"))).toEqual(at("2027-11-22T10:00:00Z"));
  });

  it("for a silent host the next try is 30 days after the last one", () => {
    expect(nextTryAt(null, "silent")).toBeNull();
    expect(nextTryAt(at("2027-11-21T10:00:00Z"), "silent")).toEqual(at("2027-12-21T10:00:00Z"));
  });

  it("she is told, with what is known, only after a transfer Stripe will not make has been given up (24 hours)", () => {
    expect(TELL_ANYWAY_AFTER_MS).toBeGreaterThan(24 * 3_600_000);
  });
});

describe("what the host is told", () => {
  const nothing = { sent: null, charge: null, notSent: null, checking: null, checkingCharge: null, abroad: false };

  // A host with an open account is told of a collection Connect started because she was silent for 90 days.
  it("says why, what was sent in US dollars, the charge, and that she can collect herself", () => {
    const told = uncollectedWords({ ...nothing, sent: "$79.75", charge: "$0.25" });
    expect(told.subject).toBe("We sent you your earnings: $79.75");
    expect(told.text).toContain(`You have not used your ${APP_NAME} account for 90 days. When that happens, we send the earnings that are ready to your payout account ourselves, less the usual payout fee of 25 cents (the Host Agreement, section 7.7).`);
    expect(told.text).not.toMatch(/12 months|no longer does this|without the payout fee/);
    expect(told.text).toContain("Sent to your Stripe payout account: $79.75, in US dollars.");
    expect(told.text).toContain("The payout fee that was taken: $0.25. The amount above is what was sent after it.");
    // No address is asked for, anywhere.
    expect(told.text).not.toMatch(/address/i);
    expect(told.text).toContain("Stripe pays what it received to your bank account.");
    expect(told.text).toContain('You can collect your earnings yourself with "Collect earnings" on your Hosting page');
    expect(told.text).not.toContain("exchange rate");
    expect(told.text).not.toContain("Not sent");
    expect(told.text).not.toContain("Still being checked");
    expect(told.text).not.toContain("shows what is yours to collect now");
  });

  it("names a share that did not go as not sent, and an unanswered one as still being checked, and promises nothing about either", () => {
    const told = uncollectedWords({ ...nothing, sent: "$12.38", notSent: "$12.38", checking: "$12.38" });
    expect(told.text).toContain("Not sent in this collection: $12.38.");
    expect(told.text).toContain("Still being checked: $12.38. We have no clear answer from Stripe for it yet. If it went through, it is in your Stripe payout account.");
    expect(told.text).toContain('"Earnings" on your Hosting page shows what is yours to collect now.');
    expect(told.text).not.toContain("The payout fee that was taken");
    // Why it did not go is not always known, and what is hers by the time she reads this is not ours to promise.
    expect(told.text).not.toContain("refused");
    expect(told.text).not.toContain("stays ready");
    expect(told.text).not.toContain("still yours");
  });

  it("names a payout fee whose share has no answer yet", () => {
    const withShare = uncollectedWords({ ...nothing, checking: "$12.13", checkingCharge: "$0.25" });
    expect(withShare.text).toContain("Still being checked: $12.13, with a payout fee of $0.25.");
    const chargeOnly = uncollectedWords({ ...nothing, sent: "$0.20", checkingCharge: "$0.20" });
    expect(chargeOnly.text).toContain("Still being checked: a payout fee of $0.20. We do not know yet whether it is taken.");
    expect(chargeOnly.text).not.toContain("The payout fee that was taken");
  });

  it("never says anything was sent when nothing was", () => {
    const notSent = uncollectedWords({ ...nothing, notSent: "$24.76" });
    expect(notSent.subject).toBe("We tried to send you your earnings");
    expect(notSent.text).toContain("Nothing was sent, and no payout fee was taken.");
    expect(notSent.text).not.toContain("Stripe pays what it received");
    const checking = uncollectedWords({ ...nothing, checking: "$12.13" });
    expect(checking.subject).toBe("We are sending you your earnings");
    expect(checking.text).toContain("Nothing is confirmed as sent yet.");
    expect(checking.text).not.toContain("Sent to your Stripe payout account");
  });

  it("tells a host in another country that Stripe turns the dollars into her own money", () => {
    const told = uncollectedWords({ ...nothing, sent: "$79.75", charge: "$0.25", abroad: true });
    expect(told.text).toContain("If your bank account is not in US dollars, Stripe turns the dollars into your own money when it pays your bank, at its exchange rate of that moment.");
  });

  it("a host who deleted her account: its own opening, no charge named when none was taken, and no line that sends her to a page", () => {
    const sent = uncollectedWords({ ...nothing, sent: "$29.36", deleted: true });
    expect(sent.subject).toBe("We sent you your earnings: $29.36");
    expect(sent.text.startsWith(`You deleted your ${APP_NAME} account. This is about earnings you had not collected.\n\nSent to your Stripe payout account: $29.36, in US dollars.`)).toBe(true);
    expect(sent.text).toContain("Stripe pays what it received to your bank account.");
    for (const one of [sent, uncollectedWords({ ...nothing, notSent: "$29.36", deleted: true }), uncollectedWords({ ...nothing, checking: "$29.36", deleted: true }), uncollectedWords({ ...nothing, sent: "$10.00", notSent: "$5.00", checking: "$2.00", deleted: true })]) {
      expect(one.text).not.toMatch(/12 months|Hosting page|Collect earnings|payout fee|sign in|log in/i);
      // Totals only: nothing about where the money came from.
      expect(one.text).not.toMatch(/project|contribut|diary|\btips?\b/i);
    }
  });

  it("a host who deleted her account is never told \"sent\" for what Stripe has not confirmed", () => {
    const checking = uncollectedWords({ ...nothing, checking: "$29.36", deleted: true });
    expect(checking.subject).toBe("We are sending you your earnings");
    expect(checking.text).toContain("Nothing is confirmed as sent yet.");
    expect(checking.text).toContain("Still being checked: $29.36. We have no clear answer from Stripe for it yet.");
    expect(checking.text).not.toContain("Sent to your Stripe payout account");
    const notSent = uncollectedWords({ ...nothing, notSent: "$29.36", deleted: true });
    expect(notSent.subject).toBe("We tried to send you your earnings");
    expect(notSent.text).toContain("Nothing was sent.\nNot sent in this collection: $29.36.\nWe try again by ourselves. You do not need to do anything.");
    // A collection begun before she deleted can carry a charge, and then it is named.
    expect(uncollectedWords({ ...nothing, sent: "$29.11", charge: "$0.25", deleted: true }).text).toContain("The payout fee that was taken: $0.25.");
  });

  it("has a sentence for her Hosting page", () => {
    expect(STARTED_BY_CONNECT).toBe(`${APP_NAME} started this one by itself, because you had not used your account for 90 days.`);
    expect(STARTED_BY_CONNECT_OWN_ACCOUNT).toBe(`${APP_NAME} started this one by itself, because earnings had waited in your Stripe account for 75 days.`);
  });

  // A host who is paid in her own name (plans/78, piece 2e): money that waited 75 days in her own Stripe account.
  it("a host paid in her own name: why, what was paid to her bank in her own money, and nothing about dollars or a payout account", () => {
    const told = uncollectedWords({ ...nothing, sent: "A$84.93", charge: "US$0.25", abroad: true, ownAccount: true });
    expect(told.subject).toBe("We sent you your earnings: A$84.93");
    expect(told.text).toBe(
      [
        "Some of your earnings had waited in your Stripe account for 75 days. Stripe does not keep money there for more than 90 days. When that happens, we have the earnings that are ready paid to your bank ourselves, less the usual payout fee.",
        "",
        "Paid to your bank from your own Stripe account: A$84.93.",
        "The payout fee that was taken: US$0.25. The amount above is what was sent after it.",
        "",
        'You can collect your earnings yourself with "Collect earnings" on your Hosting page.',
      ].join("\n"),
    );
  });

  it("a host paid in her own name: what did not go is tried again by the app, about once a day", () => {
    const notSent = uncollectedWords({ ...nothing, notSent: "US$18.72", abroad: true, ownAccount: true });
    expect(notSent.text).toContain("Nothing was sent, and no payout fee was taken.");
    expect(notSent.text).toContain("We try again by ourselves, about once a day.");
    expect(notSent.text).not.toContain("30 days");
    const checking = uncollectedWords({ ...nothing, checking: "US$18.72", abroad: true, ownAccount: true });
    expect(checking.text).toContain("If it went through, it is on its way to your bank.");
    expect(checking.text).not.toContain("Stripe pays what it received");
  });

  // plans/79, decision 11: one email when a silent host's payout account is not ready.
  it("says once that the money could not be sent, why if the app knows, that it stays hers, and what to do", () => {
    const none = couldNotSendWords({ amount: "$40.00", reason: "no_account" });
    expect(none.subject).toBe("We could not send you your earnings");
    expect(none.text).toContain(`You have $40.00 waiting at ${APP_NAME}. You have not used your account for 90 days, so we tried to send it to your payout account ourselves, less the usual payout fee of 25 cents. It could not be sent, and nothing was taken.`);
    expect(none.text).toContain("You have not set up a payout account yet.");
    expect(none.text).toContain("The money stays yours. Sign in and look at your payout details on your Hosting page.");
    expect(none.text).toContain("While you do not use your account, we try again about once a month.");
    const details = couldNotSendWords({ amount: "$40.00", reason: "not_ready" });
    expect(details.text).toContain("Your payout account at Stripe, the company that pays your bank, is not ready.");
    expect(details.text).not.toContain("You have not set up a payout account yet.");
    for (const told of [none, details]) expect(told.text).not.toMatch(/address/i);
  });

  // plans/209, decision 5: one message when a weekly payment cannot be sent. The sentence is the founder's, to the letter.
  it("says that a weekly payment could not be sent, in the founder's sentence", () => {
    const told = weeklyCouldNotSendWords({ amount: "$94.50" });
    expect(told.subject).toBe("We could not send your weekly payment");
    expect(told.text).toBe("We could not send your weekly payment of $94.50: your payout account at Stripe is not ready. Nothing was taken. Please check your payout details under Earnings. We try again once a day.");
    expect(weeklyCouldNotSendWords({ amount: "A$76.33" }).text).toContain("your weekly payment of A$76.33:");
    // None of the words of the 90-day send, which say "90 days", "25 cents" and "once a month".
    expect(told.text).not.toMatch(/90 days|25 cents|once a month/);
  });
});
