import { leftEndsLine, nextPictureCorner, pictureCornerAfterDrag, picturePlace, clockLine, isBlocked, isCheckPass, isEnded, isEndedScreen, isLive, isMoreTime, isMoreTimeAnswered, isMoreTimeAsked, isPass, isReportForm, isReportSent, isRoom, pictureOf, receiptOf, formPictureOf, idChoiceOf, isReportPicture, pictureRefusal, pictureUploadOf, laterEnd, notTheMoment, clockSentence, payAfterLine, roomPayAfter, saidEnd, readRoomAgainAfterLoss, readRoomAgainAfterRefusal, reportPlace, ROOM_WORD_NAMES } from "./room-rules";
import { ROOM_WORDS } from "../../../src/lib/home/room-words";
import { say } from "../../../src/lib/home/say";
import { translated } from "../../../src/lib/home/translated";

const ID = "3f2c1b7a-9d4e-4f6a-8b1c-2d3e4f5a6b7c";
const words = Object.fromEntries(ROOM_WORD_NAMES.map((name) => [name, `${name} words`]));
const room = {
  id: ID,
  role: "customer",
  other: "Maya",
  startsAt: "2026-11-20T12:00:00.000Z",
  endsAt: "2026-11-20T12:30:00.000Z",
  opensAt: "2026-11-20T11:55:00.000Z",
  serverNow: "2026-11-20T11:56:00.000Z",
  ready: true,
  about: null,
  watchSeconds: 120,
  askEverySeconds: 2,
  countdownSeconds: 60,
  quality: { confirmEverySeconds: 30, sendEverySeconds: 5, perBatch: 60 },
  words,
};

describe("what the call's screen is sent before anyone enters", () => {
  it("is taken when whole", () => {
    expect(isRoom(room)).toBe(true);
    expect(isRoom({ ...room, role: "host", about: { title: "About Sam", text: "Likes roses." } })).toBe(true);
  });
  it("is not taken with a sentence missing, a time that is none, or no name", () => {
    for (const name of ROOM_WORD_NAMES) expect(isRoom({ ...room, words: { ...words, [name]: undefined } })).toBe(false);
    expect(isRoom({ ...room, words: { ...words, join: "" } })).toBe(false);
    // "To join the call, you must enable your microphone." (plans/153, part 3): a server from before it sends none; one that sends it, sends a sentence.
    expect(isRoom({ ...room, words: { ...words, microphoneNeeded: "To join the call, you must enable your microphone." } })).toBe(true);
    expect(isRoom({ ...room, words: { ...words, microphoneNeeded: "" } })).toBe(false);
    expect(isRoom({ ...room, words: { ...words, microphoneNeeded: 1 } })).toBe(false);
    expect(isRoom({ ...room, endsAt: "soon" })).toBe(false);
    expect(isRoom({ ...room, other: " " })).toBe(false);
    expect(isRoom({ ...room, id: "7" })).toBe(false);
    expect(isRoom({ ...room, watchSeconds: 0 })).toBe(false);
    expect(isRoom({ ...room, quality: undefined })).toBe(false);
    expect(isRoom({ ...room, quality: { ...room.quality, sendEverySeconds: 0 } })).toBe(false);
    expect(isRoom({ ...room, ready: "yes" })).toBe(false);
    expect(isRoom(null)).toBe(false);
  });
});

describe("the entry pass", () => {
  const pass = { token: "aaa.bbb.ccc", serverUrl: "wss://connect.livekit.cloud", endsAt: room.endsAt, serverNow: room.serverNow, otherCame: false };
  it("is a pass and a locked address of a video service", () => {
    expect(isPass(pass)).toBe(true);
    // Whether the other person has been in the room before: it decides whether "End call now, for both" is offered.
    expect(isPass({ ...pass, otherCame: true })).toBe(true);
    expect(isPass({ ...pass, otherCame: undefined })).toBe(false);
    expect(isPass({ ...pass, serverUrl: "wss://video.example.com:7443/" })).toBe(true);
  });
  it("is not taken with an address that is not locked, that is a web page, or that carries more than a name", () => {
    expect(isPass({ ...pass, serverUrl: "ws://video.example.com" })).toBe(false);
    expect(isPass({ ...pass, serverUrl: "https://video.example.com" })).toBe(false);
    expect(isPass({ ...pass, serverUrl: "wss://user:word@video.example.com" })).toBe(false);
    expect(isPass({ ...pass, serverUrl: "wss://video.example.com/room?x=1" })).toBe(false);
    expect(isPass({ ...pass, token: "" })).toBe(false);
    expect(isPass({ ...pass, token: "not a pass" })).toBe(false);
    expect(isPass({ ...pass, endsAt: null })).toBe(false);
  });
  it("a plain address is only taken where a test build says so", () => {
    expect(isPass({ ...pass, serverUrl: "ws://localhost:7880" }, { plain: true })).toBe(true);
  });
  it("the pass for a connection check is held to the same rule, without the call's times", () => {
    const check = { token: "aaa.bbb.ccc", serverUrl: "wss://connect.livekit.cloud" };
    expect(isCheckPass(check)).toBe(true);
    // An entry pass needs the call's end and the server's clock as well.
    expect(isPass(check)).toBe(false);
    expect(isCheckPass({ ...check, serverUrl: "ws://video.example.com" })).toBe(false);
    expect(isCheckPass({ ...check, serverUrl: "https://video.example.com" })).toBe(false);
    expect(isCheckPass({ ...check, serverUrl: "wss://video.example.com/room?x=1" })).toBe(false);
    expect(isCheckPass({ ...check, token: "not a pass" })).toBe(false);
    expect(isCheckPass({ serverUrl: check.serverUrl })).toBe(false);
    expect(isCheckPass(null)).toBe(false);
    expect(isCheckPass({ ...check, serverUrl: "ws://localhost:7880" }, { plain: true })).toBe(true);
  });
});

