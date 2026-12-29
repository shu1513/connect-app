"use client";

import "@livekit/components-styles";
import { LiveKitRoom, PreJoin, type LocalUserChoices } from "@livekit/components-react";
import { DisconnectReason } from "livekit-client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PAY_AFTER } from "@/lib/booking/now-rules";
import { countdownReasonSaid, endsAtSaid, goesOnSaid, PAY_AFTER_COUNTDOWN_SECONDS, type EndsWhy, type RoomSaid } from "@/lib/call-page/room-words";
import { CLOSE_LATE_SECONDS } from "@/lib/calls";
import { ACCEPT_CLOSES_SECONDS, ASK_CLOSES_SECONDS, ASK_OPENS_SECONDS, choicesThatFit, COUNTDOWN_SECONDS, MIN_EXTENSION_MINUTES, WATCH_SECONDS } from "@/lib/extend/rules";
import { addedSaid, asksSaid, canBeAsked, choiceSaid, endedSaid, shownFor, smallSaid, typedSaid, waitingSaid, type MoreTimeSaid, type Shown } from "@/lib/extend/words";
import { JOINING_EVENT } from "@/components/connection-test";
import { formatDuration } from "@/lib/format";
import { LocalTime } from "@/components/local-time";
import { useDateLocale, usePageLanguage } from "@/components/page-language";
import { clockLineSaid, type RoomWords } from "@/lib/home/room-words";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { markInCall } from "@/lib/call-page/in-call-now";
import { justStarted, stillFromRing, takeStraightIn } from "@/lib/call-page/straight-in";
import { faceCheckPage } from "@/lib/safety/face-words";
import { EndCallSure } from "./end-call-sure";
import { CallStage } from "./call-stage";
import { QualityNotes } from "./quality-notes";

type Props = {
  callId: string;
  userName: string;
  startsAt: string;
  /** The call's end when the page was made. It moves when time is added; the screen follows it. */
  endsAt: string;
  opensAt: string;
  /** The server's clock when the page was made. Used to correct a wrong device clock. */
  serverNow: string;
  role: "host" | "customer";
  /** The other person, as this person knows them. */
  otherName: string;
  /** Zero for a free call. */
  pricePer15Cents: number;
  /** What the call charges: the host's time ("host", a booked call) or the time both were in ("together", an "available now" call). */
  billing: string;
  /** This call's booking was made under words that say "End call now" costs a customer his whole booked time. The button's question follows it, and so does the charge. */
  wholeBookingSaid: boolean;
  /**
   * Shown only while this person waits to join: before the room opens, and in the camera check.
   * For a host it is their private note about the customer (plans/32). It is never drawn next to
   * the call itself: the call screen can share the screen, and the note must not be on it.
   */
  whileWaiting?: ReactNode;
  /**
   * For the customer of a call paid by card: "$40.00 is held on your card. You are charged after the call."
   * (plans/63-three-small-decisions.md). Shown while waiting, and only until the booked start by this screen's own
   * clock: a camera check left open past the start no longer says it.
   */
  heldWords?: string | null;
  /**
   * What the page says before the room opens, in the reader's language (the area "call"; plans/171, piece 2k):
   * "Loading…", "Opens <when></when>" and "The room opens in {clock}."
   */
  before: { loading: string; opens: string; opensIn: string };
  /** The bar of "more time" in the reader's language: its own words and what more time costs (the areas "more-time" and "more-time-terms"; plans/171, piece 2m). */
  moreTime: MoreTimeSaid;
  /**
   * The room's own sentences in the reader's language, for a customer and a host alike (the area "room";
   * plans/171, piece 2l), and three that stand in another area and are read from there: "This call has ended."
   * (the area "call"), "One moment…" and "Try again" (the area "app"), and "Do the face check", the button a host
   * is shown when a face check is needed first (the area "safety-app", which the apps carry too; part 4, piece 4g).
   */
  said: { room: RoomWords; ended: string; oneMoment: string; tryAgain: string; faceCheck: string };
  /**
   * A call now that is paid for after the call (plans/85-call-now-pay-after.md): it has no fixed length. Its end
   * moves by itself, later or sooner; the screen shows how long the call has run, when it ends and why, and a
   * 2-minute countdown that always has its reason. The price, written out: "$20.00" and "$1.33".
   */
  payAfter?: { per15: string; perMinute: string; /** How the call stood when the page was made: shown until the screen's own first answer. */ first?: Live["payAfter"] } | null;
};

type Connection = { token: string; serverUrl: string };

/** What the server says about the call near its end (see /api/calls/[id]/live). */
type Live = {
  endsAt: string;
  serverNow: string;
  cancelled: boolean;
  safetyEnded: boolean;
  /** The request for more time that is waiting. Not `ready` while its money is still being held. */
  extension: { id: string; minutes: number; priceCents: number; currency?: string; ready: boolean } | null;
  lastExtension: { id: string; minutes: number; status: string } | null;
  /** For the customer, while the server's clock says asking is open: how many more minutes fit. */
  addTime: { fits: number; pricePer15Cents: number; membershipCovers?: number; currency?: string } | null;
  /** For a call that is paid for afterwards: why it ends where it ends, and the booked thing it will run into. */
  payAfter?: { ends: { why: EndsWhy; nextAt: string | null } | null; ahead: { at: string; why: "host_next" | "customer_next"; nextAt: string } | null } | null;
};

