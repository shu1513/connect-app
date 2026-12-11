import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DELETE_WORDS, deletedEmail, nextWipeRoundAfter, removedEmail, WIPE_FROM_DAYS, WIPE_ROUND_HOUR_UTC, WIPE_WITHIN_DAYS } from "./delete-words";
import { APP_NAME } from "@/lib/home/app-name";

describe("the sentences about deleting an account, as the website and the app both say them", () => {
  it("the file names nothing the apps do not have: no project, contribution, diary or tip, anywhere in it", () => {
    const file = readFileSync("src/lib/profiles/delete-words.ts", "utf8");
    for (const word of ["project", "contribut", "diary", "tip"]) expect(file.toLowerCase().includes(word), word).toBe(false);
  });

  it("says once, clearly, that it cannot be undone, and each refusal says that nothing was deleted", () => {
    expect(DELETE_WORDS.lead).toBe(`This deletes your ${APP_NAME} account for good. It cannot be undone.`);
    expect(DELETE_WORDS.tick).toBe("I understand that this cannot be undone.");
    expect(DELETE_WORDS.button).toBe("Delete my account for good");
    for (const refusal of [DELETE_WORDS.wrongPassword, DELETE_WORDS.wrongCode, DELETE_WORDS.tooManyTries, DELETE_WORDS.off, DELETE_WORDS.failed]) expect(refusal).toMatch(/Nothing was deleted\./);
    expect(DELETE_WORDS.done).toBe("Your account is deleted. We have sent you an email that says so.");
  });

  it("what happens now, with a person's own names and numbers", () => {
    expect(DELETE_WORDS.call("Maya", new Date("2026-12-04T18:00:00.000Z"))).toEqual(["Your call with Maya on ", { time: "2026-12-04T18:00:00.000Z" }, " is cancelled. Nobody is charged for it."]);
    expect([DELETE_WORDS.requests(1), DELETE_WORDS.requests(3)]).toEqual(["1 request that is waiting is ended.", "3 requests that are waiting are ended."]);
    expect(DELETE_WORDS.membership("Maya")).toBe("Your membership with Maya ends now. Membership time you had paid for and not used is paid back to your card.");
    expect([DELETE_WORDS.members(1), DELETE_WORDS.members(3)]).toEqual(["Your membership ends for your 1 member, and they are told.", "Your membership ends for your 3 members, and they are told."]);
  });

  it("a host's earnings: the two totals, then what happens to what she leaves, or that nothing can be sent yet", () => {
    expect(DELETE_WORDS.earnings("$29.36", "$31.16", true)).toBe(
      'Earnings you have not collected: $29.36 ready and $31.16 not ready yet. Collect what is ready first, under "Your earnings". What you leave is sent to your payout account at Stripe by itself once it is ready, less the usual collection charge of 25 cents for each send. 25 cents or less is sent whole.',
    );
    expect(DELETE_WORDS.earnings("$29.36", "$31.16", false)).toBe(
      'Earnings you have not collected: $29.36 ready and $31.16 not ready yet. Your payout account at Stripe is not ready, so nothing can be sent to you. Finish it first, under "Getting paid".',
    );
  });

  it("the cards and the payout account are kept apart, and a host is told how to object later", () => {
    expect(DELETE_WORDS.wiped).toContain("Your saved cards are removed at Stripe. A payout account at Stripe stays open, so that money can still reach you.");
    expect(DELETE_WORDS.objectLater("support@connect.example")).toBe("After deleting you can still tell us that you think a take-back is wrong: write to support@connect.example from the account's email address.");
  });

  it("what is removed and when: the sentences say what the helper's round does, and the number is the server's own", () => {
    expect(WIPE_WITHIN_DAYS).toBe(30);
    // The round runs once a day, so it starts a day early: the promise is "within", not "after".
    expect(WIPE_FROM_DAYS).toBe(29);
    expect(DELETE_WORDS.wiped).toEqual([
      "Within 30 days we remove your name, your email address, your photo, your sign-ins and what you wrote.",
      "If a payment you were part of still has something open then (money on its way, a bank dispute, or money owed back after a refund), we keep your name, your email address and the records of that payment until it is closed, and remove the rest.",
      "The same goes for a call of yours with a refund request that still needs an answer or a report we have not closed: we keep its records, your name and your email address until it is closed. A refund request or a report that is needed for a legal claim, a complaint or a request from an authority is kept, with its emails, until that is over.",
      "Records of calls and payments are kept without your name. Reports, and a picture we had to remove and report, are kept for as long as the privacy page says.",
      "Your saved cards are removed at Stripe. A payout account at Stripe stays open, so that money can still reach you.",
      "An email tells you when your details are removed.",
    ]);
  });

  it("the daily round runs at a fixed hour, so the first round for anyone starts inside the promised days", () => {
    expect(WIPE_ROUND_HOUR_UTC).toBe(3);
    expect(nextWipeRoundAfter(new Date("2026-12-01T02:59:59.000Z")).toISOString()).toBe("2026-12-01T03:00:00.000Z");
    expect(nextWipeRoundAfter(new Date("2026-12-01T03:00:00.000Z")).toISOString()).toBe("2026-12-02T03:00:00.000Z");
    expect(nextWipeRoundAfter(new Date("2026-12-31T15:00:00.000Z")).toISOString()).toBe("2027-01-01T03:00:00.000Z");
    // Whenever somebody deletes, a round comes within a day of the moment the round may take them.
    const DAY = 24 * 3_600_000;
    for (const deleted of ["2026-12-01T03:00:00.001Z", "2026-12-01T12:00:00.000Z", "2026-12-02T02:59:59.999Z"]) {
      const from = new Date(new Date(deleted).getTime() + WIPE_FROM_DAYS * DAY);
      const round = nextWipeRoundAfter(new Date(from.getTime() - 1));
      expect(round.getTime()).toBeGreaterThanOrEqual(from.getTime());
      expect(round.getTime() - new Date(deleted).getTime()).toBeLessThanOrEqual(WIPE_WITHIN_DAYS * DAY);
    }
  });

  it("the last email: the details are removed, what is kept, and the same reference; it names nobody", () => {
    const email = removedEmail({ reference: "account-123", supportEmail: "support@connect.example" });
    expect(email.subject).toBe(`Your details have been removed from ${APP_NAME}`);
    expect(email.text.startsWith("Hello,\n\n")).toBe(true);
    expect(email.text).toContain("We have now removed your details: your name, your email address, your photo, your sign-ins and what you wrote.");
    // Stripe can take days to finish removing ID pictures: the email says what is true on the day it is written.
    expect(email.text).toContain("If you did an ID check, Stripe has been asked to remove its pictures, which can take Stripe a few days.");
    expect(email.text).toContain("What is kept: records of calls and payments, without your name");
    // plans/81-do-not-delete-yet.md: a record staff keep for a case stays, and its email still shows the address.
    expect(email.text).toContain("A refund request or a report that is needed for a legal claim, a complaint or a request from an authority is kept with what was written in it, and with its emails, until that is over.");
    expect(email.text).toContain("We have removed the address from your account. It can still appear inside a record we keep, such as a report or an email kept for a legal claim, a complaint or a request from an authority.");
    expect(email.text).toContain("name this reference: account-123");
    expect(email.text).toContain("support@connect.example");
  });

  it("the support address is the one it is handed, wherever it is said", () => {
    const address = "support@connect.example";
    for (const said of [DELETE_WORDS.noAnswer(address), DELETE_WORDS.fourteenStopped(address), DELETE_WORDS.cannotLogIn(address)]) expect(said).toContain(address);
    expect(DELETE_WORDS.noAnswer(address)).toBe("We could not confirm that your account was deleted. Check your email, or write to support@connect.example.");
  });

  it("the email at the lock: closed for good, what is kept and until when, and the reference to name later", () => {
    const email = deletedEmail({ name: "Ben", reference: "account-123", supportEmail: "support@connect.example", photoDeleted: false });
    // The photo is only said to be deleted when one was: not for someone with none, nor for one Connect kept for a report.
    expect(email.text).not.toMatch(/photo/i);
    expect(deletedEmail({ name: "Ben", reference: "account-123", supportEmail: "support@connect.example", photoDeleted: true }).text).toContain("Memberships you were part of have ended. Your photo is deleted.\n\n");
    expect(email.subject).toBe(`You deleted your ${APP_NAME} account`);
    expect(email.text).toContain(`You deleted your ${APP_NAME} account. It is closed, and nobody can sign in to it.`);
    expect(email.text).toContain(
      "Your details are removed within 30 days. If a payment you were part of still has something open then (money on its way, a bank dispute, or money owed back after a refund), your name, your email address and the records of that payment are kept until it is closed. The same goes for a call with a refund request that still needs an answer or a report we have not closed. A refund request or a report that is needed for a legal claim, a complaint or a request from an authority is kept, with its emails, until that is over. A second email tells you when we have finished removing your details.",
    );
    expect(email.text).toContain("Your saved cards are removed at Stripe. A payout account at Stripe stays open, so that money can still reach you.\n\n");
    // Only a host reads about earnings left behind and about objecting to a take-back.
    expect(email.text).not.toMatch(/Earnings|take-back/);
    const forHost = deletedEmail({ name: "Maya", reference: "account-456", supportEmail: "support@connect.example", photoDeleted: false, host: true }).text;
    expect(forHost).toContain("Earnings you had not collected are sent to your payout account at Stripe by themselves once they are ready, less the usual collection charge of 25 cents for each send. 25 cents or less is sent whole. An email tells you each time. You can still tell us that you think a take-back is wrong: write to support@connect.example from the account's email address.\n\n");
    expect(email.text).toContain("name this reference: account-123");
    expect(email.text).toContain("support@connect.example");
  });
});
