import { describe, expect, it } from "vitest";
import { clockLineSaid, leftEndsSaid, ROOM_WORDS } from "./room-words";
import { say } from "./say";
import { sentencesOf, translated } from "./translated";

describe("the sentences of the waiting room and the call room (plans/171, piece 2l)", () => {
  it("is sentences only, and none of them is empty", () => {
    const all = sentencesOf(ROOM_WORDS);
    expect(all).toHaveLength(Object.keys(ROOM_WORDS).length);
    expect(all).toHaveLength(101);
    for (const one of all) expect(one.english.trim(), one.name).not.toBe("");
  });

  it("names no price by itself: a price comes in through a blank", () => {
    for (const one of sentencesOf(ROOM_WORDS)) expect(one.english, one.name).not.toMatch(/\$\d/);
  });

  it("the check before entering reads in English as it did", () => {
    expect(ROOM_WORDS).toMatchObject({
      check: "Check your camera and microphone, then join.",
      join: "Join call",
      joining: "Joining…",
      microphoneNeeded: "To join the call, you must enable your microphone.",
      devicesRefused: "To be seen and heard, enable your camera and microphone in your browser.",
      devicesNotAvailable: "Camera or microphone problem: not available",
      notReached: "Could not reach the server. Check your internet connection and try again.",
      couldNotJoin: "Could not join the call.",
    });
    expect(say(ROOM_WORDS.devicesProblem, { problem: "Could not start video source" }, "en")).toBe("Camera or microphone problem: Could not start video source");
  });

  it("the clock line is one whole sentence, and reads as the two glued pieces did", () => {
    expect(clockLineSaid(ROOM_WORDS, "startsIn", "4:10", "en")).toBe("Starts in 4:10");
    expect(clockLineSaid(ROOM_WORDS, "timeLeft", "30:00", "en")).toBe("Time left 30:00");
    expect(clockLineSaid(ROOM_WORDS, "endsIn", "0:45", "en")).toBe("This call ends in 0:45");
    expect(clockLineSaid(ROOM_WORDS, "running", "12:34", "en")).toBe("This call has run for 12:34");
    // A made-up translation in another order: the clock first.
    const madeUp = translated(ROOM_WORDS, { timeLeft: [ROOM_WORDS.timeLeft, "{clock} bleiben"] });
    expect(clockLineSaid(madeUp, "timeLeft", "30:00", "de")).toBe("30:00 bleiben");
    expect(clockLineSaid(madeUp, "endsIn", "0:45", "de")).toBe("This call ends in 0:45");
  });

  it("leaving, being put out, and a connection taken over read as they did", () => {
    expect(ROOM_WORDS).toMatchObject({
      results: "See the results",
      disconnected: "You were disconnected. You can join again while the room is open.",
      takenOver: "This call is now open in another tab or device.",
      takenOverPhone: "This call is now open on another device.",
      takenOverSmall: "Only one connection per person is allowed, so this one was disconnected.",
      useThisTab: "Use this tab instead",
      useThisPhone: "Use this phone instead",
      ending: "Ending the call…",
      endFailed: "You have left, but the call could not be ended for the other person yet.",
      endCall: "End call",
      endSureTitle: "End this call for both of you?",
      endSureNo: "Keep call",
      stay: "Stay in the call",
      youLeft: "You have left the call. You can join again while the room is open.",
      joinAgain: "Join again",
      backToCall: "Back to the call's page",
      timeAdded: "Time was added to this call.",
      theHost: "The host",
    });
    expect(say(ROOM_WORDS.disconnectedHangsUp, { seconds: 30 }, "en")).toBe("You were disconnected. The call ends 30 seconds after that unless you join again.");
    expect(say(ROOM_WORDS.youLeftEnds, { seconds: 30 }, "en")).toBe("You have left the call. It ends 30 seconds after you left unless you join again.");
  });

  it("what is said of the other person names them as the reader knows them", () => {
    const name = "Sam";
    expect(say(ROOM_WORDS.notJoined, { name }, "en")).toBe("Sam has not joined yet.");
    expect(say(ROOM_WORDS.left, { name }, "en")).toBe("Sam has left the call. They can come back until the call ends.");
    expect(say(ROOM_WORDS.leftEndsSoon, { name, seconds: 30 }, "en")).toBe("Sam is disconnected from the call. The room ends 30 seconds after that, unless they come back.");
    expect(say(ROOM_WORDS.otherCameraOff, { name }, "en")).toBe("Sam has their camera off.");
    expect(say(ROOM_WORDS.sharing, { name }, "en")).toBe("Sam is showing their screen.");
    expect(say(ROOM_WORDS.hideMine, { name }, "en")).toBe("Hide my picture. Sam still sees you.");
    expect(leftEndsSaid(ROOM_WORDS, name, 30, "en")).toBe("Sam is disconnected from the call. The room ends in 30 seconds unless they come back.");
    expect(leftEndsSaid(ROOM_WORDS, name, 1, "en")).toBe("Sam is disconnected from the call. The room ends in 1 second unless they come back.");
    expect(leftEndsSaid(ROOM_WORDS, name, 0, "en")).toBe("Sam is disconnected from the call.");
    // A made-up translation in another order: the seconds first, the name last, and its own word for one second.
    const madeUp = translated(ROOM_WORDS, { leftEnds: [ROOM_WORDS.leftEnds, "In {seconds, plural, one {# Sekunde} other {# Sekunden}} endet der Raum, wenn {name} nicht zurückkommt."] });
    expect(leftEndsSaid(madeUp, name, 30, "de")).toBe("In 30 Sekunden endet der Raum, wenn Sam nicht zurückkommt.");
    expect(leftEndsSaid(madeUp, name, 1, "de")).toBe("In 1 Sekunde endet der Raum, wenn Sam nicht zurückkommt.");
  });

  it("what only the phone apps say reads as it did, with the app's name in its blank", () => {
    const app = "Creator Blvd";
    expect(say(ROOM_WORDS.cameraWhy, { app, name: "Sam" }, "en")).toBe("Creator Blvd uses the camera only during the call, so that Sam can see you, and for a connection check that you start yourself.");
    expect(say(ROOM_WORDS.microphoneWhy, { app, name: "Sam" }, "en")).toBe("Creator Blvd uses the microphone only during the call, so that Sam can hear you.");
    expect(say(ROOM_WORDS.noticeTitle, { app }, "en")).toBe("In a call on Creator Blvd");
    expect(say(ROOM_WORDS.noticeWhy, { app }, "en")).toBe("While you are in a call, Creator Blvd shows a notice at the top of the phone, so that you can find your way back to the call.");
    expect(ROOM_WORDS).toMatchObject({
      cameraRefused: "To be seen, enable your camera in the phone's settings.",
      microphoneRefused: "To be heard, enable your microphone in the phone's settings.",
      openSettings: "Open the phone's settings",
      allow: "Allow the camera and the microphone",
      cameraOn: "Camera on",
      cameraOff: "Camera off",
      microphoneOn: "Microphone on",
      microphoneOff: "Microphone off",
      turnCamera: "Turn camera",
      loudspeaker: "Speaker",
      earpiece: "Earpiece",
      noticeText: "Touch to go back to the call.",
      chatNew: "Chat, new message",
      chatEmpty: "No messages yet. What is written here is not kept after the call.",
      chatWrite: "Write a message",
      chatSend: "Send",
      chatYou: "Me",
      chatNotSent: "Your message could not be sent. Please try again.",
    });
  });
});
