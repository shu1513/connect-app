import { afterFreshSignIn, CHANNELS, isKeptPhone, isUuid, makeId, isNoticeOpened, isUrgent, leadsTo, mayAsk, nextStep, noticeIdOf, type KeptPhone } from "./phone-notice-rules";
import { wordsIn } from "./words";
import { APP_NAME } from "../../../src/lib/home/app-name";
import { PHONE_NOTICE_APP_WORDS, whySaid } from "../../../src/lib/home/phone-notice-app-words";

const ID = "0b6f7a52-1c3d-4e5f-8a9b-0c1d2e3f4a5b";
const kept = (over: Partial<KeptPhone> = {}): KeptPhone => ({ phone: ID, address: "made-up-address", userId: "hana", confirmed: true, ending: false, ...over });

describe("this phone's registration", () => {
  it("is registered for whoever is signed in, once the phone allows notifications", () => {
    expect(nextStep(null, "hana", true)).toBe("register");
    expect(nextStep(null, "hana", false)).toBe("nothing");
    expect(nextStep(null, null, true)).toBe("nothing");
    expect(nextStep(kept(), "hana", true)).toBe("nothing");
  });

  it("a try the server never answered is made again for the same person, and ended like any other when they leave", () => {
    expect(nextStep(kept({ confirmed: false }), "hana", true)).toBe("register");
    expect(nextStep(kept({ confirmed: false }), "hana", false)).toBe("nothing");
    expect(nextStep(kept({ confirmed: false }), null, true)).toBe("end");
    expect(nextStep(kept({ confirmed: false }), "maya", true)).toBe("end");
  });

  it("is ended when its person signed out, or somebody else is signed in, whatever the phone allows", () => {
    expect(nextStep(kept(), null, true)).toBe("end");
    expect(nextStep(kept(), "maya", true)).toBe("end");
    expect(nextStep(kept(), "maya", false)).toBe("end");
    // A sign-out the server has not heard of yet: ended first, also when the same person is back.
    expect(nextStep(kept({ ending: true }), "hana", true)).toBe("end");
  });

  it("an id of the phone's own making has the shape the server takes", () => {
    expect(isUuid(makeId())).toBe(true);
    expect(makeId(() => 0)).toBe("00000000-0000-0000-0000-000000000000");
    expect(makeId()).not.toBe(makeId());
  });

  it("only a whole kept registration counts", () => {
    expect(isKeptPhone(kept())).toBe(true);
    for (const broken of [null, "x", {}, { ...kept(), phone: "1" }, { ...kept(), address: "" }, { ...kept(), userId: 3 }, { ...kept(), ending: "no" }, { ...kept(), confirmed: undefined }]) expect(isKeptPhone(broken)).toBe(false);
  });
});

describe("this phone's registration after a new password", () => {
  const FRESH = "9c8b7a65-4d3c-4b2a-9f1e-0d9c8b7a6f5e";

  it("becomes a new registration of the same address, with an id of its own, not confirmed: the next step registers it in the fresh sign-in", () => {
    const renewed = afterFreshSignIn(kept(), "hana", FRESH);
    expect(renewed).toEqual(kept({ phone: FRESH, confirmed: false }));
    expect(isKeptPhone(renewed)).toBe(true);
    // Reopening the app alone would do nothing (the same person, a confirmed registration); renewed, it registers.
    expect(nextStep(kept(), "hana", true)).toBe("nothing");
    expect(nextStep(renewed, "hana", true)).toBe("register");
  });

  it("a try the server never answered is renewed too: the id it was sent with may be taken on the server by now", () => {
    expect(afterFreshSignIn(kept({ confirmed: false }), "hana", FRESH)).toEqual(kept({ phone: FRESH, confirmed: false }));
  });

  it("nothing is renewed when there is no registration, when it is somebody else's, or ending", () => {
    expect(afterFreshSignIn(null, "hana", FRESH)).toBeNull();
    expect(afterFreshSignIn(kept(), "ben", FRESH)).toBeNull();
    expect(afterFreshSignIn(kept({ ending: true }), "hana", FRESH)).toBeNull();
  });
});

