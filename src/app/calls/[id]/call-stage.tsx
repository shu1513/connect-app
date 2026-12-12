"use client";

import {
  Chat,
  ConnectionStateToast,
  ControlBar,
  isTrackReference,
  LayoutContextProvider,
  ParticipantTile,
  RoomAudioRenderer,
  useConnectionState,
  useCreateLayoutContext,
  useLocalParticipant,
  useRemoteParticipants,
  useTracks,
  type TrackReferenceOrPlaceholder,
} from "@livekit/components-react";
import { ConnectionState, Track } from "livekit-client";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { APP_ROOM_WORDS, ROOM_WORDS } from "@/lib/call-page/room-words";
import { largeSpace, nearestCorner, nextCorner, smallPictures, START_CORNER, type Corner } from "@/lib/call-page/stage-rules";

/** A finger or a mouse that moved less than this many pixels pressed; it did not drag. */
const DRAG_FROM = 6;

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
 * moved to another corner (dragged, or from its menu) and hidden. Nothing of that is remembered: every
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
export function CallStage({ otherName }: { otherName: string }) {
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
  const [menuOpen, setMenuOpen] = useState(false);

  const facts = { otherHere: Boolean(other), otherShares: Boolean(theirScreen), hidden };
  const large = largeSpace({ ...facts, reconnecting: connection === ConnectionState.Reconnecting || connection === ConnectionState.SignalReconnecting, otherSeen: seen });
  const small = smallPictures(facts);

  // --- Moving the small pictures: dragged with a mouse or a finger, they settle in the nearest corner. ---
  const stage = useRef<HTMLDivElement>(null);
  const pictures = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: number; x: number; y: number } | null>(null);
  const [moved, setMoved] = useState<{ x: number; y: number } | null>(null);

  function pressDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    // One finger at a time: a second one neither takes the drag over nor ends it.
    if (press.current) return;
    // A press on a button (the menu's, a choice, "Show my picture") or on the open list is a press there.
    if ((event.target as HTMLElement).closest("button, .call-stage-menu")) return;
    press.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function pressMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (press.current?.id !== event.pointerId) return;
    const by = { x: event.clientX - press.current.x, y: event.clientY - press.current.y };
    if (!moved && Math.hypot(by.x, by.y) < DRAG_FROM) return;
    setMenuOpen(false);
    setMoved(by);
  }
  function pressUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (press.current?.id !== event.pointerId) return;
    const box = stage.current?.getBoundingClientRect();
    const at = pictures.current?.getBoundingClientRect();
    if (moved && box && at) {
      // Where the middle of the pictures was let go, measured from the stage's top left.
      setCorner(nearestCorner({ x: at.left + at.width / 2 - box.left, y: at.top + at.height / 2 - box.top }, { width: box.width, height: box.height }));
    }
    press.current = null;
    setMoved(null);
  }
  /** The browser took the drag away (a phone call came in, the page scrolled): the pictures go back to the corner they were in. */
  function pressLost(event: ReactPointerEvent<HTMLDivElement>) {
    if (press.current?.id !== event.pointerId) return;
    press.current = null;
    setMoved(null);
  }

  // The choices for one's own picture are a short list of ordinary buttons that opens under a button (not a "menu"
  // in the screen reader's sense, which would promise arrow keys). It closes on a press anywhere else, on Escape,
  // and when the keyboard leaves it.
  const menu = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const showButton = useRef<HTMLButtonElement>(null);
  // A choice can take away the very button that was pressed. The keyboard then goes to what stands in its place:
  // the menu's button, or "Show my picture".
  // (Asked for in the press, done once the screen has been drawn anew: only then is the other button there.)
  const focusOn = useRef<"menu" | "show" | null>(null);
  useEffect(() => {
    if (!focusOn.current) return;
    (focusOn.current === "show" ? showButton : menuButton).current?.focus();
    focusOn.current = null;
  }, [big, hidden]);
  useEffect(() => {
    if (!menuOpen) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menu.current?.contains(target) && !menuButton.current?.contains(target)) setMenuOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      menuButton.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [menuOpen]);

  const top = corner.startsWith("top");
  const left = corner.endsWith("left");

  return (
    <div className="lk-video-conference">
      <LayoutContextProvider value={layout} onWidgetChange={(state) => setChatOpen(state.showChat)}>
        <div className="lk-video-conference-inner">
          <div ref={stage} className="call-stage" data-sharing={isScreenShareEnabled ? "" : undefined}>
            {large === "screen" && theirScreen ? (
              <ParticipantTile trackRef={theirScreen} className="call-stage-large" />
            ) : large === "person" && theirs ? (
              <ParticipantTile trackRef={theirs} className="call-stage-large" />
            ) : (
              <p className="call-stage-says" role="status">
                {large === "reconnecting" ? APP_ROOM_WORDS.reconnecting : large === "left" ? APP_ROOM_WORDS.left(otherName) : APP_ROOM_WORDS.notJoined(otherName)}
              </p>
            )}

            {isScreenShareEnabled ? (
              <p className="call-stage-note" role="status">
                {ROOM_WORDS.youShare}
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
                // The menu's button stands beside the tile, not inside it: a tile that is handed something
                // to hold stops drawing its own video, its name and its "camera off" picture.
                <div className="call-stage-mine">
                  <ParticipantTile trackRef={mine} className="call-stage-small" data-tall={isTall(mine) ? "" : undefined} />
                  <button ref={menuButton} type="button" className="call-stage-more" aria-label={ROOM_WORDS.myPictureMenu} aria-expanded={menuOpen} aria-controls="call-stage-menu"
                    onClick={() => setMenuOpen(!menuOpen)}
                    onBlur={(event) => {
                      // The keyboard went on to something else than the list: the list closes.
                      const to = event.relatedTarget as Node | null;
                      if (to && !menu.current?.contains(to)) setMenuOpen(false);
                    }}
                  >
                    <span aria-hidden="true">⋯</span>
                  </button>
                </div>
              ) : null}
              {/* Beside the pictures, not inside one's own: placed against the corner they stand in, the stage's edge never cuts it off. */}
              {menuOpen && !hidden ? (
                <div
                  ref={menu}
                  id="call-stage-menu"
                  className="call-stage-menu"
                  data-opens={top ? "down" : "up"}
                  data-side={left ? "left" : "right"}
                  onBlur={(event) => {
                    const to = event.relatedTarget as Node | null;
                    if (to && !event.currentTarget.contains(to) && to !== menuButton.current) setMenuOpen(false);
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setBig(!big);
                      setMenuOpen(false);
                      focusOn.current = "menu";
                    }}
                  >
                    {big ? ROOM_WORDS.smaller : ROOM_WORDS.bigger}
                  </button>
                  {/* Stays open: someone using the keyboard presses it again until the picture is where it should be. */}
                  <button type="button" onClick={() => setCorner(nextCorner(corner))}>
                    {ROOM_WORDS.moveCorner}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHidden(true);
                      setMenuOpen(false);
                      focusOn.current = "show";
                    }}
                  >
                    {ROOM_WORDS.hideMine}
                    <span className="call-stage-menu-small">{ROOM_WORDS.stillSeesYou(otherName)}</span>
                  </button>
                </div>
              ) : null}
              {hidden ? (
                <button
                  ref={showButton}
                  type="button"
                  className="call-stage-show"
                  onClick={() => {
                    setHidden(false);
                    focusOn.current = "menu";
                  }}
                >
                  {ROOM_WORDS.showMine}
                </button>
              ) : null}
            </div>
          </div>
          <ControlBar controls={{ chat: true, settings: false }} />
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
