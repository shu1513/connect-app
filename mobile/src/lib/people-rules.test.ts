import type { AppContact, AppContacts, AppFollowedHost, AppFollower, AppFollowers, AppFollowing, AppHostMember } from "../../../src/lib/app-door/types";
import { HOME_WORDS } from "../../../src/lib/home/home-words";
import { callNotesOf, choicesBody, hourWords, inviteHoursOf, isCallNotes, isCheckInSaved, isContacts, isFollowers, isFollowing, reminderShown, seeAllWords } from "./people-rules";

const note = { title: "About Ben", hint: "Your private notes. Only you can see them.", text: "Likes mornings.", max: 5000, save: "Save", notSaved: "Nothing was saved. What you typed is still in the box." };
const datedNotes = { title: "Notes with a date", hint: "A note shows on your calendar on its day. Only you can see it.", day: "Day", text: "Note about Ben for that day", add: "Add note", remove: "Remove", list: [{ id: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a71", day: "2026-12-12", dayWords: "Sat, Dec 12, 2026", text: "Exam today." }] };
// A member's row, as a host's membership screen is sent it: under "Manage membership" in that person's box.
const memberRow: AppHostMember = {
  id: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a72",
  name: "Ben",
  paused: null,
  terms: ["Member since ", { time: "2026-10-01T10:00:00.000Z" }, ". 2 hours a month at $7.50 per 15 minutes."],
  lines: [],
  pause: null,
  undo: null,
  offer: null,
  more: null,
  offerMore: null,
  offerLess: null,
  end: { button: "End membership", sure: { title: "Are you sure you want to end Ben's membership?", words: ["This cannot be undone."], yes: "End membership", no: "Not yet" } },
};
const manage = { button: "Manage membership", close: "Close", row: memberRow };
const person = (over: Partial<AppContact> = {}): AppContact => ({
  key: "mark-of-maya-and-ben",
  name: "Ben",
  calls: ["2 calls, the last on ", { time: "2026-11-28T18:00:00.000Z" }],
  page: null,
  membership: null,
  manage: null,
  invite: "Invite Ben to my membership",
  write: "Write to Ben",
  note,
  datedNotes,
  ...over,
});
const contacts = (over: Partial<AppContacts> = {}): AppContacts => ({ title: "People I have talked to", intro: null, none: null, said: null, people: [person()], ...over });

const hours = Array.from({ length: 24 }, (_, hour) => ({ value: hour * 60, words: `${hour % 12 === 0 ? 12 : hour % 12} ${hour < 12 ? "am" : "pm"}` }));
const form = { note: "You can get an availability email from a host no more than once every 20 hours.", accountOff: null, online: "When they are available now", between: "only between", and: "and", anyTime: "any time", save: "Save", hours };
const host = (over: Partial<AppFollowedHost> = {}): AppFollowedHost => ({ key: "mark-of-ben-and-maya", name: "Maya", handle: "maya", available: false, notTaking: null, nextCall: null, emails: null, ...over });
const following = (over: Partial<AppFollowing> = {}): AppFollowing => ({
  title: "Hosts I follow",
  intro: "Only you see this list.",
  none: null,
  said: null,
  refreshSeconds: 60,
  labels: { available: "Available now", callNow: "Call now", unfollow: "Unfollow", contacts: "People I have talked to" },
  emails: null,
  hosts: [host()],
  ...over,
});

describe('the bell of "Remind me to check in" (plans/158, part 2)', () => {
  const bell = { says: "Remind me to check in with Ben", week: "Next week", month: "Next month", remove: "Remove", set: null };
  const set = { id: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a72", words: "Reminder: Dec 28" };
  it("is taken with none set, with one set, as null, and left out by an older server", () => {
    expect(isContacts(contacts({ people: [person({ checkIn: bell })] }))).toBe(true);
    expect(isContacts(contacts({ people: [person({ checkIn: { ...bell, set } })] }))).toBe(true);
    expect(isContacts(contacts({ people: [person({ checkIn: null })] }))).toBe(true);
    expect(isContacts(contacts())).toBe(true);
  });
  it("is not taken with a word missing, a reminder with no number or no words, or beside someone with no notepad", () => {
    for (const broken of [{ ...bell, week: "" }, { ...bell, remove: undefined }, { ...bell, set: { id: "7", words: "Reminder: Dec 28" } }, { ...bell, set: { ...set, words: "" } }, { ...bell, set: undefined }, "bell"])
      expect(isContacts(contacts({ people: [person({ checkIn: broken as never })] }))).toBe(false);
    expect(isContacts(contacts({ people: [person({ note: null, datedNotes: null, checkIn: bell })] }))).toBe(false);
  });
  it("the answer to a step: the reminder she has now, or none", () => {
    expect(isCheckInSaved({ set })).toBe(true);
    expect(isCheckInSaved({ set: null })).toBe(true);
    // The nearest reminder of any kind (plans/159, part 3): drawn in place of the bell's own, where the server sends it.
    const shared = { id: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a79", words: "Reminder: Dec 24" };
    expect(isCheckInSaved({ set, any: shared })).toBe(true);
    expect(isCheckInSaved({ set: null, any: null })).toBe(true);
    expect(isCheckInSaved({ set, any: "Dec 24" })).toBe(false);
    const bell = { says: "Remind me to check in with Sam", week: "Next week", month: "Next month", remove: "Remove", set };
    expect(reminderShown({ ...bell, any: shared })).toEqual(shared);
    expect(reminderShown({ ...bell, any: null })).toBeNull();
    expect(reminderShown(bell)).toEqual(set);
    expect(reminderShown(null)).toBeNull();
    for (const broken of [null, {}, { set: { id: "../x", words: "x" } }, { set: "Dec 28" }, { error: { code: "not_valid" } }]) expect(isCheckInSaved(broken)).toBe(false);
  });
});

describe("people you have talked to, in the app", () => {
  it("a whole answer is taken: a host's list, a customer's list, an empty list, and one that says what was just done", () => {
    expect(isContacts(contacts())).toBe(true);
    expect(isContacts(contacts({ people: [person({ name: "Maya Hours", page: { handle: "maya", label: "Their page: book another call" }, invite: null, note: null, datedNotes: null })] }))).toBe(true);
    expect(isContacts(contacts({ people: [], none: "Nobody yet. People appear here after a call you were both in." }))).toBe(true);
    // The way to a first membership (plans/199): whole, and never beside "Invite".
    const first = { button: "Offer Ben a membership", title: "My membership", notNow: "Not now" };
    expect(isContacts(contacts({ people: [person({ invite: null, createMembership: first })] }))).toBe(true);
    expect(isContacts(contacts({ people: [person({ invite: "Invite Ben to my membership", createMembership: first })] }))).toBe(false);
    expect(isContacts(contacts({ people: [person({ invite: null, createMembership: { ...first, title: "" } })] }))).toBe(false);
    expect(isContacts(contacts({ said: "Invited. They have 24 hours to join.", people: [person({ invite: null, membership: { words: ["Invited to your membership. The invitation is open until ", { time: "2026-12-01T18:00:00.000Z" }, "."], takeBack: { label: "Take the invitation back", invitation: "mark-of-that-invitation" } } })] }))).toBe(true);
    expect(isContacts(contacts({ people: [person({ invite: null, membership: { words: ["Member"], takeBack: null }, note: { ...note, text: null } })] }))).toBe(true);
    // The box of plans/139: a photo, accounts, "Message" and past calls. An older server sends none of them.
    const box = { photoId: "photo-1", accounts: [{ label: "YouTube", name: "bencooks", url: "https://www.youtube.com/@bencooks" }], message: { label: "Message", says: "Message Ben" }, pastCalls: { label: "Past calls (2)", lines: [{ at: "2026-11-28T18:00:00.000Z", length: "30 minutes" }, { at: "2026-11-12T18:00:00.000Z", length: "15 minutes" }] } };
    expect(isContacts(contacts({ people: [person(box)] }))).toBe(true);
    expect(isContacts(contacts({ people: [person({ ...box, photoId: null, accounts: [], message: null })] }))).toBe(true);
    for (const broken of [{ photoId: 3 }, { accounts: "none" }, { message: { label: "Message" } }, { pastCalls: { label: "", lines: [] } }, { pastCalls: { label: "Past calls (1)", lines: [{ at: "not a moment", length: "30 minutes" }] } }, { pastCalls: { label: "Past calls (1)", lines: [{ at: "2026-11-28T18:00:00.000Z", length: "" }] } }]) {
      expect(isContacts(contacts({ people: [{ ...person(), ...broken } as AppContact] }))).toBe(false);
    }
    // A member with "Manage membership", and an answer of an older server, which sends no such part.
    expect(isContacts(contacts({ people: [person({ invite: null, membership: { words: ["Member"], takeBack: null }, manage })] }))).toBe(true);
    expect(isContacts(contacts({ people: [{ ...person(), manage: undefined } as unknown as AppContact] }))).toBe(true);
  });

  it("an answer that is not whole is treated as not reached", () => {
    for (const broken of [null, [], "x", {}, { ...contacts(), title: "" }, { ...contacts(), intro: 3 }, { ...contacts(), said: undefined }, { ...contacts(), people: "nobody" }]) expect(isContacts(broken)).toBe(false);
    // An empty list that does not say so.
    expect(isContacts(contacts({ people: [], none: null }))).toBe(false);
    for (const one of [
      { ...person(), key: "" },
      { ...person(), name: "" },
      { ...person(), calls: [] },
      { ...person(), calls: ["2 calls, the last on ", { time: "not a moment" }] },
      { ...person(), invite: 3 },
      // The calendar before the invitation (plans/163): whole, and only with the button.
      { ...person(), inviteHours: { week: 0, name: "Ben" } },
      { ...person(), inviteHours: { week: 150 } },
      { ...person(), invite: null, inviteHours: { week: 150, name: "Ben" } },
      { ...person(), page: { handle: "", label: "Their page" } },
      { ...person(), page: "maya" },
      { ...person(), membership: { words: [], takeBack: null } },
      { ...person(), membership: { words: ["Invited."], takeBack: { label: "Take the invitation back", invitation: "" } } },
      { ...person(), membership: { words: ["Invited."], takeBack: { label: "Take the invitation back" } } },
      { ...person(), manage: "Manage membership" },
      { ...person(), manage: { ...manage, close: "" } },
      { ...person(), manage: { button: "Manage membership", close: "Close" } },
      // "End membership" never comes without its question, here as on her membership screen.
      { ...person(), manage: { ...manage, row: { ...memberRow, end: { button: "End membership" } } } },
      { ...person(), note: { ...note, max: 0 } },
      { ...person(), note: { ...note, save: "" } },
      { ...person(), note: { ...note, text: 5 } },
    ]) expect(isContacts({ ...contacts(), people: [one] })).toBe(false);
  });
});

describe("short rows, a person's screen and a note for each call (plans/164, part 4)", () => {
  const hosted = { id: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a72", at: "2026-12-02T18:00:00.000Z", hosted: true, words: "My first marathon", text: "Knee is better." };
  const booked = { id: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a73", at: "2026-11-02T18:00:00.000Z", hosted: false, words: null, text: null };

  it("a person's row, the count with its two days and \"Member since\" are taken whole, and an older server's answer without them still is", () => {
    const talked = { times: 7, firstAt: "2026-03-02T18:00:00.000Z", lastAt: "2026-12-02T18:00:00.000Z" };
    expect(isContacts(contacts({ ownPhotoId: "p1", people: [person({ row: "Talked 7 times · Member", talked, memberSince: { label: "Member since", at: "2026-10-06T10:00:00.000Z" } })] }))).toBe(true);
    expect(isContacts(contacts({ people: [person({ row: "Talked once", talked: { times: 1, firstAt: null, lastAt: "2026-12-02T18:00:00.000Z" }, memberSince: null })] }))).toBe(true);
    expect(isContacts(contacts({ people: [person({ row: "" })] }))).toBe(false);
    // The three come together, her own photo is a photo, and a count is a whole number.
    expect(isContacts(contacts({ people: [person({ row: "Talked once" })] }))).toBe(false);
    expect(isContacts(contacts({ ownPhotoId: 7 as never, people: [person()] }))).toBe(false);
    expect(isContacts(contacts({ people: [person({ row: "Talked once", talked: { ...talked, times: 1.5 }, memberSince: null })] }))).toBe(false);
    expect(isContacts(contacts({ people: [person({ talked: { ...talked, lastAt: "lately" } })] }))).toBe(false);
    expect(isContacts(contacts({ people: [person({ memberSince: { label: "Member since", at: "lately" } })] }))).toBe(false);
    // The same line as one whole sentence with the day inside it (plans/171, piece 4d): a sentence in parts, or not taken.
    expect(isContacts(contacts({ people: [person({ row: "Talked 7 times · Member", talked, memberSince: { label: "Member since", at: "2026-10-06T10:00:00.000Z", said: ["Mitglied seit ", { time: "2026-10-06T10:00:00.000Z" }] } })] }))).toBe(true);
    expect(isContacts(contacts({ people: [person({ row: "Talked 7 times · Member", talked, memberSince: { label: "Member since", at: "2026-10-06T10:00:00.000Z", said: "Mitglied seit" as never } })] }))).toBe(false);
  });

  it("her notes for each call are read whole or not at all", () => {
    expect(isCallNotes({ calls: [hosted, booked], max: 5000 })).toBe(true);
    expect(isCallNotes({ calls: [], max: 5000 })).toBe(true);
    // "Sam supported me with $420.00 in total" (rule 23): a sentence, nothing, or not sent at all by an older server.
    expect(isCallNotes({ calls: [], max: 5000, paid: "Sam supported me with $420.00 in total" })).toBe(true);
    expect(isCallNotes({ calls: [], max: 5000, paid: null })).toBe(true);
    expect(isCallNotes({ calls: [], max: 5000, paid: 42000 })).toBe(false);
    expect(isCallNotes({ calls: [], max: 5000, paid: "" })).toBe(false);
    expect(isCallNotes({ calls: [{ ...hosted, at: "lately" }], max: 5000 })).toBe(false);
    expect(isCallNotes({ calls: [{ ...hosted, hosted: "yes" }], max: 5000 })).toBe(false);
    expect(isCallNotes({ calls: [hosted] })).toBe(false);
    expect(isCallNotes(null)).toBe(false);
  });

  it("after a call: this call's own note and the calls before it, or nothing from an older server", () => {
    expect(callNotesOf({ own: hosted, earlier: [booked] }, hosted.id)).toEqual({ own: hosted, earlier: [booked] });
    expect(callNotesOf({ own: null, earlier: [] }, hosted.id)).toEqual({ own: null, earlier: [] });
    expect(callNotesOf(undefined, hosted.id)).toBeNull();
    expect(callNotesOf({ own: { ...hosted, id: "" }, earlier: [] }, hosted.id)).toBeNull();
    expect(callNotesOf({ earlier: [] }, hosted.id)).toBeNull();
    // A call's own note is of the call the screen is about, and one she hosted: anything else is not read.
    expect(callNotesOf({ own: hosted, earlier: [] }, "another-call")).toBeNull();
    expect(callNotesOf({ own: { ...hosted, hosted: false }, earlier: [] }, hosted.id)).toBeNull();
  });
});

describe("hosts you follow, in the app", () => {
  it("a whole answer is taken: with and without the email choices, an empty list, a host by name only", () => {
    expect(isFollowing(following())).toBe(true);
    expect(isFollowing(following({ none: { words: "You do not follow anyone yet.", find: "Find a host" }, hosts: [] }))).toBe(true);
    expect(
      isFollowing(
        following({
          emails: { ...form, accountOff: "Emails about hosts are switched off for your account, so none are sent whatever is ticked." },
          hosts: [
            host({ available: true, nextCall: { id: "call-1", words: ["Your next call: ", { time: "2026-12-02T18:00:00.000Z" }, "."], label: "Go to the call" }, emails: { title: "Emails about Maya", tellOnline: true, from: 540, to: 1020 } }),
            host({ key: "mark-of-ben-and-olga", name: "Olga", handle: null, notTaking: "Not taking calls at the moment.", emails: { title: "Emails about Olga", tellOnline: false, from: null, to: null } }),
          ],
        }),
      ),
    ).toBe(true);
    expect(isFollowing(following({ said: "Your choice of emails was saved." }))).toBe(true);
    // A host's week (plans/154): none (a server from before), null, or its words and days.
    expect(isFollowing(following({ hosts: [host({ week: null })] }))).toBe(true);
    expect(isFollowing(following({ hosts: [host({ week: { label: "Open times: Thu", days: [{ letter: "T", open: true }] } })] }))).toBe(true);
    for (const week of ["x", {}, { label: "Open times: Thu" }, { label: 3, days: [] }, { label: "Open times: Thu", days: [{ letter: "T" }] }]) expect(isFollowing({ ...following(), hosts: [{ ...host(), week }] })).toBe(false);
  });

  it("an answer that is not whole is treated as not reached", () => {
    for (const broken of [null, [], "x", {}, { ...following(), title: "" }, { ...following(), refreshSeconds: 0 }, { ...following(), refreshSeconds: "60" }, { ...following(), labels: { available: "Available now" } }, { ...following(), hosts: null }, { ...following(), none: { words: "Nobody." } }]) expect(isFollowing(broken)).toBe(false);
    // Nobody on the list and no sentence for it, or the sentence beside someone on the list.
    expect(isFollowing(following({ hosts: [] }))).toBe(false);
    expect(isFollowing(following({ none: { words: "You do not follow anyone yet.", find: "Find a host" } }))).toBe(false);
    expect(isFollowing(following({ emails: { ...form, hours: [] } }))).toBe(false);
    expect(isFollowing(following({ emails: { ...form, hours: [{ value: 545, words: "9:05 am" }] } }))).toBe(false);
    expect(isFollowing({ ...following(), emails: { ...form, save: "" } })).toBe(false);
    for (const one of [
      { ...host(), key: "" },
      { ...host(), name: "" },
      { ...host(), handle: "" },
      { ...host(), available: "yes" },
      // "Call now" with no page to open.
      { ...host(), handle: null, available: true },
      { ...host(), nextCall: { id: "", words: ["Your next call: "], label: "Go to the call" } },
      { ...host(), nextCall: { id: "call-1", words: [], label: "Go to the call" } },
      // A choice with no form to draw it in.
      { ...host(), emails: { title: "Emails about Maya", tellOnline: true, from: null, to: null } },
    ]) expect(isFollowing({ ...following(), hosts: [one] })).toBe(false);
    for (const choice of [{ title: "Emails about Maya", tellOnline: "on", from: null, to: null }, { title: "Emails about Maya", tellOnline: true, from: 545, to: 600 }, { title: "", tellOnline: true, from: null, to: null }, { title: "Emails about Maya", tellOnline: true, from: 1440, to: 0 }]) {
      expect(isFollowing({ ...following(), emails: form, hosts: [{ ...host(), emails: choice }] })).toBe(false);
    }
  });

  it("what Save sends: the tick and the hours, and nothing else", () => {
    expect(choicesBody({ tellOnline: true, from: 540, to: 1020 })).toEqual({ tellOnline: true, hours: { from: 540, to: 1020 } });
    // Both on "any time" is "any time".
    expect(choicesBody({ tellOnline: false, from: null, to: null })).toEqual({ tellOnline: false, hours: null });
    // One hour without the other is sent as it stands: the server says what is wrong, in its own sentence.
    expect(choicesBody({ tellOnline: true, from: 540, to: null })).toEqual({ tellOnline: true, hours: { from: 540, to: null } });
    expect(Object.keys(choicesBody({ tellOnline: true, from: null, to: null })).sort()).toEqual(["hours", "tellOnline"]);
  });

  it("an hour by the server's name, and the way to the whole list in the website's words", () => {
    expect(hourWords(hours, 540, "any time")).toBe("9 am");
    expect(hourWords(hours, 0, "any time")).toBe("12 am");
    expect(hourWords(hours, null, "any time")).toBe("any time");
    expect(seeAllWords(HOME_WORDS, 7, 5, "en")).toBe("See all 7");
    expect(seeAllWords(HOME_WORDS, 3, 3, "en")).toBe("See all");
  });
});

const asked: NonNullable<AppFollower["asked"]> = { line: "2 calls with you, the last on Dec 3, 2026", rating: { average: 4.8, count: 6 }, ratingWords: null, idConfirmed: true, member: "My member", note: { title: "About Ben", hint: "Your private notes. Only you can see them.", text: "Likes mornings." } };
const follower = (over: Partial<AppFollower> = {}): AppFollower => ({ name: "Ben", photoId: null, since: "Follows you since Dec 1, 2026", asked: null, ...over });
const followers = (over: Partial<AppFollowers> = {}): AppFollowers => ({
  title: "My followers",
  count: "2 followers",
  intro: "The people who follow you.",
  none: null,
  people: [follower(), follower({ name: "A follower", photoId: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a71", asked })],
  page: 1,
  newer: null,
  older: null,
  labels: { note: "My notes", closeNote: "Close my notes" },
  ...over,
});

describe("your followers, in the app", () => {
  it("a whole answer is taken: a list, a later page, an empty list, an empty later page", () => {
    expect(isFollowers(followers())).toBe(true);
    expect(isFollowers(followers({ page: 2, newer: { page: 1, label: "Newer followers" }, older: { page: 3, label: "Older followers" } }))).toBe(true);
    expect(isFollowers(followers({ count: null, people: [], none: "Nobody follows you yet." }))).toBe(true);
    // The last follower of a later page left meanwhile: nothing is said, and the way back is there.
    expect(isFollowers(followers({ page: 2, people: [], newer: { page: 1, label: "Newer followers" } }))).toBe(true);
    expect(isFollowers(followers({ people: [follower({ asked: { ...asked, rating: null, ratingWords: "Rating: New", member: null, note: null } })] }))).toBe(true);
    // Part 3: a follower whose own host page is open to everyone, whether or not they asked her for a call.
    const hostPage = { handle: "bentalks", label: "Also a host: Ben Talks" };
    expect(isFollowers(followers({ people: [follower({ asked, hostPage }), follower({ asked: null, hostPage }), follower({ hostPage: null })] }))).toBe(true);
    for (const broken of [{ handle: "bentalks" }, { label: "Also a host: Ben Talks" }, { handle: "", label: "Also a host: Ben Talks" }, { handle: "bentalks", label: "" }, { handle: 7, label: "Also a host: Ben Talks" }, "bentalks", true])
      expect(isFollowers(followers({ people: [follower({ asked: null, hostPage: broken as never })] }))).toBe(false);
  });

  it("an answer that is not whole is treated as not reached", () => {
    for (const broken of [null, [], "x", {}, { ...followers(), title: "" }, { ...followers(), intro: 3 }, { ...followers(), count: 2 }, { ...followers(), people: "nobody" }, { ...followers(), page: 0 }, { ...followers(), page: 1.5 }, { ...followers(), labels: { note: "My notes" } }])
      expect(isFollowers(broken)).toBe(false);
    // An empty first page that does not say so, and a list with someone on it that says "nobody".
    expect(isFollowers(followers({ people: [], none: null }))).toBe(false);
    expect(isFollowers(followers({ none: "Nobody follows you yet." }))).toBe(false);
    // A link to a page beside this one leads to exactly that page.
    for (const link of [{ page: 0, label: "Older followers" }, { page: 2, label: "" }, { page: "2", label: "Older followers" }, { page: 3, label: "Older followers" }, 2]) expect(isFollowers({ ...followers(), older: link })).toBe(false);
    expect(isFollowers(followers({ older: { page: 2, label: "Older followers" } }))).toBe(true);
    // A later page without the way back, a first page with one, and a way back that leads elsewhere.
    expect(isFollowers(followers({ page: 2 }))).toBe(false);
    expect(isFollowers(followers({ newer: { page: 1, label: "Newer followers" } }))).toBe(false);
    expect(isFollowers(followers({ page: 3, newer: { page: 1, label: "Newer followers" } }))).toBe(false);
    // An empty later page that says "nobody follows you".
    expect(isFollowers(followers({ page: 2, people: [], none: "Nobody follows you yet.", newer: { page: 1, label: "Newer followers" } }))).toBe(false);
    // No rating, and no words to say so.
    expect(isFollowers(followers({ people: [follower({ asked: { ...asked, rating: null, ratingWords: null } })] }))).toBe(false);
    for (const one of [
      { ...follower(), name: "" },
      { ...follower(), since: "" },
      { ...follower(), photoId: 3 },
      { name: "Ben", photoId: null, since: "Follows you since Dec 1, 2026" },
      { ...follower(), asked: "yes" },
      { ...follower(), asked: { ...asked, line: "" } },
      { ...follower(), asked: { ...asked, idConfirmed: "yes" } },
      { ...follower(), asked: { ...asked, rating: { average: "4.8", count: 6 } } },
      { ...follower(), asked: { ...asked, member: true } },
      { ...follower(), asked: { ...asked, note: { title: "About Ben", hint: "Only you.", text: "" } } },
      { ...follower(), asked: { ...asked, note: "Likes mornings." } },
    ])
      expect(isFollowers({ ...followers(), people: [one] })).toBe(false);
  });
});

describe("the calendar before an invitation (plans/163)", () => {
  it("is read whole, or not at all", () => {
    expect(inviteHoursOf({ week: 150, name: "Ben" })).toEqual({ week: 150, name: "Ben" });
    // As the screen reads it from its own address: the week as a number, or nothing.
    expect(inviteHoursOf({ week: Number("150"), name: "Ben" })).toEqual({ week: 150, name: "Ben" });
    for (const bad of [null, undefined, "150", { week: 150 }, { week: 150, name: "" }, { week: 0, name: "Ben" }, { week: -15, name: "Ben" }, { week: 1.5, name: "Ben" }, { week: Number("x"), name: "Ben" }, { week: 7 * 24 * 60 + 1, name: "Ben" }]) expect(inviteHoursOf(bad)).toBeNull();
  });
  it("is taken with the list of people, and left out by an older server", () => {
    const one = { key: "k1", name: "Ben", calls: ["2 calls, the last on ", { time: "2026-11-20T18:00:00.000Z" }], page: null, membership: null, manage: null, invite: "Invite Ben to my membership", write: null, note: null, datedNotes: null };
    const list = (person: object) => ({ title: "People I have talked to", intro: null, none: null, said: null, people: [person] });
    expect(isContacts(list(one))).toBe(true);
    expect(isContacts(list({ ...one, inviteHours: null }))).toBe(true);
    expect(isContacts(list({ ...one, inviteHours: { week: 150, name: "Ben" } }))).toBe(true);
  });
});
