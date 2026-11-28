import { asksForNotices, chatLines, chatText, hasNewChat, isAtFront, KEEP_NOTES_AT_MOST, newConnectionId, nextBatch, putBack, wantsCallNotice, whenAppMoves, withNote, type Away, type QualityNote } from "./during-rules";

const note = (seq: number): QualityNote => ({ about: "me", grade: "good", seenAt: 1_000 + seq, seq });

describe("whether the app is at the front", () => {
  it("only when the phone says it is active", () => {
    expect(isAtFront("active")).toBe(true);
    // Another app in front, the phone locked, or (on an iPhone) something of the phone's own drawn over the app.
    for (const state of ["background", "inactive", "unknown", "extension", ""]) expect(isAtFront(state)).toBe(false);
  });
});

describe("the camera and the microphone when the app leaves the front and comes back", () => {
  const on = { cameraOn: true, cameraWanted: true, microphoneOn: true, microphoneWanted: true };
  it("leaving with the camera on switches it off and keeps that it was on; the microphone is left alone", () => {
    expect(whenAppMoves(null, { atFront: false, ...on })).toEqual({ away: { cameraWasOn: true }, camera: "off", microphone: "leave" });
  });
  it("leaving with the camera off changes nothing, and keeps that it was off", () => {
    expect(whenAppMoves(null, { atFront: false, ...on, cameraOn: false, cameraWanted: false })).toEqual({ away: { cameraWasOn: false }, camera: "leave", microphone: "leave" });
  });
  it("what counts is the person's own last press, not what the video kit still says: camera off, then the phone locked at once", () => {
    // The press is not carried out yet (the kit still says "on"): the camera is switched off, and stays off on coming back.
    const left = whenAppMoves(null, { atFront: false, ...on, cameraOn: true, cameraWanted: false });
    expect(left).toEqual({ away: { cameraWasOn: false }, camera: "off", microphone: "leave" });
    expect(whenAppMoves(left.away, { atFront: true, ...on, cameraOn: false, cameraWanted: false }).camera).toBe("leave");
  });
  it("coming back switches the camera on again only if it was on before", () => {
    expect(whenAppMoves({ cameraWasOn: true }, { atFront: true, ...on, cameraOn: false })).toEqual({ away: null, camera: "on", microphone: "leave" });
    expect(whenAppMoves({ cameraWasOn: false }, { atFront: true, ...on, cameraOn: false })).toEqual({ away: null, camera: "leave", microphone: "leave" });
  });
  it("what the camera was is kept through everything that happens while the app is away", () => {
    // The camera went off (by this very rule): looked at again, still away, nothing more is done and "was on" stays.
    let away: Away = whenAppMoves(null, { atFront: false, ...on }).away;
    away = whenAppMoves(away, { atFront: false, ...on, cameraOn: false }).away;
    away = whenAppMoves(away, { atFront: false, ...on, cameraOn: false, microphoneOn: false }).away;
    expect(away).toEqual({ cameraWasOn: true });
    expect(whenAppMoves(away, { atFront: true, ...on, cameraOn: false }).camera).toBe("on");
  });
  it("a camera that comes on while the app is away (entering finished behind another app) is switched off, and comes back on", () => {
    const left = whenAppMoves(null, { atFront: false, ...on, cameraOn: false });
    expect(whenAppMoves(left.away, { atFront: false, ...on, cameraOn: true })).toEqual({ away: { cameraWasOn: true }, camera: "off", microphone: "leave" });
  });
  it("at the front, nothing is touched", () => {
    expect(whenAppMoves(null, { atFront: true, ...on })).toEqual({ away: null, camera: "leave", microphone: "leave" });
    // Also not a microphone that is off while the person wants it on: that is only put right on coming back.
    expect(whenAppMoves(null, { atFront: true, ...on, microphoneOn: false })).toEqual({ away: null, camera: "leave", microphone: "leave" });
  });
  it("a microphone the phone dropped while the app was away comes on again, if the person had it on", () => {
    expect(whenAppMoves({ cameraWasOn: false }, { atFront: true, cameraOn: false, cameraWanted: false, microphoneOn: false, microphoneWanted: true }).microphone).toBe("on");
  });
  it("a microphone the person muted stays muted", () => {
    expect(whenAppMoves({ cameraWasOn: true }, { atFront: true, cameraOn: false, cameraWanted: true, microphoneOn: false, microphoneWanted: false })).toEqual({ away: null, camera: "on", microphone: "leave" });
  });
  it("the microphone is never switched off by leaving the front: the sound goes on", () => {
    for (const cameraOn of [true, false]) expect(whenAppMoves(null, { atFront: false, cameraOn, cameraWanted: cameraOn, microphoneOn: true, microphoneWanted: true }).microphone).toBe("leave");
  });
});

