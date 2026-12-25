// The video kit's parts must be in place before the camera is asked for here.
import "@/room/kit";
import * as Network from "expo-network";
import { createLocalVideoTrack, type LocalVideoTrack } from "livekit-client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, StyleSheet, Text, View } from "react-native";
import { appCheckSaid, onWifi, type Answer } from "@/lib/connection-rules";
import { isAtFront } from "@/lib/during-rules";
import { useLanguage, useWords } from "@/lib/language";
import { runConnectionCheck, type RunningCheck } from "@/room/connection-run";
import { Notice, TextLink, Words } from "@/ui/pieces";
import { useColors } from "@/ui/theme";

/**
 * "Test my connection" (plans/45-phone-apps/09c-the-connection-check.md): a short check of this
 * phone's connection to the video service, with a plain answer and a tip. It only ever warns: it
 * takes no button away and never stops anyone from joining, and nobody else sees the answer.
 *
 * The check sends the camera's picture (a phone cannot send a made-up one, see connection-run.ts).
 * So it never starts by itself, as the website's does with its made-up picture: the box first says
 * what will be sent, and the person starts it. On a call's screen it shares the one picture the
 * camera check already holds, so the two never ask the phone for the camera at the same time, and
 * it stops the moment "Join" is pressed. On its own screen it takes the camera itself when the
 * person starts it, and lets it go when the check is over.
 *
 * On a connection that is not Wi-Fi it also says what the check uses, before it starts (decision 5).
 *
 * Its sentences are the app's own, from the one place the website's come from too, in the language in effect
 * (the areas "connection" and "connection-terms", plans/171, part 4, piece 4j). Its name, "Test my connection",
 * is the Hosting screen's word.
 */
export function ConnectionCheck({
  shared,
  joined = false,
}: {
  /**
   * On a call's screen: the camera check's own picture (null while there is none: the camera is switched off, not
   * allowed, or not there yet). Left out on the check's own screen, where the check takes the camera itself.
   */
  shared?: LocalVideoTrack | null;
  /** The person has pressed "Join": the check is over, and nothing of it is shown. */
  joined?: boolean;
}) {
  const colors = useColors();
  const language = useLanguage();
  const words = useWords("connection");
  const terms = useWords("connection-terms");
  const name = useWords("hosting").testConnection;
  // What the app says about the camera's picture, with the app's name filled in.
  const said = appCheckSaid(words, terms, language);
  const [state, setState] = useState<"idle" | "testing" | "no_camera" | Answer>("idle");
  /** The phone's own word for its connection ("WIFI", "CELLULAR", …); null until it has said. */
  const [network, setNetwork] = useState<string | null>(null);
  const running = useRef<RunningCheck | null>(null);
  /** Every start and every stop takes a number: what an earlier start still brings (a camera, an answer) is not used. */
  const turn = useRef(0);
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
      if (answer !== null) setState(answer);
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

  // Joining never waits for the check: the moment "Join" is pressed, the check is over.
  useEffect(() => {
    if (joined) stop();
  }, [joined, stop]);

  // The app leaves the front while the phone is still opening the camera for a check: that press is over, and
  // nothing is sent when the person comes back. (A check that is already running ends itself: connection-run.ts.)
  useEffect(() => {
    const moved = AppState.addEventListener("change", (now) => {
      if (isAtFront(now) || running.current) return;
      stop();
      setState((was) => (was === "testing" ? "idle" : was));
    });
    return () => moved.remove();
  }, [stop]);

  // In the call, and after dropping out of it, nothing about the check is shown by the camera check that was joined from.
  if (joined) return null;

  const answer = state === "idle" || state === "testing" || state === "no_camera" ? null : state;
  return (
    <View accessibilityLiveRegion="polite" style={[styles.box, { borderColor: colors.line }]}>
      {state === "testing" ? <Words soft>{said.testing}</Words> : null}
      {state === "no_camera" ? <Words>{said.noCamera}</Words> : null}
      {answer === "weak" || answer === "no_connection" ? (
        <Notice>{words.answers[answer].title}</Notice>
      ) : answer ? (
        <Words>
          <Text style={styles.bold}>{words.answers[answer].title}</Text>
        </Words>
      ) : null}
      {answer ? <Words soft>{words.answers[answer].tip}</Words> : null}
      {state !== "testing" ? (
        <>
          {state === "idle" ? <Words soft>{said.before}</Words> : null}
          {/* Said before a check starts on a connection that is not Wi-Fi. */}
          {network !== null && !onWifi(network) ? <Words soft>{words.mobileData}</Words> : null}
          {/* The way to start is there once the phone has said what it is connected by (an instant), so the sentence about mobile data is always read first. */}
          {network !== null ? <TextLink label={state === "idle" ? name : words.again} onPress={() => void start()} /> : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 8 },
  bold: { fontWeight: "700" },
});
