import { describe, expect, it } from "vitest";
import { leftEndsSaid } from "@/lib/home/room-words";
import { say } from "@/lib/home/say";
import { translated } from "@/lib/home/translated";
import { countdownReasonSaid, endsAtSaid, ENGLISH_ROOM, goesOnSaid, OLD_APP_CLOCK, PAY_AFTER_COUNTDOWN_SECONDS, ROOM_WORDS, type RoomSaid } from "./room-words";

const E = ENGLISH_ROOM;

describe("the call screen of a call now that is paid for afterwards (plans/85-call-now-pay-after.md)", () => {
  const anna = { role: "customer" as const, other: "Anna" };
  const ben = { role: "host" as const, other: "Ben" };

  it("the countdown runs for 2 minutes", () => {
    expect(PAY_AFTER_COUNTDOWN_SECONDS).toBe(120);
  });

  it("says from the first second when the call ends and why, when a booked call is near (decision 14)", () => {
    expect(endsAtSaid(E, { why: "host_next", ...anna, at: "1:58 PM", nextAt: "2:00 PM" })).toBe("This call ends at 1:58 PM because Anna has another call at 2:00 PM.");
    expect(endsAtSaid(E, { why: "host_next", ...ben, at: "1:58 PM", nextAt: "2:00 PM" })).toBe("This call ends at 1:58 PM because you have another call at 2:00 PM.");
    expect(endsAtSaid(E, { why: "customer_next", ...anna, at: "1:58 PM", nextAt: "2:00 PM" })).toBe("This call ends at 1:58 PM because you have another call at 2:00 PM.");
    expect(endsAtSaid(E, { why: "customer_next", ...ben, at: "1:58 PM", nextAt: "2:00 PM" })).toBe("This call ends at 1:58 PM because Ben has another call at 2:00 PM.");
    expect(endsAtSaid(E, { why: "longest", ...anna, at: "7:42 PM", nextAt: null })).toBe("This call ends at 7:42 PM: 6 hours is the longest a call can run.");
    expect(endsAtSaid(E, { why: "bank_no", ...anna, at: "1:17 PM", nextAt: null })).toBe("This call ends at 1:17 PM: your card payment did not go through. You can pay after the call.");
    expect(endsAtSaid(E, { why: "bank_no", ...ben, at: "1:17 PM", nextAt: null })).toBe("This call ends at 1:17 PM: the customer's payment did not go through.");
    // Where the time of the booked call is not known, the sentence ends without it.
    expect(endsAtSaid(E, { why: "host_next", ...anna, at: "1:58 PM", nextAt: null })).toBe("This call ends at 1:58 PM because Anna has another call.");
    expect(endsAtSaid(E, { why: "host_next", ...ben, at: "1:58 PM", nextAt: null })).toBe("This call ends at 1:58 PM because you have another call.");
  });

  it("a reason that only the last minutes have makes no line before them", () => {
    for (const why of ["alone", "waiting", "no_more"] as const) expect(endsAtSaid(E, { why, ...anna, at: "1:17 PM", nextAt: null })).toBeNull();
  });

  it("the countdown never runs without its reason, and each of the two reads their own (decision 7)", () => {
    expect(countdownReasonSaid(E, { why: "bank_no", ...anna, nextAt: null })).toBe("Your card payment did not go through. You can pay after the call.");
    expect(countdownReasonSaid(E, { why: "bank_no", ...ben, nextAt: null })).toBe("The customer's payment did not go through.");
    expect(countdownReasonSaid(E, { why: "host_next", ...anna, nextAt: "2:00 PM" })).toBe("Anna has another call at 2:00 PM.");
    expect(countdownReasonSaid(E, { why: "host_next", ...anna, nextAt: null })).toBe("Anna has another call.");
    expect(countdownReasonSaid(E, { why: "host_next", ...ben, nextAt: "2:00 PM" })).toBe("You have another call at 2:00 PM.");
    expect(countdownReasonSaid(E, { why: "customer_next", ...anna, nextAt: null })).toBe("You have another call.");
    expect(countdownReasonSaid(E, { why: "longest", ...ben, nextAt: null })).toBe("6 hours is the longest a call can run.");
    expect(countdownReasonSaid(E, { why: "alone", ...anna, nextAt: null })).toBe("A call gets more time only while you are both in it.");
    expect(countdownReasonSaid(E, { why: "waiting", ...anna, nextAt: null })).toBe("Your bank has not answered yet.");
    expect(countdownReasonSaid(E, { why: "no_more", ...anna, nextAt: null })).toBe("No more time can be added to this call.");
    for (const why of ["alone", "waiting", "no_more"] as const) {
      for (const who of [anna, ben]) expect(countdownReasonSaid(E, { why, ...who, nextAt: null }).length).toBeGreaterThan(10);
    }
    // The host is never told what the customer's bank said beyond "did not go through", and the customer's own words are not shown to her.
    expect(countdownReasonSaid(E, { why: "waiting", ...ben, nextAt: null })).toBe("The customer's bank has not answered yet.");
  });

  it("while nothing ends the call, the line says that it has no length and what is paid", () => {
    expect(goesOnSaid(E, "customer", "$20.00", "$1.33")).toBe("No fixed length: the call goes on until one of you ends it. You pay $20.00 per 15 minutes ($1.33 a minute) for the time you are both in it.");
    expect(goesOnSaid(E, "host", "$20.00", "$1.33")).toBe("No fixed length: the call goes on until one of you ends it. The customer pays $20.00 per 15 minutes for the time you are both in it.");
  });

  it("a translated sentence puts the name and the two times where its language has them (plans/171, piece 2l)", () => {
    // A made-up translation in another order: the time of the next call first, then the name, then the end.
    const madeUp: RoomSaid = {
      room: translated(ROOM_WORDS, {
        endsOtherNextAt: [ROOM_WORDS.endsOtherNextAt, "{next}: {name} hat dann einen Anruf, darum endet dieser um {at}."],
        whyOtherNextAt: [ROOM_WORDS.whyOtherNextAt, "Um {next} hat {name} einen Anruf."],
        endsLongest: [ROOM_WORDS.endsLongest, "Länger als {hours, plural, one {# Stunde} other {# Stunden}} geht kein Anruf: Ende um {at}."],
      }),
      language: "de",
    };
    expect(endsAtSaid(madeUp, { why: "host_next", ...anna, at: "13:58", nextAt: "14:00" })).toBe("14:00: Anna hat dann einen Anruf, darum endet dieser um 13:58.");
    expect(countdownReasonSaid(madeUp, { why: "host_next", ...anna, nextAt: "14:00" })).toBe("Um 14:00 hat Anna einen Anruf.");
    expect(endsAtSaid(madeUp, { why: "longest", ...anna, at: "19:42", nextAt: null })).toBe("Länger als 6 Stunden geht kein Anruf: Ende um 19:42.");
    // A sentence that has no translation yet stays English, whole.
    expect(countdownReasonSaid(madeUp, { why: "alone", ...anna, nextAt: null })).toBe("A call gets more time only while you are both in it.");
  });
});

