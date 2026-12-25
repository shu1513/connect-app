import type { AppBooking } from "../../../src/lib/app-door/types";
import { choicesBesides, choicesOf, onwardFromRequest, openedOf, ownRequestsOf, REQUEST_SENT, REQUEST_SENT_LATER, setAsideOf, setAsideParts, upcomingOf, waitsGone, waitsOf } from "./request-rules";

const ID = "157202f9-5fd5-49e8-a4b7-e80af19ab4e8";
const CALL = "3f2c1b7a-9d4e-4f6a-8b1c-2d3e4f5a6b7c";
const PROPOSAL = "0b0c3a52-1d7e-4c58-9a40-6f1f3b9d2e11";
// Only what the rule reads; the rest of a request's page does not matter to it.
const page = (over: Partial<AppBooking>) => ({ id: ID, role: "customer", stage: "waiting", stageWords: "", reason: null, call: null, takeBack: "Cancel request", ...over }) as AppBooking;

describe("where a request's screen sends a person (plans/141, part 3)", () => {
  it("the customer of a request whose card is not saved stays: it is the card step", () => {
    expect(onwardFromRequest(page({ stage: "card" }))).toEqual({ to: "stay" });
  });

  it("a request that became a call: both people to the call", () => {
    expect(onwardFromRequest(page({ stage: "accepted", call: { id: CALL } }))).toEqual({ to: "call", id: CALL });
    expect(onwardFromRequest(page({ role: "host", stage: "accepted", call: { id: CALL } }))).toEqual({ to: "call", id: CALL });
  });

  it("the host otherwise: her list of requests, also for a request that never left its card step in her eyes", () => {
    expect(onwardFromRequest(page({ role: "host" }))).toEqual({ to: "requests" });
    expect(onwardFromRequest(page({ role: "host", stage: "declined" }))).toEqual({ to: "requests" });
  });

  it("a customer whose request was answered with other times: the screen where one is chosen", () => {
    const chooseTime = { proposal: PROPOSAL, words: "Maya proposed other times.", label: "Choose a time" };
    expect(onwardFromRequest(page({ stage: "passed_over", chooseTime }))).toEqual({ to: "proposal", id: PROPOSAL });
    // The host is never sent there.
    expect(onwardFromRequest(page({ role: "host", stage: "passed_over", chooseTime }))).toEqual({ to: "requests" });
  });

  it("the customer otherwise: the home screen, told what the website tells", () => {
    expect(onwardFromRequest(page({}))).toEqual({ to: "home", say: REQUEST_SENT });
    // A waiting request the two can no longer act on: the server's own sentence, not "was sent".
    expect(onwardFromRequest(page({ takeBack: null, stageWords: "This request is no longer available." }))).toEqual({ to: "home", say: "This request is no longer available." });
    expect(onwardFromRequest(page({ stage: "paying" }))).toEqual({ to: "home", say: null });
    expect(onwardFromRequest(page({ stage: "declined", stageWords: "The host could not take this request." }))).toEqual({ to: "home", say: "The host could not take this request." });
    expect(onwardFromRequest(page({ stage: "ran_out", stageWords: "This request ended.", reason: "Reason: the card was not entered in time." }))).toEqual({ to: "home", say: "This request ended. Reason: the card was not entered in time." });
    expect(onwardFromRequest(page({ stage: "taken_back", stageWords: "" }))).toEqual({ to: "home", say: null });
  });
});