const POLL_MS = 2_000;
/** How long the clock stays in view after a press on its small button (plans/114-clock-out-of-sight.md). */
const CLOCK_LOOK_MS = 6_000;
/** A call that is paid for afterwards is asked about all through the call, this often: its end and the reason for it can change at any time. */
const SLOW_POLL_MS = 15_000;

/** A time of day as this browser writes it, "1:58 PM", or as the page's language does where the browser speaks another (plans/171, part 2, rule 7). */
function timeOfDay(at: number | string, locale: string | undefined): string {
  return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(new Date(at));
}

/**
 * The customer's side of adding time: the choices that fit, each with its
 * price, and a box for another number of minutes. Its sentences, and how each
 * choice is paid, are the one set the phone app is sent too (src/lib/extend/words.ts).
 */
function AddTime(props: { said: MoreTimeSaid; fits: number; pricePer15Cents: number; membershipCovers?: number; currency?: string; busy: boolean; onAsk: (minutes: number, shown?: Shown) => void }) {
  const [other, setOther] = useState(false);
  const [typed, setTyped] = useState("");
  const { said } = props;
  const paid = props.pricePer15Cents > 0;
  // (A call booked with a membership: a request the membership covers is paid from it; a longer one by card, all of it.)
  const choices = { fits: props.fits, pricePer15Cents: props.pricePer15Cents, membershipCovers: props.membershipCovers, currency: props.currency };
  const button = "rounded border border-blue-600 px-3 py-1.5 text-sm font-medium text-blue-600 disabled:opacity-50";
  if (props.fits < MIN_EXTENSION_MINUTES) {
    return <p className="text-sm opacity-80">{said.words.noRoom}</p>;
  }
  const typedMinutes = Number(typed);
  const typedOk = Number.isInteger(typedMinutes) && typedMinutes >= MIN_EXTENSION_MINUTES && typedMinutes <= props.fits && canBeAsked(choices, typedMinutes);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">{said.words.title}</span>
        {choicesThatFit(props.fits).filter((minutes) => canBeAsked(choices, minutes)).map((minutes) => (
          <button key={minutes} type="button" disabled={props.busy} onClick={() => props.onAsk(minutes, shownFor(choices, minutes))} className={button}>
            {choiceSaid(said, choices, minutes)}
          </button>
        ))}
        {!other ? (
          <button type="button" disabled={props.busy} onClick={() => setOther(true)} className={button}>
            {said.words.other}
          </button>
        ) : (
          <span className="flex items-center gap-2 text-sm">
            <input
              dir="ltr"
              type="number"
              inputMode="numeric"
              min={MIN_EXTENSION_MINUTES}
              max={props.fits}
              step={1}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              aria-label={said.words.otherLabel}
              className="w-20 rounded border border-neutral-400 bg-transparent px-2 py-1"
            />
            <span>{typedSaid(said, choices, paid && typedOk ? typedMinutes : null)}</span>
            <button type="button" disabled={props.busy || !typedOk} onClick={() => props.onAsk(typedMinutes, shownFor(choices, typedMinutes))} className={button}>
              {said.words.ask}
            </button>
          </span>
        )}
      </div>
      <p className="mt-1 text-xs opacity-70">{smallSaid(said, choices)}</p>
    </div>
  );
}


const alwaysValid = () => true;
const neverValid = () => false;

/**
 * Whether this browser has blocked the microphone for the site (plans/153-after-a-call-less-to-read.md, part 3; the
 * founder, 20 December 2026: "To join the call, you must enable your microphone", and "Join call" greyed out until
 * then). Followed while the page is open: allowing it in the browser's own box lights the button without a reload.
 * A browser that cannot be asked is taken as not blocked, as before. The camera is never needed to join.
 */
function useMicrophoneBlocked(): boolean {
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    let over = false;
    let status: PermissionStatus | null = null;
    const read = () => {
      if (!over && status) setBlocked(status.state === "denied");
    };
    void navigator.permissions
      ?.query({ name: "microphone" as PermissionName })
      .then((found) => {
        if (over) return;
        status = found;
        read();
        found.addEventListener("change", read);
      })
      .catch(() => {});
    return () => {
      over = true;
      status?.removeEventListener("change", read);
    };
  }, []);
  return blocked;
}

/**
 * The camera and microphone check before joining. Kept apart, and given the
 * same settings every time, because the page around it redraws every second
 * for the clock: handed fresh settings each second, the video library would
 * switch the camera off and on again each time.
 */
