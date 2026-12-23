import { approveOf, calendarOf, callScreen, isBankReturn, isCalendarFilePage, isCallPage, isCalls, isPayStep, latestNoteOf, togetherOf } from "./call-rules";
import { APP_NAME } from "../../../src/lib/home/app-name";

const ID = "157202f9-5fd5-49e8-a4b7-e80af19ab4e8";
const page = {
  id: ID,
  role: "customer",
  title: "Call with Maya",
  roleWords: "(you are the customer)",
  startsAt: "2026-11-21T17:00:00.000Z",
  endsAt: "2026-11-21T17:30:00.000Z",
  paidHow: "$20.00 per 15 minutes, up to $40.00",
  serverNow: "2026-11-20T17:00:00.000Z",
  state: "room",
  words: null,
  small: null,
  pay: null,
  room: { opensAt: "2026-11-21T16:55:00.000Z", open: false, enter: "Go to the call" },
  about: null,
  cancel: { words: "Cancelling now is free. Nothing is charged.", button: "Cancel this call", shown: "free", yes: "Cancel the call", no: "Keep it" },
  afterEnd: null,
  details: null,
  refreshSeconds: 30,
  notice: null,
};
const pay = { title: "Confirm your card", points: [["This call costs $20.00 per 15 minutes, up to ", { bold: "$40.00" }, " in total."]], button: "Hold $40.00 and confirm the call", givenUp: "a", notHeld: "b", notConfirmed: "c", checkAgain: "Check again" };

describe("a call's page", () => {
  it("takes each kind of page", () => {
    expect(isCallPage(page)).toBe(true);
    expect(isCallPage({ ...page, state: "pay", room: null, pay })).toBe(true);
    expect(isCallPage({ ...page, state: "too_early", room: null, words: ["You can confirm your card for this call from ", { time: "2026-11-19T17:00:00.000Z" }, "."], small: "That is 2 days before it starts." })).toBe(true);
    expect(isCallPage({ ...page, state: "cancelled", room: null, cancel: null, refreshSeconds: null, words: ["This call was cancelled."], notice: "The call was cancelled. Nothing is charged." })).toBe(true);
    expect(isCallPage({ ...page, role: "host", about: { title: "About Cory", text: "Likes mornings." } })).toBe(true);
    // A call that is over carries the way to "Report", "Block" and "Neither"; no other state does.
    const over = { ...page, state: "ended", room: null, cancel: null, refreshSeconds: null, words: ["This call has ended."] };
    expect(isCallPage({ ...over, afterEnd: { label: "Report or block Maya" } })).toBe(true);
    expect(isCallPage({ ...over, afterEnd: null })).toBe(true);
    expect(isCallPage({ ...over, afterEnd: { label: "" } })).toBe(false);
    expect(isCallPage({ ...page, afterEnd: { label: "Report or block Maya" } })).toBe(false);
    expect(isCallPage({ ...over, afterEnd: undefined })).toBe(false);
    // The way to the results comes with a call that is over or was cancelled; no other state has it.
    expect(isCallPage({ ...over, details: { label: "See the details" } })).toBe(true);
    expect(isCallPage({ ...page, state: "cancelled", room: null, cancel: null, refreshSeconds: null, words: ["This call was cancelled."], details: { label: "See the details" } })).toBe(true);
    expect(isCallPage({ ...over, details: { label: "" } })).toBe(false);
    expect(isCallPage({ ...page, details: { label: "See the details" } })).toBe(false);
    expect(isCallPage({ ...over, details: undefined })).toBe(false);
  });
  it("refuses a page with a part missing, of the wrong kind, or that does not go with its state", () => {
    expect(isCallPage(null)).toBe(false);
    expect(isCallPage({ ...page, id: "../start" })).toBe(false);
    expect(isCallPage({ ...page, state: "paid" })).toBe(false);
    // A pay step without the state for it, and the state without the step.
    expect(isCallPage({ ...page, pay })).toBe(false);
    expect(isCallPage({ ...page, state: "pay", room: null, pay: null })).toBe(false);
    // The room with another state.
    expect(isCallPage({ ...page, state: "blocked" })).toBe(false);
    expect(isCallPage({ ...page, cancel: { ...page.cancel, shown: "maybe" } })).toBe(false);
    expect(isCallPage({ ...page, words: [{ link: "https://example.com" }] })).toBe(false);
    expect(isCallPage({ ...page, refreshSeconds: 0 })).toBe(false);
  });
});

