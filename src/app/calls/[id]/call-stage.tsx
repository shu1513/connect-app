"use client";

import {
  Chat,
  ConnectionStateToast,
  ControlBar,
  isTrackReference,
  LayoutContextProvider,
  ParticipantTile,
  RoomAudioRenderer,
  useAudioPlayback,
  useConnectionState,
  useCreateLayoutContext,
  useLocalParticipant,
  useRoomContext,
  useRemoteParticipants,
  useTracks,
  VideoTrack,
  type TrackReferenceOrPlaceholder,
} from "@livekit/components-react";
import { ConnectionState, Track } from "livekit-client";
import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { usePageLanguage } from "@/components/page-language";
import { leftEndsSaid, type RoomWords } from "@/lib/home/room-words";
import { say } from "@/lib/home/say";
import { largeSpace, nearestCorner, nextCorner, smallPictures, START_CORNER, type Corner } from "@/lib/call-page/stage-rules";

/** A finger or a mouse that moved less than this many pixels pressed; it did not drag. */
const DRAG_FROM = 6;
/** The row of buttons under the pictures goes out of sight this long after the mouse last moved, or after a touch brought it. */
const BAR_MS = 4_000;
/** The row's buttons carry pictures without words: which name (a sentence of the area "room") belongs to which. */
const BAR_NAMES: [string, "microphone" | "camera" | "chooseMicrophone" | "chooseCamera" | "shareScreen" | "chat" | "leave"][] = [
  ['.lk-button[data-lk-source="microphone"]', "microphone"],
  ['.lk-button[data-lk-source="camera"]', "camera"],
  ['.lk-button-group:has([data-lk-source="microphone"]) .lk-button-menu', "chooseMicrophone"],
  ['.lk-button-group:has([data-lk-source="camera"]) .lk-button-menu', "chooseCamera"],
  ['.lk-button[data-lk-source="screen_share"]', "shareScreen"],
  [".lk-chat-toggle", "chat"],
  [".lk-disconnect-button", "leave"],
];

/** Whether a picture is taller than wide (a phone held upright). A camera that is off has no shape yet: wide. */
function isTall(picture: TrackReferenceOrPlaceholder | undefined): boolean {
  // The picture as it is now (a phone turned on its side, another camera chosen); where the browser does not say,
  // as it was when the camera came on.
  const now = picture?.publication?.track?.mediaStreamTrack?.getSettings();
  const size = now?.width && now.height ? now : picture?.publication?.dimensions;
  return Boolean(size?.width && size.height && size.height > size.width);
}

/**
 * The stage of a call on the website (plans/113-call-screen-other-person-large.md): the other person
 * fills the video box, and one's own picture is small in a corner. It can be made bigger or smaller,
 * moved to another corner (dragged, or with a button) and hidden: three small buttons with pictures on them, on
 * one's own picture, as in other video call services. Nothing of that is remembered: every
 * call opens with one's own picture small, at the bottom right, in view.
 *
 * It takes the place of the video kit's ready-made `<VideoConference />`, which gives every person an
 * equal tile, and is put together from the same smaller pieces: the buttons (`ControlBar`), the chat
 * (`Chat`), the sound (`RoomAudioRenderer`: without it nobody hears anybody) and the notice of a lost
 * connection (`ConnectionStateToast`). Its outer box keeps the kit's class name, which gives it the
 * kit's layout (the chat beside the pictures) and is what `scripts/quality-member-real-check.ts` waits for.
 *
 * A call has two people. The stage draws one other person, the first the service names, and never
 * "the rest": the hidden member that measures the connection (plans/77-bad-connection-refund.md) is not
 * told to a browser at all, and nothing here could draw it.
 */