describe("asking the phone for permission", () => {
  it("happens once: not when allowed, not when the phone will not ask again, not when the app has asked before", () => {
    expect(mayAsk({ granted: false, canAskAgain: true, askedBefore: false })).toBe(true);
    expect(mayAsk({ granted: true, canAskAgain: true, askedBefore: false })).toBe(false);
    expect(mayAsk({ granted: false, canAskAgain: false, askedBefore: false })).toBe(false);
    expect(mayAsk({ granted: false, canAskAgain: true, askedBefore: true })).toBe(false);
  });

  it("each sentence says what the notifications are for, and nothing about money", () => {
    for (const who of ["host", "customer", "writer"] as const) {
      const words = whySaid(wordsIn("en", "phone-notice-app"), who, "en");
      expect(words).toMatch(/^Your phone will now ask/);
      expect(words.toLowerCase()).not.toMatch(/tip|contribut|project|diary|\$/);
    }
  });

  it("the little box before the phone's own question, in English: to the letter what the app said before there were languages (plans/171, part 5, piece 5m)", () => {
    const words = wordsIn("en", "phone-notice-app");
    expect(words.title).toBe("Notifications");
    expect(whySaid(words, "host", "en")).toBe(`Your phone will now ask whether ${APP_NAME} may send you notifications. They tell you when someone asks you for a call, and when a call is about to start.`);
    expect(whySaid(words, "customer", "en")).toBe(`Your phone will now ask whether ${APP_NAME} may send you notifications. They tell you when your request is answered, and when your call is about to start.`);
    expect(whySaid(words, "writer", "en")).toBe(`Your phone will now ask whether ${APP_NAME} may send you notifications. They tell you when you have a new message, and when a call is about to start.`);
    // Its button is the sign-in screens' word.
    expect(wordsIn("en", "sign-in").goOn).toBe("Continue");
  });

  it("Android's three channels are named as before, each from the area its words stand in, and the app's own notification says what it said", () => {
    expect([wordsIn("en", "phone-notice-app").channelNow, wordsIn("en", "call").myCalls, wordsIn("en", "frame").messages]).toEqual(["Calls right now", "My calls", "Messages"]);
    expect(wordsIn("en", "phone-notice-app").askingNow).toBe("Someone is asking for a call now.");
  });

  it("the app carries the area, and says it in English in every language until it is translated", () => {
    expect(wordsIn("en", "phone-notice-app")).toBe(PHONE_NOTICE_APP_WORDS);
    expect(wordsIn("de", "phone-notice-app")).toEqual(PHONE_NOTICE_APP_WORDS);
  });
});

