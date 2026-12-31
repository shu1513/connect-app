/**
 * The sentences of the waiting room and the call room
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2l): the check before entering, the clock,
 * the call's stage with its buttons, what is said of the other person, the chat, a connection that was taken
 * over or lost, leaving, and, for a call now that is paid for after the call, when it ends and why. The website's
 * call screen (src/app/calls/[id]/call-room.tsx) and the phone apps' say them alike; the apps are sent most of
 * them by the door (src/lib/app-door/room.ts) and carry this list for the few they say by themselves.
 *
 * A call has two people, a customer and a host, and both sit in this room: every sentence here is said in the
 * reader's own language, whichever of the two reads.
 *
 * Sentences only. The functions that pick and fill one stand below the list, and in
 * src/lib/call-page/room-words.ts (the lines of a call that is paid for afterwards).
 *
 * Not here, on purpose, because a sentence stands once: "This call has ended." and "The customer" (the area
 * "call", piece 2k: the call's page says them too), "One moment…" and "Try again" (the area "app") and the chat's
 * "Close" (the area "home-calendar"). Also not here: "End call now", its question and what it costs (src/lib/call-page/end-words.ts, piece 2n);
 * more time during a call (src/lib/extend/words.ts, piece 2m); the connection check (the area "connection",
 * src/lib/connection/words.ts, piece 4j); the face check (part 4 of the plan); and what the server refuses a step
 * in the room with, which is the area "room-refusals"
 * (src/lib/video/refusal-words.ts).
 *
 * `{name}`: the other person, as the reader knows them. `{clock}`: a running clock, "4:10". `{app}`: the app's
 * name. A time of day ("1:58 PM") is written by the reader's own device, in its own time zone.
 *
 * In this folder, importing only from it, because the phone app reads it too.
 */
import { say } from "./say";

