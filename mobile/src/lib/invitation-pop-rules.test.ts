import { invitationIn, mayShowOn, shownFrom, withShown } from "./invitation-pop-rules";

const invitation = {
  inviteId: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a70",
  membershipId: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a71",
  title: "You are invited to join Maya's inner circle",
  words: ["$160.00 a month for 2 hours of talk time with Maya. The invitation is open until ", { time: "2026-12-15T23:03:00.000Z" }, ". Nothing is charged unless you join."],
  see: "See the invitation",
  notNow: "Not now",
};

describe("the invitation in the server's answer", () => {
  it("is taken when it is whole", () => {
    expect(invitationIn({ invitation })).toEqual(invitation);
  });
  it("is none for 'none' and for an answer that cannot be read", () => {
    expect(invitationIn({ invitation: null })).toBeNull();
    expect(invitationIn(null)).toBeNull();
    expect(invitationIn({})).toBeNull();
    expect(invitationIn({ invitation: { ...invitation, inviteId: "x" } })).toBeNull();
    expect(invitationIn({ invitation: { ...invitation, membershipId: undefined } })).toBeNull();
    expect(invitationIn({ invitation: { ...invitation, title: " " } })).toBeNull();
    expect(invitationIn({ invitation: { ...invitation, words: [] } })).toBeNull();
    expect(invitationIn({ invitation: { ...invitation, words: [{ time: "soon" }] } })).toBeNull();
    expect(invitationIn({ invitation: { ...invitation, notNow: "" } })).toBeNull();
  });
});

describe("the invitations this phone has shown", () => {
  it("are read from what the phone kept, and anything else is none", () => {
    expect(shownFrom(null)).toEqual([]);
    expect(shownFrom("not a list")).toEqual([]);
    expect(shownFrom('{"a":1}')).toEqual([]);
    expect(shownFrom('["a",2,"b"]')).toEqual(["a", "b"]);
  });
  it("get one more, once, and only the last twenty are kept", () => {
    expect(shownFrom(withShown(["a"], "b"))).toEqual(["a", "b"]);
    expect(shownFrom(withShown(["a", "b"], "a"))).toEqual(["b", "a"]);
    const many = Array.from({ length: 25 }, (_, index) => `i${index}`);
    const kept = shownFrom(withShown(many, "new"));
    expect(kept).toHaveLength(20);
    expect(kept.at(-1)).toBe("new");
  });
});

describe("where the box may come up", () => {
  it("waits during a call, and is not needed on the invitation's own screen", () => {
    expect(mayShowOn("/room/0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a72", invitation.membershipId)).toBe("wait");
    expect(mayShowOn(`/memberships/${invitation.membershipId}`, invitation.membershipId)).toBe("seen");
    expect(mayShowOn("/results", invitation.membershipId)).toBe("show");
    expect(mayShowOn("/", invitation.membershipId)).toBe("show");
  });
});