describe("the notice of a call under way", () => {
  it("is shown on an Android phone that lets the app use the microphone", () => {
    expect(wantsCallNotice({ platform: "android", microphoneAllowed: true })).toBe(true);
  });
  it("is not shown without the microphone (the phone would refuse it), and never on an iPhone", () => {
    expect(wantsCallNotice({ platform: "android", microphoneAllowed: false })).toBe(false);
    expect(wantsCallNotice({ platform: "ios", microphoneAllowed: true })).toBe(false);
  });
  it("the phone is asked to allow notices once, where it asks at all, and only while they are not allowed", () => {
    const phone = { platform: "android", version: 34, allowed: false, askedSinceOpened: false };
    expect(asksForNotices(phone)).toBe(true);
    expect(asksForNotices({ ...phone, version: 33 })).toBe(true);
    expect(asksForNotices({ ...phone, version: 32 })).toBe(false);
    expect(asksForNotices({ ...phone, allowed: true })).toBe(false);
    expect(asksForNotices({ ...phone, askedSinceOpened: true })).toBe(false);
    expect(asksForNotices({ ...phone, platform: "ios" })).toBe(false);
  });
});

describe("the notes about connection quality that wait to be sent", () => {
  it("are kept in the order they were noted", () => {
    expect(withNote(withNote([], note(0)), note(1)).map((one) => one.seq)).toEqual([0, 1]);
  });
  it("lose the oldest when there are too many", () => {
    let queue: QualityNote[] = [];
    for (let seq = 0; seq < KEEP_NOTES_AT_MOST + 5; seq++) queue = withNote(queue, note(seq));
    expect(queue).toHaveLength(KEEP_NOTES_AT_MOST);
    expect(queue[0].seq).toBe(5);
  });
  it("go out the oldest first, at most one sending's worth at a time", () => {
    const queue = [0, 1, 2, 3, 4].map(note);
    const { batch, rest } = nextBatch(queue, 2);
    expect(batch.map((one) => one.seq)).toEqual([0, 1]);
    expect(rest.map((one) => one.seq)).toEqual([2, 3, 4]);
    expect(nextBatch([], 60)).toEqual({ batch: [], rest: [] });
  });
  it("a sending that did not arrive goes back in front of what was noted since", () => {
    const { batch, rest } = nextBatch([0, 1, 2].map(note), 2);
    expect(putBack(withNote(rest, note(3)), batch).map((one) => one.seq)).toEqual([0, 1, 2, 3]);
  });
  it("a connection's name is one the server takes, and two are not the same", () => {
    const one = newConnectionId();
    expect(one).toMatch(/^[A-Za-z0-9_-]{8,40}$/);
    expect(newConnectionId(() => 0, 0)).toMatch(/^[A-Za-z0-9_-]{8,40}$/);
    expect(newConnectionId(() => 0.999999, Number.MAX_SAFE_INTEGER)).toMatch(/^[A-Za-z0-9_-]{8,40}$/);
    expect(newConnectionId()).not.toBe(one);
  });
});

describe("the chat", () => {
  const names = { you: "You", other: "Maya" };
  const messages = [
    { id: "a", timestamp: 1, message: "Hello", from: { isLocal: false } },
    { id: "b", timestamp: 2, message: "Hi Maya", from: { isLocal: true } },
    { timestamp: 3, message: "Can you hear me?", from: null },
  ];
  it("says who wrote each line: this person, or the other one by the name they are known by", () => {
    expect(chatLines(messages, names).map((line) => [line.who, line.mine, line.text])).toEqual([
      ["Maya", false, "Hello"],
      ["You", true, "Hi Maya"],
      // (Whoever a line cannot be traced to is the other person: only two people are in a call.)
      ["Maya", false, "Can you hear me?"],
    ]);
  });
  it("gives every line a name of its own to be drawn by", () => {
    const keys = chatLines([...messages, { timestamp: 3, message: "Again", from: null }], names).map((line) => line.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("knows when the other person has written since the chat was last looked at", () => {
    const lines = chatLines(messages, names);
    expect(hasNewChat(lines, 0)).toBe(true);
    expect(hasNewChat(lines, 2)).toBe(true);
    expect(hasNewChat(lines, 3)).toBe(false);
    // One's own line is not news.
    expect(hasNewChat(lines.slice(0, 2), 1)).toBe(false);
  });
  it("sends nothing for only spaces", () => {
    expect(chatText("  ")).toBeNull();
    expect(chatText(" Hello ")).toBe("Hello");
  });
});