describe("where a call stands, and the end of a call", () => {
  it("is read only when whole", () => {
    const live = { endsAt: room.endsAt, serverNow: room.serverNow, cancelled: false, safetyEnded: false, moreTime: null };
    expect(isLive(live)).toBe(true);
    expect(isLive({ ...live, safetyEnded: undefined })).toBe(false);
    expect(isLive({ ...live, endsAt: "x" })).toBe(false);
    // What it says about more time is either nothing, or whole.
    expect(isLive({ ...live, moreTime: undefined })).toBe(false);
    expect(isLive({ ...live, moreTime: { words: "Checking your card…", ask: null, answer: null } })).toBe(true);
    expect(isLive({ ...live, moreTime: { words: "", ask: null, answer: null } })).toBe(false);
    expect(isEnded({ ended: true, closed: true })).toBe(true);
    expect(isEnded({ ended: true, closed: false })).toBe(true);
    expect(isEnded({ ended: true })).toBe(false);
    // Nothing was ended: the other person is not in the call.
    expect(isEnded({ ended: false })).toBe(true);
    expect(isEnded({ ended: "yes", closed: true })).toBe(false);
    expect(isEnded({})).toBe(false);
  });
  it('the screen after "End call now" is read only with its lines and all three choices', () => {
    const screen = {
      title: "The call has ended",
      lines: ["You ended this call for both of you."],
      what: "Is there anything else you want to do?",
      report: { label: "Report Maya", what: "Tell us what happened.", money: null },
      block: { label: "Block Maya", what: "Maya can no longer ask you for calls.", done: false, doneWords: "You have blocked Maya.", sure: "Maya can no longer ask you for calls.", yes: "Block", no: "Not now" },
      neither: { label: "Neither", what: "Nothing else happens." },
      rate: null,
      results: "See the call's page",
    };
    expect(isEndedScreen(screen)).toBe(true);
    expect(isEndedScreen({ ...screen, report: { ...screen.report, money: "A report does not change what this call is charged." } })).toBe(true);
    expect(isEndedScreen({ ...screen, lines: [] })).toBe(true);
    // The stars on this screen (plans/125): to be given, or seconds away; a server from before it sends none.
    const open = { state: "open", title: "How was your call with Maya?", hint: "Maya never sees what you gave.", choices: [1, 2, 3, 4, 5].map((stars) => ({ stars, label: `${stars} stars`, sure: `Give Maya ${stars} stars?` })), send: "Send rating", no: "Not now" };
    expect(isEndedScreen({ ...screen, stars: open })).toBe(true);
    expect(isEndedScreen({ ...screen, stars: { state: "soon" } })).toBe(true);
    expect(isEndedScreen({ ...screen, stars: null })).toBe(true);
    expect(isEndedScreen({ ...screen, stars: { state: "later" } })).toBe(false);
    expect(isEndedScreen({ ...screen, stars: { ...open, choices: [] } })).toBe(false);
    expect(isEndedScreen({ ...screen, stars: { state: "given", words: "You gave Maya 5 stars." } })).toBe(false);
    expect(isEndedScreen({ ...screen, lines: [""] })).toBe(false);
    expect(isEndedScreen({ ...screen, report: { ...screen.report, money: "" } })).toBe(false);
    expect(isEndedScreen({ ...screen, block: { ...screen.block, done: "no" } })).toBe(false);
    expect(isEndedScreen({ ...screen, block: { ...screen.block, sure: " " } })).toBe(false);
    expect(isEndedScreen({ ...screen, neither: undefined })).toBe(false);
    // The line about rating is there or is not; the way to the results always is.
    expect(isEndedScreen({ ...screen, rate: "You can also rate Maya on the call's page. Maya never sees what you gave." })).toBe(true);
    expect(isEndedScreen({ ...screen, rate: "" })).toBe(false);
    expect(isEndedScreen({ ...screen, rate: undefined })).toBe(false);
    expect(isEndedScreen({ ...screen, results: "" })).toBe(false);
    expect(isEndedScreen(null)).toBe(false);
    expect(isBlocked({ notice: "Blocked." })).toBe(true);
    expect(isBlocked({ notice: " " })).toBe(false);
    expect(isBlocked({})).toBe(false);
  });
  it("what the server says about more time is read only when whole", () => {
    const choice = { minutes: 5, label: "+5 min $6.67", busy: "Checking your card…", shown: null };
    const ask = { title: "Add time:", choices: [choice], small: "The price is held on your card when you ask, and let go if the host says no." };
    const more = { words: null, ask, answer: null };
    expect(isMoreTime(more)).toBe(true);
    expect(isMoreTime({ ...more, ask: { ...ask, choices: [] } })).toBe(true);
    expect(isMoreTime({ ...more, ask: { ...ask, choices: [{ ...choice, shown: { paidFrom: "membership" } }, { ...choice, minutes: 15, shown: { paidFrom: "card", priceCents: 2000 } }] } })).toBe(true);
    // A choice without its words, or with a way of paying the app does not know, is not shown.
    expect(isMoreTime({ ...more, ask: { ...ask, choices: [{ ...choice, label: "" }] } })).toBe(false);
    expect(isMoreTime({ ...more, ask: { ...ask, choices: [{ ...choice, minutes: 2.5 }] } })).toBe(false);
    expect(isMoreTime({ ...more, ask: { ...ask, choices: [{ ...choice, shown: undefined }] } })).toBe(false);
    expect(isMoreTime({ ...more, ask: { ...ask, choices: [{ ...choice, shown: { paidFrom: "card" } }] } })).toBe(false);
    expect(isMoreTime({ ...more, ask: { ...ask, choices: [{ ...choice, shown: { paidFrom: "gift" } }] } })).toBe(false);
    expect(isMoreTime({ ...more, ask: { ...ask, small: "" } })).toBe(false);
    // "Other": none, or every number as whole as a quick choice, with all its words.
    const other = { label: "Other", fieldLabel: "Minutes to add", ask: "Ask", range: "Enter a whole number of minutes from 5 to 6.", choices: [choice, { ...choice, minutes: 6, label: "+6 min $8.00" }] };
    expect(isMoreTime({ ...more, ask: { ...ask, other: null } })).toBe(true);
    expect(isMoreTime({ ...more, ask: { ...ask, other } })).toBe(true);
    expect(isMoreTime({ ...more, ask: { ...ask, other: { ...other, range: "" } } })).toBe(false);
    expect(isMoreTime({ ...more, ask: { ...ask, other: { ...other, fieldLabel: undefined } } })).toBe(false);
    expect(isMoreTime({ ...more, ask: { ...ask, other: { ...other, choices: [{ ...choice, shown: { paidFrom: "card" } }] } } })).toBe(false);
    expect(isMoreTime({ ...more, ask: { ...ask, other: { ...other, choices: undefined } } })).toBe(false);
    expect(isMoreTime({ ...more, ask: { ...ask, other: "Other" } })).toBe(false);
    // The host's question, with "Accept" only while there is time for it.
    const answer = { id: ID, words: "Sam asks for 10 more minutes ($13.33 more).", accept: "Accept", decline: "Decline" };
    expect(isMoreTime({ words: null, ask: null, answer })).toBe(true);
    expect(isMoreTime({ words: null, ask: null, answer: { ...answer, accept: null } })).toBe(true);
    expect(isMoreTime({ words: null, ask: null, answer: { ...answer, id: "7" } })).toBe(false);
    expect(isMoreTime({ words: null, ask: null, answer: { ...answer, decline: undefined } })).toBe(false);
    expect(isMoreTime({ words: null, ask: null })).toBe(false);
    expect(isMoreTime(null)).toBe(false);
    expect(isMoreTimeAsked({ state: "waiting" })).toBe(true);
    expect(isMoreTimeAsked({ state: "checking" })).toBe(true);
    expect(isMoreTimeAsked({ state: "done" })).toBe(false);
    expect(isMoreTimeAnswered({ answer: "accepted" })).toBe(true);
    expect(isMoreTimeAnswered({ answer: "declined" })).toBe(true);
    expect(isMoreTimeAnswered({})).toBe(false);
  });
  it("the end only ever moves later", () => {
    const known = Date.parse(room.endsAt);
    expect(laterEnd(known, "2026-11-20T12:40:00.000Z")).toBe(Date.parse("2026-11-20T12:40:00.000Z"));
    expect(laterEnd(known, "2026-11-20T12:20:00.000Z")).toBe(known);
    expect(laterEnd(known, "never")).toBe(known);
  });
});

