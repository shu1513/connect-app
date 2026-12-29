import Ionicons from "@expo/vector-icons/Ionicons";
import { AudioSession, isTrackReference, LiveKitRoom, useChat, useConnectionState, useLocalParticipant, useRemoteParticipants, useTracks, VideoTrack } from "@livekit/react-native";
import { useKeepAwake } from "expo-keep-awake";
import { StatusBar } from "expo-status-bar";
import { usePreventScreenCapture } from "expo-screen-capture";
import { ConnectionState, type DisconnectReason, Room, RoomEvent, Track } from "livekit-client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, AppState, BackHandler, Keyboard, PanResponder, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { AppMoreTime, AppPass, AppRoom } from "../../../src/lib/app-door/types";
import { chatLines, hasNewChat, isAtFront, whenAppMoves } from "@/lib/during-rules";
import { useDirection, useLanguage, useWords } from "@/lib/language";
import { nextPictureCorner, PICTURE_SIDE, PICTURE_START, CLOCK_LOOK_SECONDS, CONTROLS_SECONDS, leftEndsLine, pictureCornerAfterDrag, picturePlace, type PictureCorner } from "@/lib/room-rules";
import { say } from "../../../src/lib/home/say";
import { hideCallNotice, showCallNotice } from "@/room/call-notice";
import { ChatPanel } from "@/room/chat";
import { MoreTime, type MoreTimeChoice } from "@/room/more-time";
import { QualityNotes } from "@/room/quality-notes";
import { type } from "@/ui/theme";

type Words = AppRoom["words"];

/**
 * A test build can be told to let pictures of the call screen be taken (`EXPO_PUBLIC_CALL_PICTURES=1`
 * in `mobile/.env.local`), so that the screen can be looked at while it is tried. A build for a
 * store never can: there the phone's own screenshots and recordings of a call show black.
 */
const PICTURES_ALLOWED = __DEV__ && process.env.EXPO_PUBLIC_CALL_PICTURES === "1";

/** While this is on the screen, the phone's screenshots and screen recordings show black (where the phone allows the app to ask for that). */
function NoPictures() {
  usePreventScreenCapture();
  return null;
}

/**
 * Inside the call (plans/45-phone-apps/09-the-call.md): the other person large, oneself small in
 * a corner (a touch on one's own picture brings three small buttons: bigger or smaller, another corner,
 * hidden; and it can be dragged to a corner: plans/113-call-screen-other-person-large.md), and four buttons without words (they are out of sight until the screen is touched, plans/115-call-buttons-out-of-sight.md; turning the camera around stands on one's own picture; no button for the loudspeaker): microphone, camera,
 * the chat, leave. The red "leave" button brings two choices above it: step out, or end the call for both
 * (plans/116-one-red-button.md).
 *
 * While this is on the screen the phone stays awake, and the screen is marked so that the
 * phone's own screenshots and screen recordings show black where the phone allows that. Nothing
 * here records anything, and nothing here decides anything about time or money: the server
 * counts from the video service's own messages.
 *
 * And what happens during the call (plans/45-phone-apps/09b-during-the-call.md): with the app not
 * at the front, or the phone locked, the sound goes on and the camera goes off; an Android phone
 * shows a notice for as long as the call lasts; the connection's grades are noted and sent in the
 * background; more time is asked for and answered; and the two can write to each other.
 */
