import { describe, expect, it } from "vitest";
import { waitingEarningsCsv, whyStillHere, type WaitingLine } from "./waiting-earnings-rules";

describe("why a host's money is still at Connect", () => {
  const silent = { account: "silent" as const, owes: false, readyCents: 4000, lastTry: null };

  it("says so when no try was made yet", () => {
    expect(whyStillHere(silent)).toBe("No try yet. The helper's next daily round makes one.");
  });

  it("says that the send waits while a silent host owes Connect money, whatever the last try said", () => {
    expect(whyStillHere({ ...silent, owes: true, lastTry: { outcome: "nothing", reason: "x" } })).toMatch(/^The host owes Connect money/);
  });

  it("repeats the reason the last try wrote down", () => {
    expect(whyStillHere({ ...silent, lastTry: { outcome: "nothing", reason: "The payout account is not set up." } })).toBe("The last try sent nothing: The payout account is not set up.");
    expect(whyStillHere({ ...silent, lastTry: { outcome: "nothing", reason: null } })).toBe("The last try sent nothing: no reason was written down");
  });

  it("tells a try that is running from one that ended", () => {
    expect(whyStillHere({ ...silent, lastTry: { outcome: null, reason: null } })).toBe("A try is running now.");
  });

  it("after a try that sent money: the rest is held back, or it became ready since", () => {
    expect(whyStillHere({ ...silent, readyCents: 0, lastTry: { outcome: "collected", reason: null } })).toMatch(/held back/);
    expect(whyStillHere({ ...silent, readyCents: 500, lastTry: { outcome: "collected", reason: null } })).toMatch(/the next try sends it/);
  });

  it("a closed account is left to the founder's final collection; a debt does not change that", () => {
    expect(whyStillHere({ account: "closed", owes: true, readyCents: 4000, lastTry: null })).toMatch(/^The account was closed by the founder/);
  });

  it("a deleted account is tried like a silent one, also when its owner owed money", () => {
    expect(whyStillHere({ account: "deleted", owes: true, readyCents: 4000, lastTry: null })).toBe("No try yet. The helper's next daily round makes one.");
  });
});

describe("the list as a file", () => {
  const now = new Date("2027-04-10T12:00:00Z");
  const tom: WaitingLine = {
    hostId: "tom",
    name: 'Tom "the host" Check',
    email: "tom@example.test",
    country: "US",
    account: "silent",
    lastActiveAt: new Date("2027-01-10T08:00:00Z"),
    waitingCents: 4000,
    readyCents: 3905,
    oldestAt: new Date("2026-12-20T00:00:00Z"),
    why: "No try yet. The helper's next daily round makes one.",
    notice: null,
    hasPayoutAccount: false,
  };

  it("has a title line, a head line and one line per host", () => {
    const rows = waitingEarningsCsv([tom], now).split("\r\n");
    expect(rows).toHaveLength(4);
    expect(rows[0]).toContain("as of 2027-04-10 (UTC)");
    expect(rows[1].split(",")).toHaveLength(12);
    expect(rows[2]).toBe('"Tom ""the host"" Check","tom@example.test","US","open, no sign of life for 90 days","2027-01-10","40.00","39.05","2026-12-20","No try yet. The helper\'s next daily round makes one.","none","","no"');
    expect(rows[3]).toBe("");
  });

  it("shows the email that said the money could not be sent", () => {
    const row = (notice: WaitingLine["notice"]) => waitingEarningsCsv([{ ...tom, notice }], now).split("\r\n")[2];
    expect(row({ sentAt: new Date("2027-04-10T09:00:00Z"), report: "delivered" })).toContain('"2027-04-10","delivered"');
    expect(row({ sentAt: null, report: "no report yet" })).toContain('"written, not sent yet","no report yet"');
  });

  it("a name a spreadsheet would read as a formula is made harmless", () => {
    const row = waitingEarningsCsv([{ ...tom, name: "=HYPERLINK(1)" }], now).split("\r\n")[2];
    expect(row.startsWith(`"'=HYPERLINK(1)"`)).toBe(true);
  });

  it("an empty list is still a file with its two top lines", () => {
    expect(waitingEarningsCsv([], now).split("\r\n")).toHaveLength(3);
  });
});
