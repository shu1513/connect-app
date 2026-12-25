import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { appEmailNote, CONTACTS_WORDS, FOLLOWING_WORDS, HOUR_NAMES, membershipStanding, NAMELESS, ownZoneWords } from "./people-words";

describe("the two lists of people, as the website and the app both say them", () => {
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

  it("the sentences the website's Following page has always shown, to the letter", () => {
    expect(FOLLOWING_WORDS.title).toBe("Hosts I follow");
    expect(FOLLOWING_WORDS.none).toBe("You do not follow anyone yet.");
    expect([FOLLOWING_WORDS.findHost, FOLLOWING_WORDS.available, FOLLOWING_WORDS.callNow, FOLLOWING_WORDS.notTaking]).toEqual(["Find a host", "Available now", "Call now", "Not taking calls at the moment."]);
    expect([FOLLOWING_WORDS.nextCall, FOLLOWING_WORDS.goToCall]).toEqual(["My next call:", "Go to the call"]);
    expect(FOLLOWING_WORDS.emailsAbout("Maya")).toBe("Emails about Maya");
    expect([FOLLOWING_WORDS.whenAvailable, FOLLOWING_WORDS.onlyBetween, FOLLOWING_WORDS.and, FOLLOWING_WORDS.anyTime, FOLLOWING_WORDS.save, FOLLOWING_WORDS.unfollow]).toEqual(["When they are available now", "only between", "and", "any time", "Save", "Unfollow"]);
    expect(`${FOLLOWING_WORDS.accountOff}${FOLLOWING_WORDS.accountOffAfter} ${FOLLOWING_WORDS.switchOn}`).toBe("Emails about hosts are switched off for your account, so none are sent whatever is ticked. Switch them on");
    expect(FOLLOWING_WORDS.toContacts).toBe("People I have talked to");
    // "Follow" and "Unfollow" answer with no sentence since 21 December 2026: the button that changes says it.
    expect(Object.keys(FOLLOWING_WORDS)).not.toContain("unfollowed");
    expect(FOLLOWING_WORDS.choicesSaved).toBe("Your choice of emails was saved.");
    expect(FOLLOWING_WORDS.hoursWrong).toBe('Choose both hours, and two different ones, or leave both on "any time". Nothing was changed.');
    expect(FOLLOWING_WORDS.wentWrong).toBe("Something went wrong. Nothing was changed. Please try again.");
  });

  it("the 24 hours by name", () => {
    expect(HOUR_NAMES).toHaveLength(24);
    expect(HOUR_NAMES.map((one) => one.hour)).toEqual(Array.from({ length: 24 }, (_, hour) => hour));
    expect([HOUR_NAMES[0].label, HOUR_NAMES[1].label, HOUR_NAMES[11].label, HOUR_NAMES[12].label, HOUR_NAMES[13].label, HOUR_NAMES[23].label]).toEqual(["12 am", "1 am", "11 am", "12 pm", "1 pm", "11 pm"]);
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

  it("the app's own sentence about emails, with the website's two numbers and the person's time zone", () => {
    expect(appEmailNote("America/New_York")).toBe("You can get an availability email from a host no more than once every 20 hours, and no more than 5 emails about hosts you follow in any 24 hours. The hours are in your own time zone (America/New York).");
    expect(appEmailNote(null)).toBe("You can get an availability email from a host no more than once every 20 hours, and no more than 5 emails about hosts you follow in any 24 hours. The hours are in your own time zone.");
    expect(ownZoneWords("America/Los_Angeles")).toBe("The hours are in your own time zone (America/Los Angeles).");
  });

  it("what someone is called whose name may not be shown", () => {
    expect(NAMELESS).toEqual({ customer: { name: "A customer", inWords: "this customer" }, host: { name: "A host", inWords: "this host" } });
    expect(CONTACTS_WORDS.invite(NAMELESS.customer.inWords)).toBe("Invite this customer to my membership");
    expect(FOLLOWING_WORDS.emailsAbout(NAMELESS.host.inWords)).toBe("Emails about this host");
  });

  it("the website's own files read these sentences from here", () => {
    // The list, the page about one person and that page's membership lines (plans/164-we-talked.md).
    const contacts = readFileSync("src/app/contacts/page.tsx", "utf8");
    for (const key of ["title", "none", "theirPage"]) expect(contacts, key).toContain(`CONTACTS_WORDS.${key}`);
    expect(contacts).toContain("standingWord(membershipStanding(");
    const person = readFileSync("src/app/contacts/[id]/page.tsx", "utf8");
    for (const key of ["theirPage", "backToList"]) expect(person, key).toContain(`CONTACTS_WORDS.${key}`);
    const membership = readFileSync("src/app/contacts/membership.tsx", "utf8");
    for (const key of ["invitedBefore", "invitedAfter", "takeBack", "joining", "member", "memberSince", "pausedMember", "invite("]) expect(membership, key).toContain(`CONTACTS_WORDS.${key}`);
    expect(membership).toContain("membershipStanding(props.link, props.canInvite, props.now)");
    const contactActions = readFileSync("src/app/contacts/actions.ts", "utf8");
    for (const key of ["invited", "takenBack", "wentWrong"]) expect(contactActions, key).toContain(`CONTACTS_WORDS.${key}`);
    const following = readFileSync("src/app/following/page.tsx", "utf8");
    for (const key of ["title", "none", "findHost", "notTaking", "nextCall", "goToCall", "emailsAbout(", "whenAvailable", "onlyBetween", "and", "anyTime", "save", "unfollow", "accountOff", "accountOffAfter", "switchOn", "toContacts"]) expect(following, key).toContain(`FOLLOWING_WORDS.${key}`);
    expect(following).toContain("HOUR_NAMES");
    // "Available now" at the right of a row is one piece for this page and the home page: since plans/171, piece
    // 2c, it says what every card of a host says, in the reader's language.
    expect(readFileSync("src/components/week-bars.tsx", "utf8")).toContain('words(language, "host-card").availableNow');
    const followingActions = readFileSync("src/app/following/actions.ts", "utf8");
    for (const key of ["choicesSaved", "hoursWrong", "wentWrong"]) expect(followingActions, key).toContain(`FOLLOWING_WORDS.${key}`);
    expect(readFileSync("src/app/host/membership.tsx", "utf8")).toContain("CONTACTS_WORDS.seeInvitations");
    // The app's address on a host's page (part 05) says the same three answers.
    const hostsAddress = readFileSync("src/app/api/app/hosts/[handle]/[step]/route.ts", "utf8");
    for (const key of ["choicesSaved", "wentWrong"]) expect(hostsAddress, key).toContain(`FOLLOWING_WORDS.${key}`);
  });

  it("the sentence for an invitation that is no longer open is the one the taking back itself refuses with", () => {
    expect(CONTACTS_WORDS.invitationNotOpen).toBe("This invitation was already accepted, or is no longer open.");
    expect(readFileSync("src/lib/membership/join.ts", "utf8")).toContain(`new MembershipError("${CONTACTS_WORDS.invitationNotOpen}")`);
  });

  it("what the apps do not have stays in the website's own page: the diary tick, and the sentence about each kind of email", () => {
    const following = readFileSync("src/app/following/page.tsx", "utf8");
    expect(following).toContain("When they write in their diary");
    expect(following).toContain("no more than one of each kind per host every {EMAILS.perHostHours} hours, and {EMAILS.perDay} a day in all");
    // The shared file itself holds nothing of a project, a contribution, a diary or a tip: not in a sentence, and not as a name.
    const source = readFileSync("src/lib/people/people-words.ts", "utf8").replace(/\/\*\*[\s\S]*?\*\//g, "");
    for (const word of ["project", "contribut", "diary", "post", "donat"]) expect(source.toLowerCase(), word).not.toContain(word);
    expect(source).not.toMatch(/\btips?\b/i);
  });
});
