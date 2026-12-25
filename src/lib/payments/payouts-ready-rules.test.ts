import { describe, expect, it } from "vitest";
import { PAYOUT_CHECK, payoutCheckDue, payoutCheckEveryMs, payoutsReadyKey, payoutsReadyWords, readPayoutsReadyKey } from "./payouts-ready-rules";

const now = new Date("2026-12-24T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

describe("how often the helper asks Stripe about a payout account that is not ready", () => {
  it("every 5 minutes in the first week after she worked on her setup", () => {
    expect(payoutCheckEveryMs(ago(0), now)).toBe(5 * MINUTE);
    expect(payoutCheckEveryMs(ago(7 * DAY - 1), now)).toBe(5 * MINUTE);
  });

  it("once an hour from a week to a month, once a day after that", () => {
    expect(payoutCheckEveryMs(ago(7 * DAY), now)).toBe(60 * MINUTE);
    expect(payoutCheckEveryMs(ago(30 * DAY - 1), now)).toBe(60 * MINUTE);
    expect(payoutCheckEveryMs(ago(30 * DAY), now)).toBe(DAY);
  });

  it("a host with no setup moment written, from before this part, is asked about once a day", () => {
    expect(payoutCheckEveryMs(null, now)).toBe(DAY);
  });

  it("it is her turn when Stripe was never asked, or long enough ago", () => {
    expect(payoutCheckDue({ setupAt: ago(MINUTE), checkedAt: null }, now)).toBe(true);
    expect(payoutCheckDue({ setupAt: ago(DAY), checkedAt: ago(5 * MINUTE - 1) }, now)).toBe(false);
    expect(payoutCheckDue({ setupAt: ago(DAY), checkedAt: ago(5 * MINUTE) }, now)).toBe(true);
    expect(payoutCheckDue({ setupAt: ago(10 * DAY), checkedAt: ago(10 * MINUTE) }, now)).toBe(false);
    expect(payoutCheckDue({ setupAt: ago(10 * DAY), checkedAt: ago(60 * MINUTE) }, now)).toBe(true);
    expect(payoutCheckDue({ setupAt: null, checkedAt: ago(23 * 60 * MINUTE) }, now)).toBe(false);
  });

  it("one round asks about a bounded number of hosts", () => {
    expect(PAYOUT_CHECK.perRound).toBe(25);
  });
});

describe("the one email when the helper learns that her account is ready", () => {
  it("is labelled by the account, and only such a label is read as one", () => {
    expect(payoutsReadyKey("acct_123")).toBe("payouts-ready:acct_123");
    expect(readPayoutsReadyKey("payouts-ready:acct_123")).toEqual({ accountId: "acct_123" });
    expect(readPayoutsReadyKey("payouts-ready:")).toBeNull();
    expect(readPayoutsReadyKey("accepted:1:host")).toBeNull();
  });

  it("says her hours are live when they are, and leads to her page", () => {
    expect(payoutsReadyWords({ name: "Maya", hoursLive: true, pageLink: "https://x.test/h/maya", hostingLink: "https://x.test/host" })).toEqual({
      subject: "You can now receive payments",
      text: "Hi Maya,\n\nYou can now receive payments. Your available hours are now live.\n\nhttps://x.test/h/maya",
    });
  });

  it("says only that the account is ready when her hours are not live, and leads to her Hosting page", () => {
    expect(payoutsReadyWords({ name: "Maya", hoursLive: false, pageLink: "https://x.test/h/maya", hostingLink: "https://x.test/host" }).text).toBe("Hi Maya,\n\nYou can now receive payments.\n\nhttps://x.test/host");
  });
});
