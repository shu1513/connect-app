import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { EMAIL_FRAME, emailFrameIn } from "@/lib/email-frame-words";
import { APP_NAME } from "@/lib/home/app-name";
import { translated } from "@/lib/home/translated";
import { QUIET_HOST_EMAIL, QUIET_HOST_EMAIL_TERMS } from "./quiet-host-email-words";
import { type QuietHost, QUIET_AFTER_DAYS, QUIET_UNTIL_DAYS, quietEmailDue, quietEmailExpiresAt, quietHostAddressLine, quietHostEmailsAddress, quietHostKey, quietHostProblem, quietHostWords, readQuietHostKey } from "./quiet-host-rules";

const DAY = 24 * 3_600_000;
const last = new Date("2026-11-01T12:00:00.000Z");
const after = (days: number, ms = 0) => new Date(last.getTime() + days * DAY + ms);

describe("the email to a host who has gone quiet (plans/170)", () => {
  it("is due from day 45 up to, not including, day 90", () => {
    expect([QUIET_AFTER_DAYS, QUIET_UNTIL_DAYS]).toEqual([45, 90]);
    expect(quietEmailDue(last, after(45, -1))).toBe(false);
    expect(quietEmailDue(last, after(45))).toBe(true);
    expect(quietEmailDue(last, after(90, -1))).toBe(true);
    expect(quietEmailDue(last, after(90))).toBe(false);
    expect(quietEmailDue(last, after(400))).toBe(false);
  });

  it("is dropped at day 90 if it could not be sent", () => {
    expect(quietEmailExpiresAt(last).getTime()).toBe(after(90).getTime());
  });

  it("has one key for each host and each date of a last sign of life", () => {
    const key = quietHostKey("maya", last);
    expect(key).toBe(`quiet-host:maya:${last.getTime()}`);
    expect(readQuietHostKey(key)).toEqual({ hostId: "maya", lastActiveMs: last.getTime() });
    expect(quietHostKey("maya", after(1))).not.toBe(key);
    for (const other of ["", "earnings-reminder:maya:1:first", `quiet-host:maya:${last.getTime()}:x`, "quiet-host:maya:soon"]) expect(readQuietHostKey(other)).toBeNull();
  });

  it("goes to a host in the United States with an open page and no pause, and to nobody else", () => {
    const maya: QuietHost = { closedAt: null, deletedAt: null, pausedAt: null, marketingEmails: true, status: "approved", country: "US", callsPausedAt: null };
    expect(quietHostProblem(maya)).toBeNull();
    expect(quietHostProblem({ ...maya, closedAt: last })).toBe("the account is closed");
    expect(quietHostProblem({ ...maya, deletedAt: last })).toBe("the account is closed");
    expect(quietHostProblem({ ...maya, pausedAt: last })).toBe("the account is paused");
    expect(quietHostProblem({ ...maya, marketingEmails: false })).toBe("the host has stopped these emails");
    expect(quietHostProblem({ ...maya, status: "pending" })).toBe("the host's page is not open");
    for (const country of ["GB", "DE", "CA", "CH", "JP"]) expect(quietHostProblem({ ...maya, country })).toBe("the host is not in the United States");
    expect(quietHostProblem({ ...maya, callsPausedAt: last })).toBe("the host's hosting is paused");
  });

  it("says what the law asks for: the sender, the postal address, that it is an advertisement, and how to stop", () => {
    const words = quietHostWords({ name: "Maya Lopez", link: "https://example.test/host", address: "1 Main Street, Springfield", stopUrl: "https://example.test/unsubscribe?token=t&what=marketing" });
    expect(words.subject).toBe("Your page is still here");
    expect(words.text).toBe(
      [
        "Hi Maya Lopez,",
        "",
        "Your followers would love to talk with you. Open a few hours and let them book a call:",
        "https://example.test/host",
        "",
        "—",
        `${APP_NAME} · 1 Main Street, Springfield`,
        "Advertisement. To stop emails like this: https://example.test/unsubscribe?token=t&what=marketing",
      ].join("\n"),
    );
    expect(words.text).toContain(`\n${quietHostAddressLine("1 Main Street, Springfield")}\n`);
    expect(words.text).not.toContain(`\n${quietHostAddressLine("Main Street, Springfield")}\n`);
    // No sum of money is promised.
    expect(words.text).not.toMatch(/\$|earn|income/i);
  });

  it("naming English is the same as naming nothing", () => {
    const facts = { name: "Maya Lopez", link: "https://example.test/host", address: "1 Main Street, Springfield", stopUrl: "https://example.test/unsubscribe?token=t&what=marketing" };
    expect(quietHostWords(facts, { frame: emailFrameIn(EMAIL_FRAME, "en"), words: QUIET_HOST_EMAIL, terms: QUIET_HOST_EMAIL_TERMS, language: "en" })).toEqual(quietHostWords(facts));
  });

  describe("for a German host (made-up translations, sentences and blanks in another order)", () => {
    const facts = { name: "Maya Lopez", link: "https://example.test/host", address: "1 Main Street, Springfield", stopUrl: "https://example.test/unsubscribe?token=t&what=marketing" };
    const frame = emailFrameIn(translated(EMAIL_FRAME, { hi: [EMAIL_FRAME.hi, "Hallo {name},"] }), "de");
    const german = translated(QUIET_HOST_EMAIL, {
      subject: [QUIET_HOST_EMAIL.subject, "Deine Seite ist noch da"],
      invite: [QUIET_HOST_EMAIL.invite, "Öffne ein paar Stunden unter {link}\nDeine Follower würden gern mit dir sprechen."],
    });
    const terms = translated(QUIET_HOST_EMAIL_TERMS, { advertisement: [QUIET_HOST_EMAIL_TERMS.advertisement, "Werbung. {url} beendet solche E-Mails."] });

    it("every sentence is the German one, and the address line is written exactly as in English", () => {
      const words = quietHostWords(facts, { frame, words: german, terms, language: "de" });
      expect(words.subject).toBe("Deine Seite ist noch da");
      expect(words.text).toBe(
        ["Hallo Maya Lopez,", "", "Öffne ein paar Stunden unter https://example.test/host", "Deine Follower würden gern mit dir sprechen.", "", "—", `${APP_NAME} · 1 Main Street, Springfield`, "Werbung. https://example.test/unsubscribe?token=t&what=marketing beendet solche E-Mails."].join("\n"),
      );
      // What the last look before sending asks for: the whole line, on a line of its own.
      expect(words.text).toContain(`\n${quietHostAddressLine("1 Main Street, Springfield")}\n`);
      expect(words.text).not.toMatch(/Advertisement|Your followers|Hi Maya/);
    });

    it("the lawyer's line can wait for its translation while the rest is German", () => {
      const words = quietHostWords(facts, { frame, words: german, terms: translated(QUIET_HOST_EMAIL_TERMS, {}), language: "de" });
      expect(words.text.split("\n").slice(-2)).toEqual([`${APP_NAME} · 1 Main Street, Springfield`, "Advertisement. To stop emails like this: https://example.test/unsubscribe?token=t&what=marketing"]);
    });
  });

  describe("the switch", () => {
    const before = process.env.QUIET_HOST_EMAILS_ADDRESS;
    beforeEach(() => delete process.env.QUIET_HOST_EMAILS_ADDRESS);
    afterEach(() => {
      if (before === undefined) delete process.env.QUIET_HOST_EMAILS_ADDRESS;
      else process.env.QUIET_HOST_EMAILS_ADDRESS = before;
    });

    it("is off without a postal address, and a setting of its own", () => {
      expect(quietHostEmailsAddress()).toBeNull();
      process.env.QUIET_HOST_EMAILS_ADDRESS = "   ";
      expect(quietHostEmailsAddress()).toBeNull();
      process.env.QUIET_HOST_EMAILS_ADDRESS = ` ${APP_NAME} Inc.\n1 Main Street,  Springfield `;
      expect(quietHostEmailsAddress()).toBe(`${APP_NAME} Inc. 1 Main Street, Springfield`);
      delete process.env.QUIET_HOST_EMAILS_ADDRESS;
      process.env.FOLLOW_EMAILS_ADDRESS = "1 Main Street";
      process.env.TIME_OPENS_EMAILS_ADDRESS = "1 Main Street";
      try {
        expect(quietHostEmailsAddress()).toBeNull();
      } finally {
        delete process.env.FOLLOW_EMAILS_ADDRESS;
        delete process.env.TIME_OPENS_EMAILS_ADDRESS;
      }
    });
  });
});