describe("\"Add to calendar\" on a call's page (plans/145-calls-in-your-own-calendar/02-add-to-calendar.md, part 2a)", () => {
  const filePage = `/calls/${ID}/calendar?key=1797530400000.q3Zk0XJm5a8dWcP1nYb7Lr2Vt9sUeHf4GiKoAxCzMw0`;
  const calendar = {
    button: "Add to calendar",
    google: { label: "Google Calendar", address: "https://calendar.google.com/calendar/render?action=TEMPLATE&text=Call%20with%20Maya" },
    outlook: { label: "Outlook", address: "https://outlook.live.com/calendar/0/deeplink/compose?path=/calendar/action/compose&rru=addevent&subject=Call%20with%20Maya" },
    file: { label: "Apple Calendar or another (file)", page: filePage },
    notOpened: "The calendar could not be opened on this phone. Please try again.",
  };
  it("is read as the server sent it, and a page with or without it is a call's page", () => {
    expect(calendarOf(calendar)).toEqual(calendar);
    expect(isCallPage({ ...page, calendar })).toBe(true);
    expect(isCallPage(page)).toBe(true);
  });
  it("a server from before it, or a call that has none, gives no button", () => {
    expect(calendarOf(undefined)).toBeNull();
    expect(calendarOf(null)).toBeNull();
  });
  it("one that is not whole gives no button", () => {
    expect(calendarOf({ ...calendar, button: "" })).toBeNull();
    expect(calendarOf({ ...calendar, notOpened: undefined })).toBeNull();
    expect(calendarOf({ ...calendar, google: null })).toBeNull();
    expect(calendarOf({ ...calendar, outlook: { label: "", address: calendar.outlook.address } })).toBeNull();
    expect(calendarOf({ ...calendar, file: { label: "Apple Calendar or another (file)" } })).toBeNull();
  });
  it("opens only each calendar's own page, and only our own page for the file", () => {
    expect(calendarOf({ ...calendar, google: { label: "Google Calendar", address: "https://calendar.google.com.example.test/calendar/render?action=TEMPLATE" } })).toBeNull();
    expect(calendarOf({ ...calendar, google: { label: "Google Calendar", address: "http://calendar.google.com/calendar/render?action=TEMPLATE" } })).toBeNull();
    expect(calendarOf({ ...calendar, outlook: { label: "Outlook", address: "https://example.test/?https://outlook.live.com/calendar/" } })).toBeNull();
    expect(calendarOf({ ...calendar, file: { label: "File", page: `https://example.test${filePage}` } })).toBeNull();
    expect(isCalendarFilePage(filePage)).toBe(true);
    for (const odd of [`/calls/${ID}/calendar`, `/calls/${ID}/calendar?key=`, `/calls/${ID}?key=1.${"a".repeat(43)}`, `/calls/not-an-id/calendar?key=1.${"a".repeat(43)}`, `${filePage}&next=/`, `//example.test${filePage}`, `/calls/${ID}/calendar?key=1.${"a".repeat(43)}#x`, null, 7]) expect(isCalendarFilePage(odd)).toBe(false);
  });
});

describe("\"We talked 7 times\" while a host waits (plans/164, rule 6a)", () => {
  const together = { times: 7, firstAt: "2026-03-02T18:00:00.000Z", lastAt: "2026-12-02T18:00:00.000Z", ownPhotoId: "p1", photoId: "p2", name: "Sam", person: "mark" };

  it("is read as it is, or not at all", () => {
    expect(togetherOf(together)).toEqual(together);
    expect(togetherOf({ ...together, ownPhotoId: null, person: null })).not.toBeNull();
    expect(togetherOf(undefined)).toBeNull();
    expect(togetherOf(null)).toBeNull();
    expect(togetherOf({ ...together, times: 1.5 })).toBeNull();
    expect(togetherOf({ ...together, lastAt: "lately" })).toBeNull();
    expect(togetherOf({ ...together, name: "" })).toBeNull();
  });

  it("her latest note comes with its heading, a call's note with that call's start", () => {
    expect(latestNoteOf({ title: "My notes with Sam", text: "Knee is better.", callAt: "2026-12-02T18:00:00.000Z" })).not.toBeNull();
    expect(latestNoteOf({ title: "My notes with Sam", text: "Has a dog called Miso.", callAt: null })).not.toBeNull();
    expect(latestNoteOf({ text: "Knee is better.", callAt: null })).toBeNull();
    expect(latestNoteOf({ title: "My notes with Sam", text: "", callAt: null })).toBeNull();
    expect(latestNoteOf({ title: "My notes with Sam", text: "x", callAt: "lately" })).toBeNull();
    expect(latestNoteOf(undefined)).toBeNull();
  });
});

