/**
 * The sentences of the call room: the check before entering, the clock, the end, a connection
 * that was taken over or lost, and "End call now" (its own sentences are in end-words.ts). One set for the website's call screen
 * (src/app/calls/[id]/call-room.tsx) and for the phone app, which is sent them
 * (plans/45-phone-apps/09-the-call.md). Plain words, nothing of the server in them.
 */
import { PAY_AFTER } from "@/lib/booking/now-rules";
import { END_WORDS } from "./end-words";
import { APP_NAME } from "@/lib/home/app-name";

export const ROOM_WORDS = {
  check: "Check your camera and microphone, then join.",
  join: "Join call",
  /**
   * In place of a paragraph, where the microphone is refused (the founder, 20 December 2026): one short sentence, and
   * "Join call" greyed out until it is enabled. Nobody is asked to enable the camera to join: it can stay off.
   */
  microphoneNeeded: "To join the call, you must enable your microphone.",
  /** On the website, where the browser refuses the camera or the microphone and does not say which (or it was the camera). */
  devicesRefused: "To be seen and heard, enable your camera and microphone in your browser.",
  joining: "Joining…",
  startsIn: "Starts in",
  timeLeft: "Time left",
  endsIn: "This call ends in",
  ended: "This call has ended.",
  results: "See the results",
  oneMoment: "One moment…",
  disconnected: "You were disconnected. You can join again while the room is open.",
  /** The same, in a call now: being out of it for 30 seconds ends it (plans/151, part 4). */
  disconnectedHangsUp: (seconds: number) => `You were disconnected. The call ends ${seconds} seconds after that unless you join again.`,
  notReached: "Could not reach the server. Check your internet connection and try again.",
  couldNotJoin: "Could not join the call.",
  takenOver: "This call is now open in another tab or device.",
  takenOverSmall: "Only one connection per person is allowed, so this one was disconnected.",
  useThisTab: "Use this tab instead",
  endNow: END_WORDS.button,
  endNowYes: END_WORDS.yes,
  endNowNo: END_WORDS.no,
  ending: "Ending the call…",
  endFailed: "You have left, but the call could not be ended for the other person yet.",
  tryAgain: "Try again",
  // The call's stage (plans/113-call-screen-other-person-large.md): the other person large, one's own picture small, with three small buttons on it. The buttons carry pictures, not words:
  // these sentences are what a screen reader says for them and what shows under a resting mouse.
  bigger: "Bigger",
  smaller: "Smaller",
  moveCorner: "Move to another corner",
  hideMine: "Hide my picture",
  stillSeesYou: (other: string) => `${other} still sees you.`,
  showMine: "Show my picture",
  youShare: "You are sharing your screen.",
  // During the call the clock is out of sight until the countdown (plans/114-clock-out-of-sight.md): the name of the
  // small button that shows it for a moment. It fits "Time left", "Starts in" and "This call has run for".
  showClock: "Show the time",
  // The row of buttons under the pictures carries pictures without words (plans/115-call-buttons-out-of-sight.md):
  // their names, for a screen reader and for a resting mouse.
  barMicrophone: "Microphone",
  barCamera: "Camera",
  barChooseMicrophone: "Choose a microphone",
  barChooseCamera: "Choose a camera",
  barShare: "Share screen",
  barChat: "Chat",
  barLeave: "Leave",
  // The one red button (plans/116-one-red-button.md): its two choices. The second keeps the name the agreements and
  // the booking words use ("End call now").
  stepOut: "Step out. You can come back.",
  endForBoth: "End call now, for both.",
  // A call now is hung up like a phone call (plans/151, part 4): the red button ends it for both in one press, and
  // the same button stands on the check screen for someone who has not entered.
  endCall: "End call",
  // On the check screen it stands beside "Join call": a box asks first (the founder, 20 December 2026). Inside the
  // call the red button stays one press.
  endSure: { title: "End this call for both of you?", yes: "End call", no: "Keep call" },
} as const;

/** Why a call that is paid for afterwards ends where it ends (`PayAfterWhy` in src/lib/booking/pay-after.ts; written out here because this file has nothing of the server in it). */
export type EndsWhy = "bank_no" | "host_next" | "customer_next" | "longest" | "alone" | "no_more" | "waiting";

/** The last minutes of such a call that the big countdown runs for (decisions 7 and 14: 2 minutes, where a booked call has one). */
export const PAY_AFTER_COUNTDOWN_SECONDS = 120;

/**
 * The call screen of a call now that is paid for after the call (plans/85-call-now-pay-after.md): it has no time
 * left to show, because none is fixed. It says how long the call has run and, whenever an end is known, when the
 * call ends and why. The countdown of the last 2 minutes never runs without its reason (decision 7).
 *
 * `other`: the other person, as the one reading knows them. `at`, `nextAt`: times of day as the screen writes them
 * ("1:58 PM"), in the reader's own time zone.
 */
