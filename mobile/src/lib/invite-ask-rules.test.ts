import { inviteAskOf } from "./invite-ask-rules";

const ask = { title: "Invite Sam Lee to be my member?", what: "My members pay $60.00 a month and have 2 hours of talk time with me.", hint: "Add a message to Sam Lee (optional)", yes: "Invite", notNow: "Not now", max: 300 };

describe("what the button \"Invite Sam to my membership\" asks first (plans/195)", () => {
  it("is taken when it is whole, with nothing added", () => {
    expect(inviteAskOf(ask)).toEqual(ask);
    expect(inviteAskOf({ ...ask, more: "x" })).toEqual(ask);
  });
  it("is none when a word is missing or the longest message is no sensible number: the button then invites at once", () => {
    expect(inviteAskOf(null)).toBeNull();
    expect(inviteAskOf(undefined)).toBeNull();
    expect(inviteAskOf("ask")).toBeNull();
    for (const word of ["title", "what", "hint", "yes", "notNow"]) expect(inviteAskOf({ ...ask, [word]: " " })).toBeNull();
    for (const max of [0, -1, 1.5, "300", 5000, undefined]) expect(inviteAskOf({ ...ask, max })).toBeNull();
  });
});
