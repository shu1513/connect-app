import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// Only words are tried here. A member's own sentences, which the lines about "Cancel within 14 days" are said with,
// stand in a file that also writes money, and that file knows the database: nothing here asks it.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { DELETE_ACCOUNT_REFUSALS, DELETE_ACCOUNT_TERMS, DELETE_ACCOUNT_WORDS, DELETE_WORDS, deletedEmail, deleteSaid, DELETING_EMAILS, ENGLISH_DELETE, ENGLISH_DELETING, nextWipeRoundAfter, removedEmail, WIPE_FROM_DAYS, WIPE_ROUND_HOUR_UTC, WIPE_WITHIN_DAYS, type DeletingSaid } from "./delete-words";
import { PROFILE_EMAIL_TERMS } from "./email-words";
import { EMAIL_FRAME, emailFrameIn } from "@/lib/email-frame-words";
import { earningsSentence, fourteenLines, generalSentences, happensNow, type WhatDeletingDoes } from "./delete-lines";
import { DELETE_ACCOUNT_WEB_TERMS } from "./delete-web-terms";
import { APP_NAME } from "@/lib/home/app-name";
import { isRefusal, Refusal } from "@/lib/home/refusal";
import { sentencesOf, translated } from "@/lib/home/translated";
import { FOURTEEN_DAYS_TERMS } from "@/lib/membership/fourteen-days-words";
import { MEMBER_TERMS } from "@/lib/membership/member-sentences";
import { ENGLISH_MEMBER, MEMBER_WORDS, memberSaid } from "@/lib/membership/member-words";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { AREAS, type Area } from "@/words/areas";
import { refusalAreas, refusalSaid } from "@/words/said";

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
      'Earnings you have not collected: $29.36 ready and $31.16 not ready yet. Collect what is ready first, under "My earnings". What you leave is sent to your payout account at Stripe by itself once it is ready, less the usual collection charge of 25 cents for each send. 25 cents or less is sent whole.',
    );
    expect(DELETE_WORDS.earnings("$29.36", "$31.16", false)).toBe(
      'Earnings you have not collected: $29.36 ready and $31.16 not ready yet. Your payout account at Stripe is not ready, so nothing can be sent to you. Finish it first, under "Getting paid".',
    );
  });

  it("a host with earnings in another money than US dollars: the same sentence, with the collection charge named without a figure (plans/182, part 12)", () => {
    // The charge is 25 cents in US dollars only, so no figure for it stands here.
    expect(DELETE_WORDS.earnings("$300.00 + A$120.00", "A$31.16", true, true)).toBe(
      'Earnings you have not collected: $300.00 + A$120.00 ready and A$31.16 not ready yet. Collect what is ready first, under "My earnings". What you leave is sent to your payout account at Stripe by itself once it is ready, less the usual collection charge for each send. An amount no larger than the charge is sent whole.',
    );
    expect(DELETE_ACCOUNT_TERMS.earningsReadyOther).toBe(DELETE_ACCOUNT_TERMS.earningsReady.replace(" of 25 cents for each send. 25 cents or less is sent whole.", " for each send. An amount no larger than the charge is sent whole."));
    expect(DELETE_ACCOUNT_TERMS.earningsReadyOther).not.toMatch(/\d/);
    // While her payout account is not ready nothing is said about the charge, in any money.
    expect(DELETE_WORDS.earnings("A$120.00", "A$0.00", false, true)).toBe(DELETE_WORDS.earnings("A$120.00", "A$0.00", false));
    // Whoever says nothing about the money reads the sentence as it always was.
    expect(DELETE_WORDS.earnings("$29.36", "$31.16", true, false)).toBe(DELETE_WORDS.earnings("$29.36", "$31.16", true));
    // The email at the lock, likewise.
    const email = (otherMoney?: boolean) => deletedEmail({ name: "Tom", reference: "account-789", supportEmail: "support@connect.example", photoDeleted: false, host: true, otherMoney }).text;
    expect(email(true)).toContain("Earnings you had not collected are sent to your payout account at Stripe by themselves once they are ready, less the usual collection charge for each send. An amount no larger than the charge is sent whole. An email tells you each time. You can still tell us that you think a take-back is wrong: write to support@connect.example from the account's email address.\n\n");
    expect(email(true)).not.toMatch(/25 cents/);
    expect(DELETING_EMAILS.deletedHostOther).toBe(DELETING_EMAILS.deletedHost.replace(" of 25 cents for each send. 25 cents or less is sent whole.", " for each send. An amount no larger than the charge is sent whole."));
    expect(email()).toBe(email(false));
    expect(email()).toContain("less the usual collection charge of 25 cents for each send. 25 cents or less is sent whole.");
    // Someone who is no host reads nothing about earnings, whatever is said about the money.
    expect(deletedEmail({ name: "Ben", reference: "account-123", supportEmail: "support@connect.example", photoDeleted: false, otherMoney: true }).text).not.toMatch(/Earnings|collection charge/);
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

// Since plans/171, part 4, piece 4i the sentences stand in areas, each written whole. English is what the website's
// page and the app's screen said before, to the letter: the tests above still read it under its old name.
describe("deleting an account: the sentences as areas, to the letter", () => {
  const source = (path: string) => readFileSync(path, "utf8");
  const said = DELETE_WORDS;
  const when = new Date("2026-12-04T18:00:00.000Z");
  const asked = { day: "2026-12-05", inWriting: false };
  const written = { day: "2026-12-05", inWriting: true };

  it("names, labels and ways on (the area \"delete-account\")", () => {
    expect(DELETE_ACCOUNT_WORDS).toEqual({
      title: "Delete my account",
      toMembership: "Open the membership's page",
      codeLabel: "A code from my authenticator app",
      noAnswer: "We could not confirm that your account was deleted. Check your email, or write to {supportEmail}.",
      back: "Back to my account",
      logIn: "Sign in to delete my account",
      cannotLogIn: "If you cannot sign in, write to {supportEmail} from the account's email address.",
      yourCustomer: "your customer",
    });
    expect([said.title, said.link, said.toMembership, said.codeLabel, said.back, said.logIn]).toEqual(["Delete my account", "Delete my account", "Open the membership's page", "A code from my authenticator app", "Back to my account", "Sign in to delete my account"]);
    expect(said.cannotLogIn("support@connect.example")).toBe("If you cannot sign in, write to support@connect.example from the account's email address.");
    // What stands in another area already is read from there: a sentence stands once.
    expect([said.passwordLabel, said.toEarnings, said.done]).toEqual(["Password", "My earnings", "Your account is deleted. We have sent you an email that says so."]);
    expect(sentencesOf(DELETE_ACCOUNT_WORDS).map((one) => one.english)).not.toEqual(expect.arrayContaining(["Password"]));
  });

  it("why nothing was deleted (the area \"delete-account-refusals\")", () => {
    expect(DELETE_ACCOUNT_REFUSALS).toEqual({
      noTick: "Please tick the box first.",
      wrongPassword: "That password is not right. Nothing was deleted.",
      wrongCode: "That code is not right. Nothing was deleted.",
      tooManyTries: "Too many wrong tries. Please try again in an hour. Nothing was deleted.",
      noPassword: 'You sign in with Google or Facebook, so there is no password to confirm with. To add one, sign out and use "Forgot password" on the sign-in page. Then come back here.',
      off: "Deleting an account is not available right now. Nothing was deleted.",
      failed: "Something went wrong. Nothing was deleted. Please try again.",
    });
    // The press hands back a refusal that knows its sentence (a ProfileError, which is one); its English is the sentence, as before.
    const refused = new Refusal(DELETE_ACCOUNT_REFUSALS.wrongPassword);
    expect(refused.message).toBe("That password is not right. Nothing was deleted.");
    expect(isRefusal(refused, DELETE_ACCOUNT_REFUSALS.wrongPassword)).toBe(true);
    expect(refusalAreas()).toContain("delete-account-refusals");
    expect(refusalSaid(refused, "de")).toBe(refused.message);
  });

  it("what the website alone says (the area \"delete-account-web-terms\")", () => {
    expect(DELETE_ACCOUNT_WEB_TERMS).toEqual({
      supportsEnd: "Your monthly contributions end, and a contribution or a tip that is only held is let go.",
      projectDown: "Your project is taken down.",
      projectRemoved: "Your project's name, posts and pictures are removed. Contributions that were paid are kept as payment records.",
    });
  });

  it("a request to cancel within 14 days that is on record: the membership page's own sentence, with the place of its button", () => {
    // What the screen glued before: the member's sentence, with "here." made "on the membership's page.".
    expect(said.fourteenAsked(asked)).toBe(MEMBER_WORDS.fourteenFor("", asked, "on the membership's page"));
    expect(said.fourteenAsked(written)).toBe(MEMBER_WORDS.fourteenFor("", written, "on the membership's page"));
    expect(DELETE_ACCOUNT_TERMS.fourteenPressedThere).toBe(MEMBER_TERMS.fourteenPressed.replace(/here\.$/, "on the membership's page."));
    expect(DELETE_ACCOUNT_TERMS.fourteenWrittenThere).toBe(MEMBER_TERMS.fourteenWritten.replace(/here\.$/, "on the membership's page."));
    expect(said.fourteenAsked(asked)).toBe(
      "You pressed \"Cancel within 14 days\" on 2026-12-05 (UTC), in time, and it could not be finished yet. It is on record, so the 14 days cannot run out on it: we keep trying to finish it by ourselves, and you can press the button again on the membership's page.",
    );
    expect([said.fourteenOpen, said.fourteenFinishing, said.fourteenStopped("support@connect.example")]).toEqual([
      "If you want that, do it first, on the membership's page.",
      "Wait until the membership's page shows it finished. Deleting now ends the membership the ordinary way.",
      "Deleting your account does not finish it. Write to support@connect.example about it.",
    ]);
  });

  const nothing: WhatDeletingDoes = { inCall: false, calls: [], waitingRequests: 0, memberships: [], fourteen: [], host: null, photo: false };

  it("what happens now, line by line and in order, as the screen wrote it before", () => {
    expect(happensNow(nothing, said)).toEqual([["You are signed out everywhere and cannot sign in again."]]);
    const everything: WhatDeletingDoes = {
      inCall: true,
      calls: [
        { otherName: "Maya", other: "host", startsAt: when },
        { otherName: null, other: "host", startsAt: when },
        { otherName: null, other: "customer", startsAt: when },
      ],
      waitingRequests: 2,
      memberships: [
        { id: "m1", hostName: "Maya" },
        { id: "m2", hostName: null },
      ],
      fourteen: [],
      host: { members: 3, ready: [{ currency: "usd", cents: 2936 }], waiting: [{ currency: "usd", cents: 3116 }], payoutReady: true },
      photo: true,
    };
    expect(happensNow(everything, said)).toEqual([
      ["You are in a call right now. Deleting takes you out of it at once."],
      ["Your call with Maya on ", { time: "2026-12-04T18:00:00.000Z" }, " is cancelled. Nobody is charged for it."],
      ["Your call with your host on ", { time: "2026-12-04T18:00:00.000Z" }, " is cancelled. Nobody is charged for it."],
      ["Your call with your customer on ", { time: "2026-12-04T18:00:00.000Z" }, " is cancelled. Nobody is charged for it."],
      ["2 requests that are waiting are ended."],
      ["Your membership with Maya ends now. Membership time you had paid for and not used is paid back to your card."],
      ["Your membership with your host ends now. Membership time you had paid for and not used is paid back to your card."],
      ["Your host page is taken down. Your membership ends for your 3 members, and they are told."],
      ["Your photo is deleted."],
      ["You are signed out everywhere and cannot sign in again."],
    ]);
    expect(happensNow({ ...nothing, waitingRequests: 1, host: { members: 0, ready: [], waiting: [], payoutReady: false } }, said)).toEqual([["1 request that is waiting is ended."], ["Your host page is taken down."], ["You are signed out everywhere and cannot sign in again."]]);
    expect(happensNow({ ...nothing, host: { members: 1, ready: [], waiting: [], payoutReady: false } }, said)[0]).toEqual(["Your host page is taken down. Your membership ends for your 1 member, and they are told."]);
    // The earnings sentence, and the sentences for everyone and for a host.
    expect(earningsSentence(everything, said)).toBe(DELETE_WORDS.earnings("$29.36", "$31.16", true));
    expect(earningsSentence(nothing, said)).toBeNull();
    expect(earningsSentence({ ...nothing, host: { members: 0, ready: [], waiting: [], payoutReady: true } }, said)).toBeNull();
    // Tom has earnings in two moneys (plans/182, part 12): each amount is written in each money by itself, the money
    // of his price today first, and the collection charge has no figure.
    const toms: WhatDeletingDoes = { ...nothing, host: { members: 0, ready: [{ currency: "usd", cents: 30000 }, { currency: "aud", cents: 12000 }], waiting: [{ currency: "aud", cents: 3116 }], payoutReady: true } };
    expect(earningsSentence(toms, said)).toBe(DELETE_WORDS.earnings("$300.00 + A$120.00", "A$31.16", true, true));
    expect(earningsSentence(toms, said)).toContain("$300.00 + A$120.00 ready and A$31.16 not ready yet.");
    expect(earningsSentence(toms, said)).not.toMatch(/25 cents|420/);
    // A side with nothing reads as nothing in her first money, never in another one.
    expect(earningsSentence({ ...nothing, host: { members: 0, ready: [], waiting: [{ currency: "aud", cents: 3116 }], payoutReady: true } }, said)).toBe(DELETE_WORDS.earnings("A$0.00", "A$31.16", true, true));
    expect(earningsSentence({ ...nothing, host: { members: 0, ready: [{ currency: "aud", cents: 12000 }], waiting: [], payoutReady: false } }, said)).toBe(DELETE_WORDS.earnings("A$120.00", "A$0.00", false));
    // US dollars alone, one side empty: as it always was.
    expect(earningsSentence({ ...nothing, host: { members: 0, ready: [{ currency: "usd", cents: 2936 }], waiting: [], payoutReady: true } }, said)).toBe(DELETE_WORDS.earnings("$29.36", "$0.00", true));
    expect(generalSentences(nothing, said)).toEqual([
      "Deleting your account cancels no money you owe and stops no bank dispute. A payment made in the past can still be disputed by a customer's bank.",
      `If ${APP_NAME} has asked you to choose or answer something by a deadline, do it on the website first. A choice you already made stands. Where you do not choose in time, ${APP_NAME} answers for you.`,
    ]);
    expect(generalSentences(everything, said)[2]).toBe(`After deleting you can still tell us that you think a take-back is wrong: write to ${SUPPORT_EMAIL} from the account's email address.`);
  });

  it("the lines about \"Cancel within 14 days\" read as the screen glued them before", () => {
    const member = memberSaid(ENGLISH_MEMBER, "en");
    // Nothing on record yet: the membership page's own words, whole.
    const open: WhatDeletingDoes = { ...nothing, fourteen: [{ is: "open", membershipId: "m1", hostName: "Maya", lastDay: "2027-01-05", asked: null, held: true }] };
    expect(fourteenLines(open, said, member)).toEqual([{ words: [`${MEMBER_WORDS.fourteenFor("2027-01-05", null, "on the membership's page")} `, ...MEMBER_WORDS.fourteenWhat("Maya", true)], then: "If you want that, do it first, on the membership's page.", membershipId: "m1" }]);
    expect(fourteenLines(open, said, member)[0].words[0]).toBe('"Cancel within 14 days" is for a new membership, until the end of Jan 5, 2027 (UTC). ');
    // A request the helper is finishing, for a host who may not be named.
    const finishing: WhatDeletingDoes = { ...nothing, fourteen: [{ is: "open", membershipId: "m1", hostName: null, lastDay: "2027-01-05", asked, held: false }] };
    expect(fourteenLines(finishing, said, member)).toEqual([
      { words: [`${MEMBER_WORDS.fourteenFor("2027-01-05", asked, "on the membership's page")} `, ...MEMBER_WORDS.fourteenWhat("your host", false)], then: "Wait until the membership's page shows it finished. Deleting now ends the membership the ordinary way.", membershipId: "m1" },
    ]);
    // A request a rule stops for now: the membership page's own sentence with the rule's, and where to write.
    const stopped: WhatDeletingDoes = { ...nothing, fourteen: [{ is: "stopped", asked: written, blockedBy: FOURTEEN_DAYS_TERMS.bank, blockedWhy: "bank" }] };
    expect(fourteenLines(stopped, said, member)).toEqual([{ words: [MEMBER_WORDS.fourteenBlocked(written, FOURTEEN_DAYS_TERMS.bank)], then: `Deleting your account does not finish it. Write to ${SUPPORT_EMAIL} about it.`, membershipId: null }]);
  });

  // A made-up German: its entries stand in another order than the English ones, and so do the blanks inside them.
  const TERMS_DE = translated(DELETE_ACCOUNT_TERMS, {
    members: [DELETE_ACCOUNT_TERMS.members, "{count, plural, one {# Mitglied wird} other {# Mitglieder werden}} informiert, und deine Mitgliedschaft endet."],
    call: [DELETE_ACCOUNT_TERMS.call, "Am <when></when> fällt dein Gespräch mit {name} aus. Niemand zahlt dafür."],
    earningsReady: [DELETE_ACCOUNT_TERMS.earningsReady, "Noch nicht abgeholt: {waiting} noch nicht bereit und {ready} bereit."],
    lead: [DELETE_ACCOUNT_TERMS.lead, "Für immer: dein Konto bei {app} wird gelöscht."],
    "wiped.0": [DELETE_ACCOUNT_TERMS.wiped[0], "Wir entfernen deinen Namen binnen {days, plural, one {# Tag} other {# Tagen}}."],
    fourteenStopped: [DELETE_ACCOUNT_TERMS.fourteenStopped, "Schreib an {supportEmail}: Löschen schließt es nicht ab."],
  });
  const WORDS_DE = translated(DELETE_ACCOUNT_WORDS, { yourCustomer: [DELETE_ACCOUNT_WORDS.yourCustomer, "deinem Kunden"], title: [DELETE_ACCOUNT_WORDS.title, "Mein Konto löschen"] });
  const german = deleteSaid({ ...ENGLISH_DELETE, words: WORDS_DE, terms: TERMS_DE, yourHost: "deinem Host", password: "Passwort" }, "de");

  it("a translated sentence may put its moment, its count and its blanks elsewhere; a sentence that waits stays English", () => {
    expect([german.title, german.link, german.passwordLabel]).toEqual(["Mein Konto löschen", "Mein Konto löschen", "Passwort"]);
    expect(german.lead).toBe(`Für immer: dein Konto bei ${APP_NAME} wird gelöscht.`);
    expect(german.call("Maya", when)).toEqual(["Am ", { time: "2026-12-04T18:00:00.000Z" }, " fällt dein Gespräch mit Maya aus. Niemand zahlt dafür."]);
    expect([german.members(1), german.members(3)]).toEqual(["1 Mitglied wird informiert, und deine Mitgliedschaft endet.", "3 Mitglieder werden informiert, und deine Mitgliedschaft endet."]);
    expect(german.earnings("$29.36", "$31.16", true)).toBe("Noch nicht abgeholt: $31.16 noch nicht bereit und $29.36 bereit.");
    expect(german.wiped[0]).toBe("Wir entfernen deinen Namen binnen 30 Tagen.");
    expect(german.fourteenStopped("support@connect.example")).toBe("Schreib an support@connect.example: Löschen schließt es nicht ab.");
    // Waiting: English, with its count read the English way.
    expect([german.requests(1), german.requests(0)]).toEqual(["1 request that is waiting is ended.", "0 requests that are waiting are ended."]);
    expect(german.wiped.slice(1)).toEqual(said.wiped.slice(1));
    expect(german.earnings("$29.36", "$31.16", false)).toBe(said.earnings("$29.36", "$31.16", false));
  });

  it("a stand-in for a name follows the language of the sentence it stands in", () => {
    // The call's sentence is translated: the reader's own stand-ins.
    expect([german.callOther("host"), german.callOther("customer")]).toEqual(["deinem Host", "deinem Kunden"]);
    // The membership's sentence still waits: the English stand-in, so nobody reads half of each.
    expect(german.membershipHost).toBe("your host");
    expect(happensNow({ ...nothing, calls: [{ otherName: null, other: "customer", startsAt: when }], memberships: [{ id: "m1", hostName: null }] }, german).slice(0, 2)).toEqual([
      ["Am ", { time: "2026-12-04T18:00:00.000Z" }, " fällt dein Gespräch mit deinem Kunden aus. Niemand zahlt dafür."],
      ["Your membership with your host ends now. Membership time you had paid for and not used is paid back to your card."],
    ]);
    // A test server marks what waits: the stand-in inside a marked sentence is the English one.
    const marked = deleteSaid({ ...ENGLISH_DELETE, words: translated(DELETE_ACCOUNT_WORDS, {}, true), terms: translated(DELETE_ACCOUNT_TERMS, {}, true), yourHost: "‹your host›" }, "de");
    expect([marked.callOther("host"), marked.callOther("customer"), marked.membershipHost]).toEqual(["your host", "your customer", "your host"]);
    expect(marked.membership(marked.membershipHost)).toBe("‹Your membership with your host ends now. Membership time you had paid for and not used is paid back to your card.›");
  });

  it("the lines about the 14 days are said with a member's own sentences in the reader's language", () => {
    const memberDe = memberSaid({ ...ENGLISH_MEMBER, terms: translated(MEMBER_TERMS, { fourteenBlockedWritten: [MEMBER_TERMS.fourteenBlockedWritten, "Deine Anfrage vom {day} (UTC) ist vermerkt."] }), fourteen: translated(FOURTEEN_DAYS_TERMS, { bank: [FOURTEEN_DAYS_TERMS.bank, "Die Bank prüft eine Zahlung."] }) }, "de");
    const stopped: WhatDeletingDoes = { ...nothing, fourteen: [{ is: "stopped", asked: written, blockedBy: FOURTEEN_DAYS_TERMS.bank, blockedWhy: "bank" }] };
    expect(fourteenLines(stopped, german, memberDe)).toEqual([{ words: ["Deine Anfrage vom 2026-12-05 (UTC) ist vermerkt. Die Bank prüft eine Zahlung."], then: `Schreib an ${SUPPORT_EMAIL}: Löschen schließt es nicht ab.`, membershipId: null }]);
  });
});

describe("deleting an account: where the sentences stand", () => {
  const source = (path: string) => readFileSync(path, "utf8");
  const mine: Area[] = ["delete-account", "delete-account-terms", "delete-account-web-terms", "delete-account-refusals"];

  it("the areas are these objects, hold sentences only, and stand together in the order they were added", () => {
    expect(mine.map((area) => AREAS[area])).toEqual([DELETE_ACCOUNT_WORDS, DELETE_ACCOUNT_TERMS, DELETE_ACCOUNT_WEB_TERMS, DELETE_ACCOUNT_REFUSALS]);
    expect(mine.map((area) => sentencesOf(AREAS[area]).length)).toEqual([8, 28, 3, 7]);
    const names = Object.keys(AREAS);
    expect(names.slice(names.indexOf("delete-account"), names.indexOf("delete-account") + 5)).toEqual([...mine, "paused-account-terms"]);
  });

  it("what the person goes ahead on stands in the areas a round of translating can leave out, and nowhere else", () => {
    // That it cannot be undone, what is removed and kept, what happens to money, memberships and calls, the box and the button.
    const terms = sentencesOf(DELETE_ACCOUNT_TERMS).map((one) => one.english);
    for (const sentence of [DELETE_WORDS.tick, DELETE_WORDS.button, DELETE_WORDS.general[0], DELETE_WORDS.hostPage, DELETE_WORDS.photo, DELETE_WORDS.signedOut, ...DELETE_WORDS.wiped.slice(1)]) expect(terms, sentence).toContain(sentence);
    expect(sentencesOf(DELETE_ACCOUNT_WORDS).filter((one) => /cannot be undone|removed|kept|ends|cancelled|paid back|for good/.test(one.english))).toEqual([]);
  });

  it("each sentence stands once: but for the page's name and one refusal that repeats a label", () => {
    const found: string[] = [];
    for (const area of mine) {
      for (const { name, english } of sentencesOf(AREAS[area])) {
        for (const other of Object.keys(AREAS) as Area[]) {
          if (other === area) continue;
          for (const theirs of sentencesOf(AREAS[other])) if (theirs.english === english) found.push(`${area}.${name} = ${other}.${theirs.name}`);
        }
      }
    }
    // "Delete my account" is also the last link of the website's account page, in an area the door never reads;
    // "Please tick the box first." is a refusal here and a label of the identity check (refusals are looked up in their own areas only).
    expect(found).toEqual(["delete-account.title = account-web.deleteLink", "delete-account-refusals.noTick = id-check.app.tickFirst"]);
    // No refusal of it stands in another area made for refusals.
    const others = new Set(refusalAreas().filter((area) => area !== "delete-account-refusals").flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)));
    expect(sentencesOf(DELETE_ACCOUNT_REFUSALS).filter((one) => others.has(one.english))).toEqual([]);
  });

  it("nothing the phone apps are sent names a project, a contribution, a diary or a tip; the website's three sentences are the website's alone", () => {
    for (const { english } of [...sentencesOf(DELETE_ACCOUNT_WORDS), ...sentencesOf(DELETE_ACCOUNT_TERMS), ...sentencesOf(DELETE_ACCOUNT_REFUSALS)]) expect(english).not.toMatch(/project|contribut|diary|\btips?\b/i);
    // The door, its address and what makes the sentences for it never read the website's area or its file.
    for (const file of ["src/lib/app-door/delete-account.ts", "src/app/api/app/account/delete/route.ts", "src/lib/app-door/start.ts", "src/lib/profiles/delete-said.ts", "src/lib/profiles/delete-lines.ts", "src/lib/profiles/deleting.ts", "src/lib/profiles/delete-words.ts"]) {
      expect(source(file), file).not.toMatch(/delete-account-web-terms"\)|delete-web-terms"|DELETE_ACCOUNT_WEB_TERMS/);
    }
    // The apps carry none of these areas: every sentence reaches them through the door.
    const carried = source("mobile/src/lib/words.ts");
    for (const piece of ["delete-account", "delete-words", "delete-web-terms", "DELETE_ACCOUNT"]) expect(carried, piece).not.toContain(piece);
    expect(source("mobile/src/app/delete-account.tsx")).not.toMatch(/useWords|wordsNow/);
  });

  it("the website's page, its press, the door and its address say them in the reader's language, and write no sentence themselves", () => {
    const page = source("src/app/account/delete/page.tsx");
    for (const piece of ['words(await viewerLanguage(), "delete-account").title', "const { said, member } = deleteSaidIn(language);", 'const web = words(language, "delete-account-web-terms");', "happensNow(what, said)", "fourteenLines(what, said, member)", "generalSentences(what, said)", "{web.supportsEnd}", "{web.projectDown}", "{web.projectRemoved}", 'words(language, "delete-account-refusals").noPassword', "{said.back}"]) expect(page, piece).toContain(piece);
    expect(page).not.toMatch(/DELETE_WORDS|Your project|Your monthly|Back to my account/);
    const press = source("src/app/account/delete/actions.ts");
    for (const piece of ["const language = await viewerLanguage();", "refusalSaid(outcome.refused, language)", 'words(language, "delete-account-refusals").failed']) expect(press, piece).toContain(piece);
    const door = source("src/lib/app-door/delete-account.ts");
    for (const piece of ["deleteSaidIn(language)", "happensNow(what, said)", "fourteenLines(what, said, member)", 'words(language, "sign-in").accountDeleted']) expect(door, piece).toContain(piece);
    expect(door).not.toMatch(/DELETE_WORDS/);
    const address = source("src/app/api/app/account/delete/route.ts");
    for (const piece of ["deleteAccountFor(asked.person!, asked.language)", 'refuseWith("not_valid", outcome.refused, asked.language)', 'words(asked.language, "delete-account-refusals").off, undefined, asked.language)', 'words(asked.language, "delete-account-refusals").failed, undefined, asked.language)']) expect(address, piece).toContain(piece);
    // The name of the button that leads to the screen, in the apps' opening answer.
    expect(source("src/lib/app-door/start.ts")).toContain('deleteAccountLabel: asked.switches.accountDeletion ? words(asked.language, "delete-account").title : null');
  });

  it("what is saved stays English: the names a removed account leaves behind, and the reason of a deleted account", () => {
    expect(source("src/lib/profiles/wiped-names.ts")).toContain('export const DELETED_NAME = "A deleted account";');
    expect(source("src/lib/profiles/wiped-names.ts")).toContain('export const DELETED_PROJECT = "A deleted project";');
    expect(source("src/lib/profiles/closing.ts")).toContain('export const DELETED_BY_OWNER = "Deleted by its owner.";');
  });
});

