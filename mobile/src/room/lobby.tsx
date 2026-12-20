import { VideoView } from "@livekit/react-native";
import { permissions } from "@livekit/react-native-webrtc";
import { createLocalAudioTrack, createLocalVideoTrack, type LocalVideoTrack } from "livekit-client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AppState, Linking, PermissionsAndroid, Platform, StyleSheet, View } from "react-native";
import type { AppRoom } from "../../../src/lib/app-door/types";
import { asksForNotices } from "@/lib/during-rules";
import { noteNoticesAsked, noticesAskedBefore } from "@/lib/phone-notices";
import { ConnectionCheck } from "@/room/connection-check";
import { Button, Loading, Notice, Tick, Words } from "@/ui/pieces";
import { useColors } from "@/ui/theme";

/** What the phone lets the app use. `asked`: the person has been asked (or never needs to be), so they are not asked again by the app. */
type May = { camera: boolean; microphone: boolean; asked: boolean };

/**
 * Android: whether the app has asked the phone for the camera and the microphone since it was opened. It asks
 * once. After a "no" it says how to allow it in the phone's settings, here and every later time this check is
 * shown, and does not ask again.
 */
let askedSinceOpened = false;

/**
 * Android: the same for notices. While the person is in a call the phone shows a notice at its top
 * (plans/45-phone-apps/09b-during-the-call.md, decision 2), and a newer Android phone only shows an
 * app's notices once the person has allowed them. Asked once, at "Join"; after a "no" the call
 * goes on all the same, without the notice being seen.
 */
let askedForNoticesSinceOpened = false;

/**
 * The check before entering a call (plans/45-phone-apps/09-the-call.md, decision 2): the person
 * sees their own camera, chooses camera and microphone on or off (they may enter with both off),
 * and joins with what they chose.
 *
 * The camera and the microphone are asked for here and nowhere else, each with one plain sentence
 * on why. On Android the app asks once, when the person presses the button; if they said no it
 * says how to allow it in the phone's settings and does not ask again. On an iPhone the phone
 * itself asks, with the same sentences, the first time the camera is used.
 */
/** How long a camera check that is to join by itself waits for the phone's camera before it shows itself. */
const STRAIGHT_IN_WAIT_MS = 8_000;

/** Whether the phone allows the camera and the microphone already. Found out without asking for either. */
async function allowsBothAlready(): Promise<boolean> {
  try {
    const [camera, microphone] = await Promise.all([permissions.query({ name: "camera" }), permissions.query({ name: "microphone" })]);
    return camera === "granted" && microphone === "granted";
  } catch {
    return false;
  }
}