describe("the clock line", () => {
  // The app's own list (the area "room"), in English: one whole sentence for each clock line.
  const clock = ROOM_WORDS;
  const startsAt = Date.parse(room.startsAt);
  const endsAt = Date.parse(room.endsAt);
  it("counts to the start, then the time left, then the last minute in the open", () => {
    expect(clockLine(clock, { now: startsAt - 250_000, startsAt, endsAt, countdownSeconds: 60 }, "en")).toEqual({ text: "Starts in 4:10", last: false });
    expect(clockLine(clock, { now: startsAt, startsAt, endsAt, countdownSeconds: 60 }, "en")).toEqual({ text: "Time left 30:00", last: false });
    expect(clockLine(clock, { now: endsAt - 45_000, startsAt, endsAt, countdownSeconds: 60 }, "en")).toEqual({ text: "This call ends in 0:45", last: true });
    expect(clockLine(clock, { now: endsAt + 5_000, startsAt, endsAt, countdownSeconds: 60 }, "en")).toEqual({ text: "This call ends in 0:00", last: true });
  });
  it("a call that is paid for afterwards counts up, and counts down only in its last 2 minutes", () => {
    const running = true;
    expect(clockLine(clock, { now: startsAt - 250_000, startsAt, endsAt, countdownSeconds: 120, running }, "en")).toEqual({ text: "Starts in 4:10", last: false });
    expect(clockLine(clock, { now: startsAt + 754_000, startsAt, endsAt, countdownSeconds: 120, running }, "en")).toEqual({ text: "This call has run for 12:34", last: false });
    expect(clockLine(clock, { now: endsAt - 107_000, startsAt, endsAt, countdownSeconds: 120, running }, "en")).toEqual({ text: "This call ends in 1:47", last: true });
    // Never a countdown without its reason: while the server has not said why the call ends, the clock counts up.
    expect(clockLine(clock, { now: endsAt - 107_000, startsAt, endsAt, countdownSeconds: 120, running, reasonKnown: false }, "en")).toEqual({ text: "This call has run for 28:13", last: false });
    expect(clockLine(clock, { now: endsAt - 107_000, startsAt, endsAt, countdownSeconds: 120, running, reasonKnown: true }, "en")).toEqual({ text: "This call ends in 1:47", last: true });
    // A booked call (or a server from before this, which says nothing of such a call): the clock is the one it always was.
    expect(clockLine(clock, { now: startsAt, startsAt, endsAt, countdownSeconds: 60, running: false }, "en")).toEqual({ text: "Time left 30:00", last: false });
  });
  it("a translated clock line puts the clock where its language has it (plans/171, piece 2l)", () => {
    // A made-up translation in another order: the clock first.
    const madeUp = translated(ROOM_WORDS, { timeLeft: [ROOM_WORDS.timeLeft, "{clock} bleiben"], leftEnds: [ROOM_WORDS.leftEnds, "In {seconds, plural, one {# Sekunde} other {# Sekunden}} endet der Raum, wenn {name} nicht zurückkommt."] });
    expect(clockLine(madeUp, { now: startsAt, startsAt, endsAt, countdownSeconds: 60 }, "de")).toEqual({ text: "30:00 bleiben", last: false });
    expect(leftEndsLine({ words: madeUp, language: "de" }, "Sam", 30, 29)).toBe("In 1 Sekunde endet der Raum, wenn Sam nicht zurückkommt.");
    // A sentence without a translation yet stays English, whole.
    expect(clockLine(madeUp, { now: startsAt - 250_000, startsAt, endsAt, countdownSeconds: 60 }, "de")).toEqual({ text: "Starts in 4:10", last: false });
  });
});

