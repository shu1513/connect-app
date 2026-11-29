// The video kit's parts must be in place before the camera is asked for here.
import "@/room/kit";
import * as Network from "expo-network";
import { createLocalVideoTrack, type LocalVideoTrack } from "livekit-client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, StyleSheet, Text, View } from "react-native";
import { APP_CHECK_WORDS, checkWords, onWifi, startsByItself, WORDS, type Answer } from "@/lib/connection-rules";
import { isAtFront } from "@/lib/during-rules";
import { runConnectionCheck, type RunningCheck } from "@/room/connection-run";
import { Notice, TextLink, Words } from "@/ui/pieces";
import { useColors } from "@/ui/theme";

/** The sentences around the check: the app's own, from the one place the website's come from too. */
const SAID = checkWords("app");

/**
 * Two small notes, kept only while the app is open and never on the server (the website keeps the same two in the
 * browser tab): when a check last finished, and on which calls the person has pressed "Join". With them a check
 * does not start by itself again and again. The answer itself is not kept, even here.
 */
let lastFinishedAt: number | null = null;
const joinedCalls = new Set<string>();

/**
 * "Test your connection" (plans/45-phone-apps/09c-the-connection-check.md): a short check of this
 * phone's connection to the video service, with a plain answer and a tip. It only ever warns: it
 * takes no button away and never stops anyone from joining, and nobody else sees the answer.
 *
 * The check sends the camera's picture (a phone cannot send a made-up one, see connection-run.ts),
 * and says so. On a call's screen it shares the one picture the camera check already holds, so the
 * two never ask the phone for the camera at the same time; there it starts by itself, once, on
 * Wi-Fi, and stops the moment "Join" is pressed. On its own screen it takes the camera itself when
 * the person starts it, and lets it go when the check is over.
 *
 * On a connection that is not Wi-Fi it says what the check uses before it starts, and starts only
 * when pressed (decision 5).
 */
export function ConnectionCheck({
  shared,
  callId,
  joined = false,
}: {
  /**
   * On a call's screen: the camera check's own picture (null while there is none: the camera is switched off, not
   * allowed, or not there yet). Left out on the check's own screen, where the check takes the camera itself.
   */
  shared?: LocalVideoTrack | null;
  callId?: string;
  /** The person has pressed "Join": the check is over, and nothing of it is shown. */
  joined?: boolean;
}) {
  const colors = useColors();
  const [state, setState] = useState<"idle" | "testing" | "no_camera" | Answer>("idle");
  /** The phone's own word for its connection ("WIFI", "CELLULAR", …); null until it has said. */
  const [network, setNetwork] = useState<string | null>(null);
  const running = useRef<RunningCheck | null>(null);
  /** Every start and every stop takes a number: what an earlier start still brings (a camera, an answer) is not used. */
  const turn = useRef(0);
  /** Whether the one start by itself has had its moment on this screen. */
  const hadItsMoment = useRef(false);
  const sharing = shared !== undefined;

  const stop = useCallback(() => {
    turn.current++;
    running.current?.stop();
    running.current = null;
  }, []);

  const start = useCallback(async () => {
    stop();
    const mine = turn.current;
    setState("testing");
    let picture = shared ?? null;
    let own: LocalVideoTrack | null = null;
    if (!sharing) {
      // The check's own screen: the camera, for as long as the check runs. (The phone asks the person first, where it has not yet.)
      own = await createLocalVideoTrack({ facingMode: "user" }).catch(() => null);
      if (mine !== turn.current) return void own?.stop();
      picture = own;
    }
    if (!picture) return setState("no_camera");
    const check = runConnectionCheck(picture);
    running.current = check;
    void check.result.then((answer) => {
      // A camera this check took itself is let go, however the check ended.
      own?.stop();
      if (mine !== turn.current) return; // stopped or replaced meanwhile
      running.current = null;
      if (answer === null) return;
      lastFinishedAt = Date.now();
      setState(answer);
    });
  }, [shared, sharing, stop]);

  // Whether the phone is on Wi-Fi, now and whenever that changes. A phone that cannot say is taken not to be.
  useEffect(() => {
    let here = true;
    const take = (said: { type?: string }) => {
      if (here) setNetwork(said.type ?? "UNKNOWN");
    };
    Network.getNetworkStateAsync().then(take, () => take({}));
    const listener = Network.addNetworkStateListener(take);
    return () => {
      here = false;
      listener.remove();
    };
  }, []);

  // A check ends with the picture it was sending: when the camera check lets that picture go (the camera was
  // switched off, or the screen is left), and when this box leaves the screen. One that was only just beginning
  // (the phone was still being asked for the camera) never starts.
  useEffect(
    () => () => {
      stop();
      setState((was) => (was === "testing" ? "idle" : was));
    },
    [shared, stop],
  );

  // The one start that happens by itself, on a call's screen: once the phone has said what it is connected by and
  // the camera's picture is there. A check the person started themselves is left to finish.
  useEffect(() => {
    if (!sharing || !shared || network === null || joined || hadItsMoment.current) return undefined;
    // (As soon as this has been drawn.)
    const first = setTimeout(() => {
      hadItsMoment.current = true;
      if (running.current) return;
      const fine = startsByItself({ wifi: onWifi(network), atFront: isAtFront(AppState.currentState ?? "active"), picture: true, lastFinishedAt, joined: callId ? joinedCalls.has(callId) : false, now: Date.now() });
      if (fine) void start();
    }, 0);
    return () => clearTimeout(first);
  }, [sharing, shared, network, joined, callId, start]);

  // Joining never waits for the check: the moment "Join" is pressed, the check is over.
  useEffect(() => {
    if (!joined) return;
    if (callId) joinedCalls.add(callId);
    stop();
  }, [joined, callId, stop]);

  // In the call, and after dropping out of it, nothing about the check is shown by the camera check that was joined from.
  if (joined) return null;

  const answer = state === "idle" || state === "testing" || state === "no_camera" ? null : state;
  return (
    <View accessibilityLiveRegion="polite" style={[styles.box, { borderColor: colors.line }]}>
      {state === "testing" ? <Words soft>{SAID.testing}</Words> : null}
      {state === "no_camera" ? <Words>{APP_CHECK_WORDS.noCamera}</Words> : null}
      {answer === "weak" || answer === "no_connection" ? (
        <Notice>{WORDS[answer].title}</Notice>
      ) : answer ? (
        <Words>
          <Text style={styles.bold}>{WORDS[answer].title}</Text>
        </Words>
      ) : null}
      {answer ? <Words soft>{WORDS[answer].tip}</Words> : null}
      {state !== "testing" ? (
        <>
          {state === "idle" ? <Words soft>{SAID.startSmall}</Words> : null}
          {/* Said before a check starts on a connection that is not Wi-Fi. */}
          {network !== null && !onWifi(network) ? <Words soft>{APP_CHECK_WORDS.mobileData}</Words> : null}
          <TextLink label={state === "idle" ? SAID.start : SAID.again} onPress={() => void start()} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 8 },
  bold: { fontWeight: "700" },
});
