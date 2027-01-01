import type { AppConversation, AppConversations, AppMessageSent, AppStart } from "../../../src/lib/app-door/types";
import type { Answer } from "./api-rules";
import { afterReport, afterSend, badgeWords, beginSend, boxLook, connectEntryOf, isConnectMessages, isConversation, isConversationCount, isConversationOpened, isConversations, isMessageSent, isPlace, linesOf, messagePlace, messagePlaceText, messagesOn, messagesTotal, newToReport, NO_DRAFT, shownToReport, Turns, type Draft, typed, wayOf } from "./conversation-rules";
import { APP_NAME } from "../../../src/lib/home/app-name";

const ID = "0b7e1d0e-6f6f-4b0e-9d2c-3a1f5c7e9a11";
const NOT_CONFIRMED = "We could not confirm that this was sent. Press Send again: it will not be sent twice.";
const UNREACHABLE: Answer<unknown> = { ok: false, code: "unreachable", message: `Cannot reach ${APP_NAME}. Check your connection and try again.` };

const conversation = (over: Partial<AppConversation> = {}): AppConversation => ({
  id: ID,
  name: "Hana Host",
  you: "You",
  messages: [
    { number: 1, mine: false, at: "2026-11-29T18:00:00.000Z", words: "Hello Cory" },
    { number: 2, mine: true, at: "2026-11-29T18:01:00.000Z", words: "Hello Hana\nsecond line" },
  ],
  earlier: null,
  latest: null,
  none: null,
  box: { label: "Write to Hana Host", max: 2000, send: "Send", sending: "Sending…", line: "" },
  closed: null,
  book: { label: "Book a time with Hana Host", handle: "hana-host" },
  mute: { button: "Stop messages from Hana Host between calls", explanation: "With this on, Hana Host can write to you only around a call you booked with them.", set: true },
  block: { label: "Block Hana Host", sure: "Hana Host can no longer ask you for calls or write to you.", yes: "Block", no: "Not now" },
  report: "Report",
  shown: { from: 1, to: 2 },
  offline: { old: `This may be out of date. ${APP_NAME} cannot be reached right now.`, notConfirmed: NOT_CONFIRMED, kept: "What you wrote was not sent. You can still copy it." },
  refreshSeconds: 5,
  notice: null,
  ...over,
});
const list = (over: Partial<AppConversations> = {}): AppConversations => ({
  title: "Messages",
  list: [{ id: ID, name: "Hana Host", at: "2026-11-29T18:01:00.000Z", new: "New" }],
  none: null,
  alerts: { label: "Tell me about new messages on my phone", on: true },
  reach: `To reach ${APP_NAME}, write to support@connect.example.`,
  ...over,
});

/**
 * A stand-in for the server's sending address. It saves a message once for each key, answers
 * "sent" again for the same key and words whatever has happened since, and can be told to lose one
 * answer after saving, to close the conversation, or to refuse the next new message by a limit.
 */
function standIn() {
  const saved = new Map<string, { words: string; number: number }>();
  const state = { loseNext: false, closed: false, limitNext: false };
  const send = (sent: { key: string; words: string }): Answer<unknown> => {
    const again = saved.get(sent.key);
    let answer: Answer<AppMessageSent>;
    if (again) answer = again.words === sent.words ? { ok: true, data: { sent: true, key: sent.key, number: again.number } } : { ok: false, code: "not_valid", message: "Something went wrong. Your message was not sent. Please try again." };
    else if (state.closed) answer = { ok: false, code: "not_valid", message: "This conversation is closed." };
    else if (state.limitNext) {
      state.limitNext = false;
      answer = { ok: false, code: "not_valid", message: "That was a lot of messages in a short time. Please wait a minute." };
    } else {
      saved.set(sent.key, { words: sent.words, number: saved.size + 1 });
      answer = { ok: true, data: { sent: true, key: sent.key, number: saved.size } };
    }
    if (state.loseNext) {
      state.loseNext = false;
      return UNREACHABLE;
    }
    return answer;
  };
  return { saved, state, send };
}

/** Keys as a phone would make them, one after another, so a test can tell them apart. */
function keys() {
  let made = 0;
  return () => `key-${++made}-0000000000000000`;
}