describe("a call now that is paid for after the call (plans/85)", () => {
  const english = { words: ROOM_WORDS, language: "en" as const };
  const when = (iso: string) => `<${iso.slice(11, 16)}>`;
  it("the room says so, whole or not at all", () => {
    expect(roomPayAfter(room as never)).toBeNull();
    expect(roomPayAfter({ ...room, payAfter: { askSeconds: 15, running: "This call has run for", first: null, goneSeconds: 30 } } as never)?.goneSeconds).toBe(30);
    expect(leftEndsLine(english, "Sam", 30, 0)).toBe("Sam is disconnected from the call. The room ends in 30 seconds unless they come back.");
    expect(leftEndsLine(english, "Sam", 30, 29)).toBe("Sam is disconnected from the call. The room ends in 1 second unless they come back.");
    expect(leftEndsLine(english, "Sam", 30, 45)).toBe("Sam is disconnected from the call.");
    expect(leftEndsLine(english, "Sam", 30, 5, 10.7)).toBe("Sam is disconnected from the call. The room ends in 10 seconds unless they come back.");
    expect(roomPayAfter({ ...room, payAfter: { askSeconds: 15, running: "This call has run for", first: null } } as never)).toEqual({ askSeconds: 15, goneSeconds: null, running: "This call has run for", first: null });
    for (const broken of [{}, { askSeconds: 0, running: "x" }, { askSeconds: 15, running: " " }, "yes", null]) expect(roomPayAfter({ ...room, payAfter: broken } as never)).toBeNull();
  });
  it("a sentence with times of day is written out, and refused when it is not whole", () => {
    expect(clockSentence(["This call ends at ", { clock: "2026-11-20T13:58:00.000Z" }, " because Maya has another call at ", { clock: "2026-11-20T14:00:00.000Z" }, "."], when)).toBe("This call ends at <13:58> because Maya has another call at <14:00>.");
    for (const broken of [undefined, null, [], [" "], ["x", { clock: "never" }], ["x", { time: "2026-11-20T13:58:00.000Z" }], "x"]) expect(clockSentence(broken, when)).toBeNull();
  });
  it("the line under the clock: the line, and the reason beside the countdown when there is one", () => {
    expect(payAfterLine({ line: ["No fixed length."], countdown: null }, when)).toEqual({ line: "No fixed length.", countdown: null });
    expect(payAfterLine({ line: ["This call ends at ", { clock: "2026-11-20T13:58:00.000Z" }, "."], countdown: ["Your card payment did not go through."] }, when)).toEqual({ line: "This call ends at <13:58>.", countdown: "Your card payment did not go through." });
    // A reason that is not whole is no reason: the countdown then runs without words under it until the next answer.
    expect(payAfterLine({ line: ["x"], countdown: [3] }, when)).toEqual({ line: "x", countdown: null });
    for (const broken of [undefined, null, {}, { line: [] }, { countdown: ["x"] }]) expect(payAfterLine(broken, when)).toBeNull();
  });
  it("its end is taken as the server says it, later or sooner", () => {
    const known = Date.parse(room.endsAt);
    expect(saidEnd(known, "2026-11-20T12:40:00.000Z")).toBe(Date.parse("2026-11-20T12:40:00.000Z"));
    expect(saidEnd(known, "2026-11-20T12:20:00.000Z")).toBe(Date.parse("2026-11-20T12:20:00.000Z"));
    expect(saidEnd(known, "never")).toBe(known);
  });
});