const Lobby = memo(function Lobby(props: { userName: string; joining: boolean; words: RoomWords; onJoin: (values: LocalUserChoices) => void; onProblem: (text: string) => void }) {
  const { onJoin, onProblem, words } = props;
  const language = usePageLanguage();
  // The newest handlers and sentences, without changing what the video library is given.
  const handlers = useRef({ onJoin, onProblem, words, language });
  useEffect(() => {
    handlers.current = { onJoin, onProblem, words, language };
  });
  const defaults = useMemo(() => ({ username: props.userName, videoEnabled: true, audioEnabled: true }), [props.userName]);
  const submit = useCallback((values: LocalUserChoices) => handlers.current.onJoin(values), []);
  // (A browser that refuses the camera or the microphone is not a problem to read about, "Permission denied". Where
  // the browser says that it blocks the microphone, the sentence below says what is needed to join. Where it does not
  // say so (it cannot be asked, or it was the camera): one short sentence for the two.)
  const problem = useCallback((error: Error) => {
    // (What went wrong is the browser's own text, in the browser's own words.)
    if (error.name !== "NotAllowedError") return handlers.current.onProblem(say(handlers.current.words.devicesProblem, { problem: error.message }, handlers.current.language));
    void (navigator.permissions?.query({ name: "microphone" as PermissionName }) ?? Promise.reject(new Error("cannot be asked")))
      .then(
        (found) => found.state === "denied",
        () => false,
      )
      .then((blocked) => (blocked ? undefined : handlers.current.onProblem(handlers.current.words.devicesRefused)));
  }, []);
  const microphoneBlocked = useMicrophoneBlocked();
  return (
    <div className="mt-4 max-w-xl" data-lk-theme="default">
      {microphoneBlocked ? (
        <p role="alert" className="mb-2 rounded border border-amber-500 px-3 py-2 text-sm" data-microphone-needed>
          {words.microphoneNeeded}
        </p>
      ) : null}
      {/* (The video library greys the button out while what it is given does not hold.) The words on its three
          buttons are handed to it: left alone, it writes "Microphone" and "Camera" in English by itself. */}
      <PreJoin defaults={defaults} persistUserChoices={false} onValidate={microphoneBlocked ? neverValid : alwaysValid} onSubmit={submit} onError={problem} joinLabel={props.joining ? words.joining : words.join} micLabel={words.microphone} camLabel={words.camera} />
    </div>
  );
});