/** One press of Send against the stand-in, from the draft as it stands. */
function press(draft: Draft, server: ReturnType<typeof standIn>, makeKey: () => string) {
  const begun = beginSend(draft, makeKey);
  if (!begun) return { draft, outcome: "nothing" as const, key: null };
  const after = afterSend(begun.draft, begun.send, server.send(begun.send));
  return { ...after, key: begun.send.key };
}

describe("the answers the app reads about messages", () => {
  it("a whole list is taken, and an empty one only with its sentence", () => {
    expect(isConversations(list())).toBe(true);
    expect(isConversations(list({ list: [], none: "You have no conversations yet. You can write to someone from a call you have with them." }))).toBe(true);
    expect(isConversations(list({ list: [], none: null }))).toBe(false);
    expect(isConversations(list({ list: [{ id: "x", name: "Hana", at: "2026-11-29T18:01:00.000Z", new: null }] }))).toBe(false);
    expect(isConversations({ ...list(), alerts: { label: "Tell me", on: "yes" } })).toBe(false);
    expect(isConversations(null)).toBe(false);
  });

  it("a whole conversation is taken: open, and closed with its sentence", () => {
    expect(isConversation(conversation())).toBe(true);
    expect(isConversation(conversation({ box: null, closed: "This conversation is closed.", book: null, mute: null, block: null, shown: null, messages: [], none: "No messages yet.", earlier: null }))).toBe(true);
    expect(isConversation(conversation({ earlier: { label: "Show earlier messages", from: 1 }, latest: "These are older messages. Back to the latest", notice: "Done. They can write to you again." }))).toBe(true);
  });

  it("half a conversation is not: neither box nor sentence, both at once, a button without its words, a message without its number", () => {
    expect(isConversation(conversation({ box: null, closed: null }))).toBe(false);
    expect(isConversation(conversation({ closed: "This conversation is closed." }))).toBe(false);
    expect(isConversation({ ...conversation(), block: { label: "Block Hana Host" } })).toBe(false);
    expect(isConversation({ ...conversation(), messages: [{ mine: true, at: "2026-11-29T18:01:00.000Z", words: "x" }] })).toBe(false);
    expect(isConversation({ ...conversation(), offline: { old: "x" } })).toBe(false);
    expect(isConversation({ ...conversation(), shown: { from: 3, to: 2 } })).toBe(false);
    expect(isConversation({ ...conversation(), book: { label: "Book a time with Hana Host", handle: "../admin" } })).toBe(false);
    expect(isConversation({ error: { code: "not_found" } })).toBe(false);
  });

  it("the small answers", () => {
    expect(isMessageSent({ sent: true, key: "abc", number: 3 })).toBe(true);
    expect(isMessageSent({ sent: true, key: "", number: 3 })).toBe(false);
    expect(isMessageSent({ sent: "yes", key: "abc", number: 3 })).toBe(false);
    expect(isMessageSent({ sent: true, key: "abc" })).toBe(false);
    expect(isConversationOpened({ id: ID })).toBe(true);
    expect(isConversationOpened({ id: "abc" })).toBe(false);
    expect(isConversationCount({ count: 0 })).toBe(true);
    expect(isConversationCount({ count: -1 })).toBe(false);
    expect(isConversationCount({ count: "2" })).toBe(false);
  });

  it("a missing switch on opening shows no Messages; only a plain yes shows it", () => {
    const start = (switches: object): AppStart => ({ updateNeeded: false, switches: switches as AppStart["switches"], deleteAccountLabel: null, me: null, termsVersion: "2026-11-20", supportEmail: "support@connect.example" });
    expect(messagesOn(start({ memberships: "off", tips: false, availableNow: true }))).toBe(false);
    expect(messagesOn(start({ memberships: "off", tips: false, availableNow: true, messages: false }))).toBe(false);
    expect(messagesOn(start({ memberships: "off", tips: false, availableNow: true, messages: "on" }))).toBe(false);
    expect(messagesOn(start({ memberships: "off", tips: false, availableNow: true, messages: true }))).toBe(true);
    expect(messagesOn(null)).toBe(false);
  });

  it("the number on the place, and which screens are places", () => {
    expect([badgeWords(0), badgeWords(1), badgeWords(99), badgeWords(100)]).toEqual([null, "1", "99", "99+"]);
    expect(["/", "/messages", "/calls", "/search", "/account"].every(isPlace)).toBe(true);
    expect(isPlace(`/conversations/${ID}`)).toBe(false);
  });
});

