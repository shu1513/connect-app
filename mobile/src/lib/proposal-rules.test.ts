import type { AppMoveForm, AppProposal, AppProposeTimes } from "../../../src/lib/app-door/types";
import { chooseTimeOf, earlierOf, hostNoteOf, isMoveForm, isMoveSent, isProposal, moveOf, proposalIdOf, noteFieldOf, noteToSend, proposedOf, timesOf } from "./proposal-rules";

const ID = "0b6f7f0e-5c0a-4d6e-9a53-0d6d2f1f3a11";
const times: AppProposeTimes = {
  timeZone: "America/New_York",
  today: "2026-12-16",
  minutes: 30,
  opensOn: "2026-12-18T14:00:00.000Z",
  taken: [{ startsAt: "2026-12-17T14:00:00.000Z", endsAt: "2026-12-17T14:35:00.000Z" }],
  open: [{ startsAt: "2026-12-17T14:00:00.000Z", endsAt: "2026-12-17T17:00:00.000Z" }],
  earliest: "2026-12-16T12:00:00.000Z",
  latest: "2026-12-30T05:00:00.000Z",
  words: {
    included: "Your open hours are already included.",
    how: "Tap the calendar to add another hour, for this person only.",
    keyOpen: "My open hours",
    keyExtra: "Added for this person",
    noExtra: "No other times added.",
    remove: "Remove",
    hint: "Their request for this time ends at once.",
    tooShort: "Choose a day you can still be booked on.",
    typed: { legend: "Or type a time to add:", day: "Day", from: "From", to: "To", add: "Add" },
    send: "Send to Sam",
  },
};
const form: AppMoveForm = {
  title: "Propose another time for your call with Sam",
  nowAt: { words: "The call is now at ", startsAt: "2026-12-18T14:00:00.000Z", minutes: 30 },
  until: { words: "Sam can choose until ", at: "2026-12-17T12:00:00.000Z" },
  refused: null,
  times,
  back: "Back to the call",
};
const proposal: AppProposal = {
  id: ID,
  about: "call",
  role: "chooser",
  state: "open",
  title: "Maya proposes another time for your 30-minute call:",
  minutes: 30,
  lines: [{ words: "Your call is now at ", at: "2026-12-18T14:00:00.000Z", minutes: 30, after: ". It stays there unless you choose another time." }, { words: "Choose by ", at: "2026-12-17T12:00:00.000Z", after: "." }],
  starts: ["2026-12-18T23:00:00.000Z", "2026-12-18T23:35:00.000Z"],
  noStarts: null,
  move: { line: "The call moves to ", same: "Everything else stays the same.", button: "Choose this time" },
  book: null,
  none: { button: "None of these work" },
  takeBack: null,
  link: { label: "See my call", call: ID },
  notice: null,
};

describe("the calendar a person marks times on", () => {
  it("is taken as it was sent, and only for the clock the form names", () => {
    expect(timesOf(times)).toEqual(times);
    expect(timesOf(times, "America/New_York")).toEqual(times);
    expect(timesOf(times, "Europe/Berlin")).toBeNull();
  });
  it("is drawn without the words of the typed way, which this app no longer shows", () => {
    expect(timesOf({ ...times, words: { ...times.words, typed: undefined } })).not.toBeNull();
  });
  it("is not drawn from an answer that is not whole", () => {
    for (const broken of [null, {}, { ...times, minutes: 0 }, { ...times, open: [{ startsAt: "soon", endsAt: "later" }] }, { ...times, earliest: "" }, { ...times, words: { ...times.words, send: 1 } }]) {
      expect(timesOf(broken)).toBeNull();
    }
  });
});

describe("the form for a booked call", () => {
  it("is a calendar, or a refusal with no calendar", () => {
    expect(isMoveForm(form)).toBe(true);
    expect(isMoveForm({ ...form, refused: "This call can no longer be moved.", times: null, until: null })).toBe(true);
    expect(isMoveForm({ ...form, refused: "This call can no longer be moved." })).toBe(false);
    expect(isMoveForm({ ...form, times: null })).toBe(false);
    expect(isMoveForm({ ...form, nowAt: { ...form.nowAt, startsAt: "then" } })).toBe(false);
  });
  it("may say what follows each moment, where a language puts words there; a server from before sends none", () => {
    expect(isMoveForm({ ...form, nowAt: { ...form.nowAt, after: " Uhr." }, until: { ...form.until, after: " wählen." } })).toBe(true);
    expect(isMoveForm({ ...form, nowAt: { ...form.nowAt, after: 1 } })).toBe(false);
    expect(isMoveForm({ ...form, until: { ...form.until, after: null } })).toBe(false);
  });
  it("is followed by the proposal's own screen", () => {
    expect(isMoveSent({ proposal: ID, notice: "Sent." })).toBe(true);
    expect(isMoveSent({ proposal: "1", notice: "Sent." })).toBe(false);
  });
});