export const ROOM_WORDS = {
  // The check before entering.
  check: "Check your camera and microphone, then join.",
  join: "Join call",
  joining: "Joining…",
  /**
   * In place of a paragraph, where the microphone is refused (the founder, 20 December 2026): one short sentence, and
   * "Join call" greyed out until it is enabled. Nobody is asked to enable the camera to join: it can stay off.
   */
  microphoneNeeded: "To join the call, you must enable your microphone.",
  /** On the website, where the browser refuses the camera or the microphone and does not say which (or it was the camera). */
  devicesRefused: "To be seen and heard, enable your camera and microphone in your browser.",
  /** On the website, where the camera or the microphone fails for another reason. `problem`: what the browser itself says, in the browser's own words. */
  devicesProblem: "Camera or microphone problem: {problem}",
  /** The same, where the browser says nothing. */
  devicesNotAvailable: "Camera or microphone problem: not available",
  notReached: "Could not reach the server. Check your internet connection and try again.",
  couldNotJoin: "Could not join the call.",

  // The clock. During the call it is out of sight until the countdown (plans/114-clock-out-of-sight.md).
  startsIn: "Starts in {clock}",
  timeLeft: "Time left {clock}",
  /** The countdown of the last minutes. */
  endsIn: "This call ends in {clock}",
  /** A call now that is paid for after the call has no time left to show, because none is fixed: how long it has run. */
  running: "This call has run for {clock}",
  /** The name of the small button that shows the clock for a moment. */
  showClock: "Show the time",

  // The call is over, or this person is out of it.
  results: "See the results",
  disconnected: "You were disconnected. You can join again while the room is open.",
  /** The same, in a call now: being out of it for 30 seconds ends it (plans/151, part 4). */
  disconnectedHangsUp: "You were disconnected. The call ends {seconds, plural, one {# second} other {# seconds}} after that unless you join again.",
  /** On the website, and in the phone apps. */
  takenOver: "This call is now open in another tab or device.",
  takenOverPhone: "This call is now open on another device.",
  takenOverSmall: "Only one connection per person is allowed, so this one was disconnected.",
  useThisTab: "Use this tab instead",
  useThisPhone: "Use this phone instead",
  ending: "Ending the call…",
  endFailed: "You have left, but the call could not be ended for the other person yet.",

  // The call's stage (plans/113-call-screen-other-person-large.md): the other person large, one's own picture small,
  // with small buttons on it. The buttons carry pictures, not words: these are what a screen reader says for them
  // and what shows under a resting mouse.
  bigger: "Bigger",
  smaller: "Smaller",
  moveCorner: "Move to another corner",
  hideMine: "Hide my picture. {name} still sees you.",
  showMine: "Show my picture",
  /** In the phone apps: one's own picture as a button, and the touch beside its small buttons. */
  pictureChoices: "Choices for my picture",
  closeChoices: "Close the choices for my picture",
  youShare: "You are sharing your screen.",

  // The row of buttons carries pictures without words (plans/115-call-buttons-out-of-sight.md): their names. On the
  // website's check screen the first two stand written on their buttons.
  microphone: "Microphone",
  camera: "Camera",
  chooseMicrophone: "Choose a microphone",
  chooseCamera: "Choose a camera",
  shareScreen: "Share screen",
  chat: "Chat",
  leave: "Leave",
  // The one red button (plans/116-one-red-button.md): its two choices. The second keeps the name the agreements and
  // the booking words use ("End call now").
  stepOut: "Step out. You can come back.",
  endForBoth: "End call now, for both.",
  /** In the phone apps, for a screen reader: the touch anywhere else, which sends the two choices away. */
  stay: "Stay in the call",
  // A call now is hung up like a phone call (plans/151, part 4): the red button ends it for both in one press, and
  // the same button stands on the check screen for someone who has not entered. There a box asks first (the founder,
  // 20 December 2026); its "yes" is the button's own name.
  endCall: "End call",
  endSureTitle: "End this call for both of you?",
  endSureNo: "Keep call",

  // The other person, in the large space.
  notJoined: "{name} has not joined yet.",
  left: "{name} has left the call. They can come back until the call ends.",
  /**
   * The same, in a call now, with the seconds running down: the other person being out of it for 30 seconds ends
   * the call (plans/151, part 4). At zero only that they left (`leftGone`): the server ends the call, and the screen
   * never promises what it cannot do itself.
   */
  leftEnds: "{name} is disconnected from the call. The room ends in {seconds, plural, one {# second} other {# seconds}} unless they come back.",
  leftGone: "{name} is disconnected from the call.",
  /** For a phone app that cannot count the seconds down (one built before part 4): the same rule, without the clock. */
  leftEndsSoon: "{name} is disconnected from the call. The room ends {seconds, plural, one {# second} other {# seconds}} after that, unless they come back.",
  otherCameraOff: "{name} has their camera off.",
  sharing: "{name} is showing their screen.",
  reconnecting: "The connection was lost. Trying to connect again…",
  /** In place of the other person's name, where a host's name is not known. (For a customer: "The customer", the area "call".) */
  theHost: "The host",

  // What only the phone apps say: their call screen is built for a phone from the video kit's parts, where the
  // website uses the kit's ready-made ones.
  joinAgain: "Join again",
  youLeft: "You have left the call. You can join again while the room is open.",
  youLeftEnds: "You have left the call. It ends {seconds, plural, one {# second} other {# seconds}} after you left unless you join again.",
  // (The phone app's connection check sends the camera's picture too, and only when the person starts one: plans/45-phone-apps/09c-the-connection-check.md.)
  cameraWhy: "{app} uses the camera only during the call, so that {name} can see you, and for a connection check that you start yourself.",
  microphoneWhy: "{app} uses the microphone only during the call, so that {name} can hear you.",
  // (Said during a call when switching one of the two on fails; and before a call by a copy of the app from before plans/153, part 3.)
  cameraRefused: "To be seen, enable your camera in the phone's settings.",
  microphoneRefused: "To be heard, enable your microphone in the phone's settings.",
  openSettings: "Open the phone's settings",
  /** Android: the button under the two sentences on why. The phone then asks, once. */
  allow: "Allow the camera and the microphone",
  cameraOn: "Camera on",
  cameraOff: "Camera off",
  microphoneOn: "Microphone on",
  microphoneOff: "Microphone off",
  turnCamera: "Turn camera",
  loudspeaker: "Speaker",
  earpiece: "Earpiece",
  backToCall: "Back to the call's page",
  /** Said for a moment when the call's end has moved later. The clock beside it shows the new time. */
  timeAdded: "Time was added to this call.",
  /** Android: the notice in the phone's top bar for as long as the person is in the call. Touching it leads back to the app. */
  noticeTitle: "In a call on {app}",
  noticeText: "Touch to go back to the call.",
  noticeWhy: "While you are in a call, {app} shows a notice at the top of the phone, so that you can find your way back to the call.",
  /** The apps' chat. (`chat`, above, is its name.) */
  chatNew: "Chat, new message",
  chatEmpty: "No messages yet. What is written here is not kept after the call.",
  chatWrite: "Write a message",
  chatSend: "Send",
  chatYou: "Me",
  chatNotSent: "Your message could not be sent. Please try again.",

  // A call now that is paid for after the call (plans/85-call-now-pay-after.md) has no fixed length. Under its clock
  // stands, while nothing ends it, that it goes on and what is paid: by the minute for the customer, per hour for the
  // host (plans/194, part 5). `perMinute`, `perHour`: "$1.67" and "$100.00".
  goesOnCustomer: "No fixed length: the call goes on until one of you ends it. You pay {perMinute} a minute for the time you are both in it.",
  goesOnHost: "No fixed length: the call goes on until one of you ends it. The customer pays {perHour} per hour for the time you are both in it.",
  // As soon as an end is known, and until the countdown takes over (decision 14): when the call ends, and why.
  // `at`: the end, `next`: the start of the booked call it runs into, both as times of day.
  endsBankNoCustomer: "This call ends at {at}: your card payment did not go through. You can pay after the call.",
  endsBankNoHost: "This call ends at {at}: the customer's payment did not go through.",
  endsYouNext: "This call ends at {at} because you have another call.",
  endsYouNextAt: "This call ends at {at} because you have another call at {next}.",
  endsOtherNext: "This call ends at {at} because {name} has another call.",
  endsOtherNextAt: "This call ends at {at} because {name} has another call at {next}.",
  endsLongest: "This call ends at {at}: {hours, plural, one {# hour} other {# hours}} is the longest a call can run.",
  // Beside the countdown of the last 2 minutes, which never runs without its reason (decision 7).
  whyBankNoCustomer: "Your card payment did not go through. You can pay after the call.",
  whyBankNoHost: "The customer's payment did not go through.",
  whyYouNext: "You have another call.",
  whyYouNextAt: "You have another call at {next}.",
  whyOtherNext: "{name} has another call.",
  whyOtherNextAt: "{name} has another call at {next}.",
  whyLongest: "{hours, plural, one {# hour} other {# hours}} is the longest a call can run.",
  whyAlone: "A call gets more time only while you are both in it.",
  whyWaitingCustomer: "Your bank has not answered yet.",
  whyWaitingHost: "The customer's bank has not answered yet.",
  whyNoMore: "No more time can be added to this call.",
} as const;

export type RoomWords = typeof ROOM_WORDS;

/** Which clock line a call shows: until its start, the time left, the countdown of the last minutes, or (a call that is paid for afterwards) how long it has run. */
export type ClockKind = "startsIn" | "timeLeft" | "endsIn" | "running";

/** "Time left 12:34": one whole sentence, so that a language can put the clock where it belongs. `clock`: the running clock, "12:34". */
export function clockLineSaid(words: Pick<RoomWords, ClockKind>, kind: ClockKind, clock: string, language: string): string {
  return say(words[kind], { clock }, language);
}

/**
 * In a call now, while the other person is out of it: the seconds until the call is over run down (plans/151,
 * part 4). At zero only that they left: the server ends the call, and the screen never promises what it cannot do
 * itself. `seconds`: whole seconds.
 */
export function leftEndsSaid(words: Pick<RoomWords, "leftEnds" | "leftGone">, name: string, seconds: number, language: string): string {
  return seconds > 0 ? say(words.leftEnds, { name, seconds }, language) : say(words.leftGone, { name }, language);
}