describe("a touched notification", () => {
  it("carries only an id of its own", () => {
    expect(noticeIdOf({ notice: ID.toUpperCase() })).toBe(ID);
    for (const other of [null, undefined, "x", {}, { notice: "1" }, { notice: 7 }, { id: ID }]) expect(noticeIdOf(other)).toBeNull();
  });

  it("leads to the screen the server names, which asks the server itself", () => {
    expect(leadsTo({ screen: "now" })).toEqual({ to: "/now" });
    expect(leadsTo({ screen: "requests" })).toEqual({ to: "/requests" });
    expect(leadsTo({ screen: "booking", id: ID })).toEqual({ to: "/bookings/[id]", id: ID });
    expect(leadsTo({ screen: "call", id: ID })).toEqual({ to: "/calls/[id]", id: ID });
    expect(leadsTo({ screen: "results", id: ID })).toEqual({ to: "/results", call: ID });
    expect(leadsTo({ screen: "membership", id: ID })).toEqual({ to: "/memberships/[id]", id: ID });
    expect(leadsTo({ screen: "wrote", words: `${APP_NAME} has written to you.` })).toEqual({ words: `${APP_NAME} has written to you.` });
    // A message about money she owes back leads to the screen of that one take-back.
    expect(leadsTo({ screen: "owed", id: ID })).toEqual({ to: "/hosting/owed/[id]", id: ID });
    // A new message leads to its conversation's screen.
    expect(leadsTo({ screen: "conversation", id: ID })).toEqual({ to: "/conversations/[id]", id: ID });
    expect(isNoticeOpened({ screen: "conversation", id: ID })).toBe(true);
    expect(isNoticeOpened({ screen: "conversation" })).toBe(false);
    expect(CHANNELS).toEqual({ urgent: "calls-now", ordinary: "your-calls", messages: "messages" });
    expect(isNoticeOpened({ screen: "owed", id: ID })).toBe(true);
    for (const broken of [{ screen: "owed" }, { screen: "owed", id: "../x" }]) expect(isNoticeOpened(broken)).toBe(false);
    // A message that asks her to choose in a bank dispute leads to the screen of that one dispute, by the dispute's own number.
    expect(leadsTo({ screen: "dispute", id: "du_1TomsDispute" })).toEqual({ to: "/hosting/disputes/[id]", id: "du_1TomsDispute" });
    expect(isNoticeOpened({ screen: "dispute", id: "du_1TomsDispute" })).toBe(true);
    for (const broken of [{ screen: "dispute" }, { screen: "dispute", id: "../x" }, { screen: "dispute", id: "du 1" }, { screen: "dispute", id: "du" }, { screen: "dispute", id: 7 }]) expect(isNoticeOpened(broken)).toBe(false);
    // A time a host keeps for this person leads to that very kept time on her page; one she no longer keeps, to her page.
    expect(leadsTo({ screen: "kept", handle: "maya", id: ID })).toEqual({ to: "/book/[handle]", handle: "maya", kept: ID });
    expect(leadsTo({ screen: "host", handle: "maya" })).toEqual({ to: "/h/[handle]", handle: "maya" });
    expect(isNoticeOpened({ screen: "kept", handle: "maya", id: ID })).toBe(true);
    expect(isNoticeOpened({ screen: "host", handle: "maya" })).toBe(true);
    for (const broken of [{ screen: "kept", handle: "maya" }, { screen: "kept", handle: "../x", id: ID }, { screen: "host" }, { screen: "host", handle: "a b" }]) expect(isNoticeOpened(broken)).toBe(false);
  });

  it("her reminder to check in leads to the People screen at that person, by their mark (plans/158)", () => {
    const key = "Zk3v9_-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789";
    expect(isNoticeOpened({ screen: "people", key })).toBe(true);
    expect(leadsTo({ screen: "people", key })).toEqual({ to: "/contacts", person: key });
    for (const broken of [{ screen: "people" }, { screen: "people", key: "" }, { screen: "people", key: "../x" }, { screen: "people", key: 7 }, { screen: "people", id: ID }]) expect(isNoticeOpened(broken)).toBe(false);
  });

  it("a reminder about nobody or several people leads to the home screen, where its row is (plans/159)", () => {
    expect(isNoticeOpened({ screen: "home" })).toBe(true);
    expect(leadsTo({ screen: "home" })).toEqual({ to: "/" });
  });

  it("an answer that is not whole leads nowhere", () => {
    for (const whole of [{ screen: "now" }, { screen: "requests" }, { screen: "call", id: ID }, { screen: "wrote", words: "x" }]) expect(isNoticeOpened(whole)).toBe(true);
    for (const broken of [null, {}, { screen: "call" }, { screen: "call", id: "../x" }, { screen: "wrote" }, { screen: "wrote", words: "" }, { screen: "tips", id: ID }, { error: { code: "not_found" } }]) expect(isNoticeOpened(broken)).toBe(false);
  });

  it("the sentence for one that is over says nothing of what it was", () => {
    expect(wordsIn("en", "phone-notice-app").over).toBe("That notification is no longer open.");
  });
});

describe("which notifications are the urgent kind", () => {
  const shown = (content: object, trigger: unknown) => ({ request: { content, trigger } });
  it("an iPhone's time-sensitive one, and Android's in the urgent channel, from the outside service or made by the app", () => {
    expect(isUrgent(shown({ interruptionLevel: "timeSensitive" }, { type: "push" }))).toBe(true);
    expect(isUrgent(shown({}, { type: "push", remoteMessage: { notification: { channelId: CHANNELS.urgent } } }))).toBe(true);
    expect(isUrgent(shown({}, { channelId: CHANNELS.urgent }))).toBe(true);
  });
  it("nothing else", () => {
    expect(isUrgent(shown({ interruptionLevel: "active" }, { type: "push" }))).toBe(false);
    expect(isUrgent(shown({}, { type: "push", remoteMessage: { notification: { channelId: CHANNELS.ordinary } } }))).toBe(false);
    expect(isUrgent(shown({}, null))).toBe(false);
  });
});