export function CallRoom(props: Props) {
  // The language of the page: the sentences before the room opens are said in it (plans/171, piece 2k), and the
  // room's own (piece 2l).
  const language = usePageLanguage();
  const W = props.said.room;
  const said = useMemo<RoomSaid>(() => ({ room: W, language }), [W, language]);
  // Clock times follow the language of the page (plans/171, part 2, rule 7): the browser's own way in English.
  const locale = useDateLocale();
  const startsAt = Date.parse(props.startsAt);
  const opensAt = Date.parse(props.opensAt);
  // The call's end as far as this screen knows. It only ever moves later (when time is added).
  const [endsAt, setEndsAt] = useState(() => Date.parse(props.endsAt));
  const knownEnd = useRef(Date.parse(props.endsAt));
  // During the call the clock is out of sight, so that nothing counts beside the conversation. A press on its small
  // button shows it until this moment (by the screen's own "now").
  const [clockUntil, setClockUntil] = useState<number | null>(null);
  // What the clock said at that press, for a screen reader: said once, not again each second.
  const [clockSaid, setClockSaid] = useState("");
  // Whether the keyboard was on that button when the countdown took its place: the countdown then takes the keyboard,
  // so that the way to "Add time" is not lost in the last 2 minutes.
  const clockHadKeys = useRef(false);
  // How many minutes were just added: the bar says so for a moment, in the reader's language (plans/171, piece 2m).
  const [added, setAdded] = useState<number | null>(null);
  const moreTime = props.moreTime;
  /** Takes over a later end from the server. The end never moves back. */
  const isPayAfter = Boolean(props.payAfter);
  const followEnd = useCallback((serverEnd: number) => {
    // A call that is paid for afterwards goes on by itself, and is over sooner once both have left: its end is
    // simply the server's, and no news is made of it (plans/85, decision 6: neither notices).
    if (isPayAfter) {
      if (serverEnd === knownEnd.current || Number.isNaN(serverEnd)) return;
      knownEnd.current = serverEnd;
      setEndsAt(serverEnd);
      return;
    }
    if (!(serverEnd > knownEnd.current)) return;
    setAdded(Math.round((serverEnd - knownEnd.current) / 60_000));
    knownEnd.current = serverEnd;
    setEndsAt(serverEnd);
  }, [isPayAfter]);
  const closesAt = endsAt + CLOSE_LATE_SECONDS * 1000;

  // "now" follows the server's clock, not the device's. Null until the page is live in the browser.
  const [now, setNow] = useState<number | null>(null);
  // How far this device's clock is from the server's. First estimated when the
  // page loads, then measured more precisely when the person joins.
  const [clockOffset, setClockOffset] = useState<number | null>(null);
  // The same reading of the server's clock, for the background notes about connection quality.
  const offsetNow = useRef(0);
  const serverNow = useCallback(() => Date.now() + offsetNow.current, []);
  useEffect(() => {
    const offset = clockOffset ?? Date.parse(props.serverNow) - Date.now();
    offsetNow.current = offset;
    const update = () => setNow(Date.now() + offset);
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [props.serverNow, clockOffset]);

  const [choices, setChoices] = useState<LocalUserChoices | null>(null);
  const [connection, setConnection] = useState<Connection | null>(null);
  // While this tab is in the call, the frame around the page does not draw the page anew by itself (plans/184).
  const connected = connection !== null;
  useEffect(() => {
    markInCall(connected);
    return () => markInCall(false);
  }, [connected]);
  const [joining, setJoining] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  /** The join check asked for a face check first: the link to its page is shown with the sentence. */
  const [faceCheck, setFaceCheck] = useState(false);
  const [takenOver, setTakenOver] = useState(false);
  /** The connection dropped without this person leaving, and the server is being asked where the call stands. */
  const [askingAfterDrop, setAskingAfterDrop] = useState(false);
  // "End call now": this person leaves at once, whatever happens next. Kept here, not inside the
  // call screen, so that if the call could not be ended for the other person, that is still shown (with
  // a way to try again) after this person is out of the room.
  const router = useRouter();
  // What comes after a call. A customer first sees her calendar, "Next call with …" (plans/157-next-call-first.md);
  // that page decides whether it is for this call, and sends him on to the call's page when it is not. A host
  // goes to the call's page.
  const after = props.role === "customer" ? `/calls/${props.callId}/next` : `/calls/${props.callId}/results`;
  const [ending, setEnding] = useState<"no" | "busy" | "failed">("no");
  /** The join check's word that the other person is in this call already (in its room, or in it since the booked start): "End call now, for both" is offered from the start. */
  const [otherCame, setOtherCame] = useState(false);
  async function endNow() {
    setEnding("busy");
    setConnection(null);
    const ended: string | null = await fetch(`/api/calls/${props.callId}/end-now`, { method: "POST" })
      .then(async (r) => (r.ok ? String((await r.json()).ended) : null))
      .catch(() => null);
    // The other person has never been in the room: nothing was ended (src/lib/safety/calls.ts). This person is out
    // of the room, as after "Step out", and the screen is back at "Join call".
    if (ended === "nobody") setEnding("no");
    // On to what comes after a call (`after`): the stars, and "Report" and "Block" (plans/153-after-a-call-less-to-read.md).
    else if (ended !== null) router.push(after);
    else setEnding("failed");
  }

  // --- Near the end: the countdown, and adding time -------------------------------------------
  const [live, setLive] = useState<Live | null>(null);
  // The other person pressed "End call now" while this one was in the call, or had been in it on this page: on to
  // the call's page, as the presser's own screen goes there (plans/51, decision 25; plans/153). It follows
  // what the server says about the call, however that was learnt (after being put out of the room, or by the
  // screen's own asking near the end), and only while this screen is still open. Once; the link stays as a way on.
  const entered = useRef(false);
  const sentOn = useRef(false);
  const endedForBoth = Boolean(live?.safetyEnded && !live.cancelled);
  useEffect(() => {
    if (!endedForBoth || !entered.current || ending !== "no" || sentOn.current) return;
    sentOn.current = true;
    router.push(after);
  }, [endedForBoth, ending, after, router]);
  /** The end this screen has asked the server about one last time. The call only ends on screen once that is done. */
  const [checkedEnd, setCheckedEnd] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);
  const [answering, setAnswering] = useState(false);
  const [myRequest, setMyRequest] = useState<string | null>(null);
  const [extendNotice, setExtendNotice] = useState<string | null>(null);
  // Whether the request being sent is paid by card (so the wait is for the bank), or from a membership or free (nothing to wait for).
  const [askingByCard, setAskingByCard] = useState(false);

  // Answers can arrive out of order. One that was asked for before an answer already on screen is
  // dropped: otherwise a slow, older answer could put a request back on screen after it was accepted,
  // and it would stay there, because the screen stops asking once the end has moved.
  const asked = useRef(0);
  const shown = useRef(0);

  /** Asks the server where the call stands. A later end is taken over; the end never moves back. Returns the server's answer, or null when there was none. */
  const refresh = useCallback(async (): Promise<Live | null> => {
    const order = ++asked.current;
    const control = new AbortController();
    const giveUp = setTimeout(() => control.abort(), 4_000);
    try {
      const sentAt = Date.now();
      const response = await fetch(`/api/calls/${props.callId}/live`, { cache: "no-store", signal: control.signal });
      const receivedAt = Date.now();
      if (!response.ok) return null;
      const body = (await response.json()) as Live;
      if (order < shown.current) return body;
      shown.current = order;
      // A quick answer is also the best reading of the server's clock there is: keep this screen's clock on it,
      // so the countdown and the last seconds for asking and accepting match what the server will allow.
      if (receivedAt - sentAt < 1_000) {
        const measured = Date.parse(body.serverNow) - receivedAt;
        setClockOffset((known) => (known !== null && Math.abs(known - measured) < 300 ? known : measured));
      }
      setLive(body);
      followEnd(Date.parse(body.endsAt));
      return body;
    } catch {
      // The next ask tries again.
      return null;
    } finally {
      clearTimeout(giveUp);
    }
  }, [props.callId, followEnd]);

  const roomOpen = now !== null && now >= opensAt;
  const watching = roomOpen && now < closesAt && endsAt - now <= WATCH_SECONDS * 1000;
  useEffect(() => {
    if (!watching) return;
    const first = setTimeout(() => void refresh(), 0);
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [watching, refresh]);
  // A call that is paid for afterwards: asked about from the moment the room is open, so that both read when it
  // ends and why from the first second (decision 14), and follow an end that moves.
  const watchingSlowly = isPayAfter && roomOpen && now < closesAt && !watching;
  useEffect(() => {
    if (!watchingSlowly) return;
    const first = setTimeout(() => void refresh(), 0);
    const timer = setInterval(() => void refresh(), SLOW_POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [watchingSlowly, refresh]);

  // When the clock reaches the end, ask the server once more before ending the call on screen: the
  // host may have added time a moment ago, and a slow connection must not cut anyone off from that.
  const lastCheck = useRef<number | null>(null);
  const timeUp = now !== null && now >= closesAt;
  useEffect(() => {
    if (!timeUp || lastCheck.current === endsAt) return;
    lastCheck.current = endsAt;
    const checking = endsAt;
    // Asked once per end, and never cancelled: without an answer the call would not end on screen.
    // The call only ends on screen when the server has answered (a later end in that answer is taken
    // over above, and the call goes on). A server that cannot be reached is asked again for half a
    // minute by the clock (however long each try takes to give up); only then is the call taken to be over.
    const settle = async () => {
      const giveUpAt = Date.now() + 30_000;
      while (!(await refresh()) && Date.now() < giveUpAt) await new Promise((resolve) => setTimeout(resolve, 1_500));
      setCheckedEnd(checking);
    };
    setTimeout(() => void settle(), 0);
  }, [timeUp, endsAt, refresh]);

  // "10 minutes added." is news for a moment, not for the rest of the call.
  useEffect(() => {
    if (added === null) return;
    const timer = setTimeout(() => setAdded(null), 20_000);
    return () => clearTimeout(timer);
  }, [added]);

  async function askFor(minutes: number, shown?: Shown) {
    setAsking(true);
    setAskingByCard(props.pricePer15Cents > 0 && shown?.paidFrom !== "membership");
    setExtendNotice(null);
    try {
      const response = await fetch(`/api/calls/${props.callId}/extend`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ minutes, shown }) });
      const body = await response.json().catch(() => ({}));
      if (response.ok) setMyRequest(body.extensionId);
      else setExtendNotice(body.error ?? moreTime.words.couldNot);
    } catch {
      setExtendNotice(moreTime.words.notReachedAsking);
    } finally {
      await refresh();
      setAsking(false);
    }
  }

  async function answer(extensionId: string, accept: boolean) {
    setAnswering(true);
    setExtendNotice(null);
    try {
      const response = await fetch(`/api/calls/${props.callId}/extend/answer`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ extensionId, accept }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) setExtendNotice(body.error ?? moreTime.words.didNotWork);
    } catch {
      setExtendNotice(moreTime.words.notReachedAnswering);
    } finally {
      await refresh();
      setAnswering(false);
    }
  }

  async function join(values: LocalUserChoices, stillWanted?: () => boolean) {
    // A connection check that is still running stops at once. Joining does not wait for anything to do with it.
    window.dispatchEvent(new Event(JOINING_EVENT));
    setJoining(true);
    setNotice(null);
    setFaceCheck(false);
    try {
      const response = await fetch(`/api/calls/${props.callId}/token`, { method: "POST" });
      const receivedAt = Date.now();
      const body = await response.json();
      if (!response.ok) {
        setNotice(body.error ?? W.couldNotJoin);
        // No entry before a face check (plans/62-stand-in-hosts.md, part 4): the way to it is shown under the sentence.
        setFaceCheck(body.why === "face_check");
        return;
      }
      // (Straight in from the ring only: the person turned away while the server was asked. Nothing is connected.)
      if (stillWanted && !stillWanted()) return;
      // The server's answer carries its clock, read just before the answer was sent. (Not "halfway through
      // the round trip": the join check can take many seconds, and the clock would then run that much ahead.)
      setClockOffset(Date.parse(body.serverNow) - receivedAt);
      // The join check knows the call's end as it is now (time may have been added since the page was made).
      followEnd(Date.parse(body.endsAt));
      setChoices(values);
      entered.current = true;
      setOtherCame(body.otherCame === true);
      setConnection({ token: body.token, serverUrl: body.serverUrl });
    } catch {
      setNotice(W.notReached);
    } finally {
      setJoining(false);
    }
  }

  // Straight in from the ring (plans/151, part 2). A call now is like a phone call: whoever comes here from "Accept"
  // or from the waiting line is in the call at once, camera and microphone on, with no check screen and no "Join
  // call". Once, only on a page that is in view, and only when the call has just started; everything else sees the
  // check screen as before. The check screen is also the safety net: the camera and the microphone are asked for
  // BEFORE anything is connected (a connected call counts for the payment even with no sound), and a "no" from the
  // browser, from a device or from the server's join check ends on the check screen with its sentence.
  const [straightIn, setStraightIn] = useState(false);
  const straightTried = useRef(false);
  // Whether this page is still the one on screen, and whether it has been out of view at any moment since it opened.
  const onPage = useRef(true);
  const wentAway = useRef(false);
  useEffect(() => {
    onPage.current = true;
    const seen = () => {
      if (document.visibilityState !== "visible") wentAway.current = true;
    };
    seen();
    document.addEventListener("visibilitychange", seen);
    return () => {
      onPage.current = false;
      document.removeEventListener("visibilitychange", seen);
    };
  }, []);
  useEffect(() => {
    if (straightTried.current) return;
    straightTried.current = true;
    const markedAt = takeStraightIn(props.callId);
    if (markedAt === null || wentAway.current || !justStarted(startsAt, Date.parse(props.serverNow))) return;
    // Asked again after every wait: the page is still open, was in view the whole time, and the call was only just answered.
    const stillWanted = () => onPage.current && !wentAway.current && stillFromRing(markedAt, Date.now());
    const go = async () => {
      // (Set before the first wait, so it is known by the time the check screen would first be drawn.)
      setStraightIn(true);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
        for (const track of stream.getTracks()) track.stop();
      } catch (error) {
        // (A refusal is not said as a problem, "Permission denied": the check screen says what is needed to join.)
        if (!(error instanceof Error && error.name === "NotAllowedError")) setNotice(error instanceof Error ? say(W.devicesProblem, { problem: error.message }, language) : W.devicesNotAvailable);
        setStraightIn(false);
        return;
      }
      // Gone to another tab or page while the browser was asked, or the question stood too long: no camera
      // switches on behind his back, and the server is not asked for a way in. The check screen waits.
      if (!stillWanted()) return setStraightIn(false);
      await join({ username: props.userName, videoEnabled: true, audioEnabled: true, videoDeviceId: "", audioDeviceId: "" }, stillWanted);
      setStraightIn(false);
    };
    void go();
    // Once, when the page starts: what it reads is as the page was made.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onDisconnected(reason?: DisconnectReason) {
    setConnection(null);
    if (reason === DisconnectReason.DUPLICATE_IDENTITY) {
      setTakenOver(true);
    } else if (reason !== DisconnectReason.CLIENT_INITIATED) {
      setNotice(isPayAfter ? say(W.disconnectedHangsUp, { seconds: PAY_AFTER.goneSeconds }, language) : W.disconnected);
      // The other person may have ended the call for both ("End call now"), or it may have been cancelled: the
      // server is asked at once, and until it has answered nothing is offered (not "join again"). If it says the
      // call has ended, this screen says so; if it cannot be reached for half a minute, the camera check comes back.
      setAskingAfterDrop(true);
      const settle = async () => {
        // A server that cannot be reached is asked again for half a minute before the camera check is offered once more.
        const giveUpAt = Date.now() + 30_000;
        while (!(await refresh()) && Date.now() < giveUpAt) await new Promise((resolve) => setTimeout(resolve, 1_500));
        setAskingAfterDrop(false);
      };
      void settle();
    }
  }

  // A call that is paid for afterwards is over on this screen: the page is read again, once. If his bank said no
  // during the call, it then shows that the amount is being worked out, and after that the step to pay it,
  // without a reload by hand (plans/85, decision 8).
  const over = now !== null && ((now >= closesAt && checkedEnd === endsAt) || Boolean(live?.cancelled) || Boolean(live?.safetyEnded));
  useEffect(() => {
    if (over && isPayAfter) router.refresh();
  }, [over, isPayAfter, router]);
  // A call whose time has run out: on to the call's page by itself, where the stars are (plans/125-stars-at-once.md;
  // the founder, 14 December 2026: "as the call ends ... the rating box thing comes out automatically"). Only for
  // someone who was in the call on this screen, and once; the link stays as a way on. (A call ended with "End call
  // now" is sent on above; a call paid for afterwards stays here, where the step to pay it comes.)
  const sentToResults = useRef(false);
  useEffect(() => {
    if (!over || endedForBoth || live?.cancelled || isPayAfter || ending !== "no" || !entered.current || sentToResults.current) return;
    sentToResults.current = true;
    router.push(after);
  }, [over, endedForBoth, live?.cancelled, isPayAfter, ending, after, router]);

  if (now === null) return <p className="mt-10 opacity-70">{props.before.loading}</p>;

  // The way on after a call, however it ended: what comes after it (`after`; for a customer "Next call with …"
  // first, which sends him on to the call's page whenever it is not for this call, or he still owes for it).
  const resultsLink = (
    <Link href={after} className="underline underline-offset-2">
      {W.results}
    </Link>
  );

  // Over on screen only once the server has confirmed this end (see the last check above), or said the call was stopped.
  if ((now >= closesAt && checkedEnd === endsAt) || live?.cancelled || live?.safetyEnded) {
    return (
      <section className="mt-10">
        <p className="text-lg">{props.said.ended}</p>
        <p className="mt-2">{resultsLink}</p>
      </section>
    );
  }

  // The clock has reached the end and the server is being asked one last time. Someone who is in the
  // call stays in it for that moment; anyone else just waits for the answer.
  if (now >= closesAt && !connection) return <p className="mt-10 opacity-70">{props.said.oneMoment}</p>;
  if (askingAfterDrop && !connection) return <p className="mt-10 opacity-70">{props.said.oneMoment}</p>;

  // What is held on the customer's card: said until the booked start, and gone at that moment without a reload.
  const heldLine =
    props.heldWords && now < startsAt ? (
      <p className="mt-2 text-sm opacity-70" data-held>
        {props.heldWords}
      </p>
    ) : null;

  if (now < opensAt) {
    return (
      <section className="mt-10">
        {/* One line (the founder, 21 December 2026): the moment it opens, and the count only in the last hour. */}
        <p className="text-lg" data-opens>
          {opensAt - now > 3_600_000
            ? sentenceParts(props.before.opens, {}, { when: new Date(opensAt).toISOString() }, language).map((part, at) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={at} iso={part.time} /> : part.bold))
            : say(props.before.opensIn, { clock: formatDuration((opensAt - now) / 1000) }, language)}
        </p>
        {heldLine}
        {props.whileWaiting}
      </section>
    );
  }

  const secondsLeft = Math.max(0, (endsAt - now) / 1000);
  // A call that is paid for afterwards: when it ends and why, as the server reads it at this moment.
  const about = props.payAfter ? ((live ? live.payAfter : props.payAfter.first) ?? null) : null;
  // Its countdown never runs without its reason (decision 7): while the server has not said why the call ends (its
  // answers are late, say), the clock goes on counting up.
  const lastMinute = now >= startsAt && secondsLeft <= (isPayAfter ? PAY_AFTER_COUNTDOWN_SECONDS : COUNTDOWN_SECONDS) && !(isPayAfter && !about?.ends);
  // (One whole sentence each, "Time left 12:34", so that a language can put the clock where it belongs.)
  const clock =
    now < startsAt
      ? clockLineSaid(W, "startsIn", formatDuration((startsAt - now) / 1000), language)
      : lastMinute
        ? clockLineSaid(W, "endsIn", formatDuration(secondsLeft), language)
        : isPayAfter
          ? // No time left to show: none is fixed. How long the call has run.
            clockLineSaid(W, "running", formatDuration((now - startsAt) / 1000), language)
          : clockLineSaid(W, "timeLeft", formatDuration(secondsLeft), language);
  // Under the clock: when the call ends and why, or, beside the countdown, its reason.
  const whyWords = !props.payAfter
    ? null
    : lastMinute
      ? about?.ends
        ? countdownReasonSaid(said, { why: about.ends.why, role: props.role, other: props.otherName, nextAt: about.ends.nextAt ? timeOfDay(about.ends.nextAt, locale) : null })
        : null
      : ((about?.ends ? endsAtSaid(said, { why: about.ends.why, role: props.role, other: props.otherName, at: timeOfDay(endsAt, locale), nextAt: about.ends.nextAt ? timeOfDay(about.ends.nextAt, locale) : null }) : null) ??
        (about?.ahead ? endsAtSaid(said, { why: about.ahead.why, role: props.role, other: props.otherName, at: timeOfDay(about.ahead.at, locale), nextAt: timeOfDay(about.ahead.nextAt, locale) }) : null) ??
        goesOnSaid(said, props.role, props.payAfter.per15, props.payAfter.perMinute));
  const clockTime = (quiet: boolean) => (
    <p
      className={lastMinute ? "text-2xl font-semibold text-red-600" : "text-lg font-medium"}
      aria-live={lastMinute || quiet ? "off" : "polite"}
      role={lastMinute ? "timer" : undefined}
      tabIndex={lastMinute ? -1 : undefined}
      ref={(line) => {
        if (line && lastMinute && clockHadKeys.current) {
          clockHadKeys.current = false;
          line.focus();
        }
      }}
    >
      {clock}
    </p>
  );
  const whyLine = whyWords && (
    <p className={lastMinute ? "mt-1 font-semibold text-red-600" : "mt-1 text-sm opacity-80"} role={lastMinute ? "alert" : undefined} data-pay-after-why={lastMinute ? "countdown" : "line"}>
      {whyWords}
    </p>
  );
  const clockLine = (
    <div>
      {clockTime(false)}
      {whyLine}
    </div>
  );

  // In the call itself the clock line is only in view during the countdown, or for a moment after a press.
  const looking = clockUntil !== null && now < clockUntil;

  // Adding time. The customer may ask from 2 minutes before the end until 15 seconds before it;
  // the host may accept until 5 seconds before it. The server checks all of this again.
  const request = live?.extension ?? null;
  const mine = live?.lastExtension && live.lastExtension.id === myRequest ? live.lastExtension : null;
  const canAsk = props.role === "customer" && now >= startsAt && secondsLeft <= ASK_OPENS_SECONDS && secondsLeft > ASK_CLOSES_SECONDS && !request && live?.addTime;
  const addTimePanel = (
    <>
      {added !== null && <p className="mt-2 text-sm font-medium text-green-700">{addedSaid(moreTime, added)}</p>}
      {props.role === "customer" && request && (
        <p className="mt-2 text-sm" aria-live="polite">
          {request.ready ? waitingSaid(moreTime, request.minutes, props.otherName) : moreTime.words.checkingCard}
        </p>
      )}
      {props.role === "customer" && !request && mine && mine.status !== "accepted" && !extendNotice && (
        <p className="mt-2 text-sm" aria-live="polite">
          {endedSaid(moreTime, mine.status, props.otherName)}
        </p>
      )}
      {canAsk && live?.addTime && (
        <div className="mt-2">
          <AddTime said={moreTime} fits={live.addTime.fits} pricePer15Cents={live.addTime.pricePer15Cents} membershipCovers={live.addTime.membershipCovers} currency={live.addTime.currency} busy={asking} onAsk={askFor} />
        </div>
      )}
      {props.role === "customer" && asking && !request && <p className="mt-2 text-sm">{askingByCard ? moreTime.words.checkingCard : moreTime.words.asking}</p>}
      {props.role === "host" && request?.ready && (
        <div className="mt-2 flex flex-wrap items-center gap-3 rounded border border-blue-600 px-3 py-2" role="alert">
          <span className="font-medium">{asksSaid(moreTime, props.otherName, request.minutes, request.priceCents, request.currency)}</span>
          <button
            type="button"
            disabled={answering || secondsLeft <= ACCEPT_CLOSES_SECONDS}
            onClick={() => answer(request.id, true)}
            className="rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          >
            {moreTime.words.accept}
          </button>
          <button type="button" disabled={answering} onClick={() => answer(request.id, false)} className="rounded border border-neutral-500 px-3 py-1.5 text-sm disabled:opacity-50">
            {moreTime.words.decline}
          </button>
        </div>
      )}
      {extendNotice && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {extendNotice}
        </p>
      )}
    </>
  );

  if (takenOver) {
    return (
      <section className="mt-10">
        <p className="text-lg">{W.takenOver}</p>
        <p className="mt-2 text-sm opacity-70">{W.takenOverSmall}</p>
        <button
          type="button"
          className="mt-4 rounded bg-blue-600 px-4 py-2 font-medium text-white"
          onClick={() => setTakenOver(false)}
        >
          {W.useThisTab}
        </button>
      </section>
    );
  }

  if (ending !== "no") {
    return (
      <section className="mt-10">
        {ending === "busy" ? (
          <p className="text-lg">{W.ending}</p>
        ) : (
          <p role="alert" className="text-red-600">
            {W.endFailed}{" "}
            <button type="button" onClick={endNow} className="ms-2 rounded border border-red-600 px-3 py-1.5 text-sm">
              {props.said.tryAgain}
            </button>
          </p>
        )}
      </section>
    );
  }

  // On the way straight in: no check screen (it would take the camera a second time), only that it is joining.
  if (straightIn && (!connection || !choices)) {
    return (
      <p className="mt-10 opacity-70" data-straight-in>
        {W.joining}
      </p>
    );
  }

  if (!connection || !choices) {
    return (
      <section className="mt-6">
        {clockLine}
        {added !== null && <p className="mt-2 text-sm font-medium text-green-700">{addedSaid(moreTime, added)}</p>}
        {notice && (
          <p role="alert" className="mt-2 text-sm text-red-600">
            {notice}
          </p>
        )}
        {faceCheck && (
          <p className="mt-3 text-sm">
            <Link href={faceCheckPage(props.callId)} className="rounded bg-blue-600 px-4 py-2 font-medium text-white" data-face-check-link>
              {props.said.faceCheck}
            </Link>
          </p>
        )}
        {heldLine}
        {props.whileWaiting}
        <p className="mt-2 text-sm opacity-70">{W.check}</p>
        <Lobby userName={props.userName} joining={joining} words={W} onJoin={join} onProblem={setNotice} />
        {/* A call now cannot be cancelled once it is accepted (plans/151): whoever has not entered it can still end it. */}
        {isPayAfter && now >= startsAt ? (
          <EndCallSure disabled={joining} words={W} onYes={endNow} />
        ) : null}
      </section>
    );
  }

  return (
    // The call takes the whole window (plans/174-full-window-call.md): the page around it is out of sight for as long
    // as this box is on it (`.call-full` in globals.css), and what must be seen during a call lies over the top of the
    // video: the countdown of the last 2 minutes and "add time" by themselves, the clock on a press of its button.
    <section className="call-full">
      <div className="call-over">
        {lastMinute ? (
          <div className="call-over-box">{clockLine}</div>
        ) : (
          <div className="call-over-clock" data-call-clock={looking ? "shown" : "hidden"}>
            <div className="flex min-h-8 items-center gap-3">
              <button
                type="button"
                aria-label={W.showClock}
                title={W.showClock}
                aria-expanded={looking}
                onClick={() => {
                  setClockUntil(looking ? null : now + CLOCK_LOOK_MS);
                  setClockSaid(looking ? "" : clock);
                }}
                // Asked at the moment the button is taken away (a browser sends no "lost the keyboard" for that).
                ref={(button) => {
                  clockHadKeys.current = false;
                  return () => {
                    clockHadKeys.current = document.activeElement === button;
                  };
                }}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 6v6l4 2" />
                </svg>
              </button>
              {looking && clockTime(true)}
            </div>
            {/* That a call which is paid for afterwards has got its end, and why, is news and not a clock: it stays in view. */}
            {(looking || Boolean(about?.ends)) && whyLine}
            <span className="sr-only" aria-live="polite">
              {looking ? clockSaid : ""}
            </span>
          </div>
        )}
        {/* Empty for most of a call: the style sheet draws the box only when something is in it. */}
        <div className="call-over-box">{addTimePanel}</div>
      </div>
      <div className="h-full" data-lk-theme="default">
        <LiveKitRoom
          token={connection.token}
          serverUrl={connection.serverUrl}
          connect
          video={choices.videoEnabled}
          audio={choices.audioEnabled}
          options={{
            videoCaptureDefaults: { deviceId: choices.videoDeviceId || undefined },
            audioCaptureDefaults: { deviceId: choices.audioDeviceId || undefined },
          }}
          onDisconnected={onDisconnected}
          onError={(error) => setNotice(error.message)}
          style={{ height: "100%" }}
        >
          <CallStage otherName={props.otherName} words={W} onEndNow={endNow} otherCame={otherCame} hangsUp={isPayAfter ? PAY_AFTER.goneSeconds : null} endsIn={lastMinute ? secondsLeft : null} />
          <QualityNotes callId={props.callId} serverNow={serverNow} />
        </LiveKitRoom>
      </div>
    </section>
  );
}