describe("the report form", () => {
  const form = { title: "Report", stopped: null, words: "Tell us what happened.", rules: { before: "Read the ", link: "rules", after: "." }, what: "What happened?", choose: "Choose a reason", reasons: [{ key: "other", label: "Something else" }], more: "Tell us more (optional)", textMax: 2000, send: "Send report", danger: "If someone is in danger…" };
  it("is taken when whole, and not without reasons", () => {
    expect(isReportForm(form)).toBe(true);
    expect(isReportForm({ ...form, stopped: "The call has been ended for both of you." })).toBe(true);
    expect(isReportForm({ ...form, reasons: [] })).toBe(false);
    expect(isReportForm({ ...form, reasons: [{ key: "", label: "x" }] })).toBe(false);
    // A form opened from a message names no rules page; half a rules sentence is still refused.
    expect(isReportForm({ ...form, rules: null })).toBe(true);
    expect(isReportForm({ ...form, rules: { before: "Read the " } })).toBe(false);
    expect(isReportForm({ ...form, rules: undefined })).toBe(false);
    expect(isReportSent({ notice: "Thank you. Your report is R-12." })).toBe(true);
    expect(isReportSent({ notice: " " })).toBe(false);
    // The receipt: only a whole one is used; an answer without one (an older server, or all went well) has none.
    const receipt = { reference: 12, words: "The button below blocks the person this report is about, or tries again.", button: "Block this person" };
    expect(receiptOf({ notice: "Your report was saved: R-12.", receipt, picture: null })).toEqual(receipt);
    expect(receiptOf({ notice: "Thank you.", receipt: null, picture: null })).toBeNull();
    expect(receiptOf({ notice: "Thank you." } as never)).toBeNull();
    expect(receiptOf({ notice: "x", receipt: { ...receipt, reference: 0 }, picture: null })).toBeNull();
    expect(receiptOf({ notice: "x", receipt: { ...receipt, button: " " }, picture: null })).toBeNull();
    // "Add a picture on the website": only a whole one, and only one that leads to a report's own page.
    const picture = { button: "Add a picture on the website", href: "/report/saved/12" };
    expect(pictureOf({ notice: "Thank you.", receipt: null, picture })).toEqual(picture);
    expect(pictureOf({ notice: "Thank you.", receipt: null, picture: null })).toBeNull();
    expect(pictureOf({ notice: "Thank you." } as never)).toBeNull();
    expect(pictureOf({ notice: "x", receipt: null, picture: { ...picture, button: " " } })).toBeNull();
    for (const href of ["/account", "/report/saved/12/../../admin", "https://example.com/report/saved/12", "/report/saved/abc"]) expect(pictureOf({ notice: "x", receipt: null, picture: { ...picture, href } })).toBeNull();
  });
  it("has the picture button of the form only from a whole answer, and says why a picture cannot be used (plans/203, part C)", () => {
    const rules = { add: "Add a picture (optional)", change: "Change the picture", wrongKind: "Please use a JPEG, PNG or WebP picture.", tooLarge: "A picture can be up to 10 MB.", maxBytes: 10 * 1024 * 1024, noReasons: ["minor", "sexual"] };
    const form = { picture: rules } as never;
    expect(formPictureOf(form)).toEqual(rules);
    // A form from before it, one that takes no picture, and half a one: no button.
    expect(formPictureOf({} as never)).toBeNull();
    expect(formPictureOf({ picture: null } as never)).toBeNull();
    expect(formPictureOf({ picture: { ...rules, change: " " } } as never)).toBeNull();
    expect(formPictureOf({ picture: { ...rules, maxBytes: 0 } } as never)).toBeNull();
    expect(formPictureOf({ picture: { ...rules, noReasons: [1] } } as never)).toBeNull();
    // What its first bytes say comes first, then its size; a picture of exactly the limit is taken.
    expect(pictureRefusal(rules, null, 10)).toBe(rules.wrongKind);
    expect(pictureRefusal(rules, "image/jpeg", rules.maxBytes + 1)).toBe(rules.tooLarge);
    expect(pictureRefusal(rules, "image/jpeg", rules.maxBytes)).toBeNull();
    expect(pictureRefusal(rules, "image/png", 10)).toBeNull();
  });
  it("sends the chosen picture only to the report's own upload address", () => {
    const picture = { button: "Add a picture on the website", href: "/report/saved/12", upload: "/api/app/report/saved/12/picture", lost: "Your picture was not added to this report." };
    expect(pictureUploadOf({ notice: "Thank you.", receipt: null, picture })).toEqual({ to: picture.upload, lost: picture.lost });
    expect(pictureUploadOf({ notice: "Thank you.", receipt: null, picture: { ...picture, lost: undefined } })).toEqual({ to: picture.upload, lost: null });
    // A server from before it names none, and so does a report that takes no picture.
    expect(pictureUploadOf({ notice: "Thank you.", receipt: null, picture: { button: picture.button, href: picture.href } })).toBeNull();
    expect(pictureUploadOf({ notice: "Thank you.", receipt: null, picture: null })).toBeNull();
    for (const upload of ["/api/app/account/photo", "/api/app/report/saved/12/picture/../../../account/photo", "https://example.com/api/app/report/saved/12/picture", "/api/app/report/saved/abc/picture", "/api/report/12/picture"]) expect(pictureUploadOf({ notice: "x", receipt: null, picture: { ...picture, upload } })).toBeNull();
    // What became of it: one sentence, and whether it was added.
    expect(isReportPicture({ said: "Your picture was added to this report.", added: true })).toBe(true);
    expect(isReportPicture({ said: "A picture can be up to 10 MB.", added: false })).toBe(true);
    expect(isReportPicture({ said: " ", added: true })).toBe(false);
    expect(isReportPicture({ said: "x" })).toBe(false);
  });
  it("draws a host's ID choice only from a whole one (plans/203, part B)", () => {
    const choice = { title: "Who can ask me for a call", label: "Only people who have confirmed their ID.", save: "Save" };
    expect(idChoiceOf(choice)).toEqual(choice);
    expect(idChoiceOf({ ...choice, extra: 1 })).toEqual(choice);
    for (const none of [null, undefined, "x", {}, { ...choice, save: " " }, { ...choice, label: 3 }]) expect(idChoiceOf(none)).toBeNull();
  });
  it("is opened from exactly one place", () => {
    expect(reportPlace({ call: ID })).toEqual({ place: "call", id: ID });
    expect(reportPlace({ profile: "maya-g" })).toEqual({ place: "profile", id: "maya-g" });
    // One of a host's videos shown as a post (plans/103): named by the post's id, and by nothing else.
    expect(reportPlace({ video: ID })).toEqual({ place: "video", id: ID });
    expect(reportPlace({ video: "abc" })).toBeNull();
    expect(reportPlace({ video: ID, profile: "maya-g" })).toBeNull();
    expect(reportPlace({ call: ID, booking: ID })).toBeNull();
    expect(reportPlace({})).toBeNull();
    expect(reportPlace({ profile: "../admin" })).toBeNull();
    expect(reportPlace({ call: ["a", "b"] })).toBeNull();
    // A call and a request are named by an id, never by anything shorter.
    expect(reportPlace({ call: "abc" })).toBeNull();
    // A link that names two places is not guessed at, even if only one of them is real.
    expect(reportPlace({ call: "abc", profile: "maya-g" })).toBeNull();
    expect(reportPlace({ booking: "maya-g" })).toBeNull();
    expect(reportPlace({ booking: ID })).toEqual({ place: "booking", id: ID });
    // A message: its conversation's id and its number, and nothing else.
    expect(reportPlace({ message: `${ID}/7` })).toEqual({ place: "message", id: `${ID}/7` });
    expect(reportPlace({ message: ID })).toBeNull();
    expect(reportPlace({ message: `${ID}/0` })).toBeNull();
    expect(reportPlace({ message: `${ID}/7`, call: ID })).toBeNull();
  });
});