export function Lobby({
  words,
  joining,
  straight,
  onChoice,
  onLeft,
  onJoin,
}: {
  words: AppRoom["words"];
  joining: boolean;
  /**
   * Straight in from the ring (plans/151, part 3): this camera check joins by itself, once, as soon as the phone
   * has given the camera and the microphone, and shows only "Joining…" until then. Whenever that cannot be (the
   * phone was never asked, one of the two is refused, the camera gives no picture, the server says no), it is the
   * camera check of before, with its sentences and "Join".
   */
  straight?: boolean;
  /** Told what is chosen whenever it changes, also while "Joining…" is shown: the person enters with what is chosen at that moment. */
  onChoice: (wanted: { camera: boolean; microphone: boolean }) => void;
  /** This camera check has left the screen. Said in the very step that takes it away, so nothing of it counts afterwards. */
  onLeft: () => void;
  /** The person pressed "Join". With what, the screen already knows: it was told through `onChoice`. */
  /** `byItself`: the camera check joined from the ring, without a press. */
  onJoin: (byItself?: boolean) => void;
}) {
  const colors = useColors();
  const [may, setMay] = useState<May | null>(null);
  const [camera, setCamera] = useState(true);
  const [microphone, setMicrophone] = useState(true);
  const [preview, setPreview] = useState<LocalVideoTrack | null>(null);
  // What is chosen and what the phone allows, as they are at this very moment. The screen is told at the press
  // itself (and when the phone's answer about a permission comes), not only after the next redraw: a pass that
  // arrives in between must find the camera off if it was just switched off.
  const latest = useRef<{ may: May | null; camera: boolean; microphone: boolean }>({ may: null, camera: true, microphone: true });
  // Only the camera check that is on the screen has a say. One that was left (the person went to another screen and
  // came back to a new one) may still get a late answer from the phone about a permission: that answer is dropped,
  // so it can never put back "camera on" over what the person sees and chose on the new one.
  // (Cleared in the same step that takes this camera check off the screen, not a moment later: no answer of the
  // phone's can slip in between.)
  const alive = useRef(true);
  useLayoutEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      onLeft();
    };
  }, [onLeft]);
  const tell = useCallback(() => {
    if (!alive.current) return;
    const now = latest.current;
    onChoice({ camera: now.may?.camera === true && now.camera, microphone: now.may?.microphone === true && now.microphone });
  }, [onChoice]);
  const changeMay = useCallback(
    (next: May | ((was: May | null) => May | null)) => {
      if (!alive.current) return;
      const value = typeof next === "function" ? next(latest.current.may) : next;
      latest.current.may = value;
      setMay(value);
      tell();
    },
    [tell],
  );
  const changeCamera = (value: boolean) => {
    latest.current.camera = value;
    setCamera(value);
    tell();
  };
  const changeMicrophone = (value: boolean) => {
    latest.current.microphone = value;
    setMicrophone(value);
    tell();
  };
  /** Counts the looks at what the phone allows: each one tries the camera's picture afresh (it may have been allowed, or taken away, in the phone's settings meanwhile). */
  const [looked, setLooked] = useState(0);
  /** Android: whether the phone would be asked to allow notices at "Join" (then the sentence on why is shown first). */
  const [noticesToAsk, setNoticesToAsk] = useState(false);
  /** "Join" was pressed on this camera check: the connection check is over (plans/45-phone-apps/09c-the-connection-check.md, decision 3). */
  const [pressedJoin, setPressedJoin] = useState(false);
  // A try at joining that ended with this camera check still on the screen (the pass could not be had): the
  // connection check is offered again, as a new box at its start.
  const [checkNo, setCheckNo] = useState(0);
  const wasJoining = useRef(false);
  /** Going straight in is over: it was done, or it could not be. From then on this is the camera check as it always was. */
  const [straightOver, setStraightOver] = useState(false);
  // (Decided when this camera check comes to the screen: the screen takes its word back at the first try, and a
  // camera check drawn after that one never joins by itself.)
  const [startedStraight] = useState(straight === true);
  useEffect(() => {
    if (wasJoining.current && !joining) {
      setPressedJoin(false);
      setCheckNo((no) => no + 1);
      // (A try that ended with this camera check still on the screen: the server said no. Its sentence stands above.)
      setStraightOver(true);
    }
    wasJoining.current = joining;
  }, [joining]);

  /** Looks at what the phone allows, without asking for anything. */
  const look = useCallback(async () => {
    if (Platform.OS !== "android") {
      // An iPhone asks by itself, the first time each of the two is used. What it said about the microphone is found
      // out by using it for a moment; about the camera, by the picture below. Both are looked at afresh each time
      // (after a visit to the phone's settings either may be allowed now).
      const heard = await createLocalAudioTrack().then(
        (track) => {
          track.stop();
          return true;
        },
        () => false,
      );
      changeMay({ camera: true, microphone: heard, asked: true });
      setLooked((count) => count + 1);
      return;
    }
    const [seen, heard, noticed] = await Promise.all([PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA), PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO), PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS)]);
    // (The app asks once, wherever it asks: here, or at one of the two moments of lib/phone-notices.ts.)
    const askedBefore = askedForNoticesSinceOpened || (await noticesAskedBefore());
    if (alive.current) setNoticesToAsk(asksForNotices({ platform: Platform.OS, version: Number(Platform.Version), allowed: noticed, askedSinceOpened: askedBefore }));
    changeMay({ camera: seen, microphone: heard, asked: askedSinceOpened || (seen && heard) });
  }, [changeMay]);
  useEffect(() => {
    // Now (as soon as this has been drawn), and on coming back from the phone's settings: what is allowed may have changed there.
    // Straight in is only for a phone that allows the camera and the microphone already. That is found out before
    // anything is asked for: an iPhone that asks now, and hears "Allow", still waits for a press on "Join call".
    const first = setTimeout(
      () =>
        void (startedStraight ? allowsBothAlready() : Promise.resolve(true))
          .then((already) => {
            if (!already) setStraightOver(true);
            return look();
          })
          .catch(() => changeMay({ camera: false, microphone: false, asked: false })),
      0,
    );
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void look().catch(() => {});
      // Straight in from the ring (plans/151, part 3) is for the phone in the person's hand: an app put away, or
      // covered, while it was getting ready joins nothing by itself. "Join call" waits.
      if (state !== "active") setStraightOver(true);
    });
    return () => {
      clearTimeout(first);
      listener.remove();
    };
  }, [look, changeMay, startedStraight]);

  /** Asks the phone, once, after the person has read why. */
  async function allow() {
    const { CAMERA, RECORD_AUDIO } = PermissionsAndroid.PERMISSIONS;
    const got = await PermissionsAndroid.requestMultiple([CAMERA, RECORD_AUDIO]).catch(() => null);
    // The phone could not be asked at all (it answered nothing): nothing was refused, so "Allow" stays, to try again.
    if (!got) return;
    askedSinceOpened = true;
    changeMay({ camera: got?.[CAMERA] === PermissionsAndroid.RESULTS.GRANTED, microphone: got?.[RECORD_AUDIO] === PermissionsAndroid.RESULTS.GRANTED, asked: true });
  }

  /** "Join": the phone is first asked to allow notices, where that is still to be asked. Whatever the answer, the person enters. */
  async function join() {
    // Joining never waits for the connection check: it stops at the press.
    setPressedJoin(true);
    if (noticesToAsk) {
      askedForNoticesSinceOpened = true;
      void noteNoticesAsked();
      setNoticesToAsk(false);
      await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).catch(() => null);
      // The person left this camera check while the phone was asking: that press no longer joins anything.
      if (!alive.current) return;
    }
    tell();
    onJoin();
  }

  // The person's own camera, only while it is wanted and allowed. It is let go when this check is left.
  const showing = may?.asked === true && may.camera && camera;
  useEffect(() => {
    if (!showing) return undefined;
    let over = false;
    let made: LocalVideoTrack | null = null;
    createLocalVideoTrack({ facingMode: "user" })
      .then((track) => {
        if (over) track.stop();
        else {
          made = track;
          setPreview(track);
        }
      })
      // The phone said no (on an iPhone this is where that is found out), or has no camera to give.
      .catch(() => {
        if (!over) changeMay((was) => (was ? { ...was, camera: false } : was));
      });
    return () => {
      over = true;
      made?.stop();
      setPreview(null);
    };
  }, [showing, looked, changeMay]);

  // What the person would enter with, as chosen and as the phone allows, said to the screen whenever it changes.
  const wantsCamera = may?.camera === true && camera;
  const wantsMicrophone = may?.microphone === true && microphone;
  // (A second line behind the presses above. It says what is true at this moment, never what a drawing of a
  // moment ago held.)
  useEffect(() => {
    tell();
  }, [wantsCamera, wantsMicrophone, tell]);

  // Straight in: the phone has given both, and the camera has a picture. Joined once, with both on.
  const goingStraight = startedStraight && !straightOver;
  // (The screen redraws every second and hands a new `onJoin` each time: the wait below must not start anew with it.)
  const joinNow = useRef(onJoin);
  useEffect(() => {
    joinNow.current = onJoin;
  });
  const cannotGoStraight = may !== null && (!may.asked || !may.camera || !may.microphone);
  const readyToGoStraight = may?.asked === true && may.camera && may.microphone && preview !== null;
  const wentStraight = useRef(false);
  useEffect(() => {
    if (!goingStraight || wentStraight.current) return undefined;
    if (cannotGoStraight) {
      const stop = () => setStraightOver(true);
      stop();
      return undefined;
    }
    if (readyToGoStraight) {
      wentStraight.current = true;
      const go = () => setPressedJoin(true);
      go();
      tell();
      joinNow.current(true);
      return undefined;
    }
    // A phone that answers nothing about its camera: the camera check, after a few seconds.
    const waited = setTimeout(() => setStraightOver(true), STRAIGHT_IN_WAIT_MS);
    return () => clearTimeout(waited);
  }, [goingStraight, cannotGoStraight, readyToGoStraight, tell]);

  if (!may) return <Loading />;
  if (goingStraight && !cannotGoStraight) {
    return (
      <Loading words={words.joining} />
    );
  }
  if (!may.asked) {
    return (
      <View style={styles.gap}>
        <Words>{words.cameraWhy}</Words>
        <Words>{words.microphoneWhy}</Words>
        <Button label={words.allow} onPress={() => void allow()} />
      </View>
    );
  }
  return (
    <View style={styles.gap}>
      <Words soft>{words.check}</Words>
      <View style={[styles.preview, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        {preview && showing ? <VideoView videoTrack={preview} mirror objectFit="cover" style={styles.fill} /> : <Words soft>{showing ? words.oneMoment : words.cameraOff}</Words>}
      </View>
      {may.camera ? <Tick label={words.cameraOn} checked={camera} onChange={changeCamera} /> : <Notice>{words.cameraRefused}</Notice>}
      {may.microphone ? <Tick label={words.microphoneOn} checked={microphone} onChange={changeMicrophone} /> : <Notice>{words.microphoneRefused}</Notice>}
      {!may.camera || !may.microphone ? <Button label={words.openSettings} kind="plain" onPress={() => void Linking.openSettings().catch(() => {})} /> : null}
      {noticesToAsk ? <Words soft>{words.noticeWhy}</Words> : null}
      <Button label={joining ? words.joining : words.join} busy={joining} onPress={() => void join()} />
      {/* The connection check sends the one picture this camera check holds: the phone is never asked for the camera twice.
          It only warns. It stands under "Join", so that "Join" does not move under a finger when the box changes height. */}
      <ConnectionCheck key={checkNo} shared={preview && showing ? preview : null} joined={pressedJoin} />
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 16 },
  preview: { height: 300, borderRadius: 24, borderWidth: 1, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  fill: { width: "100%", height: "100%" },
});
