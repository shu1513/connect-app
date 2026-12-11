import type { AppDeleteAccount, AppStart } from "../../../src/lib/app-door/types";
import { deleteLink, deletionOn, forFront, isDeleteAccount, isDeleteDone, keepForFront } from "./delete-rules";
import { APP_NAME } from "../../../src/lib/home/app-name";

const whole: AppDeleteAccount = {
  title: "Delete your account",
  lead: `This deletes your ${APP_NAME} account for good. It cannot be undone.`,
  now: [["Your call with Maya on ", { time: "2026-12-04T18:00:00.000Z" }, " is cancelled. Nobody is charged for it."], ["You are signed out everywhere and cannot sign in again."]],
  fourteen: [{ words: ['"Cancel within 14 days" is for a new membership, until the end of 2026-12-09 (UTC). ', "It ", { bold: "ends your membership at once, for good" }, "."], then: "If you want that, do it first, on the membership's page.", membershipId: "membership-1", open: "Open the membership's page" }],
  earnings: 'Earnings you have not collected: $17.38 ready and $0.00 not ready yet. Collect what is ready first, under "Your earnings".',
  toEarnings: "Your earnings",
  general: ["Deleting your account cancels no money you owe and stops no bank dispute."],
  wiped: ["Within 30 days we remove your name, your email address, your photo and what you wrote."],
  tick: "I understand that this cannot be undone.",
  passwordLabel: "Your password",
  codeLabel: null,
  button: "Delete my account for good",
  noAnswer: "We could not confirm that your account was deleted. Check your email, or write to support@connect.example.",
};

describe("the screen before deleting an account", () => {
  it("\"Delete my account\" is in the app only when the server says so in so many words; a missing switch counts as off", () => {
    const start = (switches: unknown) => ({ updateNeeded: false, switches, me: null, termsVersion: "2026-11-rules", supportEmail: "support@connect.example" }) as AppStart;
    expect(deletionOn(start({ memberships: "off", tips: false, availableNow: true }))).toBe(false);
    expect(deletionOn(start({ memberships: "off", tips: false, availableNow: true, accountDeletion: false }))).toBe(false);
    expect(deletionOn(start({ memberships: "off", tips: false, availableNow: true, accountDeletion: "on" }))).toBe(false);
    expect(deletionOn(start({ memberships: "off", tips: false, availableNow: true, accountDeletion: true }))).toBe(true);
    expect(deletionOn(null)).toBe(false);
  });

  it("the button's name is the server's, and there is a button only with the switch on and a name", () => {
    const start = (accountDeletion: unknown, deleteAccountLabel?: unknown) => ({ updateNeeded: false, switches: { memberships: "off", tips: false, availableNow: true, accountDeletion }, deleteAccountLabel, me: null, termsVersion: "2026-11-rules", supportEmail: "support@connect.example" }) as AppStart;
    expect(deleteLink(start(true, "Delete my account"))).toBe("Delete my account");
    // Off, or a server that sends no name (or not a name): no button, and the app has no words of its own for one.
    expect(deleteLink(start(false, "Delete my account"))).toBeNull();
    expect(deleteLink(start(undefined, "Delete my account"))).toBeNull();
    for (const noName of [undefined, null, "", 7]) expect(deleteLink(start(true, noName))).toBeNull();
    expect(deleteLink(null)).toBeNull();
  });

  it("reads a whole answer: with and without a line about the 14 days, earnings, and a code", () => {
    expect(isDeleteAccount(whole)).toBe(true);
    expect(isDeleteAccount({ ...whole, fourteen: [], earnings: null, toEarnings: null })).toBe(true);
    expect(isDeleteAccount({ ...whole, codeLabel: "A code from your authenticator app" })).toBe(true);
    // A request that a rule stops has no way on: no number and no words for one.
    expect(isDeleteAccount({ ...whole, fourteen: [{ words: ["On record."], then: "Write to support@connect.example about it.", membershipId: null, open: null }] })).toBe(true);
  });

  it("treats half an answer as not reached: nobody presses 'delete' under half of what it does", () => {
    for (const missing of ["title", "lead", "now", "fourteen", "earnings", "toEarnings", "general", "wiped", "tick", "passwordLabel", "codeLabel", "button", "noAnswer"] as const) {
      const half: Record<string, unknown> = { ...whole };
      delete half[missing];
      expect([missing, isDeleteAccount(half)]).toEqual([missing, false]);
    }
    for (const bad of [null, "deleted", [], { ...whole, now: [] }, { ...whole, now: [[]] }, { ...whole, now: [[{ time: "not a moment" }]] }, { ...whole, tick: "" }, { ...whole, button: "" }, { ...whole, noAnswer: "" }, { ...whole, general: [3] }]) {
      expect(isDeleteAccount(bad)).toBe(false);
    }
  });

  it("the earnings sentence and its button come together, and so do a membership's number and the way to it", () => {
    expect(isDeleteAccount({ ...whole, toEarnings: null })).toBe(false);
    expect(isDeleteAccount({ ...whole, earnings: null })).toBe(false);
    expect(isDeleteAccount({ ...whole, fourteen: [{ ...whole.fourteen[0], open: null }] })).toBe(false);
    expect(isDeleteAccount({ ...whole, fourteen: [{ ...whole.fourteen[0], membershipId: null }] })).toBe(false);
  });

  it("the press counts as done only when the answer says so, whole, with its sentence", () => {
    expect(isDeleteDone({ done: true, said: "Your account is deleted. We have sent you an email that says so." })).toBe(true);
    for (const bad of [null, {}, { done: true }, { done: true, said: "" }, { done: false, said: "x" }, { done: "true", said: "x" }, { said: "x" }]) expect(isDeleteDone(bad)).toBe(false);
  });

  it("the sentence for the first screen is kept until that screen forgets it", () => {
    expect(forFront()).toBeNull();
    keepForFront("Your account is deleted. We have sent you an email that says so.");
    // Reading it changes nothing: a screen drawn twice reads the same.
    expect(forFront()).toBe("Your account is deleted. We have sent you an email that says so.");
    expect(forFront()).toBe("Your account is deleted. We have sent you an email that says so.");
    keepForFront(null);
    expect(forFront()).toBeNull();
  });
});
