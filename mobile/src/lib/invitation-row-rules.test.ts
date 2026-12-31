import { invitationRowOf } from "./invitation-row-rules";

const row = { inviteId: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a70", membershipId: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a71", handle: "maya", name: "Maya", photoId: null, title: "Maya personally invited you to become a member", open: "See the invitation" };

describe("the home row of an open invitation (plans/195)", () => {
  it("is taken when it is whole, with or without her picture", () => {
    expect(invitationRowOf(row)).toEqual(row);
    expect(invitationRowOf({ ...row, photoId: "p1" })).toEqual({ ...row, photoId: "p1" });
  });
  it("is none for 'none', for a server from before it, and for a row that cannot be read", () => {
    expect(invitationRowOf(null)).toBeNull();
    expect(invitationRowOf(undefined)).toBeNull();
    expect(invitationRowOf([row])).toBeNull();
    expect(invitationRowOf({ ...row, inviteId: "x" })).toBeNull();
    expect(invitationRowOf({ ...row, membershipId: "" })).toBeNull();
    expect(invitationRowOf({ ...row, photoId: 3 })).toBeNull();
    // Without her page there is nowhere for the button to lead.
    for (const word of ["handle", "name", "title", "open"]) expect(invitationRowOf({ ...row, [word]: "" })).toBeNull();
  });
});