describe("a page of calls", () => {
  const call = { id: ID, startsAt: "2026-11-21T17:00:00.000Z", endsAt: "2026-11-21T17:30:00.000Z", minutes: 30, name: "Maya", photoId: null, hosting: false, open: false, finished: false, payment: "Free", status: null, ownRating: null };
  const calls = { kind: "coming", serverNow: "2026-11-20T17:00:00.000Z", title: "Coming calls", calls: [call], page: 1, more: false, empty: null };
  it("takes coming and past calls", () => {
    expect(isCalls(calls)).toBe(true);
    expect(isCalls({ ...calls, kind: "past", calls: [{ ...call, finished: true, status: "Cancelled" }] })).toBe(true);
    // A past call with this person's own rating: the stars they gave, or "open" while they can still rate it.
    expect(isCalls({ ...calls, kind: "past", calls: [{ ...call, finished: true, status: "Ended", ownRating: 5 }, { ...call, finished: true, status: "Ended", ownRating: "open" }] })).toBe(true);
    expect(isCalls({ ...calls, calls: [], empty: "You have no call coming up." })).toBe(true);
  });
  it("refuses a page with a part missing or of the wrong kind", () => {
    expect(isCalls({ ...calls, kind: "all" })).toBe(false);
    expect(isCalls({ ...calls, page: 0 })).toBe(false);
    expect(isCalls({ ...calls, calls: [{ ...call, id: "x" }] })).toBe(false);
    expect(isCalls({ ...calls, calls: [{ ...call, status: 5 }] })).toBe(false);
    for (const ownRating of [undefined, 0, 6, 4.5, "5", "closed"]) expect(isCalls({ ...calls, calls: [{ ...call, ownRating }] })).toBe(false);
  });
});

describe("what the card sheet is given to place a hold", () => {
  const step = { clientSecret: "pi_MadeUp123_secret_MadeUp456", publishableKey: "pk_test_51Abc", merchant: APP_NAME };
  it("takes a payment's secret and a key that may be shown", () => {
    expect(isPayStep(step)).toBe(true);
  });
  it("never a secret for saving a card, a secret key, or anything else", () => {
    expect(isPayStep({ ...step, clientSecret: "seti_1Uds_secret_VfD3" })).toBe(false);
    expect(isPayStep({ ...step, publishableKey: "sk_test_51Abc" })).toBe(false);
    expect(isPayStep({ ...step, merchant: "" })).toBe(false);
    expect(isPayStep({ alreadyHeld: true })).toBe(false);
  });
});

describe("the offer to approve with the saved card, in place of the card sheet (plans/65-approve-with-the-saved-card.md)", () => {
  const step = { clientSecret: "pi_MadeUp123_secret_MadeUp456", publishableKey: "pk_test_51Abc", merchant: APP_NAME };
  const approve = { paymentMethodId: "pm_1MadeUp", words: "Your bank wants you to approve this hold yourself. Your saved card: Visa ending 3184.", button: "Approve with your bank", otherCard: "Use a different card", notApproved: "Your bank did not approve the hold.", givenUp: "You closed your bank's approval." };
  it("a step that comes with one is still a step for the sheet, and the offer is read from it", () => {
    expect(isPayStep({ ...step, approve })).toBe(true);
    expect(approveOf({ ...step, approve })).toEqual(approve);
    // Nothing more than the screen reads is taken along.
    expect(approveOf({ ...step, approve: { ...approve, number: "4000002760003184" } as typeof approve })).toEqual(approve);
  });
  it("a step without one, or with one that is not whole, has none: the sheet is shown, as before", () => {
    expect(approveOf(step)).toBeNull();
    expect(approveOf({ ...step, approve: { ...approve, paymentMethodId: "4000002760003184" } })).toBeNull();
    expect(approveOf({ ...step, approve: { ...approve, paymentMethodId: "pi_MadeUp123_secret_MadeUp456" } })).toBeNull();
    expect(approveOf({ ...step, approve: { ...approve, button: " " } })).toBeNull();
    expect(approveOf({ ...step, approve: { ...approve, otherCard: undefined } as unknown as typeof approve })).toBeNull();
    expect(approveOf({ ...step, approve: "yes" as unknown as typeof approve })).toBeNull();
  });
});

describe("the way back from a bank after approving with the saved card", () => {
  it("is the app's own scheme and \"safepay\", with whatever Stripe puts after it", () => {
    expect(isBankReturn("connect", "connect://safepay")).toBe(true);
    expect(isBankReturn("connect", "connect://safepay?payment_intent=pi_1&redirect_status=succeeded")).toBe(true);
    expect(isBankReturn("connect", "connect://safepay/")).toBe(true);
  });
  it("and nothing else: a screen of the app, another app's link, a longer word, no link", () => {
    expect(isBankReturn("connect", "connect://calls/0b0e4a3e-2f3c-4f0e-9d53-4a0d3a0f8c11")).toBe(false);
    expect(isBankReturn("connect", "other://safepay")).toBe(false);
    expect(isBankReturn("connect", "connect://safepayments")).toBe(false);
    expect(isBankReturn("connect", "https://connect.example/safepay")).toBe(false);
    expect(isBankReturn("connect", null)).toBe(false);
    expect(isBankReturn("", "://safepay")).toBe(false);
  });
});

describe("where the card sheet comes back to", () => {
  it("is the call's own screen", () => {
    expect(callScreen("connect", ID)).toBe(`connect://calls/${ID}`);
    expect(callScreen("connect", "x")).toBeNull();
    expect(callScreen("https://example.com/?", ID)).toBeNull();
  });
});
