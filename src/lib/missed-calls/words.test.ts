import { describe, expect, it } from "vitest";
import { awayEmail, founderEmail, MISSED_CALLS_WORDS, pauseBox, pauseEmail } from "./words";
import { APP_NAME } from "@/lib/home/app-name";

const dan = { name: "Dan", startsAt: new Date("2027-03-05T15:00:00Z") };
const cory = { name: "Cory", startsAt: new Date("2027-03-08T10:00:00Z") };
const SUPPORT = "help@connect.example";

describe("the box of a host who is not taking calls (plans/99)", () => {
  it("the first pause: the calls she missed, what follows a next miss, and the button", () => {
    const box = pauseBox({ lift: "host", missed: [dan, cory], supportEmail: SUPPORT });
    expect(box.title).toBe("You are not taking calls at the moment.");
    expect(box.button).toBe("Take calls again");
    expect(box.paragraphs[0]).toEqual([
      "You were not there for two booked calls in a row: ",
      "with Dan on ",
      { time: "2027-03-05T15:00:00.000Z" },
      ", and ",
      "with Cory on ",
      { time: "2027-03-08T10:00:00.000Z" },
      ". ",
      "So nobody can book you, the calls you had coming were cancelled, and your members cannot use their time.",
    ]);
    expect(box.paragraphs[1]).toEqual([`You can start again now. If you are then not there for your next booked call, your hosting is paused again, and only ${APP_NAME} can start it again.`]);
  });

  it("the second pause: the one call, no button, and where to write", () => {
    const box = pauseBox({ lift: "admin", missed: [cory], supportEmail: SUPPORT });
    expect(box.button).toBeNull();
    expect(box.paragraphs[0].slice(0, 3)).toEqual(["After you started taking calls again, you were not there for your next booked call: ", "with Cory on ", { time: "2027-03-08T10:00:00.000Z" }]);
    expect(box.paragraphs[1]).toEqual([`Only ${APP_NAME} can start your hosting again. Write to help@connect.example.`]);
  });

  it("with no call to name, the sentence stands without a list", () => {
    expect(pauseBox({ lift: "host", missed: [], supportEmail: SUPPORT }).paragraphs[0][0]).toBe("You were not there for two booked calls in a row. ");
    // In the phone apps while memberships are switched off for them: nothing about members.
    for (const lift of ["host", "admin"] as const) {
      expect(JSON.stringify(pauseBox({ lift, missed: [cory], supportEmail: SUPPORT }).paragraphs)).toContain("your members cannot use their time");
      const quiet = JSON.stringify(pauseBox({ lift, missed: [cory], supportEmail: SUPPORT, membersNamed: false }).paragraphs);
      expect(quiet).not.toContain("member");
      expect(quiet).toContain("So nobody can book you, and the calls you had coming were cancelled.");
    }
    expect(pauseBox({ lift: "admin", missed: [], supportEmail: SUPPORT }).paragraphs[0][0]).toBe("After you started taking calls again, you were not there for your next booked call. ");
  });
});

