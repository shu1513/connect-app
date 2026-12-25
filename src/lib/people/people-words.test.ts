import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MEMBERSHIP_REFUSALS } from "@/lib/membership/refusal-words";
import { CONTACTS_WORDS, membershipStanding, NAMELESS } from "./people-words";

// (The list "Hosts I follow" is said in the reader's language since plans/171, piece 2f: src/lib/home/following-words.test.ts.)
describe("the list of people, as the website and the app both say it", () => {
  it("the sentences the website's Contacts page has always shown, to the letter", () => {
    expect(CONTACTS_WORDS.title).toBe("People I have talked to");
    // No line under the title any more (the founder, 14 December 2026).
    expect("intro" in CONTACTS_WORDS).toBe(false);
    expect(CONTACTS_WORDS.none).toBe("Nobody yet. People appear here after a call you were both in.");
    expect([CONTACTS_WORDS.calls(1), CONTACTS_WORDS.calls(2), CONTACTS_WORDS.calls(11)]).toEqual(["1 call, the last on", "2 calls, the last on", "11 calls, the last on"]);
    expect(CONTACTS_WORDS.theirPage).toBe("View their page");
    expect(`${CONTACTS_WORDS.invitedBefore} [the moment]${CONTACTS_WORDS.invitedAfter}`).toBe("Invited to your membership. The invitation is open until [the moment].");
    expect(CONTACTS_WORDS.takeBack).toBe("Take the invitation back");
    expect(CONTACTS_WORDS.joining).toBe("Joining");
    expect(CONTACTS_WORDS.member).toBe("Member");
    expect(CONTACTS_WORDS.pausedMember).toBe("Paused member");
    expect(CONTACTS_WORDS.invite("Ben")).toBe("Invite Ben to my membership");
    expect(CONTACTS_WORDS.invited).toBe("Invited. They have 24 hours to join, and a place is kept for them until then. They got an email, and see the invitation on your page.");
    expect(CONTACTS_WORDS.takenBack).toBe("The invitation was taken back. Its place is free again, and they were told.");
    expect(CONTACTS_WORDS.wentWrong).toBe("Something went wrong. Nothing was changed. Please try again.");
    expect(CONTACTS_WORDS.seeInvitations).toBe("See them, or take one back");
  });

  it("which line about a membership one person gets: chosen as the website's page always chose it", () => {
    const now = new Date("2026-11-30T12:00:00Z");
    const later = new Date("2026-12-01T10:00:00Z");
    const link = (status: string, inviteExpiresAt: Date | null = null) => ({ id: "membership-1", status, inviteId: "invite-1", inviteExpiresAt });
    // Nothing between the two: the button to invite, if she can invite; otherwise nothing at all.
    expect(membershipStanding(null, true, now)).toEqual({ kind: "invite" });
    expect(membershipStanding(null, false, now)).toBeNull();
    // An open invitation, with the row and the invitation it is.
    expect(membershipStanding(link("invited", later), true, now)).toEqual({ kind: "invited", membershipId: "membership-1", inviteId: "invite-1", expiresAt: later });
    expect(membershipStanding(link("invited", later), false, now)).toEqual({ kind: "invited", membershipId: "membership-1", inviteId: "invite-1", expiresAt: later });
    // One that has run out and was not tidied away yet reads as no invitation: she can invite again, if she can invite.
    expect(membershipStanding(link("invited", now), true, now)).toEqual({ kind: "invite" });
    expect(membershipStanding(link("invited", new Date("2026-11-29T12:00:00Z")), false, now)).toBeNull();
    expect(membershipStanding(link("invited", null), true, now)).toEqual({ kind: "invite" });
    // A member in every state, whether or not she can invite.
    for (const canInvite of [true, false]) {
      expect(membershipStanding(link("joining"), canInvite, now)).toEqual({ kind: "joining" });
      expect(membershipStanding(link("active"), canInvite, now)).toEqual({ kind: "member" });
      expect(membershipStanding(link("unpaid"), canInvite, now)).toEqual({ kind: "member" });
      expect(membershipStanding(link("paused"), canInvite, now)).toEqual({ kind: "paused" });
    }
  });

  it("what someone is called whose name may not be shown", () => {
    expect(NAMELESS).toEqual({ customer: { name: "A customer", inWords: "this customer" }, host: { name: "A host", inWords: "this host" } });
    expect(CONTACTS_WORDS.invite(NAMELESS.customer.inWords)).toBe("Invite this customer to my membership");
  });

  it("the website's own files read these sentences from here", () => {
    // The list and the page about one person say their own in the reader's language since plans/171, piece 3t (the
    // area "people": src/lib/home/people-words.test.ts). What a host reads about a membership from that page is said
    // in her language too since part 4, piece 4d (the area "host-membership": `hostSaidIn`): the pages read none of
    // it from the old English object any more, which is kept for the check scripts.
    const contacts = readFileSync("src/app/contacts/page.tsx", "utf8");
    expect(contacts).toContain("standingWord(membershipStanding(");
    const membership = readFileSync("src/app/contacts/membership.tsx", "utf8");
    for (const piece of ["said.invitedOpen(standing.expiresAt)", "said.takeBackInvitation", "people.joining", "people.member", "said.memberSinceDay(since)", "people.pausedMember", "said.invite(() => props.name)", "said.manage"]) expect(membership, piece).toContain(piece);
    expect(membership).toContain("membershipStanding(props.link, props.canInvite, props.now)");
    const contactActions = readFileSync("src/app/contacts/actions.ts", "utf8");
    for (const piece of ["hostSaidIn(language).invited", "hostSaidIn(language).invitationTakenBack", 'words(language, "call").wentWrong', "hostRefusalSaid(error, language)"]) expect(contactActions, piece).toContain(piece);
    expect(readFileSync("src/app/host/membership.tsx", "utf8")).toContain("said.seeInvitations");
    for (const page of [membership, contactActions, readFileSync("src/app/host/membership.tsx", "utf8")]) expect(page).not.toContain("CONTACTS_WORDS");
    // The old object says the same English, each entry built on its area's (not a second copy).
    expect([CONTACTS_WORDS.invitedBefore, CONTACTS_WORDS.invitedAfter]).toEqual(["Invited to your membership. The invitation is open until", "."]);
    expect([CONTACTS_WORDS.takeBack, CONTACTS_WORDS.memberSince, CONTACTS_WORDS.manage, CONTACTS_WORDS.manageClose]).toEqual(["Take the invitation back", "Member since", "Manage membership", "Close"]);
    expect(CONTACTS_WORDS.invite("Sam")).toBe("Invite Sam to my membership");
    expect(CONTACTS_WORDS.invited).toBe("Invited. They have 24 hours to join, and a place is kept for them until then. They got an email, and see the invitation on your page.");
    expect(CONTACTS_WORDS.takenBack).toBe("The invitation was taken back. Its place is free again, and they were told.");
    expect(CONTACTS_WORDS.wentWrong).toBe("Something went wrong. Nothing was changed. Please try again.");
    expect(CONTACTS_WORDS.seeInvitations).toBe("See them, or take one back");
  });

  it("the sentence for an invitation that is no longer open is the one the taking back itself refuses with", () => {
    expect(CONTACTS_WORDS.invitationNotOpen).toBe("This invitation was already accepted, or is no longer open.");
    // The taking back throws it as an entry of the area "membership-refusals" (plans/171, part 4, piece 4b).
    expect(MEMBERSHIP_REFUSALS.invitationAnswered).toBe(CONTACTS_WORDS.invitationNotOpen);
    expect(readFileSync("src/lib/membership/join.ts", "utf8")).toContain("new MembershipError(NO.invitationAnswered)");
  });

  it("the shared file holds nothing of a project, a contribution, a diary or a tip: not in a sentence, and not as a name", () => {
    const source = readFileSync("src/lib/people/people-words.ts", "utf8").replace(/\/\*\*[\s\S]*?\*\//g, "");
    for (const word of ["project", "contribut", "diary", "post", "donat"]) expect(source.toLowerCase(), word).not.toContain(word);
    expect(source).not.toMatch(/\btips?\b/i);
  });
});