describe("one proposal", () => {
  it("is taken whole", () => {
    expect(isProposal(proposal)).toBe(true);
    expect(isProposal({ ...proposal, about: "request", move: null, book: { handle: "maya" }, link: { label: "Maya's page", handle: "maya" } })).toBe(true);
    expect(isProposal({ ...proposal, role: "sender", state: "ran_out", starts: [], move: null, none: null, lines: [{ words: "Sam did not choose in time." }] })).toBe(true);
    // What follows the chosen time in the box of a booked call: the server's, or absent from one before it.
    expect(isProposal({ ...proposal, move: { ...proposal.move, after: ", dorthin zieht der Anruf." } })).toBe(true);
    expect(isProposal({ ...proposal, move: { ...proposal.move, after: 7 } })).toBe(false);
  });
  it("is refused when something is missing or not as it should be", () => {
    for (const broken of [{ ...proposal, state: "later" }, { ...proposal, starts: ["soon"] }, { ...proposal, move: null }, { ...proposal, lines: [{ at: "2026-12-18T14:00:00.000Z" }] }, { ...proposal, book: { handle: "../x" } }, { ...proposal, link: { label: "See my call" } }, { ...proposal, id: "7" }]) {
      expect(isProposal(broken)).toBe(false);
    }
  });
});

describe("what other screens say about a proposal", () => {
  it("a call's screen: the button, and a proposal that is open either way", () => {
    expect(moveOf(undefined)).toBeNull();
    expect(moveOf({ propose: null, theirs: null, mine: null })).toBeNull();
    expect(moveOf({ propose: { label: "Propose another time" }, theirs: null, mine: null })).toEqual({ propose: { label: "Propose another time" }, theirs: null, mine: null });
    expect(moveOf({ propose: null, theirs: { words: "Maya proposes another time for this call.", label: "Choose a time", proposal: ID }, mine: { words: "x", label: "See it", until: "not a time", proposal: ID } })).toEqual({
      propose: null,
      theirs: { words: "Maya proposes another time for this call.", label: "Choose a time", proposal: ID },
      mine: null,
    });
  });
  it("a host's list of requests, and a customer's request", () => {
    const proposed = { title: "Times I proposed", rows: [{ id: ID, words: "Sam can choose until ", until: "2026-12-17T12:00:00.000Z", open: "Open" }] };
    expect(proposedOf(proposed)).toEqual(proposed);
    expect(proposedOf({ ...proposed, rows: [] })).toBeNull();
    expect(proposedOf({ ...proposed, rows: [{ ...proposed.rows[0], id: "x" }] })).toBeNull();
    expect(proposedOf({ ...proposed, rows: [{ ...proposed.rows[0], after: " wählen." }] })).not.toBeNull();
    expect(proposedOf({ ...proposed, rows: [{ ...proposed.rows[0], after: 1 }] })).toBeNull();
    expect(chooseTimeOf({ proposal: ID, words: "Maya proposes another time.", label: "Choose a time" })).toEqual({ proposal: ID, words: "Maya proposes another time.", label: "Choose a time" });
    expect(chooseTimeOf(null)).toBeNull();
  });
  it("'Earlier requests' on a host's list: the whole list or nothing", () => {
    const one = { id: ID, name: "Sam", minutes: 30, askedWords: "Asked for ", askedFor: "2026-12-17T12:00:00.000Z", known: true, rating: null, ratingWords: "Rating: New", words: "", photoId: null, accounts: [], callsBefore: 0, lastCallAt: null, invite: { label: "Invite", start: "Day and time", zone: "America/New_York", send: "Send to Sam", hint: "They have 24 hours." } };
    const earlier = { title: "Earlier requests", rows: [one, { ...one, invite: null, rating: { average: 4.5, count: 3 }, ratingWords: null }] };
    expect(earlierOf(earlier)).toEqual(earlier);
    expect(earlierOf(undefined)).toBeNull();
    expect(earlierOf({ ...earlier, rows: [] })).toBeNull();
    expect(earlierOf({ ...earlier, rows: [{ ...one, id: "x" }] })).toBeNull();
    expect(earlierOf({ ...earlier, rows: [{ ...one, askedFor: "not a time" }] })).toBeNull();
    expect(earlierOf({ ...earlier, rows: [{ ...one, invite: { label: "Invite" } }] })).toBeNull();
    // What follows the moment, in a language that puts it first (plans/171, piece 3o): a text, or left out.
    expect(earlierOf({ ...earlier, rows: [{ ...one, askedWords: "", askedAfter: " angefragt" }] })).not.toBeNull();
    expect(earlierOf({ ...earlier, rows: [{ ...one, askedAfter: 1 }] })).toBeNull();
  });
  it("a host's own words, and the field for them", () => {
    const note = { words: "Hanna wrote: “I was away.”", report: { label: "Report", booking: ID } };
    expect(hostNoteOf(note)).toEqual(note);
    expect(hostNoteOf(undefined)).toBeNull();
    expect(hostNoteOf({ ...note, words: "" })).toBeNull();
    expect(hostNoteOf({ ...note, report: { label: "Report", booking: "x" } })).toBeNull();
    expect(noteFieldOf({ add: "Add a note", field: "Note", max: 300 })).toEqual({ add: "Add a note", field: "Note", max: 300 });
    expect(noteFieldOf(null)).toBeNull();
    expect(noteFieldOf(undefined)).toBeNull();
    expect(noteFieldOf({ add: "Add a note", field: "Note", max: 0 })).toBeNull();
    expect(noteToSend("  hello ")).toEqual({ note: "hello" });
    expect(noteToSend("   ")).toEqual({});
    expect(noteToSend(null)).toEqual({});
  });
  it("an address names a proposal by its id only", () => {
    expect(proposalIdOf(ID.toUpperCase())).toBe(ID);
    expect(proposalIdOf([ID])).toBe(ID);
    expect(proposalIdOf("../calls")).toBeNull();
  });
});