describe("writing a message", () => {
  it("a message that goes through empties the box, and the next one gets a key of its own", () => {
    const server = standIn();
    const makeKey = keys();
    const first = press(typed(NO_DRAFT, "Hello"), server, makeKey);
    expect(first.outcome).toBe("sent");
    expect(first.draft).toEqual(NO_DRAFT);
    const second = press(typed(first.draft, "Hello"), server, makeKey);
    // The very same words again are a new message once the first was confirmed.
    expect(second.outcome).toBe("sent");
    expect(second.key).not.toBe(first.key);
    expect(server.saved.size).toBe(2);
  });

  it("an answer lost after the message was saved: the words and the key stay, and Send again confirms the one message", () => {
    const server = standIn();
    const makeKey = keys();
    server.state.loseNext = true;
    const lost = press(typed(NO_DRAFT, "Are you free on Tuesday?"), server, makeKey);
    expect(lost.outcome).toBe("not_known");
    expect(lost.draft).toMatchObject({ words: "Are you free on Tuesday?", notKnown: true, sending: false, refused: null });
    expect(server.saved.size).toBe(1);
    const again = press(lost.draft, server, makeKey);
    expect(again.key).toBe(lost.key);
    expect(again.outcome).toBe("sent");
    expect(again.draft).toEqual(NO_DRAFT);
    expect(server.saved.size).toBe(1);
  });

  it("\"sent\" is believed only when the answer names the very key that was sent", () => {
    const begun = beginSend(typed(NO_DRAFT, "Hello"), keys())!;
    const other = afterSend(begun.draft, begun.send, { ok: true, data: { sent: true, key: "some-other-key", number: 4 } });
    expect(other.outcome).toBe("not_known");
    expect(other.draft).toMatchObject({ words: "Hello", notKnown: true });
    const unreadable = afterSend(begun.draft, begun.send, { ok: true, data: { hello: "there" } });
    expect(unreadable.outcome).toBe("not_known");
    expect(afterSend(begun.draft, begun.send, { ok: true, data: { sent: true, key: begun.send.key, number: 4 } }).outcome).toBe("sent");
  });

  it("\"not known\" survives a refusal of a later try: the first try can still have arrived", () => {
    const server = standIn();
    const makeKey = keys();
    // The first try never reaches the stand-in at all (it is still on its way).
    const begun = beginSend(typed(NO_DRAFT, "Hello"), makeKey)!;
    const lost = afterSend(begun.draft, begun.send, UNREACHABLE);
    expect(lost.draft.notKnown).toBe(true);
    // The later try runs into a limit.
    server.state.limitNext = true;
    const refused = press(lost.draft, server, makeKey);
    expect(refused.key).toBe(begun.send.key);
    expect(refused.outcome).toBe("refused");
    expect(refused.draft).toMatchObject({ words: "Hello", notKnown: true, refused: "That was a lot of messages in a short time. Please wait a minute." });
    // Then the first try arrives after all.
    expect(server.send(begun.send)).toMatchObject({ ok: true });
    expect(server.saved.size).toBe(1);
    // Pressing Send again learns it: "sent", under the same key, and still one message.
    const settled = press(refused.draft, server, makeKey);
    expect(settled.outcome).toBe("sent");
    expect(settled.draft).toEqual(NO_DRAFT);
    expect(server.saved.size).toBe(1);
  });

  it("\"not known\" survives the conversation closing: the button stays, and can still confirm the first try", () => {
    const server = standIn();
    const makeKey = keys();
    server.state.loseNext = true;
    const lost = press(typed(NO_DRAFT, "Hello"), server, makeKey);
    server.state.closed = true;
    // The conversation has closed (a reading said so): the box is still there, read only, with its button.
    expect(boxLook(lost.draft, false)).toEqual({ shown: true, canType: false, button: true, kept: false, notConfirmed: true });
    const again = press(lost.draft, server, makeKey);
    expect(again.outcome).toBe("sent");
    expect(server.saved.size).toBe(1);
  });

  it("a closed conversation after a lost try that was never saved: the refusal is shown, and it is still not called \"not sent\"", () => {
    const server = standIn();
    const makeKey = keys();
    const begun = beginSend(typed(NO_DRAFT, "Hello"), makeKey)!;
    const lost = afterSend(begun.draft, begun.send, UNREACHABLE);
    server.state.closed = true;
    const refused = press(lost.draft, server, makeKey);
    expect(refused.outcome).toBe("refused");
    expect(refused.draft).toMatchObject({ notKnown: true, refused: "This conversation is closed." });
    expect(boxLook(refused.draft, false)).toMatchObject({ button: true, kept: false, notConfirmed: true });
  });

  it("\"not known\" ends with new words, which are a new message with a new key", () => {
    const server = standIn();
    const makeKey = keys();
    server.state.loseNext = true;
    const lost = press(typed(NO_DRAFT, "Hello"), server, makeKey);
    const changed = typed(lost.draft, "Hello there");
    expect(changed).toMatchObject({ words: "Hello there", notKnown: false, refused: null });
    const sent = press(changed, server, makeKey);
    expect(sent.outcome).toBe("sent");
    expect(sent.key).not.toBe(lost.key);
    expect(server.saved.size).toBe(2);
  });

  it("words changed and then put back as they were are a new message too: the old key is let go at the first change", () => {
    const server = standIn();
    const makeKey = keys();
    const begun = beginSend(typed(NO_DRAFT, "Hello"), makeKey)!;
    const lost = afterSend(begun.draft, begun.send, UNREACHABLE);
    const back = typed(typed(lost.draft, "Hello!"), "Hello");
    expect(back).toMatchObject({ words: "Hello", tried: null, notKnown: false });
    const sent = press(back, server, makeKey);
    expect(sent.outcome).toBe("sent");
    expect(sent.key).not.toBe(begun.send.key);
    // Typing nothing new (the same words handed in again) keeps the key of a try in doubt.
    expect(typed(lost.draft, "Hello")).toBe(lost.draft);
  });

  it("a refusal on a first try: it is known that it was not sent; the words stay with the server's sentence", () => {
    const server = standIn();
    server.state.closed = true;
    const refused = press(typed(NO_DRAFT, "Hello"), server, keys());
    expect(refused.outcome).toBe("refused");
    expect(refused.draft).toMatchObject({ words: "Hello", notKnown: false, refused: "This conversation is closed." });
    // Closed, and nothing in doubt: the words stay to be copied, with no button.
    expect(boxLook(refused.draft, false)).toEqual({ shown: true, canType: false, button: false, kept: true, notConfirmed: false });
  });

  it("when the door itself says no, nothing is said about sent or not sent", () => {
    const begun = beginSend(typed(NO_DRAFT, "Hello"), keys())!;
    for (const code of ["not_signed_in", "update_needed", "switched_off", "not_found"] as const) {
      const gone = afterSend(begun.draft, begun.send, { ok: false, code, message: "No." });
      expect(gone.outcome).toBe("gone");
      expect(gone.draft).toMatchObject({ notKnown: false, refused: null, sending: false });
    }
  });

  it("one send at a time: no second send, and no change of the words, while one waits for its answer", () => {
    const makeKey = keys();
    const begun = beginSend(typed(NO_DRAFT, "Hello"), makeKey)!;
    expect(begun.draft.sending).toBe(true);
    expect(beginSend(begun.draft, makeKey)).toBeNull();
    expect(typed(begun.draft, "Hello again")).toBe(begun.draft);
    expect(boxLook(begun.draft, true).canType).toBe(false);
  });

  it("nothing is sent from an empty box, and a closed conversation with nothing typed shows no box", () => {
    expect(beginSend(NO_DRAFT, keys())).toBeNull();
    expect(boxLook(NO_DRAFT, false).shown).toBe(false);
    expect(boxLook(NO_DRAFT, true)).toEqual({ shown: true, canType: true, button: true, kept: false, notConfirmed: false });
    // Typed while it closed: the words stay to be copied.
    expect(boxLook(typed(NO_DRAFT, "Hello"), false)).toEqual({ shown: true, canType: false, button: false, kept: true, notConfirmed: false });
  });
});

