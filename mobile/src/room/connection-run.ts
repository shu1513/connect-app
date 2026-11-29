/**
 * The connection check on a phone (plans/45-phone-apps/09c-the-connection-check.md): the twin of
 * the website's test (src/lib/connection/run-test.ts), step for step. About 12 seconds:
 *   1. it asks our server for a private test room (never a call's room),
 *   2. connects to the video service the same way a real call does,
 *   3. sends a picture for about 8 seconds and reads, once a second, the report the video
 *      service sends back about what arrived: the round trip and the share lost,
 *   4. disconnects and cleans up after itself.
 * The readings become an answer by the website's own rule. Nothing about the answer is sent to
 * the server.
 *
 * One thing differs from the website (decision 1). A browser can make a moving picture up; the
 * phone's video kit has two sources for a picture and no more, the camera and the phone's
 * screen (node_modules/@livekit/react-native-webrtc: GetUserMediaImpl.java makes a video track
 * from a camera or a screen capture only, and src/MediaDevices.ts offers getUserMedia and
 * getDisplayMedia only). So the picture that is sent is the camera's, handed in by whoever
 * holds the camera, and the screen says so. This file never opens the camera and never stops
 * the picture: it borrows it, and the test room lets go of it without stopping it.
 *
 * The reports can be read: the kit's sender hands over the same entries a browser does
 * (src/RTCRtpSender.ts, getStats). Where it hands over too little, the rule answers "not
 * measured", never "good".
 *
 * `stop` is safe to call at any moment and more than once. After every step that takes time the
 * check first looks whether it was stopped, so nothing can start up again late.
 */
import "@/room/kit";
import { ConnectionError, ConnectionErrorReason, Room, RoomEvent, Track, type LocalTrack, type LocalVideoTrack } from "livekit-client";
import { AppState } from "react-native";
import type { AppConnectionPass } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { PLAIN_HTTP_ALLOWED } from "@/lib/config";
import { answerFor, figuresFrom, readingFrom, type Answer, type Reading } from "@/lib/connection-rules";
import { isAtFront } from "@/lib/during-rules";
import { isCheckPass } from "@/lib/room-rules";

// The website's test keeps the same numbers (src/lib/connection/run-test.ts).
/** How long the picture is sent. */
const SEND_MS = 8_000;
/** The whole check is given up after this long, whatever it is waiting for. */
const LIMIT_MS = 25_000;
/** One stream with a capped weight and rate, lighter than a real call's picture. */
const PER_SECOND = 15;
const MAX_BITS_PER_SECOND = 1_200_000;

export type RunningCheck = {
  stop: () => void;
  /** The answer, or null when the check was stopped before it had one. */
  result: Promise<Answer | null>;
};

/** One reading: the newest report from the far side about the picture this phone is sending. */
async function readOnce(track: LocalTrack | undefined): Promise<Reading> {
  const stats = await track?.getRTCStatsReport();
  return stats ? readingFrom(stats) : { report: null };
}

/**
 * Whether a failed attempt to connect means this phone could not get through to the video service. Only then
 * is the person told so. A refusal or a failure on the video service's own side is not a problem with
 * anyone's internet, and gives "not measured". (The website's test draws the same line.)
 */
function couldNotReach(error: unknown): boolean {
  return (
    error instanceof ConnectionError &&
    (error.reason === ConnectionErrorReason.ServerUnreachable || error.reason === ConnectionErrorReason.Timeout || error.reason === ConnectionErrorReason.WebSocket)
  );
}

