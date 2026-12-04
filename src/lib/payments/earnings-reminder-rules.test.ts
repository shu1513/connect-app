import { describe, expect, it } from "vitest";
import { earningsReminderExpiresAt, earningsReminderKey, readEarningsReminderKey, reminderDue } from "./earnings-reminder-rules";
import { earningsReminderWords } from "./uncollected-words";

const DAY = 24 * 3_600_000;
// Tom's last sign of life.
const last = new Date("2027-01-10T12:00:00Z");
const after = (days: number, ms = 0) => new Date(last.getTime() + days * DAY + ms);

// plans/79-silent-host-is-sent-her-earnings.md, decision 5: reminders after 30 and after 60 days, two only.
describe("which reminder a host's silence calls for", () => {
  it("none before day 30, the first from day 30, the second from day 60, none from day 90", () => {
    expect(reminderDue(last, after(0))).toBeNull();
    expect(reminderDue(last, after(30, -1))).toBeNull();
    expect(reminderDue(last, after(30))).toBe("first");
    expect(reminderDue(last, after(60, -1))).toBe("first");
    expect(reminderDue(last, after(60))).toBe("second");
    expect(reminderDue(last, after(90, -1))).toBe("second");
    expect(reminderDue(last, after(90))).toBeNull();
    expect(reminderDue(last, after(400))).toBeNull();
  });

  it("a reminder that was not sent is dropped at the end of its window", () => {
    expect(earningsReminderExpiresAt("first", last)).toEqual(after(60));
    expect(earningsReminderExpiresAt("second", last)).toEqual(after(90));
  });

  it("the key carries the host and the date it was counted from, so a new sign of life means new reminders", () => {
    const key = earningsReminderKey("tom", last, "first");
    expect(key).toBe(`earnings-reminder:tom:${last.getTime()}:first`);
    expect(readEarningsReminderKey(key)).toEqual({ hostId: "tom", lastActiveMs: last.getTime() });
    expect(earningsReminderKey("tom", after(3), "first")).not.toBe(key);
    expect(readEarningsReminderKey("reminder:call:tom:hour")).toBeNull();
    expect(readEarningsReminderKey("earnings-reminder:tom:abc:first")).toBeNull();
  });
});

describe("what the reminder says", () => {
  it("the amount, a link to sign in, and nothing about an address", () => {
    const told = earningsReminderWords({ name: "Tom", amount: "$40.00", link: "https://connect.test/host" });
    expect(told.subject).toBe("You have $40.00 waiting at Connect");
    expect(told.text).toBe("Hi Tom,\n\nYou have $40.00 waiting at Connect. Sign in to collect it:\nhttps://connect.test/host");
    expect(told.text).not.toMatch(/address/i);
  });
});