describe("one question at a time", () => {
  it("a second reading does not begin while the first has no answer", () => {
    const turns = new Turns();
    const first = turns.beginReading();
    expect(first).not.toBeNull();
    expect(turns.beginReading()).toBeNull();
    expect(turns.endReading(first!)).toBe(true);
    expect(turns.beginReading()).not.toBeNull();
  });

  it("a reading begun before a press never replaces the press's answer, and a fresh one can be asked after it", () => {
    const turns = new Turns();
    const before = turns.beginReading()!;
    expect(turns.beginPress()).toBe(true);
    // No reading begins while the press is under way, and no second press.
    expect(turns.beginReading()).toBeNull();
    expect(turns.beginPress()).toBe(false);
    // The old reading's answer arrives: it is thrown away.
    expect(turns.endReading(before)).toBe(false);
    turns.endPress();
    const fresh = turns.beginReading();
    expect(fresh).not.toBeNull();
    expect(turns.endReading(fresh!)).toBe(true);
  });

  it("an answer that arrives after the screen was left is thrown away, and coming back asks at once", () => {
    const turns = new Turns();
    const before = turns.beginReading()!;
    turns.leave();
    const back = turns.beginReading();
    expect(back).not.toBeNull();
    expect(turns.endReading(before)).toBe(false);
    expect(turns.endReading(back!)).toBe(true);
  });
});