export function InCall(props: {
  /** The call, for the address its notes about the connection go to. */
  callId: string;
  /** The other person, as this person knows them: who a line of the chat is from. */
  other: string;
  pass: AppPass;
  /** What the person chose in the check before entering. */
  choices: { camera: boolean; microphone: boolean };
  words: Words;
  /** The clock line, by the server's clock. */
  clock: { text: string; last: boolean; whyInView?: boolean; /** A call that is paid for afterwards: when it ends and why, under the clock (plans/85-call-now-pay-after.md). */ why?: string | null };
  /** The connection ended without the person leaving: why, as the video service says it. */
  onLost: (reason?: DisconnectReason) => void;
  onLeave: () => void;
  onEndNow: () => void;
  /**
   * A call now (plans/151, part 4): the red button ends the call for both in one press, and while the other person
   * is out of it the seconds until it is over run down. The number: how long someone may be out of it.
   */
  hangsUp?: number | null;
  /** The call's own countdown is running: the seconds until its end. */
  endsIn?: number | null;
  onProblem: (words: string) => void;
  /** The pace of the notes about the connection, and the server's clock for them. */
  quality: AppRoom["quality"];
  serverNow: () => number;
  /** More time, as the server says it right now, and what the screen holds about a press on its way. */
  more: MoreTimeProps;
}) {
  const { onLost } = props;
  // One room for this stay in the call.
  const room = useMemo(() => new Room(), []);
  useKeepAwake();

  // The phone's sound is set up for a conversation while the person is in the call, and given back after.
  useEffect(() => {
    void AudioSession.startAudioSession().catch(() => {});
    return () => {
      void AudioSession.stopAudioSession().catch(() => {});
    };
  }, []);

  // Android: the notice of a call under way, for as long as the person is in the call. It is put up now, while the
  // app is on the screen, and it is what lets the sound go on when the app is not (see call-notice.ts).
  const { noticeTitle, noticeText } = props.words;
  useEffect(() => {
    showCallNotice({ title: noticeTitle, text: noticeText });
    return hideCallNotice;
  }, [noticeTitle, noticeText]);

  // The newest handler, without listening anew each time the screen around this redraws.
  const lost = useRef(onLost);
  useEffect(() => {
    lost.current = onLost;
  });
  useEffect(() => {
    const ended = (reason?: DisconnectReason) => lost.current(reason);
    room.on(RoomEvent.Disconnected, ended);
    return () => {
      room.off(RoomEvent.Disconnected, ended);
    };
  }, [room]);

  // What the video kit is handed stays the very same from one drawing to the next (this screen is drawn again
  // every second, for the clock): handed something new each time, the kit would enter the room again each time,
  // and switch the camera back on after the person had switched it off.
  const video = useMemo(() => (props.choices.camera ? { facingMode: "user" as const } : false), [props.choices.camera]);
  const problem = useRef(props.onProblem);
  useEffect(() => {
    problem.current = props.onProblem;
  });
  const failed = useCallback((error: Error) => problem.current(error.message), []);

  return (
    <LiveKitRoom room={room} serverUrl={props.pass.serverUrl} token={props.pass.token} connect audio={props.choices.microphone} video={video} onError={failed}>
      {PICTURES_ALLOWED ? null : <NoPictures />}
      <QualityNotes callId={props.callId} pace={props.quality} serverNow={props.serverNow} />
      <Stage words={props.words} other={props.other} wantsCamera={props.choices.camera} wantsMicrophone={props.choices.microphone} clock={props.clock} more={props.more} onLeave={props.onLeave} onEndNow={props.onEndNow} otherCame={props.pass.otherCame} hangsUp={props.hangsUp ?? null} endsIn={props.endsIn ?? null} onProblem={props.onProblem} />
    </LiveKitRoom>
  );
}

/** More time, as the call's screen hands it in: the server's word, and what is on its way. */
export type MoreTimeProps = { shown: AppMoreTime | null; added: string | null; notice: string | null; busy: string | null; answering: boolean; onAsk: (choice: MoreTimeChoice) => void; onAnswer: (id: string, accept: boolean) => void };

