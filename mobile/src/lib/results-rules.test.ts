import { localSpan, localTime } from "./home-rules";
import { isRated, isRating, isResults, nextStep, underStars, whenWords, comingCall } from "./results-rules";

const ID = "157202f9-5fd5-49e8-a4b7-e80af19ab4e8";
const receipt = {
  title: "Payment",
  headline: "Charged $13.33 of the $40.00 booked.",
  toBe: null,
  small: [],
  rows: [
    { label: "Price", value: ["$40.00 for 30 minutes"] },
    { label: "Paid by the customer", value: ["$13.33"] },
  ],
  warnings: [],
  givenBack: [],
};
const results = {
  id: ID,
  role: "customer",
  title: "Call results",
  who: "Call with Maya",
  roleWords: "(you are the customer)",
  booked: ["Booked ", { time: "2026-11-20T17:00:00.000Z" }, " to ", { time: "2026-11-20T17:30:00.000Z" }, " (30 minutes)."],
  rating: null,
  note: null,
  datedNotes: null,
  follow: null,
  ended: null,
  cancelled: null,
  bookAgain: null,
  afterEnd: { label: "Report or block Maya" },
  report: null,
  block: null,
  receipts: [receipt],
  free: null,
  record: {
    label: "Complete",
    note: "The call is over and the record is consistent.",
    byHand: null,
    totals: [
      { label: "Host time", value: "10:00" },
      { label: "Customer time", value: "10:00" },
      { label: "Time together", value: "10:00" },
    ],
    small: "Connected time as reported by the video service, counted only inside the booked window. This call charges the host's time.",
  },
  periods: { title: "When each of you was connected, inside the booked time", none: "None", groups: [{ title: "Host", stretches: [[{ time: "2026-11-20T17:00:00.000Z" }, " → ", { time: "2026-11-20T17:10:00.000Z" }, " (10:00)"]] }, { title: "Customer", stretches: [] }] },
};
const open = {
  state: "open",
  title: "How was your call with Maya?",
  hint: "Maya never sees what you gave.",
  choices: [1, 2, 3, 4, 5].map((stars) => ({ stars, label: `${stars} stars`, sure: `Give Maya ${stars} stars?` })),
  send: "Send rating",
  no: "Not yet",
};
const follow = { handle: "maya", box: "following", words: "You follow Maya.", standing: "Following", button: "Unfollow", online: { label: "Email me when Maya is available now", small: "No more than one every 20 hours." } };
const note = { title: "About Cory", hint: "Your private notes. Only you can see them.", text: null, max: 4000, save: "Save", notSaved: "Nothing was saved." };
const datedNotes = { title: "Notes with a date", hint: "A note shows on your calendar on its day. Only you can see it.", day: "Day", text: "Note about Cory for that day", add: "Add note", remove: "Remove", list: [] };
const cancelled = { ...results, afterEnd: null, report: { label: "Report Maya" }, block: { label: "Block Maya", sure: "Maya can no longer ask you for calls.", yes: "Block", no: "Not now" }, cancelled: ["This call was cancelled by the host on ", { time: "2026-11-20T16:00:00.000Z" }, "."] };

describe("the one page after a call (plans/153)", () => {
  const summary = {
    when: { at: "2026-11-20T17:00:00.000Z", minutes: 30 },
    money: "You paid $13.33",
    details: "Details",
    open: false,
    more: "More",
    actions: { front: false, report: "Report Maya", block: { label: "Block Maya", sure: "Maya can no longer ask you for calls.", yes: "Block", no: "Not now" } },
  };
  it("is taken when whole, and may be left out by a server from before it", () => {
    expect(isResults(results)).toBe(true);
    expect(isResults({ ...results, summary })).toBe(true);
    // No line about the money (a call with no payment), and nobody to report (their details have been removed).
    expect(isResults({ ...results, afterEnd: null, summary: { ...summary, money: null, actions: null } })).toBe(true);
    expect(isResults({ ...results, summary: { ...summary, open: true, actions: { ...summary.actions, front: true } } })).toBe(true);
  });
  it("is not read when a part of it is missing or wrong", () => {
    expect(isResults({ ...results, summary: null })).toBe(false);
    expect(isResults({ ...results, summary: { ...summary, when: { at: "soon", minutes: 30 } } })).toBe(false);
    expect(isResults({ ...results, summary: { ...summary, when: { at: summary.when.at, minutes: 0 } } })).toBe(false);
    expect(isResults({ ...results, summary: { ...summary, money: "" } })).toBe(false);
    expect(isResults({ ...results, summary: { ...summary, details: "" } })).toBe(false);
    expect(isResults({ ...results, summary: { ...summary, open: "yes" } })).toBe(false);
    expect(isResults({ ...results, summary: { ...summary, more: undefined } })).toBe(false);
    expect(isResults({ ...results, summary: { ...summary, actions: { ...summary.actions, report: "" } } })).toBe(false);
    expect(isResults({ ...results, summary: { ...summary, actions: { ...summary.actions, front: 1 } } })).toBe(false);
    expect(isResults({ ...results, summary: { ...summary, actions: { ...summary.actions, block: { ...summary.actions.block, sure: "" } } } })).toBe(false);
  });
});