// plans/171, part 5, piece 5j: the two emails are written for the person who deleted, in their language. English is
// to the letter what it was; German is a made-up translation (no language has one yet).
describe("the two emails of a deleted account, for the person who receives them", () => {
  const D = DELETING_EMAILS;
  const SUPPORT = "support@connect.example";
  const FOOTER = `—\n${APP_NAME} · questions: ${SUPPORT}`;
  const GERMAN: DeletingSaid = {
    deleting: translated(DELETING_EMAILS, {
      deletedSubject: [D.deletedSubject, "Dein Konto bei {app} ist gelöscht"],
      deletedClosed: [D.deletedClosed, "Niemand kann sich mehr anmelden. Du hast dein Konto bei {app} gelöscht."],
      deletedEndedPhoto: [D.deletedEndedPhoto, "Dein Foto ist gelöscht. Anfragen, Anrufe und Mitgliedschaften sind beendet."],
      deletedHost: [D.deletedHost, "Schreib von der Adresse des Kontos an {supportEmail}, wenn du eine Rückbuchung für falsch hältst."],
      deletedDetails: [D.deletedDetails, "Innerhalb von {days, plural, one {# Tag} other {# Tagen}} entfernen wir deine Angaben."],
      deletedReference: [D.deletedReference, "{reference}: nenne diese Nummer, wenn du uns schreibst."],
      removedSubject: [D.removedSubject, "Deine Angaben sind bei {app} entfernt"],
      removedDone: [D.removedDone, "Wir haben deine Angaben entfernt. Du hattest dein Konto bei {app} gelöscht."],
      removedLast: [D.removedLast, "Das ist die letzte E-Mail von {app} an diese Adresse."],
      removedReference: [D.removedReference, "{reference}: nenne diese Nummer, wenn du uns dazu schreibst."],
    }),
    cards: "Deine Karten sind bei Stripe entfernt.",
    frame: emailFrameIn(translated(EMAIL_FRAME, { hi: [EMAIL_FRAME.hi, "Hallo {name},"], hello: [EMAIL_FRAME.hello, "Guten Tag,"], footer: [EMAIL_FRAME.footer, "Fragen: {supportEmail} · {app}"] }), "de"),
    language: "de",
  };

  it("their sentences are a part of the area \"profile-email-terms\"; the paragraph about saved cards is the screen's own", () => {
    expect(PROFILE_EMAIL_TERMS.deleting).toBe(DELETING_EMAILS);
    expect(ENGLISH_DELETING.cards).toBe("Your saved cards are removed at Stripe. A payout account at Stripe stays open, so that money can still reach you.");
    expect(DELETE_ACCOUNT_TERMS.wiped).toContain(ENGLISH_DELETING.cards);
    expect(sentencesOf(DELETING_EMAILS).map((one) => one.english)).not.toContain(ENGLISH_DELETING.cards);
  });

  it("English, to the letter: the email at the lock for a customer with a photo, and for a host without", () => {
    const ended = "Requests that were waiting are ended, and calls that had not started are cancelled at no charge to anyone. Memberships you were part of have ended.";
    const money = "Deleting your account cancelled no money you owe and stopped no bank dispute. A payment made in the past can still be disputed by a customer's bank.";
    const details = "Your details are removed within 30 days. If a payment you were part of still has something open then (money on its way, a bank dispute, or money owed back after a refund), your name, your email address and the records of that payment are kept until it is closed. The same goes for a call with a refund request that still needs an answer or a report we have not closed. A refund request or a report that is needed for a legal claim, a complaint or a request from an authority is kept, with its emails, until that is over. A second email tells you when we have finished removing your details.";
    const end = `Your saved cards are removed at Stripe. A payout account at Stripe stays open, so that money can still reach you.\n\nIf you write to us about this account, name this reference: account-123\n\n${FOOTER}`;
    expect(deletedEmail({ name: "Ben", reference: "account-123", supportEmail: SUPPORT, photoDeleted: true })).toEqual({
      subject: `You deleted your ${APP_NAME} account`,
      text: `Hi Ben,\n\nYou deleted your ${APP_NAME} account. It is closed, and nobody can sign in to it.\n\n${ended} Your photo is deleted.\n\n${money}\n\n${details}\n\n${end}`,
    });
    expect(deletedEmail({ name: "Maya", reference: "account-123", supportEmail: SUPPORT, photoDeleted: false, host: true }).text).toBe(
      `Hi Maya,\n\nYou deleted your ${APP_NAME} account. It is closed, and nobody can sign in to it.\n\n${ended}\n\n${money}\n\nEarnings you had not collected are sent to your payout account at Stripe by themselves once they are ready, less the usual collection charge of 25 cents for each send. 25 cents or less is sent whole. An email tells you each time. You can still tell us that you think a take-back is wrong: write to ${SUPPORT} from the account's email address.\n\n${details}\n\n${end}`,
    );
  });

  it("English, to the letter: the last email", () => {
    expect(removedEmail({ reference: "account-123", supportEmail: SUPPORT })).toEqual({
      subject: `Your details have been removed from ${APP_NAME}`,
      text: `Hello,\n\nYou deleted your ${APP_NAME} account. We have now removed your details: your name, your email address, your photo, your sign-ins and what you wrote. Your saved cards are removed at Stripe. If you did an ID check, Stripe has been asked to remove its pictures, which can take Stripe a few days.\n\nWhat is kept: records of calls and payments, without your name, for as long as the law asks for them. Reports, and a picture we had to remove and report, are kept for as long as the privacy page says. A refund request or a report that is needed for a legal claim, a complaint or a request from an authority is kept with what was written in it, and with its emails, until that is over. A payout account at Stripe stays open; Stripe keeps what it must under its own duties.\n\nThis is the last email from ${APP_NAME} to this address. We have removed the address from your account. It can still appear inside a record we keep, such as a report or an email kept for a legal claim, a complaint or a request from an authority.\n\nIf you write to us about this, name this reference: account-123\n\n${FOOTER}`,
    });
  });

  it("a German person: both emails in their words, the days counted the German way, what waits in English", () => {
    const first = deletedEmail({ name: "Hana", reference: "account-123", supportEmail: SUPPORT, photoDeleted: true, host: true }, GERMAN);
    expect(first.subject).toBe(`Dein Konto bei ${APP_NAME} ist gelöscht`);
    expect(first.text.split("\n\n")).toEqual([
      "Hallo Hana,",
      `Niemand kann sich mehr anmelden. Du hast dein Konto bei ${APP_NAME} gelöscht.`,
      "Dein Foto ist gelöscht. Anfragen, Anrufe und Mitgliedschaften sind beendet.",
      D.deletedMoney,
      `Schreib von der Adresse des Kontos an ${SUPPORT}, wenn du eine Rückbuchung für falsch hältst.`,
      "Innerhalb von 30 Tagen entfernen wir deine Angaben.",
      "Deine Karten sind bei Stripe entfernt.",
      "account-123: nenne diese Nummer, wenn du uns schreibst.",
      `—\nFragen: ${SUPPORT} · ${APP_NAME}`,
    ]);
    // Without a photo the paragraph waits for its translation: English.
    expect(deletedEmail({ name: "Hana", reference: "account-123", supportEmail: SUPPORT, photoDeleted: false }, GERMAN).text.split("\n\n")[2]).toBe(D.deletedEnded);
    expect(removedEmail({ reference: "account-123", supportEmail: SUPPORT }, GERMAN)).toEqual({
      subject: `Deine Angaben sind bei ${APP_NAME} entfernt`,
      text: ["Guten Tag,", `Wir haben deine Angaben entfernt. Du hattest dein Konto bei ${APP_NAME} gelöscht.`, D.removedKept, `Das ist die letzte E-Mail von ${APP_NAME} an diese Adresse.`, "account-123: nenne diese Nummer, wenn du uns dazu schreibst.", `—\nFragen: ${SUPPORT} · ${APP_NAME}`].join("\n\n"),
    });
  });
});