export function CallStage({
  otherName,
  words,
  onEndNow,
  otherCame,
  hangsUp,
  endsIn,
}: {
  otherName: string;
  /** The room's sentences in the reader's language (the area "room"; plans/171, piece 2l). */
  words: RoomWords;
  /** "End call now, for both": the call's page does it. */
  onEndNow: () => void;
  /**
   * The other person was in this call already when this person came in: in its room, or in it since the booked
   * start (the join check says so). "End call
   * now, for both" is a choice under the red button only then, or once they have been seen here: a call the other
   * person was never in cannot be ended for them (src/lib/safety/calls.ts), and the choice would only step out.
   */
  otherCame: boolean;
  /**
   * A call now (plans/151, part 4): the red button ends the call for both in one press, and when the other person
   * has left, the seconds until the call is over run down. The number: how long someone may be out of it.
   */
  hangsUp?: number | null;
  /** The call's own countdown is running: the seconds until its end. The line about someone who left never names a later moment. */
  endsIn?: number | null;
}) {
  const language = usePageLanguage();
  // "Chat open or closed" lives where the kit's own chat button looks for it.
  const layout = useCreateLayoutContext();
  const [chatOpen, setChatOpen] = useState(false);

  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false },
  );
  const other = useRemoteParticipants()[0];
  const { isScreenShareEnabled } = useLocalParticipant();
  const connection = useConnectionState();

  // Whether the other person has been here at all: "has left" is only said of someone who came.
  const [seen, setSeen] = useState(false);
  if (other && !seen) setSeen(true);

  const mine = tracks.find((track) => track.participant.isLocal && track.source === Track.Source.Camera);
  const theirs = other ? tracks.find((track) => track.participant.identity === other.identity && track.source === Track.Source.Camera) : undefined;
  // Their shared screen takes the large space only once its picture is arriving here, as in the kit's own screen:
  // named but not yet arriving, it would put an empty box where their face was.
  const theirScreen = other ? tracks.filter(isTrackReference).find((track) => track.participant.identity === other.identity && track.source === Track.Source.ScreenShare && track.publication.isSubscribed) : undefined;

  const [corner, setCorner] = useState<Corner>(START_CORNER);
  const [big, setBig] = useState(false);
  const [hidden, setHidden] = useState(false);
  // The three small buttons on one's own picture, on a touch screen: a touch on the picture shows or hides them.
  const [toolsOpen, setToolsOpen] = useState(false);
  // And with a mouse: they are there while the mouse is over the picture. (Told by the mouse itself, not asked of the
  // style sheet: a laptop with a touch screen, or a phone with a mouse, answers that question wrongly.)
  const [mouseOver, setMouseOver] = useState(false);

  // The other person has left a call now: how long ago, by this screen's own count. The server ends the call; this
  // only says when.
  const counting = Boolean(hangsUp) && seen && !other;
  const [goneFor, setGoneFor] = useState(0);
  useEffect(() => {
    if (!counting) return;
    // (A clock that only runs forward: a phone or computer setting its time does not move the seconds.)
    const from = performance.now();
    const timer = setInterval(() => setGoneFor(Math.floor((performance.now() - from) / 1000)), 250);
    return () => {
      clearInterval(timer);
      setGoneFor(0);
    };
  }, [counting]);

  // The other person's camera picture, when it is upright and arriving: the one that gets soft sides on a wide screen.
  const softSides = theirs && isTrackReference(theirs) && !theirs.publication.isMuted && isTall(theirs) ? theirs : undefined;

  const facts = { otherHere: Boolean(other), otherShares: Boolean(theirScreen), hidden };
  const large = largeSpace({ ...facts, reconnecting: connection === ConnectionState.Reconnecting || connection === ConnectionState.SignalReconnecting, otherSeen: seen });
  const small = smallPictures(facts);

  // --- Moving the small pictures: dragged with a mouse or a finger, they settle in the nearest corner. ---
  // (The stage is a picture, not a text: it does not turn in a language written from the right, so its corners are the
  // screen's own "left" and "right" and a drag is measured from the stage's left edge in every language.
  // Plans/171-the-app-in-your-language/06-arabic-from-the-right.md, rule 2; the style sheet keeps the stage laid out from the left.)
  const stage = useRef<HTMLDivElement>(null);
  const pictures = useRef<HTMLDivElement>(null);
  // What a press holds is kept here, not in what the screen was last drawn from: a quick finger can let go before the
  // screen has been drawn again, and must still count as a drag.
  const press = useRef<{ id: number; x: number; y: number; touchOnMine: boolean; dragged: boolean; middle: { x: number; y: number } | null } | null>(null);
  const [moved, setMoved] = useState<{ x: number; y: number } | null>(null);

  function pressDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    // One finger at a time: a second one neither takes the drag over nor ends it.
    if (press.current) return;
    // A press on a button is a press on that button.
    const target = event.target as HTMLElement;
    if (target.closest("button")) return;
    const at = pictures.current?.getBoundingClientRect();
    press.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      touchOnMine: event.pointerType !== "mouse" && Boolean(target.closest(".call-stage-mine")),
      dragged: false,
      // The middle of the pictures, where they stand before they are moved.
      middle: at ? { x: at.left + at.width / 2, y: at.top + at.height / 2 } : null,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function pressMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (press.current?.id !== event.pointerId) return;
    const by = { x: event.clientX - press.current.x, y: event.clientY - press.current.y };
    if (!press.current.dragged && Math.hypot(by.x, by.y) < DRAG_FROM) return;
    press.current.dragged = true;
    setToolsOpen(false);
    setMoved(by);
  }
  function pressUp(event: ReactPointerEvent<HTMLDivElement>) {
    const held = press.current;
    if (held?.id !== event.pointerId) return;
    const box = stage.current?.getBoundingClientRect();
    if (held.dragged && held.middle && box) {
      // Where the middle of the pictures was let go, measured from the stage's top left.
      setCorner(nearestCorner({ x: held.middle.x + event.clientX - held.x - box.left, y: held.middle.y + event.clientY - held.y - box.top }, { width: box.width, height: box.height }));
    }
    // A finger that touched one's own picture and did not move: its small buttons come, or go.
    if (!held.dragged && held.touchOnMine) setToolsOpen((open) => !open);
    press.current = null;
    setMoved(null);
  }
  /** The browser took the drag away (a phone call came in, the page scrolled): the pictures go back to the corner they were in. */
  function pressLost(event: ReactPointerEvent<HTMLDivElement>) {
    if (press.current?.id !== event.pointerId) return;
    press.current = null;
    setMoved(null);
  }

  // The choices for one's own picture are three small buttons on it. A mouse over the picture shows them, and so
  // does the keyboard reaching one of them (that one in the style sheet); a finger touches the picture, and touches
  // anywhere else to send them away.
  const mineBox = useRef<HTMLDivElement>(null);
  // A touch that sent the small buttons of one's own picture away has done its work: it does not also move the row.
  const touchUsed = useRef(false);
  const firstTool = useRef<HTMLButtonElement>(null);
  const showButton = useRef<HTMLButtonElement>(null);
  // "Hide" takes away the very button that was pressed, and so does "Show". The keyboard then goes to what stands
  // in its place. (Asked for in the press, done once the screen has been drawn anew: only then is that button there.)
  const focusOn = useRef<"tools" | "show" | null>(null);
  useEffect(() => {
    if (!focusOn.current) return;
    (focusOn.current === "show" ? showButton : firstTool).current?.focus();
    focusOn.current = null;
  }, [hidden]);
  useEffect(() => {
    if (!toolsOpen) return;
    const outside = (event: PointerEvent) => {
      if (mineBox.current?.contains(event.target as Node)) return;
      setToolsOpen(false);
      touchUsed.current = true;
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [toolsOpen]);

  // --- The row of buttons is out of sight during the talk (plans/115-call-buttons-out-of-sight.md). ---
  // A mouse that moves over the call brings it, and so does a touch on the other person (a second touch sends it
  // away). It stays while nobody is there to look at; the style sheet keeps it while the keyboard is on it or a chat
  // line was not read.
  const inner = useRef<HTMLDivElement>(null);
  const [barOn, setBarOn] = useState(true);
  const barTimer = useRef<number | null>(null);
  const restBar = useCallback(() => {
    if (barTimer.current !== null) window.clearTimeout(barTimer.current);
    const rest = () => {
      // Not from under a mouse that rests on a button, or reads a list of microphones: it waits once more.
      if (inner.current?.querySelector(".lk-control-bar:hover")) barTimer.current = window.setTimeout(rest, BAR_MS);
      else setBarOn(false);
    };
    barTimer.current = window.setTimeout(rest, BAR_MS);
  }, []);
  useEffect(() => {
    restBar();
    return () => {
      if (barTimer.current !== null) window.clearTimeout(barTimer.current);
    };
  }, [restBar]);
  const lastWasTouch = useRef(false);
  // A browser that will not play sound until the person presses something puts a button for that into the row
  // (the video kit's own): the row stays until it was pressed.
  const { canPlayAudio } = useAudioPlayback();
  // The names of the row's buttons, which carry pictures only. (The kit draws them; it takes no names for them.)
  useEffect(() => {
    for (const [which, said] of BAR_NAMES) {
      // (In a call now the red button hangs up, and says so.)
      const name = hangsUp && which === ".lk-disconnect-button" ? words.endCall : words[said];
      for (const button of inner.current?.querySelectorAll(`.lk-control-bar ${which}`) ?? []) {
        if (button.getAttribute("aria-label") !== name) button.setAttribute("aria-label", name);
        if (button.getAttribute("title") !== name) button.setAttribute("title", name);
      }
    }
  });
  // --- The one red button (plans/116-one-red-button.md). ---
  // A press on it brings two choices above it: step out (one can come back), or end the call for both. A press
  // anywhere else, or Escape, sends them away and the person stays in the call. (The button is the video kit's own:
  // its press is caught on the way down, before the kit would leave the room.)
  const room = useRoomContext();
  const [leaveAt, setLeaveAt] = useState<{ right: number; bottom: number } | null>(null);
  const leaveMenu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!leaveAt) return;
    leaveMenu.current?.querySelector("button")?.focus();
    const outside = (event: PointerEvent) => {
      const target = event.target as HTMLElement;
      if (!leaveMenu.current?.contains(target) && !target.closest(".lk-disconnect-button")) setLeaveAt(null);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // The keyboard goes back to the red button, where it came from.
      setLeaveAt(null);
      inner.current?.querySelector<HTMLButtonElement>(".lk-disconnect-button")?.focus();
    };
    // The keyboard went on to something else (the chat's button, say): the choices do not stay open behind it.
    const moved = (event: FocusEvent) => {
      const target = event.target as HTMLElement;
      if (!leaveMenu.current?.contains(target) && !target.closest(".lk-disconnect-button")) setLeaveAt(null);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    document.addEventListener("focusin", moved);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
      document.removeEventListener("focusin", moved);
    };
  }, [leaveAt]);
  function redButton(event: ReactMouseEvent<HTMLDivElement>) {
    const button = (event.target as HTMLElement).closest(".lk-disconnect-button");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    // A call now is hung up like a phone call: one press, for both.
    if (hangsUp) return onEndNow();
    if (leaveAt) return setLeaveAt(null);
    // (Measured from the red button itself, which stands where it stands in every language: the row of buttons does not turn.)
    const box = event.currentTarget.getBoundingClientRect();
    const at = button.getBoundingClientRect();
    setLeaveAt({ right: Math.max(8, box.right - at.right), bottom: box.bottom - at.top + 8 });
  }

  function stageTouched(event: ReactMouseEvent<HTMLDivElement>) {
    // A mouse brings the row by moving. A touch on one's own picture is for that picture's small buttons.
    if (!lastWasTouch.current || touchUsed.current || (event.target as HTMLElement).closest(".call-stage-pictures, button")) return;
    if (barOn) setBarOn(false);
    else {
      setBarOn(true);
      restBar();
    }
  }

  return (
    <div className="lk-video-conference">
      <LayoutContextProvider value={layout} onWidgetChange={(state) => setChatOpen(state.showChat)}>
        <div
          ref={inner}
          className="lk-video-conference-inner"
          data-bar={barOn || !other || !canPlayAudio || leaveAt ? "on" : "off"}
          data-chat={chatOpen ? "open" : undefined}
          onClickCapture={redButton}
          onPointerDownCapture={(event) => {
            lastWasTouch.current = event.pointerType !== "mouse";
            touchUsed.current = false;
          }}
          onPointerMove={(event) => {
            if (event.pointerType !== "mouse") return;
            setBarOn(true);
            restBar();
          }}
        >
          <div ref={stage} className="call-stage" data-sharing={isScreenShareEnabled ? "" : undefined} onClick={stageTouched}>
            {large === "screen" && theirScreen ? (
              <ParticipantTile trackRef={theirScreen} className="call-stage-large" />
            ) : large === "person" && theirs ? (
              <>
                {/* An upright picture on a wide screen is shown whole, and a soft copy of it fills the sides
                    (plans/174-full-window-call.md): cut to fill, only the part from the eyes to the chin would be left.
                    The style sheet shows the copy only while the stage is wider than tall. Beside the tile, not in it. */}
                {softSides ? <VideoTrack trackRef={softSides} className="call-stage-soft" aria-hidden="true" /> : null}
                <ParticipantTile trackRef={theirs} className="call-stage-large call-stage-face" data-soft={softSides ? "" : undefined} />
              </>
            ) : (
              <p className="call-stage-says" role="status">
                {large === "reconnecting"
                  ? words.reconnecting
                  : large === "left"
                    ? hangsUp
                      ? leftEndsSaid(words, otherName, Math.max(0, Math.min(hangsUp - goneFor, Math.floor(endsIn ?? Infinity))), language)
                      : say(words.left, { name: otherName }, language)
                    : say(words.notJoined, { name: otherName }, language)}
              </p>
            )}

            {isScreenShareEnabled ? (
              <p className="call-stage-note" role="status">
                {words.youShare}
              </p>
            ) : null}

            <div
              ref={pictures}
              className="call-stage-pictures"
              data-corner={corner}
              data-size={big ? "big" : "small"}
              data-moving={moved ? "" : undefined}
              style={moved ? { transform: `translate(${moved.x}px, ${moved.y}px)` } : undefined}
              onPointerDown={pressDown}
              onPointerMove={pressMove}
              onPointerUp={pressUp}
              onPointerCancel={pressLost}
              onLostPointerCapture={pressLost}
            >
              {small.includes("other") && theirs ? <ParticipantTile trackRef={theirs} className="call-stage-small" data-tall={isTall(theirs) ? "" : undefined} /> : null}
              {small.includes("me") && mine ? (
                // The small buttons stand beside the tile, not inside it: a tile that is handed something
                // to hold stops drawing its own video, its name and its "camera off" picture.
                <div
                  ref={mineBox}
                  className="call-stage-mine"
                  data-open={toolsOpen || mouseOver ? "" : undefined}
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") setMouseOver(true);
                  }}
                  onPointerLeave={(event) => {
                    if (event.pointerType === "mouse") setMouseOver(false);
                  }}
                >
                  <ParticipantTile trackRef={mine} className="call-stage-small" data-tall={isTall(mine) ? "" : undefined} />
                  <div className="call-stage-tools">
                    <button ref={firstTool} type="button" aria-label={big ? words.smaller : words.bigger} title={big ? words.smaller : words.bigger} onClick={() => setBig(!big)}>
                      <Sign d={big ? SIGN.smaller : SIGN.bigger} />
                    </button>
                    <button type="button" aria-label={words.moveCorner} title={words.moveCorner} onClick={() => setCorner(nextCorner(corner))}>
                      <Sign d={SIGN.move} />
                    </button>
                    <button
                      type="button"
                      aria-label={say(words.hideMine, { name: otherName }, language)}
                      title={say(words.hideMine, { name: otherName }, language)}
                      onClick={() => {
                        setHidden(true);
                        setToolsOpen(false);
                        setMouseOver(false);
                        focusOn.current = "show";
                      }}
                    >
                      <Sign d={SIGN.hide} />
                    </button>
                  </div>
                </div>
              ) : null}
              {hidden ? (
                <button
                  ref={showButton}
                  type="button"
                  className="call-stage-show"
                  aria-label={words.showMine}
                  title={words.showMine}
                  onClick={() => {
                    setHidden(false);
                    focusOn.current = "tools";
                  }}
                >
                  <Sign d={SIGN.show} />
                </button>
              ) : null}
            </div>
          </div>
          {/* Pictures without words on the buttons, at every width. */}
          <ControlBar variation="minimal" controls={{ chat: true, settings: false }} />
          {leaveAt ? (
            <div
              ref={leaveMenu}
              className="call-leave-choices"
              style={{ right: leaveAt.right, bottom: leaveAt.bottom }}
              // A key held down on the red button must not go on to press the choice the keyboard has just landed on.
              onKeyDown={(event) => {
                if (event.repeat) event.preventDefault();
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setLeaveAt(null);
                  void room.disconnect();
                }}
              >
                {words.stepOut}
              </button>
              {seen || otherCame ? (
                <button
                  type="button"
                  data-end
                  onClick={() => {
                    setLeaveAt(null);
                    onEndNow();
                  }}
                >
                  {words.endForBoth}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
        {/* On the page for the whole call and only shown or hidden, as in the kit's own screen: put there only
            when opened, it would miss what was written meanwhile, and the count on its button. */}
        <Chat style={{ display: chatOpen ? "grid" : "none" }} />
      </LayoutContextProvider>
      <RoomAudioRenderer />
      <ConnectionStateToast />
    </div>
  );
}

/** The small pictures on the buttons (line drawings from the free Feather set): bigger, smaller, move, an eye crossed out, an eye. */
const SIGN = {
  bigger: "M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7",
  smaller: "M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7",
  move: "M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20",
  hide: "M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22",
  show: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
};

function Sign({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}