function Stage({ words, other, wantsCamera, wantsMicrophone, clock, more, onLeave, onEndNow, otherCame, hangsUp, endsIn, onProblem }: { words: Words; other: string; /** The other person is in this call already (in its room, or in it since the booked start; the pass says so): "End call now, for both" is offered from the start. */ otherCame: boolean; hangsUp: number | null; endsIn: number | null; wantsCamera: boolean; wantsMicrophone: boolean; clock: { text: string; last: boolean; whyInView?: boolean; /** A call that is paid for afterwards: when it ends and why, under the clock (plans/85-call-now-pay-after.md). */ why?: string | null }; more: MoreTimeProps; onLeave: () => void; onEndNow: () => void; onProblem: (words: string) => void }) {
  const insets = useSafeAreaInsets();
  // The few sentences the app says by itself here (the clock's button, the red button's choices, the small buttons
  // on one's own picture), from its own list in the language in effect (plans/171, piece 2l). `words` are the server's.
  const own = useWords("room");
  const language = useLanguage();
  // The boxes with text on the call's screen are read as the language is; the picture is not (see `stage` below).
  const direction = useDirection();
  const tracks = useTracks([Track.Source.Camera, Track.Source.ScreenShare]);
  const others = useRemoteParticipants();
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant();
  const connection = useConnectionState();
  const [front, setFront] = useState(true);
  const [turning, setTurning] = useState(false);
  // Whether the other person has been here at all: "has left" is only said of someone who came.
  const [seen, setSeen] = useState(false);
  if (others.length > 0 && !seen) setSeen(true);

  // With the app not at the front, or the phone locked: the sound goes on and the camera goes off. Coming back
  // switches the camera on again only if it was on before (decision 1). What is done is decided by one plain rule
  // (`whenAppMoves`), looked at whenever the app moves and whenever the camera or the microphone goes on or off.
  // (Where the phone has not said yet where the app is, it is at the front: the person has just pressed "Join" in it.)
  const [atFront, setAtFront] = useState(() => isAtFront(AppState.currentState ?? "active"));
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => setAtFront(isAtFront(state)));
    return () => listener.remove();
  }, []);
  const away = useRef(false);
  // The person's own last choice for the microphone: what they entered with, then each press. A microphone the phone
  // dropped while the app was away (a phone call took it, say) comes on again only if this says so.
  const microphoneWanted = useRef(wantsMicrophone);
  // The same for the camera: what comes back on is what the person last chose, not what the video kit said at the
  // instant the app left (a press that was not carried out yet must not be undone by locking the phone).
  const cameraWanted = useRef(wantsCamera);
  useEffect(() => {
    const step = whenAppMoves(away.current, { atFront, cameraOn: isCameraEnabled, cameraWanted: cameraWanted.current, microphoneOn: isMicrophoneEnabled, microphoneWanted: microphoneWanted.current });
    away.current = step.away;
    if (step.camera === "off") void localParticipant.setCameraEnabled(false).catch(() => {});
    if (step.camera === "on") void localParticipant.setCameraEnabled(true, { facingMode: front ? "user" : "environment" }).catch(() => onProblem(words.cameraRefused));
    if (step.microphone === "on") void localParticipant.setMicrophoneEnabled(true).catch(() => {});
  }, [atFront, isCameraEnabled, isMicrophoneEnabled, localParticipant, front, onProblem, words.cameraRefused]);

  // The chat is the video kit's own, the one the website's call screen has. It is listened to for the whole call,
  // also while its panel is closed, so that nothing written meanwhile is missed. Nothing of it is kept.
  const { chatMessages, send, isSending } = useChat();
  const lines = chatLines(chatMessages, { you: words.chatYou, other });
  const [chatOpen, setChatOpen] = useState(false);
  /** How many lines there were when the chat was last looked at. */
  const [chatSeen, setChatSeen] = useState(0);
  if (chatOpen && chatSeen !== lines.length) setChatSeen(lines.length);
  const chatNew = !chatOpen && hasNewChat(lines, chatSeen);
  const write = useCallback(
    (text: string) =>
      send(text).then(
        () => true,
        () => false,
      ),
    [send],
  );

  // One's own picture: its corner, its size, whether it is hidden (plans/113). Nothing of it is kept after the call.
  const [corner, setCorner] = useState<PictureCorner>(PICTURE_START);
  const [big, setBig] = useState(false);
  const [hidden, setHidden] = useState(false);
  // The clock is out of sight during the call, so that nothing counts beside the conversation
  // (plans/114-clock-out-of-sight.md). A touch on its small button shows it for a moment; the countdown shows itself.
  const [looking, setLooking] = useState(false);
  const lookTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (lookTimer.current) clearTimeout(lookTimer.current);
  }, []);
  function lookAtClock() {
    if (lookTimer.current) clearTimeout(lookTimer.current);
    lookTimer.current = looking ? null : setTimeout(() => setLooking(false), CLOCK_LOOK_SECONDS * 1000);
    // A screen reader says the time once, at the touch.
    if (!looking) AccessibilityInfo.announceForAccessibility(clock.text);
    setLooking(!looking);
  }
  const clockShown = clock.last || looking;

  // The buttons at the bottom and the band at the top are out of sight during the talk, so that the screen is the two
  // faces (plans/115-call-buttons-out-of-sight.md). A touch on the screen brings them for a few seconds, a second
  // touch sends them away. They stay while there is a reason to: nobody to look at yet, a chat line not read, or a
  // screen reader, which could not find buttons that come and go.
  const [controlsOn, setControlsOn] = useState(true);
  // The one red button (plans/116-one-red-button.md): a touch on it brings two choices above it, "step out" and
  // "end the call for both"; a touch anywhere else sends them away and the person stays in the call.
  const [leaveOpen, setLeaveOpen] = useState(false);
  // The phone's own "back" sends the two choices away; it does not leave the call from under them.
  useEffect(() => {
    if (!leaveOpen) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      setLeaveOpen(false);
      return true;
    });
    return () => back.remove();
  }, [leaveOpen]);
  const controlsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restControls = useCallback(() => {
    if (controlsTimer.current) clearTimeout(controlsTimer.current);
    controlsTimer.current = setTimeout(() => setControlsOn(false), CONTROLS_SECONDS * 1000);
  }, []);
  useEffect(() => {
    restControls();
    return () => {
      if (controlsTimer.current) clearTimeout(controlsTimer.current);
    };
  }, [restControls]);
  const [reader, setReader] = useState(false);
  useEffect(() => {
    let gone = false;
    void AccessibilityInfo.isScreenReaderEnabled().then((on) => {
      if (!gone) setReader(on);
    });
    const heard = AccessibilityInfo.addEventListener("screenReaderChanged", setReader);
    return () => {
      gone = true;
      heard.remove();
    };
  }, []);
  function showControls() {
    setControlsOn(true);
    restControls();
  }
  const [choicesOpen, setChoicesOpen] = useState(false);
  // What the picture keeps clear of, as the phone has laid it out: the band at the top, the buttons at the bottom.
  const [stage, setStage] = useState({ width: 0, height: 0 });
  const [topBand, setTopBand] = useState(0);
  const [bar, setBar] = useState(0);
  const space = { width: stage.width, height: stage.height, top: topBand, bar, chatOpen };
  const place = picturePlace(corner, big, space);
  // The three small buttons lie on the picture: where it had to be made narrower (above the open chat), they are
  // made smaller with it, so that nothing of them reaches over the other person.
  const signSize = Math.max(18, Math.min(28, Math.floor((place.width - 20) / 3)));
  const onPicture = [styles.onPicture, { width: signSize, height: signSize, borderRadius: signSize / 2 }];
  const signDrawn = Math.round(signSize * 0.57);
  // Dragged with a finger, the picture follows it; let go, it settles in the nearest corner.
  const [drag] = useState(() => new Animated.ValueXY());
  // (The handlers are made once. What a finger did is handed over as a plain note and read at the next drawing,
  // where the corner, the size and the room are the ones of this moment.)
  const [dropped, setDropped] = useState<{ dx: number; dy: number } | null>(null);
  if (dropped) {
    setDropped(null);
    setCorner(pictureCornerAfterDrag(corner, big, space, dropped));
  }
  const [pan] = useState(() =>
    PanResponder.create({
      // A touch that does not move is a press on the picture (its choices); one that moves is a drag.
      onMoveShouldSetPanResponder: (_event, finger) => Math.abs(finger.dx) > 6 || Math.abs(finger.dy) > 6,
      onPanResponderGrant: () => setChoicesOpen(false),
      onPanResponderMove: (_event, finger) => drag.setValue({ x: finger.dx, y: finger.dy }),
      onPanResponderRelease: (_event, finger) => {
        setDropped({ dx: finger.dx, dy: finger.dy });
        drag.setValue({ x: 0, y: 0 });
      },
      // The phone took the touch away: the picture goes back to where it was.
      onPanResponderTerminate: () => drag.setValue({ x: 0, y: 0 }),
    }),
  );

  // What can be drawn: a picture that is really arriving, not one that is switched off.
  const drawn = tracks.filter(isTrackReference).filter((track) => !track.publication.isMuted && track.publication.track);
  const shared = drawn.find((track) => !track.participant.isLocal && track.source === Track.Source.ScreenShare);
  const theirs = drawn.find((track) => !track.participant.isLocal && track.source === Track.Source.Camera);
  const mine = drawn.find((track) => track.participant.isLocal && track.source === Track.Source.Camera);
  // A picture that went away while a finger held it (the camera went off) comes back in its corner, not where the finger was.
  const pictureShown = Boolean(mine) && !hidden;
  // Its small buttons go with it (the camera went off while they were there), and are only there where the picture
  // is wide enough to carry them: a picture squeezed to a sliver above the open chat has none.
  if (choicesOpen && !pictureShown) setChoicesOpen(false);
  const choicesShown = choicesOpen && pictureShown && place.width >= 74;
  useEffect(() => {
    if (!pictureShown) drag.setValue({ x: 0, y: 0 });
  }, [pictureShown, drag]);
  // The other person has left a call now: how long ago, by this screen's own count. The server ends the call; this
  // only says when.
  const counting = Boolean(hangsUp) && seen && others.length === 0;
  const [goneFor, setGoneFor] = useState(0);
  useEffect(() => {
    if (!counting) return undefined;
    // (A clock that only runs forward: a phone or computer setting its time does not move the seconds.)
    const from = performance.now();
    const timer = setInterval(() => setGoneFor(Math.floor((performance.now() - from) / 1000)), 250);
    return () => {
      clearInterval(timer);
      setGoneFor(0);
    };
  }, [counting]);
  // A screen the other person shows (from the website) is shown large; the app never shares its own.
  const large = shared ?? theirs;
  const said = connection === ConnectionState.Reconnecting || connection === ConnectionState.SignalReconnecting ? words.reconnecting : others.length === 0 ? (seen ? (hangsUp ? leftEndsLine({ words: own, language }, other, hangsUp, goneFor, endsIn) : words.left) : words.notJoined) : shared ? words.sharing : !theirs ? words.otherCameraOff : null;
  // A microphone that is off shows on one's own picture; where there is no such picture, the row stays to show it.
  const barShown = controlsOn || !large || chatNew || reader || leaveOpen || (!isMicrophoneEnabled && !pictureShown);
  // The band also carries what must be seen without a touch: the countdown, a sentence, adding time.
  const bandShown = barShown || clockShown || Boolean(said) || Boolean(clock.why && clock.whyInView) || Boolean(more.shown || more.added || more.notice);
  const [barFade] = useState(() => new Animated.Value(1));
  const [bandFade] = useState(() => new Animated.Value(1));
  useEffect(() => {
    Animated.timing(barFade, { toValue: barShown ? 1 : 0, duration: 200, useNativeDriver: true }).start();
  }, [barFade, barShown]);
  useEffect(() => {
    Animated.timing(bandFade, { toValue: bandShown ? 1 : 0, duration: 200, useNativeDriver: true }).start();
  }, [bandFade, bandShown]);

  async function microphone() {
    microphoneWanted.current = !isMicrophoneEnabled;
    await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled).catch(() => onProblem(words.microphoneRefused));
  }
  async function camera() {
    const wanted = !isCameraEnabled;
    cameraWanted.current = wanted;
    await localParticipant.setCameraEnabled(wanted, { facingMode: front ? "user" : "environment" }).catch(() => {
      // The phone refused: the camera is as it was, and that is what is kept.
      cameraWanted.current = !wanted;
      onProblem(words.cameraRefused);
    });
  }
  async function turn() {
    const track = localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack;
    if (!track || turning) return;
    setTurning(true);
    await track
      .restartTrack({ facingMode: front ? "environment" : "user" })
      .then(() => setFront(!front))
      .catch(() => {});
    setTurning(false);
  }

  return (
    <View style={styles.stage} onLayout={(event) => setStage({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}>
      {/* The call's screen is dark whatever the phone's own look: the clock and battery at the top are drawn light. */}
      <StatusBar style="light" />
      {large ? <VideoTrack trackRef={large} objectFit={shared ? "contain" : "cover"} zOrder={0} style={styles.large} /> : null}
      {/* A touch anywhere on the other person brings the buttons, or sends them away. (Not a button of its own for a
          screen reader: with one on, the buttons stay.) */}
      <Pressable
        accessible={false}
        focusable={false}
        importantForAccessibility="no"
        onPress={() => {
          Keyboard.dismiss();
          if (controlsOn) setControlsOn(false);
          else showControls();
        }}
        style={styles.large}
      />
      {mine && !hidden && stage.width > 0 ? (
        <Animated.View {...pan.panHandlers} accessibilityElementsHidden={leaveOpen} importantForAccessibility={leaveOpen ? "no-hide-descendants" : "auto"} style={[styles.small, { left: place.left, top: place.top, width: place.width, height: place.height, transform: drag.getTranslateTransform() }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={own.pictureChoices}
            accessibilityState={{ expanded: choicesShown }}
            onPress={() => {
              Keyboard.dismiss();
              setChoicesOpen(!choicesOpen);
            }}
            style={styles.fill}
          >
            {/* The touch is the button's, not the picture's. */}
            <View pointerEvents="none" style={styles.fill}>
              <VideoTrack trackRef={mine} objectFit="cover" mirror={front} zOrder={1} style={styles.fill} />
            </View>
          </Pressable>
          {/* The buttons are out of sight during the talk: that one's microphone is off must still be seen. */}
          {isMicrophoneEnabled ? null : (
            <View pointerEvents="none" accessible accessibilityLabel={words.microphoneOff} style={styles.muted}>
              <Ionicons name="mic-off" size={14} color="#ffffff" />
            </View>
          )}
        </Animated.View>
      ) : null}
      {mine && hidden && stage.width > 0 ? (
        <Pressable accessibilityRole="button" accessibilityLabel={own.showMine} accessibilityElementsHidden={leaveOpen} importantForAccessibility={leaveOpen ? "no-hide-descendants" : "auto"} hitSlop={6} onPress={() => setHidden(false)} style={[styles.sign, styles.show, place.atLeft ? { left: PICTURE_SIDE } : { right: PICTURE_SIDE }, place.atTop ? { top: place.top } : { bottom: stage.height - place.top - place.height }]}>
          <Ionicons name="eye" size={18} color="#ffffff" />
        </Pressable>
      ) : null}

      <Animated.View
        style={[styles.top, { direction, paddingTop: insets.top + 12, opacity: bandFade }]}
        pointerEvents={bandShown ? "auto" : "none"}
        onTouchStart={showControls}
        onLayout={(event) => setTopBand(event.nativeEvent.layout.height)}
        accessibilityElementsHidden={!bandShown}
        importantForAccessibility={choicesShown || leaveOpen || !bandShown ? "no-hide-descendants" : "auto"}
      >
        <View style={styles.topRow}>
          <View style={styles.clockSide}>
            {clock.last ? null : (
              <Pressable accessibilityRole="button" accessibilityLabel={own.showClock} accessibilityState={{ expanded: looking }} focusable={bandShown} hitSlop={8} onPress={lookAtClock} style={styles.clockSign}>
                <Ionicons name="time-outline" size={20} color="#ffffff" />
              </Pressable>
            )}
            {clockShown ? (
              <Text accessibilityRole={clock.last ? "timer" : undefined} style={[styles.clock, clock.last ? styles.clockLast : null]}>
                {clock.text}
              </Text>
            ) : null}
          </View>
        </View>
        {clock.why && (clockShown || clock.whyInView) ? (
          <Text accessibilityLiveRegion="polite" style={styles.said}>
            {clock.why}
          </Text>
        ) : null}
        {said ? (
          <Text accessibilityLiveRegion="polite" style={styles.said}>
            {said}
          </Text>
        ) : null}
        <MoreTime more={more.shown} added={more.added} notice={more.notice} busy={more.busy} answering={more.answering} onAsk={more.onAsk} onAnswer={more.onAnswer} />
      </Animated.View>

      <Animated.View
        style={[styles.bar, { paddingBottom: insets.bottom + 12, opacity: barFade }]}
        pointerEvents={barShown ? "auto" : "none"}
        onTouchStart={showControls}
        onLayout={(event) => setBar(event.nativeEvent.layout.height)}
        accessibilityElementsHidden={!barShown}
        importantForAccessibility={choicesShown || leaveOpen || !barShown ? "no-hide-descendants" : "auto"}
      >
        <Round shown={barShown} icon={isMicrophoneEnabled ? "mic" : "mic-off"} label={isMicrophoneEnabled ? words.microphoneOn : words.microphoneOff} off={!isMicrophoneEnabled} onPress={() => void microphone()} />
        <Round shown={barShown} icon={isCameraEnabled ? "videocam" : "videocam-off"} label={isCameraEnabled ? words.cameraOn : words.cameraOff} off={!isCameraEnabled} onPress={() => void camera()} />
        {/* No button for the loudspeaker (the founder, 11 December 2026): the sound comes from the loudspeaker, or from
            headphones when some are connected, and its loudness is set with the phone's own buttons. */}
        {/* Drawn light while the other person has written something that was not looked at yet. */}
        <Round shown={barShown} icon="chatbubble-ellipses" label={words.chat} says={chatNew ? words.chatNew : words.chat} off={chatNew} onPress={() => setChatOpen(true)} />
        {/* A call now is hung up like a phone call: one press, for both. Any other call: the two choices. */}
        <Round shown={barShown} icon={hangsUp ? "call" : "exit-outline"} label={hangsUp ? own.endCall : words.leave} leave onPress={() => (hangsUp ? onEndNow() : setLeaveOpen(true))} />
      </Animated.View>

      {chatOpen ? (
        <ChatPanel words={words} lines={lines} sending={isSending} bottom={insets.bottom} onSend={write} onClose={() => {
            setChatOpen(false);
            showControls();
          }}
        />
      ) : null}

      {/* The choices for one's own picture: three small round buttons with pictures on them, in a row ON one's own
          picture, along its top. Nothing of them lies over the other person (the founder: nothing blocks the other
          person's face during the conversation). A touch anywhere else sends them away. While they
          are there a screen reader is kept to them: an iPhone by the row itself, an Android phone by the band and
          the buttons stepping aside (above). */}
      {choicesShown ? (
        <>
          <Pressable accessibilityRole="button" accessibilityLabel={own.closeChoices} onPress={() => setChoicesOpen(false)} style={styles.large} />
          <View accessibilityViewIsModal onAccessibilityEscape={() => setChoicesOpen(false)} pointerEvents="box-none" style={[styles.overPicture, { left: place.left, top: place.top, width: place.width, height: place.height }]}>
           <View pointerEvents="box-none" style={[styles.signs, place.atLeft ? styles.signsLeft : null]}>
            <Pressable accessibilityRole="button" accessibilityLabel={big ? own.smaller : own.bigger} hitSlop={{ top: 8, bottom: 8, left: 3, right: 3 }} onPress={() => setBig(!big)} style={onPicture}>
              <Ionicons name={big ? "contract" : "expand"} size={signDrawn} color="#ffffff" />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={own.moveCorner} hitSlop={{ top: 8, bottom: 8, left: 3, right: 3 }} onPress={() => setCorner(nextPictureCorner(corner, chatOpen))} style={onPicture}>
              <Ionicons name="move" size={signDrawn} color="#ffffff" />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={say(own.hideMine, { name: other }, language)}
              hitSlop={{ top: 8, bottom: 8, left: 3, right: 3 }}
              onPress={() => {
                setHidden(true);
                setChoicesOpen(false);
              }}
              style={onPicture}
            >
              <Ionicons name="eye-off" size={signDrawn} color="#ffffff" />
            </Pressable>
           </View>
            {/* Turning the camera around is a thing of one's own picture, as on an iPhone's own calls: it stands on it,
                not among the buttons at the bottom. */}
            <Pressable accessibilityRole="button" accessibilityLabel={words.turnCamera} accessibilityState={{ disabled: turning }} disabled={turning} hitSlop={8} onPress={() => void turn()} style={[onPicture, styles.turn, turning ? styles.dim : null]}>
              <Ionicons name="camera-reverse" size={signDrawn} color="#ffffff" />
            </Pressable>
          </View>
        </>
      ) : null}

      {/* The red button's two choices, above it. A touch anywhere else sends them away: the person stays in the call. */}
      {leaveOpen ? (
        // One box for a screen reader: the two choices, and "Stay in the call" (the touch anywhere else).
        <View accessibilityViewIsModal onAccessibilityEscape={() => setLeaveOpen(false)} style={styles.large}>
          <Pressable accessibilityRole="button" accessibilityLabel={own.stay} onPress={() => setLeaveOpen(false)} style={styles.large} />
          <View style={[styles.leaveBox, { direction, bottom: bar + 8, maxWidth: Math.max(0, stage.width - 24) }]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setLeaveOpen(false);
                onLeave();
              }}
              style={styles.leaveChoice}
            >
              <Text style={styles.leaveWords}>{own.stepOut}</Text>
            </Pressable>
            {/* Only a call the other person is in can be ended for both (src/lib/safety/calls.ts): until then the one choice is to step out. */}
            {seen || otherCame ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setLeaveOpen(false);
                  onEndNow();
                }}
                style={[styles.leaveChoice, styles.leaveEnd]}
              >
                <Text style={[styles.leaveWords, styles.leaveEndWords]}>{own.endForBoth}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/**
 * One round button of the bar. No words under it (plans/115-call-buttons-out-of-sight.md): the picture on it says
 * what it is, and whether it is on or off. `says`: what a screen reader says, where that is more than its name.
 */
function Round({ icon, label, says, onPress, shown, off = false, leave = false, disabled = false }: { icon: keyof typeof Ionicons.glyphMap; label: string; says?: string; onPress: () => void; /** Out of sight, it cannot be reached with a keyboard either. */ shown: boolean; off?: boolean; leave?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={says ?? label} accessibilityState={{ disabled }} disabled={disabled} focusable={shown} hitSlop={6} onPress={onPress} style={[styles.round, leave ? styles.roundLeave : off ? styles.roundOff : null, disabled ? styles.dim : null]}>
      <Ionicons name={icon} size={24} color={off && !leave ? "#1c1917" : "#ffffff"} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The call's screen is a picture, not a text (plans/171, part 6, rule 2): the other person, one's own small picture
  // with its signs, and the buttons on the picture stand where they stand in every language. So everything below is
  // laid out from the left, and "left" and "right" here mean the screen's own sides. The band at the top, the red
  // button's two choices and the chat carry text: each is told the language's direction again.
  stage: { flex: 1, backgroundColor: "#0c0a09", direction: "ltr" },
  large: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  fill: { width: "100%", height: "100%" },
  small: { position: "absolute", borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,255,255,0.5)" },
  // The small round buttons of one's own picture. Three of them fit across the small picture (3 x 28 + 2 x 6 = 96 of its 104 points).
  onPicture: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(12,10,9,0.75)" },
  // The one that brings a hidden picture back: 36 points to look at, 48 to hit.
  sign: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(12,10,9,0.75)", borderWidth: 1, borderColor: "rgba(255,255,255,0.35)" },
  overPicture: { position: "absolute" },
  signs: { position: "absolute", top: 4, right: 4, left: 4, flexDirection: "row", justifyContent: "flex-end", gap: 6 },
  signsLeft: { justifyContent: "flex-start" },
  turn: { position: "absolute", right: 4, bottom: 4 },
  leaveBox: { position: "absolute", right: 12, borderRadius: 14, overflow: "hidden", backgroundColor: "rgba(28,25,23,0.96)", borderWidth: 1, borderColor: "rgba(255,255,255,0.18)" },
  leaveChoice: { minHeight: 48, justifyContent: "center", paddingHorizontal: 16, paddingVertical: 12 },
  leaveEnd: { borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.18)" },
  leaveWords: { color: "#ffffff", fontSize: type.body, lineHeight: 22 },
  leaveEndWords: { color: "#fca5a5", fontWeight: "700" },
  muted: { position: "absolute", left: 4, bottom: 4, width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "#dc2626" },
  show: { position: "absolute" },
  top: { position: "absolute", top: 0, right: 0, left: 0, paddingHorizontal: 16, paddingBottom: 12, gap: 8, backgroundColor: "rgba(12,10,9,0.55)" },
  clockSide: { flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 },
  clockSign: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.6)" },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  clock: { color: "#ffffff", fontSize: type.body, fontWeight: "700", lineHeight: 22, flexShrink: 1 },
  clockLast: { fontSize: type.heading, lineHeight: 26, color: "#fecaca" },
  report: { minHeight: 44, justifyContent: "center", paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: "#fca5a5" },
  reportWords: { color: "#fecaca", fontSize: type.small, fontWeight: "700", lineHeight: 20 },
  said: { color: "#ffffff", fontSize: type.body, lineHeight: 22 },
  bar: { position: "absolute", right: 0, bottom: 0, left: 0, flexDirection: "row", justifyContent: "space-around", alignItems: "center", paddingTop: 12, paddingHorizontal: 4, backgroundColor: "rgba(12,10,9,0.55)" },
  dim: { opacity: 0.4 },
  round: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.22)" },
  roundOff: { backgroundColor: "#ffffff" },
  roundLeave: { backgroundColor: "#dc2626" },
});