/** Runs one check with the camera's picture that is handed in. The picture stays the caller's: it is not stopped here. */
export function runConnectionCheck(picture: LocalVideoTrack): RunningCheck {
  let over = false;
  let connected = false;
  /** The connection was lost, or had to be made again, after it had been made. */
  let interrupted = false;
  let asked = false;
  let room: Room | null = null;
  const readings: Reading[] = [];
  const timers: ReturnType<typeof setTimeout>[] = [];
  let settle!: (answer: Answer | null) => void;
  const result = new Promise<Answer | null>((resolve) => (settle = resolve));

  /** What the readings so far say, by the one shared rule. */
  const measured = () => answerFor(figuresFrom(true, readings, interrupted));

  // With the app not at the front, or the phone locked, the phone slows the app down and the camera's picture
  // stops: what would be measured then is not the connection. And nobody's camera is sent anywhere without the
  // app on their screen. So the check ends without an answer.
  const moved = AppState.addEventListener("change", (state) => {
    if (!isAtFront(state)) end("not_measured");
  });

  /** The one way a check ends: with an answer, or with null when it was stopped. */
  function end(answer: Answer | null) {
    if (over) return;
    over = true;
    for (const timer of timers) clearTimeout(timer); // clears the repeating ones too
    moved.remove();
    // Out of the test room, which takes the picture out of it. `false`: the camera's picture itself is not stopped.
    void room?.disconnect(false).catch(() => undefined);
    settle(answer);
  }

  // Past the limit: say what is known. Connected with readings gives the rule's answer; a video service
  // that was asked and never answered is "no connection"; anything earlier is simply not measured.
  timers.push(setTimeout(() => end(connected ? measured() : asked ? "no_connection" : "not_measured"), LIMIT_MS));

  void (async () => {
    try {
      if (!isAtFront(AppState.currentState ?? "active")) return end("not_measured");

      // 1. A private test room, from our server. Refused (the limit, switched off, paused), or not reached: not measured.
      const answer = await ask<AppConnectionPass>("/api/app/connection-test", { body: {} });
      if (over) return;
      // As with a call's entry pass: the picture goes to a video service on a locked address, and to nothing else.
      if (!answer.ok || !isCheckPass(answer.data, { plain: PLAIN_HTTP_ALLOWED })) return end("not_measured");
      const pass = answer.data;

      // 2. Connect the way a real call does. The room is told never to stop a picture it lets go of: also when the
      // video service ends the connection itself, the camera's picture stays with whoever holds the camera.
      room = new Room({ adaptiveStream: false, dynacast: false, stopLocalTrackOnUnpublish: false });
      asked = true;
      try {
        await room.connect(pass.serverUrl, pass.token, { autoSubscribe: false });
      } catch (error) {
        return end(couldNotReach(error) ? "no_connection" : "not_measured");
      }
      if (over) return void room.disconnect(false).catch(() => undefined);
      connected = true;
      // From here on, losing the connection or having to make it again is itself a finding: reports that came
      // back before it must not be read as "no problems". (Our own disconnecting, in `end`, comes after `over`.)
      const disturbed = () => {
        if (!over) interrupted = true;
      };
      room.on(RoomEvent.Reconnecting, disturbed);
      room.on(RoomEvent.SignalReconnecting, disturbed);
      room.on(RoomEvent.Disconnected, () => {
        if (over) return;
        interrupted = true;
        end(measured());
      });

      // 3. The camera's picture, as one stream with a capped weight. Nobody receives it: the test room takes one
      // participant, and its pass cannot receive.
      const publication = await room.localParticipant.publishTrack(picture, {
        source: Track.Source.Camera,
        simulcast: false,
        videoEncoding: { maxBitrate: MAX_BITS_PER_SECOND, maxFramerate: PER_SECOND },
      });
      if (over) return;

      // 4. A reading every second while the picture is sent. The sending ends by a clock of its own: a reading that
      // never comes back must not keep the camera's picture going out for longer than the screen says.
      timers.push(setTimeout(() => end(measured()), SEND_MS));
      timers.push(
        setInterval(() => {
          void readOnce(publication.track)
            .catch((): Reading => ({ report: null }))
            .then((reading) => {
              if (!over) readings.push(reading);
            });
        }, 1000),
      );
    } catch {
      // Anything unexpected on our side is never reported as a problem with someone's internet.
      end(connected ? measured() : "not_measured");
    }
  })();

  return { stop: () => end(null), result };
}