describe("whether it is the moment for the call's own screen", () => {
  const opensAt = Date.parse("2026-11-20T11:55:00.000Z");
  const endsAt = Date.parse("2026-11-20T12:30:00.000Z");
  const during = Date.parse("2026-11-20T12:10:00.000Z");
  const going = { cancelled: false, safetyEnded: false };
  const at = { ready: true, opensAt, now: during, endsAt, inCall: false, live: null };

  it("a room that is open and ready is the moment; one that is not open yet, or not ready, is not", () => {
    expect(notTheMoment(at)).toBe(false);
    expect(notTheMoment({ ...at, now: opensAt - 1 })).toBe(true);
    expect(notTheMoment({ ...at, ready: false })).toBe(true);
  });

  it("a fresh \"not ready\" wins also after the screen has asked where the call stands: no camera check for a room nobody can enter", () => {
    // Someone who was on this screen, left it, and comes back while the other person's account is paused.
    expect(notTheMoment({ ...at, ready: false, live: going })).toBe(true);
    expect(notTheMoment({ ...at, ready: true, live: going })).toBe(false);
  });

  it("someone who holds an entry pass is in the call, whatever an earlier answer said", () => {
    expect(notTheMoment({ ...at, ready: false, inCall: true })).toBe(false);
    expect(notTheMoment({ ...at, ready: false, inCall: true, live: going })).toBe(false);
  });

  it("a call that is over as far as the screen knows stays on this screen, which leads on from there", () => {
    expect(notTheMoment({ ...at, ready: false, live: { cancelled: false, safetyEnded: true } })).toBe(false);
    expect(notTheMoment({ ...at, ready: false, live: { cancelled: true, safetyEnded: false } })).toBe(false);
    expect(notTheMoment({ ...at, ready: false, now: endsAt, live: going })).toBe(false);
    // Before the screen has asked anything, a call that was over when it was opened belongs to the call's page.
    expect(notTheMoment({ ...at, ready: false, now: endsAt })).toBe(true);
  });
});