describe("\"shown\", and where Done leads after a report", () => {
  it("a stretch is reported only from a screen in front in an app in front, and only once", () => {
    const shown = { from: 3, to: 9 };
    expect(shownToReport(shown, { screen: true, app: true }, 0)).toEqual(shown);
    expect(shownToReport(shown, { screen: false, app: true }, 0)).toBeNull();
    expect(shownToReport(shown, { screen: true, app: false }, 0)).toBeNull();
    expect(shownToReport(shown, { screen: true, app: true }, 9)).toBeNull();
    expect(shownToReport({ from: 3, to: 10 }, { screen: true, app: true }, 9)).toEqual({ from: 3, to: 10 });
    // What the server did not allow is never reported.
    expect(shownToReport(null, { screen: true, app: true }, 0)).toBeNull();
  });

  it("after a report: a call's results, Home, or back to the conversation with its fallbacks", () => {
    const any = { readable: true, messagesOn: true };
    expect(afterReport("call", any)).toBe("results");
    expect(afterReport("booking", any)).toBe("home");
    expect(afterReport("profile", any)).toBe("home");
    expect(afterReport("video", any)).toBe("home");
    expect(afterReport("message", { readable: true, messagesOn: true })).toBe("conversation");
    expect(afterReport("message", { readable: false, messagesOn: true })).toBe("messages");
    expect(afterReport("message", { readable: false, messagesOn: false })).toBe("home");
  });

  it("a message is named by its conversation and its number", () => {
    expect(messagePlaceText(ID, 12)).toBe(`${ID}/12`);
    expect(messagePlace(`${ID}/12`)).toEqual({ conversationId: ID, number: 12 });
    expect(messagePlace(`${ID.toUpperCase()}/12`)).toEqual({ conversationId: ID, number: 12 });
    for (const not of [`${ID}/0`, `${ID}/`, `${ID}/1x`, ID, "abc/1", `${ID}/1/2`, null, 5]) expect(messagePlace(not)).toBeNull();
  });
});

