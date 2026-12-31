import { invitationIn, mayShowOn, shownFrom, withShown } from "./invitation-pop-rules";

const invitation = {
  inviteId: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a70",
  membershipId: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a71",
  title: "Maya personally invited you to become a member",
  message: null,
  words: ["The membership is $160.00 a month for 2 hours of talk time (70% off the regular price), and your bookings do not need approval. This invitation is open until ", { time: "2026-12-15T23:03:00.000Z" }, "."],
  accept: "Accept",
  decline: "Decline",
};

describe("the invitation in the server's answer", () => {
  it("is taken when it is whole", () => {
    expect(invitationIn({ invitation })).toEqual(invitation);
  });
  it("carries what the host wrote, with the name it is signed with (plans/195)", () => {
    const message = { words: "Sam, I loved our talk today.", from: "Maya" };
    expect(invitationIn({ invitation: { ...invitation, message } })).toEqual({ ...invitation, message });
    // A server that leaves it out sends an invitation without one.
    const { message: _none, ...without } = invitation;
    expect(invitationIn({ invitation: without })).toEqual(invitation);
    // Half a message is no invitation to show: never a quotation with nobody under it.
    expect(invitationIn({ invitation: { ...invitation, message: { words: "Hello", from: "" } } })).toBeNull();
    expect(invitationIn({ invitation: { ...invitation, message: { words: " ", from: "Maya" } } })).toBeNull();
    expect(invitationIn({ invitation: { ...invitation, message: "Hello" } })).toBeNull();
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
    expect(invitationIn({ invitation: { ...invitation, accept: "" } })).toBeNull();
    expect(invitationIn({ invitation: { ...invitation, decline: undefined } })).toBeNull();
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