describe("when the room is read again before the camera check is offered", () => {
  it("after a lost connection: not for a call that has really ended, otherwise always", () => {
    // Put out of the room while the call goes on (a paused account, say): the old "ready" is not believed.
    expect(readRoomAgainAfterLoss({ cancelled: false, safetyEnded: false })).toBe(true);
    // Ended for both with the button, or cancelled: the screen says "ended" itself, as before.
    expect(readRoomAgainAfterLoss({ cancelled: false, safetyEnded: true })).toBe(false);
    expect(readRoomAgainAfterLoss({ cancelled: true, safetyEnded: false })).toBe(false);
  });

  it("after a refused \"Join\": for the call's own reasons and for a paused account, not for anything else", () => {
    expect(readRoomAgainAfterRefusal("not_valid")).toBe(true);
    expect(readRoomAgainAfterRefusal("paused")).toBe(true);
    for (const code of ["switched_off", "not_signed_in", "update_needed", "welcome_needed", "confirm_email", "unreachable", "not_found"]) expect(readRoomAgainAfterRefusal(code)).toBe(false);
  });
});

describe("one's own picture in a call (plans/113)", () => {
  // A phone 390 wide and 844 high; the band at the top reaches down to 130, the buttons at the bottom are 140 high.
  const space = { width: 390, height: 844, top: 130, bar: 140, chatOpen: false };

  it("stands small in the bottom right, clear of the buttons", () => {
    expect(picturePlace("bottom-right", false, space)).toEqual({ left: 390 - 16 - 104, top: 844 - 140 - 12 - 152, width: 104, height: 152, atTop: false, atLeft: false });
  });

  it("stands under the band at the top, in both sizes", () => {
    expect(picturePlace("top-left", false, space)).toMatchObject({ left: 16, top: 142, width: 104, height: 152, atTop: true, atLeft: true });
    expect(picturePlace("top-left", true, space)).toMatchObject({ left: 16, top: 142, width: 156, height: 228 });
    // A taller band (a request for more time is shown in it) pushes the picture down.
    expect(picturePlace("top-right", false, { ...space, top: 260 }).top).toBe(272);
  });

  it("never lies over the open chat: it stands above it, on its side, smaller where the room is not enough", () => {
    const chatting = { ...space, chatOpen: true };
    const chatTop = 844 * 0.38;
    const small = picturePlace("bottom-right", false, chatting);
    expect(small).toMatchObject({ top: 142, width: 104, height: 152, atTop: true, atLeft: false });
    expect(small.top + small.height).toBeLessThanOrEqual(chatTop - 12);
    const large = picturePlace("bottom-left", true, chatting);
    expect(large.top + large.height).toBeCloseTo(chatTop - 12);
    expect(large.height).toBeLessThan(228);
    expect(large.width / large.height).toBeCloseTo(156 / 228, 1);
    // No room at all above the chat: no picture, never one with a size below nothing.
    expect(picturePlace("top-left", true, { ...chatting, top: 400 })).toMatchObject({ width: 0, height: 0 });
  });

  it("settles in the corner nearest to where it was let go", () => {
    expect(pictureCornerAfterDrag("bottom-right", false, space, { dx: -250, dy: 0 })).toBe("bottom-left");
    expect(pictureCornerAfterDrag("bottom-right", false, space, { dx: 0, dy: -400 })).toBe("top-right");
    expect(pictureCornerAfterDrag("bottom-right", false, space, { dx: -250, dy: -400 })).toBe("top-left");
    expect(pictureCornerAfterDrag("bottom-right", false, space, { dx: -40, dy: -60 })).toBe("bottom-right");
    expect(pictureCornerAfterDrag("top-left", true, space, { dx: 200, dy: 300 })).toBe("bottom-right");
  });

  it("while the chat is open, a drag only changes the side", () => {
    const chatting = { ...space, chatOpen: true };
    expect(pictureCornerAfterDrag("bottom-right", false, chatting, { dx: -250, dy: 0 })).toBe("bottom-left");
    expect(pictureCornerAfterDrag("bottom-right", false, chatting, { dx: 0, dy: 300 })).toBe("bottom-right");
    expect(pictureCornerAfterDrag("top-left", false, chatting, { dx: 250, dy: 300 })).toBe("top-right");
  });

  it("where the room is too low for the whole picture, a drag only changes the side", () => {
    // A phone held on its side: 390 high, the band reaches 100, the buttons are 100 high. The bigger picture is made smaller.
    const low = { width: 844, height: 390, top: 100, bar: 100, chatOpen: false };
    expect(picturePlace("top-left", true, low).height).toBeLessThan(228);
    expect(picturePlace("top-left", true, low).top).toBe(picturePlace("bottom-left", true, low).top);
    expect(pictureCornerAfterDrag("top-left", true, low, { dx: 600, dy: 0 })).toBe("top-right");
    expect(pictureCornerAfterDrag("bottom-right", true, low, { dx: -600, dy: 0 })).toBe("bottom-left");
  });

  it("'Move to another corner' goes round, and with the chat open to the other side", () => {
    expect(["bottom-right", "bottom-left", "top-left", "top-right"].map((corner) => nextPictureCorner(corner as "top-left", false))).toEqual(["bottom-left", "top-left", "top-right", "bottom-right"]);
    expect(nextPictureCorner("bottom-right", true)).toBe("bottom-left");
    expect(nextPictureCorner("top-left", true)).toBe("top-right");
  });

  it("says the website's own words", () => {
    // (The app's own list, the area "room": the same list the website reads.)
    expect(ROOM_WORDS).toMatchObject({ pictureChoices: "Choices for my picture", bigger: "Bigger", smaller: "Smaller", moveCorner: "Move to another corner", showMine: "Show my picture", closeChoices: "Close the choices for my picture" });
    // The name of the button that hides one's own picture: one whole sentence since plans/171, as the screen always put it together.
    expect(say(ROOM_WORDS.hideMine, { name: "Hana Host" }, "en")).toBe("Hide my picture. Hana Host still sees you.");
    // The clock's button, the red button's two choices, and a call now's one red button with its question.
    expect(ROOM_WORDS).toMatchObject({ showClock: "Show the time", stepOut: "Step out. You can come back.", endForBoth: "End call now, for both.", stay: "Stay in the call", endCall: "End call", endSureTitle: "End this call for both of you?", endSureNo: "Keep call" });
  });
});