describe("the emails (plans/99)", () => {
  const missed = [
    { name: "Dan", when: "Friday, March 5 at 10:00 AM" },
    { name: "Cory", when: "Monday, March 8 at 5:00 AM" },
  ];

  it("the host is told why, what it means, how she starts again, and what a next miss does", () => {
    const email = pauseEmail({ name: "Hana", lift: "host", missed, supportEmail: SUPPORT, homeUrl: "https://c.example" });
    expect(email.subject).toBe(`You are not taking calls on ${APP_NAME} at the moment`);
    expect(email.text).toContain("You were not there for two booked calls in a row: with Dan on Friday, March 5 at 10:00 AM, and with Cory on Monday, March 8 at 5:00 AM.");
    expect(email.text).toContain("Membership time a member has not used by the end of their month goes back to them.");
    expect(email.text).toContain('sign in and press "Take calls again" on your home page');
    expect(email.text).toContain(`If you are then not there for your next booked call, your hosting is paused again, and only ${APP_NAME} can start it again.`);
  });

  it("the second pause says that only Connect can start it again, and offers no button", () => {
    const email = pauseEmail({ name: "Hana", lift: "admin", missed: [missed[1]], supportEmail: SUPPORT, homeUrl: "https://c.example" });
    expect(email.subject).toBe(`Your hosting on ${APP_NAME} is paused again`);
    expect(email.text).toContain("you were not there for your next booked call: with Cory on Monday, March 8 at 5:00 AM.");
    expect(email.text).toContain(`Only ${APP_NAME} can start your hosting again. Write to help@connect.example.`);
    expect(email.text).not.toContain("Take calls again");
  });

  it("the founders are told only at the second pause, with the way to the Admin page", () => {
    const email = founderEmail({ name: "Hana", email: "hana@example.com", handle: "hana", missed: [missed[1]], adminUrl: "https://c.example/admin/people" });
    expect(email.subject).toBe("A host missed her next call after starting again");
    expect(email.text).toContain("Hana (hana@example.com, page hana)");
    expect(email.text).toContain("https://c.example/admin/people");
  });

  it("her members are named after a lift only when some were written to", () => {
    expect(MISSED_CALLS_WORDS.takingAgain(true)).toBe("You are taking calls again. Your paused members have been told.");
    expect(MISSED_CALLS_WORDS.takingAgain(false)).toBe("You are taking calls again.");
    expect(MISSED_CALLS_WORDS.adminLifted(true)).toBe("She can take calls again. Her paused members have been told. Her count of missed calls starts from zero.");
    expect(MISSED_CALLS_WORDS.adminLifted(false)).toBe("She can take calls again. Her count of missed calls starts from zero.");
  });

  it("the Admin page says which kind of pause it is", () => {
    expect(MISSED_CALLS_WORDS.adminLine("host")).toContain("She can lift this herself.");
    expect(MISSED_CALLS_WORDS.adminLine("admin")).toContain("Only an admin can lift this.");
  });
});

describe("a host who was away (plans/155)", () => {
  it("the box: one sentence and the button, whoever would lift the other pause", () => {
    const box = pauseBox({ lift: "host", missed: [], supportEmail: SUPPORT, away: { ranOut: 4 } });
    expect(box).toEqual({ title: "You are not taking calls at the moment.", paragraphs: [["4 requests ran out while you were away."]], button: "Take calls again" });
    expect(pauseBox({ lift: "host", missed: [], supportEmail: SUPPORT, away: { ranOut: 0 } }).paragraphs).toEqual([["A request ran out while you were away."]]);
    // Nothing about cancelled calls: her booked calls stay booked.
    expect(JSON.stringify(box)).not.toContain("cancelled");
  });

  it("her one email says what stops, that her booked calls stay, and that she starts again herself", () => {
    const email = awayEmail({ name: "Hanna", ranOut: 3, homeUrl: "https://connect.example/" });
    expect(email.subject).toBe(`You are not taking calls on ${APP_NAME} at the moment`);
    expect(email.text).toContain(`You have not opened ${APP_NAME} for 14 days, and 3 requests for a call ran out without an answer.`);
    expect(email.text).toContain("The calls you have booked stay booked");
    expect(email.text).toContain('You can start again yourself at any time: sign in and press "Take calls again" on your home page.');
    expect(email.text).not.toContain("were cancelled");
  });

  it("the Admin page names the reason, and an admin's lift says nothing about a count it did not touch", () => {
    expect(MISSED_CALLS_WORDS.adminLine("host", "away")).toBe("Not taking calls: away for 14 days while requests ran out. She can lift this herself.");
    expect(MISSED_CALLS_WORDS.adminLine("host", null)).toContain("missed two booked calls in a row");
    expect(MISSED_CALLS_WORDS.adminLifted(true, true)).toBe("She can take calls again. Her paused members have been told.");
    expect(MISSED_CALLS_WORDS.adminLifted(false, true)).toBe("She can take calls again.");
  });
});