describe("one list (plans/202, part 2)", () => {
  const A = "11111111-1111-4111-8111-111111111111";
  const B = "22222222-2222-4222-8222-222222222222";
  const people = [
    { id: A, name: "Maya Chen", at: "2026-12-31T18:00:00.000Z", new: "New", words: "See you on Tuesday", photoId: "photo-1" },
    { id: B, name: "Leo Park", at: "2026-12-29T09:00:00.000Z", new: null, words: "Me: Thank you!", photoId: null },
  ];
  const page = (connect: unknown, list: unknown[] = people) => ({ title: "Messages", list, none: list.length === 0 ? "You have no conversations yet." : null, alerts: { label: "Tell me", on: true }, reach: "Write to us.", connect }) as never;
  const entry = { label: `From ${APP_NAME}`, new: "2 new", count: 2 };

  it("puts Connect's line among the conversations by its moment, with its name and first words", () => {
    const lines = linesOf(page({ ...entry, name: APP_NAME, at: "2026-12-30T12:00:00.000Z", words: "Your call is confirmed" }));
    expect(lines.map((one) => one.key)).toEqual([A, "connect", B]);
    expect(lines[1]).toEqual({ key: "connect", conversationId: null, name: APP_NAME, label: `From ${APP_NAME}`, words: "Your call is confirmed", at: "2026-12-30T12:00:00.000Z", mark: "2 new", count: 2, photoId: null });
    expect(lines[0]).toEqual({ key: A, conversationId: A, name: "Maya Chen", label: "Maya Chen", words: "See you on Tuesday", at: "2026-12-31T18:00:00.000Z", mark: "New", photoId: "photo-1" });
    expect(lines[2].mark).toBeNull();
  });

  it("puts it first when it is the newest and last when it is the oldest, and alone when there is no conversation", () => {
    const at = (moment: string) => linesOf(page({ ...entry, name: APP_NAME, at: moment, words: "x" })).map((one) => one.key);
    expect(at("2027-01-01T00:00:00.000Z")).toEqual(["connect", A, B]);
    expect(at("2026-01-01T00:00:00.000Z")).toEqual([A, B, "connect"]);
    expect(linesOf(page({ ...entry, name: APP_NAME, at: "2026-12-30T12:00:00.000Z", words: "x" }, [])).map((one) => one.key)).toEqual(["connect"]);
  });

  it("draws no line for Connect while it wrote nothing the apps show", () => {
    expect(linesOf(page({ label: `From ${APP_NAME}`, new: null, count: 0, name: APP_NAME, at: null, words: null })).map((one) => one.key)).toEqual([A, B]);
    expect(linesOf(page(undefined)).map((one) => one.key)).toEqual([A, B]);
  });

  it("against a server from before: Connect's entry on top under its old name, and lines without words or photo", () => {
    const old = people.map(({ id, name, at, new: mark }) => ({ id, name, at, new: mark }));
    const lines = linesOf(page(entry, old));
    expect(lines.map((one) => one.key)).toEqual(["connect", A, B]);
    expect(lines[0]).toEqual({ key: "connect", conversationId: null, name: `From ${APP_NAME}`, label: `From ${APP_NAME}`, words: "", at: null, mark: "2 new", count: 2, photoId: null });
    expect(lines[1]).toEqual({ key: A, conversationId: A, name: "Maya Chen", label: "Maya Chen", words: "", at: "2026-12-31T18:00:00.000Z", mark: "New", photoId: null });
  });

  it("takes nothing odd for words, photo or moment", () => {
    const lines = linesOf(page({ ...entry, name: 7, at: "not a moment", words: 3 }, [{ ...people[0], words: 5, photoId: 9 }]));
    expect(lines).toEqual([{ key: A, conversationId: A, name: "Maya Chen", label: "Maya Chen", words: "", at: "2026-12-31T18:00:00.000Z", mark: "New", photoId: null }]);
  });
});