describe("the call's stage on the website (plans/113-call-screen-other-person-large.md)", () => {
  it("the menu on one's own picture", () => {
    expect(ROOM_WORDS.bigger).toBe("Bigger");
    expect(ROOM_WORDS.smaller).toBe("Smaller");
    expect(ROOM_WORDS.moveCorner).toBe("Move to another corner");
    // The name of the button that hides one's own picture: one whole sentence since plans/171, as the screens always put it together.
    expect(say(ROOM_WORDS.hideMine, { name: "Hana" }, "en")).toBe("Hide my picture. Hana still sees you.");
    expect(ROOM_WORDS.showMine).toBe("Show my picture");
    expect(ROOM_WORDS.youShare).toBe("You are sharing your screen.");
    expect(ROOM_WORDS.showClock).toBe("Show the time");
    expect([ROOM_WORDS.microphone, ROOM_WORDS.camera, ROOM_WORDS.chooseMicrophone, ROOM_WORDS.chooseCamera, ROOM_WORDS.shareScreen, ROOM_WORDS.chat, ROOM_WORDS.leave]).toEqual([
      "Microphone",
      "Camera",
      "Choose a microphone",
      "Choose a camera",
      "Share screen",
      "Chat",
      "Leave",
    ]);
    expect(ROOM_WORDS.stepOut).toBe("Step out. You can come back.");
    // The agreements and the booking words name the button "End call now": the choice keeps that name.
    expect(ROOM_WORDS.endForBoth).toBe("End call now, for both.");
  });

  it("the large space says the same sentences as the phone apps when the other person is not there", () => {
    expect(say(ROOM_WORDS.notJoined, { name: "Hana" }, "en")).toBe("Hana has not joined yet.");
    expect(say(ROOM_WORDS.left, { name: "Hana" }, "en")).toBe("Hana has left the call. They can come back until the call ends.");
    expect(ROOM_WORDS.reconnecting).toBe("The connection was lost. Trying to connect again…");
  });

  it("in a call now the seconds run down while the other person is out of it, and at zero only that they left", () => {
    expect(leftEndsSaid(ROOM_WORDS, "Hana", 30, "en")).toBe("Hana is disconnected from the call. The room ends in 30 seconds unless they come back.");
    expect(leftEndsSaid(ROOM_WORDS, "Hana", 1, "en")).toBe("Hana is disconnected from the call. The room ends in 1 second unless they come back.");
    expect(leftEndsSaid(ROOM_WORDS, "Hana", 0, "en")).toBe("Hana is disconnected from the call.");
  });
});

describe("the words before the clock, for a copy of the phone apps from before plans/171, piece 2l", () => {
  it("are the English beginnings of the whole clock lines, and stay English in every language", () => {
    for (const kind of ["startsIn", "timeLeft", "endsIn", "running"] as const) expect(ROOM_WORDS[kind]).toBe(`${OLD_APP_CLOCK[kind]} {clock}`);
  });
});