describe("the results of a call", () => {
  it("are taken when whole, for each of the two people", () => {
    expect(isResults(results)).toBe(true);
    expect(isResults({ ...results, rating: open, follow, bookAgain: { label: "Book another call with Maya", handle: "maya" } })).toBe(true);
    expect(isResults({ ...results, rating: { state: "given", words: "You gave Maya 5 stars." } })).toBe(true);
    expect(isResults({ ...results, rating: { state: "not_yet", words: "You can rate this call as soon as it is over." } })).toBe(true);
    // The stars are seconds away (plans/125): said with a yes or no, and nothing else.
    expect(isResults({ ...results, rating: { state: "not_yet", words: "One moment. The stars are on their way.", soon: true } })).toBe(true);
    expect(isResults({ ...results, rating: { state: "not_yet", words: "One moment. The stars are on their way.", soon: "yes" } })).toBe(false);
    // A call that can no longer, or never, be rated keeps its own state and says so (plans/61).
    expect(isResults({ ...results, rating: { state: "too_late", words: "The time to rate this call is over." } })).toBe(true);
    expect(isResults({ ...results, rating: { state: "never", words: "This call cannot be rated." } })).toBe(true);
    expect(isResults({ ...results, rating: { state: "never", words: "" } })).toBe(false);
    expect(isResults({ ...results, role: "host", note, datedNotes, who: "Call with Cory", roleWords: "(you are the host)" })).toBe(true);
    // Her notes with a date come with the notepad, or not at all; and each with its id, its day in words and its text.
    expect(isResults({ ...results, role: "host", note, datedNotes: { ...datedNotes, list: [{ id: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a71", day: "2026-12-12", dayWords: "Sat, Dec 12, 2026", text: "Exam today." }] } })).toBe(true);
    expect(isResults({ ...results, role: "host", note, datedNotes: null })).toBe(false);
    // Inviting the customer to her membership right after the call (plans/124): the host's only, and whole.
    expect(isResults({ ...results, role: "host", note, datedNotes, invite: { kind: "invite", button: "Invite Cory to my membership" } })).toBe(true);
    expect(isResults({ ...results, role: "host", note, datedNotes, invite: { kind: "invited", words: ["Invited to your membership. The invitation is open until ", { time: "2026-11-21T17:03:00.000Z" }, "."] } })).toBe(true);
    expect(isResults({ ...results, role: "host", note, datedNotes, invite: null })).toBe(true);
    // The calendar before the invitation (plans/163): whole, or the answer is not read.
    expect(isResults({ ...results, role: "host", note, datedNotes, invite: { kind: "invite", button: "Invite Cory to my membership", hours: null } })).toBe(true);
    expect(isResults({ ...results, role: "host", note, datedNotes, invite: { kind: "invite", button: "Invite Cory to my membership", hours: { week: 150, name: "Cory" } } })).toBe(true);
    expect(isResults({ ...results, role: "host", note, datedNotes, invite: { kind: "invite", button: "Invite Cory to my membership", hours: { week: 0, name: "Cory" } } })).toBe(false);
    expect(isResults({ ...results, role: "host", note, datedNotes, invite: { kind: "invite", button: "Invite Cory to my membership", hours: { week: 150 } } })).toBe(false);
    expect(isResults({ ...results, role: "host", note, datedNotes, invite: { kind: "invite", button: "" } })).toBe(false);
    expect(isResults({ ...results, role: "host", note, datedNotes, invite: { kind: "invited", words: [] } })).toBe(false);
    expect(isResults({ ...results, invite: { kind: "invite", button: "Invite Cory to my membership" } })).toBe(false);
    expect(isResults({ ...results, datedNotes })).toBe(false);
    expect(isResults({ ...results, role: "host", note, datedNotes: { ...datedNotes, add: "" } })).toBe(false);
    expect(isResults({ ...results, role: "host", note, datedNotes: { ...datedNotes, list: [{ id: "n1", day: "2026-12-12", dayWords: "Sat, Dec 12, 2026", text: "Exam today." }] } })).toBe(false);
    expect(isResults({ ...results, receipts: [], free: "This was a free call. Nothing is charged." })).toBe(true);
    expect(isResults({ ...results, ended: ["Maya ended this call on ", { time: "2026-11-20T17:10:00.000Z" }, ', with "End call now".'] })).toBe(true);
    expect(isResults({ ...results, receipts: [{ ...receipt, toBe: ["To be charged: ", { bold: "$13.33" }, ", on ", { time: "2026-11-21T17:03:00.000Z" }, "."], small: ["A line."], warnings: ["The customer's bank is disputing this charge."], givenBack: ["Refund of $5.00 by the host: sent"] }] })).toBe(true);
  });

  it("are refused with a part missing or of the wrong kind", () => {
    expect(isResults(null)).toBe(false);
    expect(isResults({ ...results, id: "../start" })).toBe(false);
    expect(isResults({ ...results, role: "admin" })).toBe(false);
    expect(isResults({ ...results, booked: [] })).toBe(false);
    expect(isResults({ ...results, record: { ...results.record, totals: [{ label: "Host time", value: 600 }] } })).toBe(false);
    expect(isResults({ ...results, periods: { ...results.periods, groups: [{ title: "Host", stretches: [[]] }] } })).toBe(false);
    expect(isResults({ ...results, receipts: undefined })).toBe(false);
    // A receipt is shown only with every figure it came with: a row without its value is not drawn.
    expect(isResults({ ...results, receipts: [{ ...receipt, rows: [{ label: "Price", value: [] }] }] })).toBe(false);
    expect(isResults({ ...results, receipts: [{ ...receipt, rows: [{ label: "", value: ["$1.00"] }] }] })).toBe(false);
    expect(isResults({ ...results, receipts: [{ ...receipt, headline: "" }] })).toBe(false);
    expect(isResults({ ...results, receipts: [{ ...receipt, givenBack: [5] }] })).toBe(false);
  });

  it("a rating to give comes with stars from 1 to 5, each with its question", () => {
    expect(isResults({ ...results, rating: { ...open, choices: [] } })).toBe(false);
    expect(isResults({ ...results, rating: { ...open, choices: [{ stars: 6, label: "6 stars", sure: "Give Maya 6 stars?" }] } })).toBe(false);
    expect(isResults({ ...results, rating: { ...open, choices: [{ stars: 4, label: "4 stars", sure: "" }] } })).toBe(false);
    expect(isResults({ ...results, rating: { ...open, send: "" } })).toBe(false);
    expect(isResults({ ...results, rating: { state: "closed", words: "Too late." } })).toBe(false);
    expect(isResults({ ...results, rating: undefined })).toBe(false);
  });

  it("the host's note is only ever the host's, and the follow box and booking again only the customer's", () => {
    expect(isResults({ ...results, note })).toBe(false);
    expect(isResults({ ...results, role: "host", follow })).toBe(false);
    expect(isResults({ ...results, role: "host", bookAgain: { label: "Book another call with Maya", handle: "maya" } })).toBe(false);
    expect(isResults({ ...results, follow: { ...follow, handle: "../start" } })).toBe(false);
    expect(isResults({ ...results, follow: { ...follow, box: "maybe" } })).toBe(false);
    expect(isResults({ ...results, follow: { ...follow, online: { label: "", small: "x" } } })).toBe(false);
    expect(isResults({ ...results, follow: { ...follow, box: "offer", words: null, standing: null, button: "Follow", online: null } })).toBe(true);
  });

  it("the way to a first membership is the host's, whole, and may say that it stands above the stars (plans/199)", () => {
    const first = { button: "Offer Cory a membership", title: "My membership", notNow: "Not now" };
    const asHost = { ...results, role: "host", note, datedNotes };
    expect(isResults({ ...asHost, createMembership: first })).toBe(true);
    expect(isResults({ ...asHost, createMembership: { ...first, above: true } })).toBe(true);
    expect(isResults({ ...asHost, createMembership: { ...first, above: "yes" } })).toBe(false);
    expect(isResults({ ...asHost, createMembership: { ...first, button: "" } })).toBe(false);
    expect(isResults({ ...results, createMembership: first })).toBe(false);
  });

  it('"Report" and "Block" come one way only: the three choices, or the report form and the block step', () => {
    expect(isResults(cancelled)).toBe(true);
    expect(isResults({ ...cancelled, afterEnd: { label: "Report or block Maya" } })).toBe(false);
    expect(isResults({ ...cancelled, block: null })).toBe(false);
    expect(isResults({ ...cancelled, report: null })).toBe(false);
    // Neither way, for someone whose details have been removed (plans/61): the answer is still whole.
    expect(isResults({ ...results, afterEnd: null })).toBe(true);
    expect(isResults({ ...cancelled, report: null, block: null })).toBe(true);
    expect(isResults({ ...cancelled, block: { ...cancelled.block, sure: " " } })).toBe(false);
  });

  it("a saved rating is read only with its sentence", () => {
    expect(isRated({ notice: "Thank you. Your rating was saved." })).toBe(true);
    expect(isRated({ notice: "" })).toBe(false);
    expect(isRated({})).toBe(false);
  });
});

describe("when the call was (plans/152, part 3)", () => {
  it("is its start and end, or its start and the server's words while a call now still runs", () => {
    const at = "2026-12-20T18:00:00.000Z";
    expect(whenWords({ at, minutes: 30 })).toBe(localSpan(at, 30));
    expect(whenWords({ at, minutes: 75, noLength: "No fixed length" })).toBe(`${localTime(at)} · No fixed length`);
    // Anything that is not words is not shown.
    expect(whenWords({ at, minutes: 75, noLength: "" })).toBe(localSpan(at, 75));
  });
});

describe('"Next call with …" and the stars as shapes (plans/157)', () => {
  const next = { handle: "mayacooks", title: "Next call with Maya Chen", skip: "Skip", sent: "Your request was sent to Maya Chen." };

  it("reads her page to open, with the screen's words", () => {
    expect(nextStep(next)).toEqual(next);
  });

  it('reads "not known yet"', () => {
    expect(nextStep({ wait: true })).toBe("wait");
  });

  it("is the call's own screen for null, for a server from before it, and for anything that cannot be read", () => {
    expect(nextStep(null)).toBeNull();
    expect(nextStep(undefined)).toBeNull();
    expect(nextStep({ ...next, handle: "../calls" })).toBeNull();
    expect(nextStep({ ...next, title: "" })).toBeNull();
    expect(nextStep({ handle: "mayacooks" })).toBeNull();
  });

  it("a rating that was given may carry its stars, and still reads without them", () => {
    expect(isRating({ state: "given", words: "You gave Maya 4 stars." })).toBe(true);
    expect(isRating({ state: "given", words: "You gave Maya 4 stars.", stars: 4, title: "How was your call with Maya?", labels: ["1 star", "2 stars", "3 stars", "4 stars", "5 stars"], changeUntil: "2026-12-21T20:05:00.000Z" })).toBe(true);
  });
});

describe("the call already booked with her (plans/157, part 3)", () => {
  const coming = { words: "Your next call with Maya Chen is on", at: "2026-12-23T23:21:00.000Z", call: "41ad01c4-38a5-45b9-af81-ddcf0f84accb" };
  it("is read whole, or not at all", () => {
    expect(comingCall(coming)).toEqual(coming);
    expect(comingCall(null)).toBeNull();
    expect(comingCall(undefined)).toBeNull();
    expect(comingCall({ ...coming, at: "soon" })).toBeNull();
    expect(comingCall({ ...coming, call: "../x" })).toBeNull();
    expect(comingCall({ ...coming, words: "" })).toBeNull();
    // The whole sentence cut at the moment is kept with its own spaces (plans/171, piece 2n): words after the moment, or none before it.
    expect(comingCall({ ...coming, parts: { before: "Am ", after: " spreche ich wieder mit Maya" } })).toEqual({ ...coming, parts: { before: "Am ", after: " spreche ich wieder mit Maya" } });
    expect(comingCall({ ...coming, parts: { before: "", after: "に次の通話があります" } })).toEqual({ ...coming, parts: { before: "", after: "に次の通話があります" } });
    // Anything else, and the old field is drawn as before.
    expect(comingCall({ ...coming, parts: { before: "", after: " " } })).toEqual(coming);
    expect(comingCall({ ...coming, parts: { before: 5, after: "" } })).toEqual(coming);
    expect(comingCall({ ...coming, parts: "x" })).toEqual(coming);
  });
});

describe("\"Report\" and \"Block\" under the stars (plans/203, part A)", () => {
  const actions = { front: false, report: "Report Sam", block: { label: "Block Sam", sure: "Sam can no longer request calls from you or write to you.", yes: "Block", no: "Not now" } };
  it("stand there only by the server's whole word", () => {
    expect(underStars({ ...actions, under: { block: true } })).toEqual({ block: true });
    // Someone who has blocked already gets "Report" alone.
    expect(underStars({ ...actions, under: { block: false } })).toEqual({ block: false });
    // A server from before it, no low rating, and half a word: nothing under the stars.
    expect(underStars(actions)).toBeNull();
    expect(underStars({ ...actions, under: null })).toBeNull();
    expect(underStars({ ...actions, under: {} } as never)).toBeNull();
    expect(underStars({ ...actions, under: true } as never)).toBeNull();
  });
});