describe("a waiting request opened by \"Open\" on the home screen (plans/143, rule C1)", () => {
  const cancel = { label: "Cancel request", title: "Cancel this request?", words: "Are you sure you want to cancel this request with Maya Lopez? Cancelling this request is free.", yes: "Cancel request", no: "Keep it" };
  const opened = { pending: "Pending", cancel };

  it("stays on the request's screen only when \"Open\" led there and the server sent what to show", () => {
    expect(onwardFromRequest(page({ opened }), true)).toEqual({ to: "stay" });
    // Right after a request is sent, and after the card step, the screen comes without the link's word: it leads on exactly as before.
    // (A request for a later time: the email about the host's "Accept" is promised with it.)
    expect(onwardFromRequest(page({ opened }))).toEqual({ to: "home", say: REQUEST_SENT_LATER });
    expect(onwardFromRequest(page({ opened }), false)).toEqual({ to: "home", say: REQUEST_SENT_LATER });
    expect(REQUEST_SENT_LATER).toBe("Your request was sent. You will get an email when the host accepts.");
  });

  it("says \"sent\" in the words it is handed: the language in effect (plans/171, piece 2g)", () => {
    const german = { sent: "Deine Anfrage wurde gesendet.", sentLater: "Deine Anfrage wurde gesendet. Du bekommst eine E-Mail, wenn zugesagt wird." };
    expect(onwardFromRequest(page({}), false, german)).toEqual({ to: "home", say: german.sent });
    expect(onwardFromRequest(page({ opened }), false, german)).toEqual({ to: "home", say: german.sentLater });
    // The server's own sentence is passed on as it came.
    expect(onwardFromRequest(page({ takeBack: null, stageWords: "This request is no longer available." }), false, german)).toEqual({ to: "home", say: "This request is no longer available." });
    expect(REQUEST_SENT).toBe("Your request was sent.");
  });

  it("leads on as ever when the server sends nothing to show: a call asked for right now, details held back, a server from before the plan", () => {
    expect(onwardFromRequest(page({ opened: null }), true)).toEqual({ to: "home", say: REQUEST_SENT });
    expect(onwardFromRequest(page({}), true)).toEqual({ to: "home", say: REQUEST_SENT });
    expect(onwardFromRequest(page({ opened: null, takeBack: null, stageWords: "This request is no longer available." }), true)).toEqual({ to: "home", say: "This request is no longer available." });
  });

  it("leads on once the host has answered while it was open, and never keeps a host there", () => {
    expect(onwardFromRequest(page({ stage: "accepted", call: { id: CALL }, opened: null }), true)).toEqual({ to: "call", id: CALL });
    expect(onwardFromRequest(page({ stage: "declined", stageWords: "The host could not take this request.", opened: null }), true)).toEqual({ to: "home", say: "The host could not take this request." });
    expect(onwardFromRequest(page({ role: "host", opened: null }), true)).toEqual({ to: "requests" });
    // The card step is the card step, however the screen was opened.
    expect(onwardFromRequest(page({ stage: "card", opened: null }), true)).toEqual({ to: "stay" });
  });

  it("takes what to show only when it is whole: the word, and every word of the question", () => {
    expect(openedOf(opened)).toBe(opened);
    expect(openedOf(null)).toBeNull();
    expect(openedOf(undefined)).toBeNull();
    expect(openedOf({ pending: "", cancel })).toBeNull();
    expect(openedOf({ pending: "Pending" })).toBeNull();
    expect(openedOf({ pending: "Pending", cancel: { ...cancel, words: "" } })).toBeNull();
    expect(openedOf({ pending: "Pending", cancel: { ...cancel, no: undefined } })).toBeNull();
    // A request whose question is not whole is not shown: the screen leads on.
    expect(onwardFromRequest(page({ opened: { pending: "Pending", cancel: { ...cancel, title: "" } } }), true)).toEqual({ to: "home", say: REQUEST_SENT });
  });
});