describe("Connect's own messages (plans/142, rule D)", () => {
  const message = (over: Record<string, unknown> = {}) => ({ id: ID, subject: "Hana proposes another time", words: "Choose by Dec 20.", at: "2026-12-17T08:00:00.000Z", new: "New", open: { label: "Open", to: { kind: "proposal", id: ID } }, ...over });
  const list = (over: Record<string, unknown> = {}) => ({ title: `From ${APP_NAME}`, none: null, list: [message()], latest: null, ...over });

  it("counts what Connect wrote as ONE line however many are new, and stays with the conversations' number against a server from before", () => {
    expect(messagesTotal({ count: 2, connect: 3 })).toBe(3);
    expect(messagesTotal({ count: 0, connect: 1 })).toBe(1);
    expect(messagesTotal({ count: 2, connect: 0 })).toBe(2);
    expect(messagesTotal({ count: 2 })).toBe(2);
    for (const odd of [-1, 1.5, "3", null]) expect(messagesTotal({ count: 2, connect: odd } as never)).toBe(2);
  });

  it("draws the entry only when the server sent it whole", () => {
    expect(connectEntryOf({ label: `From ${APP_NAME}`, new: "2 new" })).toEqual({ label: `From ${APP_NAME}`, new: "2 new" });
    expect(connectEntryOf({ label: `From ${APP_NAME}`, new: null })).toEqual({ label: `From ${APP_NAME}`, new: null });
    for (const none of [undefined, null, {}, { label: "", new: null }, { label: "x", new: 2 }]) expect(connectEntryOf(none)).toBeNull();
  });

  it("takes how many are new as a number where the server sent a whole one, and draws the entry without it otherwise", () => {
    expect(connectEntryOf({ label: `From ${APP_NAME}`, new: "2 new", count: 2 })).toEqual({ label: `From ${APP_NAME}`, new: "2 new", count: 2 });
    expect(connectEntryOf({ label: `From ${APP_NAME}`, new: null, count: 0 })).toEqual({ label: `From ${APP_NAME}`, new: null, count: 0 });
    for (const odd of [-1, 1.5, "2", null]) expect(connectEntryOf({ label: `From ${APP_NAME}`, new: "2 new", count: odd })).toEqual({ label: `From ${APP_NAME}`, new: "2 new" });
  });

  it("takes a whole list, an empty one only with its sentence, and nothing broken", () => {
    expect(isConnectMessages(list())).toBe(true);
    expect(isConnectMessages(list({ list: [], none: "You have no messages." }))).toBe(true);
    expect(isConnectMessages(list({ list: [message({ open: null, new: null })] }))).toBe(true);
    for (const broken of [null, {}, list({ list: [], none: null }), list({ title: "" }), list({ list: [message({ id: "../x" })] }), list({ list: [message({ at: "soon" })] }), list({ list: [message({ words: 3 })] }), list({ list: [message({ open: "x" })] })]) expect(isConnectMessages(broken)).toBe(false);
  });

  it("follows a button to a screen it knows, and draws none for one it does not", () => {
    expect(wayOf({ label: "Open", to: { kind: "proposal", id: ID } })).toEqual({ kind: "proposal", id: ID });
    expect(wayOf({ label: "Open", to: { kind: "kept", handle: "hana", id: ID } })).toEqual({ kind: "kept", handle: "hana", id: ID });
    expect(wayOf({ label: "Open", to: { kind: "host", handle: "hana" } })).toEqual({ kind: "host", handle: "hana" });
    for (const none of [null, { label: "Open", to: { kind: "later-screen" } }, { label: "Open", to: { kind: "call", id: "../x" } }, { label: "Open", to: { kind: "kept", id: ID } }, { label: "", to: { kind: "host", handle: "hana" } }]) expect(wayOf(none)).toBeNull();
    // A list with a button for a screen of a later app is still a whole list.
    expect(isConnectMessages(list({ list: [message({ open: { label: "Open", to: { kind: "later-screen" } } })] }))).toBe(true);
  });

  it("reports the new ones as shown only for a screen in front in an app in front, and each once", () => {
    const page = list({ list: [message(), message({ id: "1b7e1d0e-6f6f-4b0e-9d2c-3a1f5c7e9a11", new: null })] }) as never;
    expect(newToReport(page, { screen: true, app: true }, new Set())).toEqual([ID]);
    expect(newToReport(page, { screen: false, app: true }, new Set())).toEqual([]);
    expect(newToReport(page, { screen: true, app: false }, new Set())).toEqual([]);
    expect(newToReport(page, { screen: true, app: true }, new Set([ID]))).toEqual([]);
    expect(newToReport(null, { screen: true, app: true }, new Set())).toEqual([]);
  });
});