export const PAY_AFTER_ROOM_WORDS = {
  /** The clock while the call goes on: "This call has run for 12:34". */
  running: "This call has run for",
  /** Under the clock while nothing ends the call. `per15`, `perMinute`: written out, "$20.00" and "$1.33". */
  goesOn: (role: "host" | "customer", per15: string, perMinute: string) =>
    role === "customer"
      ? `No fixed length: the call goes on until one of you ends it. You pay ${per15} per 15 minutes (${perMinute} a minute) for the time you are both in it.`
      : `No fixed length: the call goes on until one of you ends it. The customer pays ${per15} per 15 minutes for the time you are both in it.`,
  /** Under the clock as soon as an end is known, and until the countdown takes over (decision 14). Null for a reason that only the last minutes have. */
  endsAt: (input: { why: EndsWhy; role: "host" | "customer"; other: string; at: string; nextAt: string | null }): string | null => {
    const because = endsBecause(input);
    return because === null || input.why === "alone" || input.why === "no_more" || input.why === "waiting" ? null : `This call ends at ${input.at}${because}`;
  },
  /** Beside the countdown, for all of its 2 minutes: "This call ends in 1:47" stands above it. */
  countdownReason: (input: { why: EndsWhy; role: "host" | "customer"; other: string; nextAt: string | null }): string => {
    switch (input.why) {
      case "bank_no":
        return input.role === "customer" ? "Your card payment did not go through. You can pay after the call." : "The customer's payment did not go through.";
      case "host_next":
        return input.role === "host" ? `You have another call${input.nextAt ? ` at ${input.nextAt}` : ""}.` : `${input.other} has another call${input.nextAt ? ` at ${input.nextAt}` : ""}.`;
      case "customer_next":
        return input.role === "customer" ? `You have another call${input.nextAt ? ` at ${input.nextAt}` : ""}.` : `${input.other} has another call${input.nextAt ? ` at ${input.nextAt}` : ""}.`;
      case "longest":
        return `${PAY_AFTER.longestMinutes / 60} hours is the longest a call can run.`;
      case "alone":
        return "A call gets more time only while you are both in it.";
      case "waiting":
        return input.role === "customer" ? "Your bank has not answered yet." : "The customer's bank has not answered yet.";
      default:
        return "No more time can be added to this call.";
    }
  },
} as const;

/** ": your card payment did not go through. …" or " because Anna has another call at 2:00 PM.": what follows "This call ends at 1:58 PM". */
function endsBecause(input: { why: EndsWhy; role: "host" | "customer"; other: string; nextAt: string | null }): string | null {
  const at = input.nextAt ? ` at ${input.nextAt}` : "";
  switch (input.why) {
    case "bank_no":
      return input.role === "customer" ? ": your card payment did not go through. You can pay after the call." : ": the customer's payment did not go through.";
    case "host_next":
      return input.role === "host" ? ` because you have another call${at}.` : ` because ${input.other} has another call${at}.`;
    case "customer_next":
      return input.role === "customer" ? ` because you have another call${at}.` : ` because ${input.other} has another call${at}.`;
    case "longest":
      return `: ${PAY_AFTER.longestMinutes / 60} hours is the longest a call can run.`;
    default:
      return null;
  }
}

/**
 * What only the phone app says: its call screen is built for a phone from the video kit's parts,
 * where the website uses the kit's ready-made screen.
 */
export const APP_ROOM_WORDS = {
  /** On the call's page, once the room is open. */
  goToCall: "Go to the call",
  takenOver: "This call is now open on another device.",
  useThisPhone: "Use this phone instead",
  notJoined: (other: string) => `${other} has not joined yet.`,
  left: (other: string) => `${other} has left the call. They can come back until the call ends.`,
  /**
   * The same, in a call now, with the seconds running down: the other person being out of it for 30 seconds ends
   * the call (plans/151, part 4). At zero only that they left: the server ends the call, and the screen never
   * promises what it cannot do itself.
   */
  leftEnds: (other: string, seconds: number) =>
    seconds > 0 ? `${other} is disconnected from the call. The room ends in ${seconds} ${seconds === 1 ? "second" : "seconds"} unless they come back.` : `${other} is disconnected from the call.`,
  /** For a phone app that cannot count the seconds down (one built before part 4): the same rule, without the clock. */
  leftEndsSoon: (other: string, seconds: number) => `${other} is disconnected from the call. The room ends ${seconds} seconds after that, unless they come back.`,
  youLeftEnds: (seconds: number) => `You have left the call. It ends ${seconds} seconds after you left unless you join again.`,
  otherCameraOff: (other: string) => `${other} has their camera off.`,
  sharing: (other: string) => `${other} is showing their screen.`,
  reconnecting: "The connection was lost. Trying to connect again…",
  joinAgain: "Join again",
  // (The phone app's connection check sends the camera's picture too, and only when the person starts one: plans/45-phone-apps/09c-the-connection-check.md.)
  cameraWhy: (other: string) => `${APP_NAME} uses the camera only during the call, so that ${other} can see you, and for a connection check that you start yourself.`,
  microphoneWhy: (other: string) => `${APP_NAME} uses the microphone only during the call, so that ${other} can hear you.`,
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
  // Under a small round button: short.
  turnCamera: "Turn camera",
  loudspeaker: "Speaker",
  earpiece: "Earpiece",
  leave: "Leave",
  left_: "You have left the call. You can join again while the room is open.",
  backToCall: "Back to the call's page",
  // Part 09b (plans/45-phone-apps/09b-during-the-call.md).
  /** Said for a moment when the call's end has moved later. The clock beside it shows the new time. */
  timeAdded: "Time was added to this call.",
  /** Android: the notice in the phone's top bar for as long as the person is in the call. Touching it leads back to the app. */
  noticeTitle: `In a call on ${APP_NAME}`,
  noticeText: "Touch to go back to the call.",
  noticeWhy: `While you are in a call, ${APP_NAME} shows a notice at the top of the phone, so that you can find your way back to the call.`,
  chat: "Chat",
  chatNew: "Chat, new message",
  chatEmpty: "No messages yet. What is written here is not kept after the call.",
  chatWrite: "Write a message",
  chatSend: "Send",
  chatClose: "Close",
  chatYou: "You",
  chatNotSent: "Your message could not be sent. Please try again.",
} as const;