describe("what the server sends for the two boxes of the home screen", () => {
  const upcoming = { title: "Upcoming calls", open: "Open", hosting: "I host this call", more: null, calls: [{ id: CALL, name: "Maya Lopez", photoId: null, startsAt: "2026-12-19T19:00:00.000Z", minutes: 30, hosting: false }] };
  const cancel = { label: "Cancel request", title: "Cancel this request?", words: "Are you sure?", yes: "Cancel request", no: "Keep it" };
  const row = { id: ID, name: "Maya Lopez", startsAt: "2026-12-19T19:00:00.000Z", line: null, now: false, cancel, card: null, finish: null };
  const requests = { title: "My requests", chooseAnother: "Choose another time", rows: [row], ended: [{ id: CALL, name: "Noor Haddad", startsAt: "2026-12-17T07:15:00.000Z", words: "The host could not take it", handle: "noor" }] };

  it("takes them when whole, and a call that is paid for afterwards has no length", () => {
    expect(upcomingOf(upcoming)).toBe(upcoming);
    expect(upcomingOf({ ...upcoming, more: "More calls are on your calendar.", calls: [{ ...upcoming.calls[0], minutes: null, hosting: true }] })).not.toBeNull();
    expect(ownRequestsOf(requests)).toBe(requests);
    expect(ownRequestsOf({ ...requests, rows: [{ ...row, cancel: null, line: "Not finished yet", card: "Finish" }], ended: [{ ...requests.ended[0], handle: null }] })).not.toBeNull();
  });

  it("takes a call with a move waiting, and a waiting request with \"Pending\" and \"Open\" (plans/143)", () => {
    const move = { id: PROPOSAL, words: "Ben Ortiz asks to move this call" };
    expect(upcomingOf({ ...upcoming, calls: [{ ...upcoming.calls[0], move }, { ...upcoming.calls[0], id: ID, move: null }] })).not.toBeNull();
    // A line that is not whole takes the box away, as any other part does.
    expect(upcomingOf({ ...upcoming, calls: [{ ...upcoming.calls[0], move: { ...move, words: "" } }] })).toBeNull();
    expect(upcomingOf({ ...upcoming, calls: [{ ...upcoming.calls[0], move: "yes" }] })).toBeNull();
    expect(ownRequestsOf({ ...requests, rows: [{ ...row, pending: "Pending", open: "Open" }, { ...row, id: CALL, pending: null, open: null }] })).not.toBeNull();
    expect(ownRequestsOf({ ...requests, rows: [{ ...row, pending: 1 }] })).toBeNull();
    expect(ownRequestsOf({ ...requests, rows: [{ ...row, open: true }] })).toBeNull();
    // Times a host proposed name the time that was asked for (rule C3): the same parts as before, with a moment in them.
    const cannot = { id: ID, kind: "proposal", name: "Maya Lopez", before: "Cannot do ", at: "2026-12-22T16:00:00.000Z", after: ".", button: "Proposed other times", handle: null };
    expect(choicesOf([cannot])).toEqual([cannot]);
  });

  it("draws nothing for a server from before the plan, or for an answer that is not whole", () => {
    expect(upcomingOf(undefined)).toBeNull();
    expect(ownRequestsOf(undefined)).toBeNull();
    expect(upcomingOf({ ...upcoming, calls: [{ ...upcoming.calls[0], startsAt: "soon" }] })).toBeNull();
    expect(upcomingOf({ ...upcoming, calls: [{ ...upcoming.calls[0], minutes: "30" }] })).toBeNull();
    expect(ownRequestsOf({ ...requests, rows: [{ ...row, cancel: { ...cancel, words: 5 } }] })).toBeNull();
    expect(ownRequestsOf({ ...requests, rows: [{ ...row, now: "yes" }] })).toBeNull();
    expect(ownRequestsOf({ ...requests, ended: [{ ...requests.ended[0], words: "" }] })).toBeNull();
  });

  it("takes the rows of what waits for the person's own choice, and leaves out what is not whole (plans/142)", () => {
    const proposal = { id: ID, kind: "proposal", name: "Maya Lopez", before: "Proposed another time", at: null, after: "", button: "Choose a time", handle: null };
    const kept = { id: CALL, kind: "kept", name: "Noor Haddad", before: "Keeping ", at: "2026-12-27T16:00:00.000Z", after: " for you", button: "Book it", handle: "noor" };
    expect(choicesOf([proposal, kept])).toEqual([proposal, kept]);
    // A server from before the plan sends none; the box of requests is drawn all the same.
    expect(choicesOf(undefined)).toEqual([]);
    expect(ownRequestsOf({ ...requests, choices: "many" })).not.toBeNull();
    // A kept time is opened by the host's page: without it, there is no row. Nor for a kind this app does not know, or a moment that is none.
    expect(choicesOf([{ ...kept, handle: null }, { ...proposal, kind: "offer" }, { ...kept, at: "soon" }, { ...proposal, button: "" }, null, proposal])).toEqual([proposal]);
  });

  it("takes the times hosts set aside for the person, and tells a server from before them apart", () => {
    const row = { id: CALL, handle: "noor", name: "Noor Haddad", before: " set aside ", at: "2026-12-27T16:00:00.000Z", after: " just for you" };
    expect(setAsideOf([row])).toEqual([row]);
    // A server that sends the list, with nobody on it: the rows are apart, and there are none.
    expect(setAsideOf([])).toEqual([]);
    // A server from before sends no list: the kept times stay among the person's requests.
    expect(setAsideOf(undefined)).toBeNull();
    // A row that is not whole is left out: no host's page to book on, no moment, no name.
    expect(setAsideOf([{ ...row, handle: "" }, { ...row, at: "soon" }, { ...row, name: 5 }, null, row])).toEqual([row]);
  });

  it("draws a set-aside row from the server's own parts, and from name, before, moment, after where it sends none (plans/171, piece 2c)", () => {
    const row = { id: CALL, handle: "noor", name: "Noor Haddad", before: " set aside ", at: "2026-12-27T16:00:00.000Z", after: " just for you" };
    // A server from before the parts: the English order.
    expect(setAsideParts(row)).toEqual([{ bold: "Noor Haddad" }, " set aside ", { time: "2026-12-27T16:00:00.000Z" }, " just for you"]);
    // The server's parts, in a language that puts the moment first: drawn as they are.
    const said = [{ time: "2026-12-27T16:00:00.000Z" }, " hat ", { bold: "Noor Haddad" }, " nur für dich freigehalten"];
    expect(setAsideOf([{ ...row, said }])).toEqual([{ ...row, said }]);
    expect(setAsideParts({ ...row, said })).toEqual(said);
    // Parts that are not a sentence: the row is not whole, and the time keeps its row among the requests.
    expect(setAsideOf([{ ...row, said: [] }, { ...row, said: "soon" }, { ...row, said: [{ time: "soon" }] }, { ...row, said: [5] }])).toEqual([]);
  });

  it("leaves among the requests every kept time that has no row of its own near the top", () => {
    const proposal = { id: ID, kind: "proposal" as const, name: "Maya Lopez", before: "Proposed another time", at: null, after: "", button: "Choose a time", handle: null };
    const kept = { id: CALL, kind: "kept" as const, name: "Noor Haddad", before: "Keeping ", at: "2026-12-27T16:00:00.000Z", after: " for you", button: "Book it", handle: "noor" };
    const apart = { id: CALL, handle: "noor", name: "Noor Haddad", before: " set aside ", at: "2026-12-27T16:00:00.000Z", after: " just for you" };
    // Drawn near the top: not among the requests too. A proposal always stays.
    expect(choicesBesides([proposal, kept], [apart])).toEqual([proposal]);
    // A server from before, a list with nobody on it, or one whose row for this time was not whole: the time keeps its old row.
    expect(choicesBesides([proposal, kept], null)).toEqual([proposal, kept]);
    expect(choicesBesides([proposal, kept], [])).toEqual([proposal, kept]);
    expect(choicesBesides([proposal, kept], setAsideOf([{ ...apart, after: undefined }]))).toEqual([proposal, kept]);
    // A proposal with the same id as a row near the top is no kept time: it stays.
    expect(choicesBesides([{ ...proposal, id: CALL }], [apart])).toEqual([{ ...proposal, id: CALL }]);
  });

  it("names the waits for a call right now that have left the list", () => {
    const now = { ...row, id: PROPOSAL, now: true };
    expect(waitsOf([row, now])).toEqual([PROPOSAL]);
    expect(waitsGone([PROPOSAL], waitsOf([row, now]))).toEqual([]);
    expect(waitsGone([PROPOSAL], waitsOf([row]))).toEqual([PROPOSAL]);
    // A request that is still listed, no longer as a wait, has been answered too.
    expect(waitsGone([PROPOSAL], waitsOf([{ ...now, now: false }]))).toEqual([PROPOSAL]);
    expect(waitsGone([], waitsOf([now]))).toEqual([]);
  });
});
