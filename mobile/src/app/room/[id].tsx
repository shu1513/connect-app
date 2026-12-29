import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { DisconnectReason } from "livekit-client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { askAt } from "@/ui/ask-box";
import type { AppCallLive, AppEnded, AppMoreTimeAnswered, AppMoreTimeAsked, AppPass, AppRoom } from "../../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { sameId } from "@/lib/book-rules";
import { PLAIN_HTTP_ALLOWED } from "@/lib/config";
import { useWatch } from "@/lib/here";
import { useLanguage, useWords } from "@/lib/language";
import { useSigns } from "@/ui/signs";
import { useCallScreen } from "@/lib/opening";
import { clockLine, isEnded, isLive, isMoreTimeAnswered, isMoreTimeAsked, isPass, isRoom, laterEnd, notTheMoment, payAfterLine, readRoomAgainAfterLoss, readRoomAgainAfterRefusal, roomPayAfter, saidEnd, timeOfDay } from "@/lib/room-rules";
import { isFaceCheckPage, openWebsite } from "@/lib/website";
import { InCall } from "@/room/in-call";
// The video kit's parts must be in place before anything of it is used.
import "@/room/kit";
import { Lobby } from "@/room/lobby";
import type { MoreTimeChoice } from "@/room/more-time";
import { BackLink, Button, Card, Loading, Notice, Page, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";
import { justStarted, stayedHere, takeStraightIn } from "@/lib/straight-in";

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * The call itself (plans/45-phone-apps/09-the-call.md): the check before entering, the call, and
 * its end. It is the same room the website enters: one person can be here and the other there.
 *
 * Nothing about who may enter is decided here. The app asks the server for an entry pass, and
 * the server's one join check answers (only a person of this call, only while the room is open
 * and, for a paid call, the money is held). Nothing about time or money is decided here either:
 * the clock on this screen follows the server's, and what is charged is counted by the server
 * from the video service's own messages.
 */
export default function RoomScreen() {
  const { id: given } = useLocalSearchParams<{ id?: string | string[] }>();
  const id = sameId(given);
  // A screen of its own for each call.
  return <OneRoom key={id} id={id} />;
}

function OneRoom({ id }: { id: string }) {
  const colors = useColors();
  const signs = useSigns();
  const watch = useWatch();
  // The call's own screen: while it is in front, "terms to accept" and "this copy is too old" wait (plans/184). What
  // this screen itself asks after a refusal counts at once.
  const askOpening = useCallScreen();
  // What this screen says by itself, in the language in effect (plans/171, piece 2l): the room's few own sentences
  // (the area "room"), and what the call's screen and every screen say too (the areas "call" and "app").
  const own = useWords("room");
  const callWords = useWords("call");
  const everyScreen = useWords("app");
  // The two buttons under the server's sentence when a face check is asked before a call (plans/62-stand-in-hosts.md,
  // part 4, decision 35), in the reader's language: the area "safety-app" (plans/171, part 4, piece 4g).
  const faceWords = useWords("safety-app");
  const language = useLanguage();
  const [room, setRoom] = useState<AppRoom | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  /** The entry pass while the person is in the call; null before, after, and whenever they are out of the room. */
  const [pass, setPass] = useState<AppPass | null>(null);
  /**
   * What the camera check on the screen says right now: the one place the choice lives. The call enters with
   * exactly this (nothing is copied when the pass arrives), so a camera or microphone switched off at any moment
   * the camera check can still be pressed is off in the call. Both off until a camera check has said otherwise.
   */
  const [choices, setChoices] = useState({ camera: false, microphone: false });
  const noteChoice = useCallback((wanted: { camera: boolean; microphone: boolean }) => {
    setChoices((was) => (was.camera === wanted.camera && was.microphone === wanted.microphone ? was : wanted));
  }, []);
  /**
   * Counts the camera checks that have left the screen. A "Join" belongs to the camera check it was pressed on:
   * if that one is gone when the pass arrives (the screen was left, or showed something else for a moment),
   * the pass is not used, and entering takes a fresh press on the camera check that is there now.
   */
  const lobbiesLeft = useRef(0);
  const lobbyLeft = useCallback(() => {
    lobbiesLeft.current++;
  }, []);
  const [joining, setJoining] = useState(false);
  // Straight in from the ring (plans/151, part 3): the screen that was ringing left a mark for this call. Taken
  // once, when this screen starts; the camera check then joins by itself as soon as the phone gives the camera and
  // the microphone, and is the check screen of before in every other case.
  const [fromRing, setFromRing] = useState(false);
  useEffect(() => {
    const take = () => setFromRing(takeStraightIn(id));
    take();
    // The app is put away before the camera check has joined: it joins nothing by itself afterwards.
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "background") setFromRing(false);
    });
    return () => listener.remove();
  }, [id]);
  const [notice, setNotice] = useState<string | null>(null);
  /**
   * The server asks for a face check before this call (plans/62-stand-in-hosts.md, part 4, decision 35): the page
   * of the website where it is done. While it is set, the sentence and a button to that page stand in place of the
   * camera check, so that the phone's camera is free for the browser.
   */
  const [facePage, setFacePage] = useState<string | null>(null);
  /** The page was opened from here, and entering has not been tried again since. */
  const faceCheckOpened = useRef(false);
  const [left, setLeft] = useState(false);
  const [takenOver, setTakenOver] = useState(false);
  /** "End call now": the person is out at once, whatever happens next; if it could not be ended for both, that is said, with a way to try again. */
  const [ending, setEnding] = useState<"no" | "busy" | "failed">("no");
  const [live, setLive] = useState<AppCallLive | null>(null);
  /** The end this screen has asked the server about one last time. The call only ends on the screen once that is done. */
  const [checkedEnd, setCheckedEnd] = useState<number | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [inFront, setInFront] = useState(false);
  /** The same, for an answer that arrives later to ask: is this screen still the one in front? */
  const front = useRef(false);
  /** Which visit to this screen this is. What began in an earlier visit (a question, a wait) is not used in a later one, even if the person is back. */
  const visit = useRef(0);
  /** "End call now" is being sent: a second press does not send it twice. */
  const endingNow = useRef(false);
  /** The sentences of "End call now", kept from the moment it was pressed: they are still needed if the room can no longer be read (a paused account, say). */
  const [endWords, setEndWords] = useState<{ ending: string; endFailed: string; tryAgain: string } | null>(null);
  /** The end the server is being asked about one last time (see "When the clock reaches the end" below). */
  const lastCheck = useRef<number | null>(null);
  /** The connection was lost, and the server is being asked where the call stands: nothing is offered until it has answered ("failed": it could not be asked). */
  const [checking, setChecking] = useState<"no" | "asking" | "failed">("no");
  /** The same, to read where the screen comes back in front; and the newest way of asking, for that moment. */
  const checkingNow = useRef<"no" | "asking" | "failed">("no");
  const markChecking = useCallback((value: "no" | "asking" | "failed") => {
    checkingNow.current = value;
    setChecking(value);
  }, []);
  const whereItStands = useRef<() => Promise<void>>(async () => {});
  /** "End call now" went through: the call's own screen (the stars, "Report" and "Block": plans/153) is opened, now or when the person is back on this screen. */
  const [toEnded, setToEnded] = useState(false);
  // The same when the OTHER person pressed it while this one was in the call, or had been in it on this screen
  // (plans/51, decision 25): once the server says the call was ended for both, on to the call's own screen.
  const entered = useRef(false);
  const endedForBoth = Boolean(live?.safetyEnded && !live.cancelled);
  useEffect(() => {
    if (endedForBoth && entered.current && ending === "no") setToEnded(true);
  }, [endedForBoth, ending]);
  const newest = useRef(0);
  const joiningNow = useRef(false);
  const path = `/api/app/calls/${id}`;

  // "Now" is the server's clock, carried on by a steady counter of the phone's: changing the phone's own clock
  // does not move it. It is set from every answer that brings the server's time.
  const clock = useRef<{ server: number; at: number; asked: number } | null>(null);
  const [now, setNow] = useState<number | null>(null);
  /** `at`: when the answer came in; `asked`: when its question was put. The answer to the question put last sets the clock: one that was long on its way does not set it back. */
  const setClock = useCallback((serverNow: string, at = performance.now(), asked = at) => {
    const server = Date.parse(serverNow);
    if (!Number.isFinite(server)) return;
    if (clock.current && asked < clock.current.asked) return;
    clock.current = { server, at, asked };
    setNow(server + performance.now() - at);
  }, []);
  useEffect(() => {
    const timer = setInterval(() => {
      if (clock.current) setNow(clock.current.server + performance.now() - clock.current.at);
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  /** The same reading of the server's clock at any moment, for the notes about the connection that the call sends in the background. */
  const serverNow = useCallback(() => (clock.current ? clock.current.server + performance.now() - clock.current.at : Date.now()), []);

  // The call's end as far as this screen knows. It only ever moves later (when time is added).
  const knownEnd = useRef(0);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  /** The end has just moved later: said for a moment, beside the clock that shows the new time. */
  const [added, setAdded] = useState(false);
  /**
   * A call now that is paid for after the call (plans/85-call-now-pay-after.md): its end moves by itself, later or
   * sooner, so the end the server says is taken as it is (`exact`), and a later end is no news to announce: the line
   * under the clock says when the call ends and why.
   */
  const anyEnd = useRef(false);
  /** When the question was put whose answer gave the end on the screen (the phone's steady counter). */
  const endAsked = useRef(0);
  /**
   * `asked`: when the question was put that this answer belongs to. The room, where the call stands and the entry
   * pass all say the end, and their answers can arrive out of order. For an end that may move sooner, an answer
   * to an older question than the one already followed is not used: it would put an end back that is no longer true.
   */
  const followEnd = useCallback((said: string, asked: number, exact = false) => {
    if (exact && asked < endAsked.current) return;
    endAsked.current = Math.max(endAsked.current, asked);
    const end = exact ? saidEnd(knownEnd.current, said) : laterEnd(knownEnd.current, said);
    if (end === knownEnd.current) return;
    // (Not the first end this screen learns: that one was not added to anything.)
    if (knownEnd.current !== 0 && !anyEnd.current) setAdded(true);
    knownEnd.current = end;
    setEndsAt(end);
  }, []);
  useEffect(() => {
    if (!added) return undefined;
    // News for a moment, not for the rest of the call.
    const timer = setTimeout(() => setAdded(false), 20_000);
    return () => clearTimeout(timer);
  }, [added]);

  /**
   * What the screen needs before anyone enters. Gives back whether Connect answered (with the room, or with a
   * refusal that the screen now shows): false only when it could not be reached, and what the screen holds about
   * the room is therefore as old as it was.
   */
  const load = useCallback(async (): Promise<boolean> => {
    if (!id) {
      setGone(true);
      return true;
    }
    const mine = ++newest.current;
    const askedAt = performance.now();
    const answer = await ask<AppRoom>(`${path}/room`);
    // (Overtaken by a newer reading: that one decides.)
    if (mine !== newest.current) return true;
    if (answer.ok && isRoom(answer.data) && answer.data.id === id) {
      setRoom(answer.data);
      setClock(answer.data.serverNow, performance.now(), askedAt);
      anyEnd.current = roomPayAfter(answer.data) !== null;
      followEnd(answer.data.endsAt, askedAt, anyEnd.current);
      setProblem(null);
      setGone(false);
    } else if (!answer.ok && answer.code === "not_found") {
      setRoom(null);
      setGone(true);
    } else if (!answer.ok && answer.code !== "unreachable") {
      // Not for this person as things stand (paused, signed out, this copy too old): the sentence, and the opening question says where they belong.
      setRoom(null);
      setGone(false);
      setProblem(answer.message);
      if (answer.code !== "paused") void askOpening();
    } else {
      setGone(false);
      setProblem(answer.ok ? unreachable() : answer.message);
      return false;
    }
    return true;
  }, [id, path, setClock, followEnd, askOpening]);

  // While the screen is in front. Leaving it, by any way, leaves the call: nobody is on camera with another screen in front.
  useFocusEffect(
    useCallback(() => {
      setInFront(true);
      front.current = true;
      visit.current++;
      void load();
      // The question "where does the call stand?" was still open when the person left: it is put again for this
      // visit. (Its old answer, if it still comes, is not used.) Until it is answered nothing is offered.
      if (checkingNow.current === "asking") void whereItStands.current();
      return () => {
        setInFront(false);
        front.current = false;
        newest.current++;
        setPass(null);
        // Another screen came in front of this one: straight in was for the first, unbroken visit only.
        setFromRing(false);
        // The last question about the end is put again when the screen is back in front.
        lastCheck.current = null;
      };
    }, [load]),
  );

  // --- Where the call stands, asked near its end and after a lost connection -------------------
  // Answers can arrive out of order: one asked before an answer already on the screen is not used.
  const asked = useRef(0);
  const shown = useRef(0);
  const refresh = useCallback(async (): Promise<AppCallLive | null> => {
    const order = ++asked.current;
    const sentAt = performance.now();
    const during = visit.current;
    const answer = await ask<AppCallLive>(`${path}/live`);
    const receivedAt = performance.now();
    if (!answer.ok || !isLive(answer.data)) return null;
    // An answer that arrives after the person has left this screen changes nothing on it, also if they are back by now.
    if (order < shown.current || !front.current || during !== visit.current) return answer.data;
    shown.current = order;
    // A quick answer is also the best reading of the server's clock there is.
    if (receivedAt - sentAt < 1_000) setClock(answer.data.serverNow, receivedAt, sentAt);
    setLive(answer.data);
    followEnd(answer.data.endsAt, sentAt, anyEnd.current);
    return answer.data;
  }, [path, setClock, followEnd]);

  const opensAt = room ? Date.parse(room.opensAt) : 0;
  const startsAt = room ? Date.parse(room.startsAt) : 0;
  const watching = inFront && room !== null && now !== null && endsAt !== null && now >= opensAt && now < endsAt && endsAt - now <= room.watchSeconds * 1000;
  const askEvery = room?.askEverySeconds ?? 2;
  useEffect(() => {
    if (!watching) return undefined;
    // Now (as soon as this has been drawn), and then at the server's pace.
    const first = setTimeout(() => void refresh(), 0);
    const timer = setInterval(() => void refresh(), askEvery * 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [watching, askEvery, refresh]);
  // A call that is paid for afterwards can get more time, or an earlier end, at any moment: the server is asked
  // for all of the call, at a slower pace while its end is not near (as the website's call screen does).
  const payAfter = room ? roomPayAfter(room) : null;
  const watchingSlowly = payAfter !== null && inFront && now !== null && endsAt !== null && now >= opensAt && now < endsAt && !watching;
  const askSlowly = payAfter?.askSeconds ?? 15;
  useEffect(() => {
    if (!watchingSlowly) return undefined;
    const first = setTimeout(() => void refresh(), 0);
    const timer = setInterval(() => void refresh(), askSlowly * 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [watchingSlowly, askSlowly, refresh]);

  // When the clock reaches the end, the server is asked once more before the call ends on the screen: time may have
  // been added a moment ago, and a slow connection must not cut anyone off from that. A server that cannot be
  // reached is asked again for half a minute; only then is the call taken to be over.
  const timeUp = inFront && now !== null && endsAt !== null && now >= endsAt;
  useEffect(() => {
    if (!timeUp || endsAt === null || lastCheck.current === endsAt) return;
    lastCheck.current = endsAt;
    const checking = endsAt;
    void (async () => {
      // By the phone's steady counter, so changing the phone's clock cannot stretch or cut the half minute. Only
      // while the screen is in front: left alone, it stops, and is begun afresh when the person comes back.
      const giveUpAt = performance.now() + 30_000;
      const during = visit.current;
      const here = () => front.current && during === visit.current;
      let answered = false;
      while (here() && !answered && performance.now() < giveUpAt) {
        // Each question has only the time that is left of the half minute: one that gets no answer does not hold
        // the screen past it.
        answered = (await Promise.race([refresh(), wait(Math.max(giveUpAt - performance.now(), 0)).then(() => null)])) !== null;
        if (!answered && here()) await wait(1_500);
      }
      if (here()) setCheckedEnd(checking);
    })();
  }, [timeUp, endsAt, refresh]);

  // --- More time (plans/45-phone-apps/09b-during-the-call.md, decision 4) ---------------------------
  // The choices, their prices, how each is paid and where a request stands all come with the answer above. The app
  // sends back what it was shown and reads the answer again; it holds no price and no rule, and shows no card sheet.
  /** The words of the choice that was pressed, while the press is on its way. */
  const [moreBusy, setMoreBusy] = useState<string | null>(null);
  const [answering, setAnswering] = useState(false);
  /** The server's sentence when a press was refused: the way or the price changed, the bank said no, it is too late. */
  const [moreNotice, setMoreNotice] = useState<string | null>(null);
  /** A press is being sent: a second one does not send twice. */
  const moreSending = useRef(false);

  async function askMore(choice: MoreTimeChoice) {
    if (moreSending.current) return;
    moreSending.current = true;
    const still = watch();
    setMoreNotice(null);
    setMoreBusy(choice.busy);
    // What the server said about this choice goes back with the press, exactly as it came.
    const answer = await ask<AppMoreTimeAsked>(`${path}/more-time`, { body: { minutes: choice.minutes, shown: choice.shown } });
    if (still() && !(answer.ok && isMoreTimeAsked(answer.data))) setMoreNotice(answer.ok ? unreachable() : answer.message);
    // Where the request stands now, and what can be asked next, is the server's to say.
    await refresh();
    moreSending.current = false;
    setMoreBusy(null);
  }

  async function answerMore(extensionId: string, accept: boolean) {
    if (moreSending.current) return;
    moreSending.current = true;
    const still = watch();
    setMoreNotice(null);
    setAnswering(true);
    const answer = await ask<AppMoreTimeAnswered>(`${path}/more-time-answer`, { body: { extensionId, accept } });
    if (still() && !(answer.ok && isMoreTimeAnswered(answer.data))) setMoreNotice(answer.ok ? unreachable() : answer.message);
    // The call's new end, if there is one, comes with this reading: the clock moves only when the server says so.
    await refresh();
    moreSending.current = false;
    setAnswering(false);
  }

  /**
   * Reads the room again before the camera check is offered (once more): what the screen read when it was opened
   * may no longer be true. Until the answer is there nothing is offered; if Connect cannot be reached, only asking
   * again is. Gives back whether the room was read.
   */
  const readRoomAgain = useCallback(async (): Promise<boolean> => {
    const during = visit.current;
    markChecking("asking");
    const read = await load();
    // The person left this screen meanwhile: the visit they are on reads the room for itself.
    if (!front.current || during !== visit.current) return false;
    markChecking(read ? "no" : "failed");
    return read;
  }, [load, markChecking]);

  /** Asks for an entry pass, and enters with what was chosen. */
  async function join(byItself = false) {
    if (joiningNow.current) return;
    joiningNow.current = true;
    // (A try the camera check made by itself, from the ring: it counts only if the app stays open until the answer.)
    const here = byItself ? stayedHere() : null;
    // Straight in is for the first try only: a camera check that comes after it (the person stepped out, or was
    // refused) waits for a press on "Join".
    setFromRing(false);
    const still = watch();
    const pressedOn = lobbiesLeft.current;
    setJoining(true);
    setNotice(null);
    setLeft(false);
    faceCheckOpened.current = false;
    const askedAt = performance.now();
    const answer = await ask<AppPass>(`${path}/enter`, { body: {} });
    const receivedAt = performance.now();
    joiningNow.current = false;
    setJoining(false);
    // The person left this screen while the pass was on its way: nothing is entered, and nothing of it is used.
    if (!still()) return;
    // The camera check this was pressed on is no longer the one on the screen: this answer belongs to it, not to
    // what is on the screen now. Nothing is entered (that takes a fresh press) and nothing is said (a refusal or a
    // failure of the old press is not shown on a new camera check). One thing is kept: a later end of the call,
    // if a pass brings one (time was added), so the screen does not take the call for over. Its clock is not
    // taken: it was read before the moment this screen has already reached.
    if (pressedOn !== lobbiesLeft.current || (here && !here())) {
      if (answer.ok && isPass(answer.data, { plain: PLAIN_HTTP_ALLOWED })) followEnd(answer.data.endsAt, askedAt, anyEnd.current);
      return;
    }
    // A face check is asked first: the sentence, and the button to its page, until the server lets this person in.
    setFacePage(!answer.ok && answer.code === "not_valid" && answer.page && isFaceCheckPage(answer.page) ? answer.page : null);
    if (answer.ok && isPass(answer.data, { plain: PLAIN_HTTP_ALLOWED })) {
      // The pass carries the server's clock and the call's end as they are now (time may have been added since).
      setClock(answer.data.serverNow, receivedAt, askedAt);
      followEnd(answer.data.endsAt, askedAt, anyEnd.current);
      // (Entered with `choices` as the camera check says them at the moment the call is drawn.)
      entered.current = true;
      setPass(answer.data);
    } else if (!answer.ok && answer.code === "not_found") {
      setGone(true);
    } else if (!answer.ok && answer.code !== "unreachable") {
      // Refused, in the server's own sentence (not open yet, over, not paid, calls paused across Connect, a paused account).
      setNotice(answer.message);
      if (answer.code !== "not_valid" && answer.code !== "switched_off" && answer.code !== "paused") void askOpening();
      // The room is no longer open to this person as the screen believes: it is read again before "Join" is offered
      // once more (it may no longer be ready, or no longer be this person's to read).
      if (readRoomAgainAfterRefusal(answer.code)) void readRoomAgain();
    } else {
      setNotice(answer.ok ? unreachable() : answer.message);
    }
  }

  /**
   * Opens the face check's page in the phone's browser, then tries to enter again: on an iPhone when the browser
   * sheet is closed, on Android (whose browser does not say when it is closed) when the app is back in front.
   * The server decides again whether she may enter; this screen only asks.
   */
  const joinAgain = useRef(join);
  useEffect(() => {
    joinAgain.current = join;
  });
  const tryAfterFaceCheck = useCallback(() => {
    if (!faceCheckOpened.current || !front.current) return;
    faceCheckOpened.current = false;
    void joinAgain.current();
  }, []);
  async function doFaceCheck() {
    if (!facePage) return;
    faceCheckOpened.current = true;
    await openWebsite(facePage);
    if (Platform.OS === "ios") tryAfterFaceCheck();
  }
  useEffect(() => {
    const listener = AppState.addEventListener("change", (now) => {
      if (now === "active") tryAfterFaceCheck();
    });
    return () => listener.remove();
  }, [tryAfterFaceCheck]);

  /** After a lost connection: the server is asked where the call stands. Without its answer nothing is offered but to ask again. */
  const askWhereItStands = useCallback(async () => {
    const during = visit.current;
    markChecking("asking");
    const answer = await refresh();
    // The person left this screen meanwhile: this answer decides nothing, also if they are back by now. The visit
    // they are on asks for itself (where the screen comes in front), and until then nothing is offered.
    if (!front.current || during !== visit.current) return;
    if (!answer) {
      markChecking("failed");
      return;
    }
    // A call that has really ended is said by the screen itself, as before. Otherwise the room is read again first:
    // this person may have been put out of it while the call goes on, and the old "ready" says nothing about now.
    if (readRoomAgainAfterLoss(answer)) {
      if (!(await readRoomAgain())) return;
    } else markChecking("no");
    if (room) setNotice(room.words.disconnected);
  }, [refresh, room, markChecking, readRoomAgain]);
  useEffect(() => {
    whereItStands.current = askWhereItStands;
  }, [askWhereItStands]);

  /** The connection ended without the person leaving. */
  const lost = useCallback(
    (reason?: DisconnectReason) => {
      setPass(null);
      if (reason === DisconnectReason.DUPLICATE_IDENTITY) setTakenOver(true);
      else if (reason !== DisconnectReason.CLIENT_INITIATED) {
        // The call may have been stopped by the other person, or its time may be up: the server is asked first,
        // and until it has answered nothing is offered (not "join again", and not the camera check).
        void askWhereItStands();
      }
    },
    [askWhereItStands],
  );

  function leave() {
    setNotice(null);
    setLeft(true);
    setPass(null);
  }

  async function endNow() {
    if (endingNow.current) return;
    endingNow.current = true;
    if (room) setEndWords({ ending: room.words.ending, endFailed: room.words.endFailed, tryAgain: room.words.tryAgain });
    setEnding("busy");
    // Out of the room at once, on this phone, whatever happens next.
    setPass(null);
    const answer = await ask<AppEnded>(`${path}/end-now`, { body: {} });
    endingNow.current = false;
    if (answer.ok && isEnded(answer.data) && !answer.data.ended) {
      // The other person has never been in the room: nothing was ended. Out of the room, as after "Step out".
      setEnding("no");
      setLeft(true);
    } else if (answer.ok && isEnded(answer.data)) {
      setEnding("no");
      // On to the three choices: now, or (if the person has gone to another screen meanwhile) when they are back on this one.
      setToEnded(true);
    } else if (!answer.ok && answer.code === "not_valid") {
      // "This call has not started yet": nothing to end.
      setEnding("no");
      setNotice(answer.message);
    } else {
      setEnding("failed");
    }
  }

  const toCall = useCallback(() => router.replace({ pathname: "/calls/[id]", params: { id } }), [id]);
  const back = () => (router.canGoBack() ? router.back() : toCall());

  // Not the moment for this screen (not open yet, unpaid, cancelled, over when it was opened, or the call's two
  // people may no longer act): the call's own page says which, and leads here again when the room is open. Whenever
  // there is no entry pass, the server's newest "not ready" wins, also for someone who was here before and comes back.
  // (`fresh`: the call's own screen is opened as the call ends. For a customer whose host can be booked it first
  // shows "Next call with …", her calendar alone: plans/157-next-call-first.md.)
  const notNow = room !== null && now !== null && notTheMoment({ ready: room.ready, opensAt, now, endsAt, inCall: pass !== null, live });
  useEffect(() => {
    if (toEnded && inFront) router.replace({ pathname: "/results", params: { call: id, fresh: "1" } });
    else if (notNow && inFront && ending === "no") toCall();
  }, [toEnded, notNow, inFront, ending, toCall, id]);
  // A call whose time has run out: on to its results by itself, where the stars are (plans/125-stars-at-once.md;
  // the founder, 14 December 2026: "as the call ends ... the rating box thing comes out automatically"). Only for
  // someone who was in the call on this screen; the button stays as a way on. (A call ended with "End call now"
  // goes to its own screen, above.)
  // (A call paid for afterwards stays here, as on the website: what it cost is still being worked out. Which kind of
  // call it is, is only known while the room's own answer is here.)
  const ranOut = now !== null && endsAt !== null && now >= endsAt && checkedEnd === endsAt && !live?.cancelled && !live?.safetyEnded && room !== null && payAfter === null;
  const wasIn = useRef(false);
  useEffect(() => {
    if (pass !== null) wasIn.current = true;
  }, [pass]);
  useEffect(() => {
    // (Never while "End call now" is on its way or has failed: that press has its own screen and its own "Try again".)
    if (ranOut && inFront && wasIn.current && !toEnded && ending === "no") router.replace({ pathname: "/results", params: { call: id, fresh: "1" } });
  }, [ranOut, inFront, toEnded, ending, id]);

  if (gone) {
    return (
      <Page title={callWords.notFoundTitle}>
        <Words soft>{callWords.notHere}</Words>
        <Button label={everyScreen.back} kind="plain" onPress={back} />
      </Page>
    );
  }
  // "End call now" comes before everything else, also before a room that can no longer be read (a paused
  // account can still end its call): until it is known that the call is ended for both, the way to try again must
  // not be hidden by anything.
  if (inFront && endWords && (ending === "busy" || toEnded)) return <Loading words={endWords.ending} />;
  if (inFront && endWords && ending === "failed") {
    return (
      <Page>
        <Notice>{endWords.endFailed}</Notice>
        <Button label={endWords.tryAgain} kind="danger" onPress={() => void endNow()} />
      </Page>
    );
  }
  if (!room || now === null || endsAt === null) {
    if (!problem) return <Loading />;
    // This screen has no bar at the top to go back with: beside "Try again" there is always a way out.
    return (
      <Page>
        <Notice>{problem}</Notice>
        <Button label={everyScreen.tryAgain} onPress={() => void load()} />
        <Button label={everyScreen.back} kind="plain" onPress={back} />
      </Page>
    );
  }
  const words = room.words;

  // With another screen in front, nothing of the call is drawn here at all: no camera check (which would switch
  // the camera on behind that screen), and no call.
  if (!inFront) return <View style={styles.fill} />;

  // Over on the screen only once the server has confirmed this end, or said the call was stopped.
  if ((now >= endsAt && checkedEnd === endsAt) || live?.cancelled || live?.safetyEnded) {
    return (
      <Page>
        <Words>{words.ended}</Words>
        {/* The way on after a call, however it ended: the call's own screen, as on the website (plans/153). */}
        <Button label={words.results} onPress={() => router.replace({ pathname: "/results", params: { call: id, fresh: "1" } })} />
      </Page>
    );
  }
  // The clock has reached the end and the server is being asked one last time. Someone in the call stays in it
  // for that moment; anyone else waits for the answer.
  if (now >= endsAt && !pass) return <Loading words={words.oneMoment} />;
  if (notNow) return <Loading />;
  if (checking === "asking") return <Loading words={words.oneMoment} />;
  if (checking === "failed") {
    // The server could not be asked where the call stands. The camera check is not offered on a guess: only asking again is.
    return (
      <Page>
        <Notice>{unreachable()}</Notice>
        <Button label={words.tryAgain} onPress={() => void askWhereItStands()} />
        <Button label={words.backToCall} kind="plain" onPress={toCall} />
      </Page>
    );
  }

  if (takenOver) {
    return (
      <Page>
        <Words>{words.takenOver}</Words>
        <Words soft>{words.takenOverSmall}</Words>
        <Button label={words.useThisPhone} onPress={() => setTakenOver(false)} />
      </Page>
    );
  }
  // Under the clock of a call that is paid for afterwards: when it ends and why, or, beside the countdown, its reason
  // (decisions 7 and 14). From the newest answer about where the call stands; until there is one, from the room's own.
  // It stands from the moment the room is entered, also in the minute before the start, as on the website.
  const about = payAfter ? payAfterLine(live ? live.payAfter : payAfter.first, timeOfDay) : null;
  // (The clock line is said whole from the app's own list: the words before the clock that the server sends are for a copy from before plans/171, piece 2l.)
  const shownClock = clockLine(own, { now, startsAt, endsAt, countdownSeconds: room.countdownSeconds, running: Boolean(payAfter), reasonKnown: payAfter ? Boolean(about?.countdown) : undefined }, language);
  // `whyInView`: the call has got its end (the server then also sends the countdown's reason). That is news, not a
  // clock, so its line stays in view while the clock itself is out of sight (plans/114-clock-out-of-sight.md).
  const line = { ...shownClock, why: about ? (shownClock.last ? about.countdown : about.line) : null, whyInView: Boolean(about?.countdown) };
  if (pass) {
    return (
      <View style={styles.fill}>
        <InCall
          key={pass.token}
          callId={id}
          other={room.other}
          pass={pass}
          choices={choices}
          words={words}
          clock={line}
          onLost={lost}
          onLeave={leave}
          onEndNow={() => void endNow()}
          hangsUp={payAfter?.goneSeconds ?? null}
          endsIn={shownClock.last && endsAt !== null && now !== null ? (endsAt - now) / 1000 : null}
          onProblem={setNotice}
          quality={room.quality}
          serverNow={serverNow}
          // More time is only spoken of near the call's end, while this screen is asking the server where the call
          // stands: what an earlier answer said is not shown once the asking has stopped.
          more={{
            shown: watching ? (live?.moreTime ?? null) : null,
            added: added ? words.timeAdded : null,
            notice: watching ? moreNotice : null,
            busy: moreBusy,
            answering,
            onAsk: (choice) => void askMore(choice),
            onAnswer: (extensionId, accept) => void answerMore(extensionId, accept),
          }}
        />
        {notice ? (
          <View style={styles.over} pointerEvents="box-none">
            <Pressable accessibilityRole="alert" accessibilityLabel={notice} onPress={() => setNotice(null)} style={[styles.overNotice, { backgroundColor: colors.notice, borderColor: colors.noticeLine }]}>
              <Text style={[styles.overWords, { color: colors.text }]}>{notice}</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <Page>
      <BackLink onBack={toCall} />
      <Text accessibilityRole={line.last ? "timer" : "header"} style={[styles.clock, { color: line.last ? colors.danger : colors.text }]}>
        {line.text}
      </Text>
      {line.why ? <Words soft={!line.last}>{line.why}</Words> : null}
      {problem ? <Notice>{problem}</Notice> : null}
      {notice ? <Notice>{notice}</Notice> : left ? <Words soft>{words.youLeft}</Words> : null}
      {room.about ? (
        // The host's private note about the customer, to read while she waits. Folded, and never drawn in the call itself.
        <Card>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: aboutOpen }} accessibilityLabel={room.about.title} onPress={() => setAboutOpen(!aboutOpen)} style={styles.fold}>
            <Text style={[styles.bold, { color: colors.text }]}>
              {signs.fold(aboutOpen)} {room.about.title}
            </Text>
          </Pressable>
          {aboutOpen ? <Words>{room.about.text}</Words> : null}
        </Card>
      ) : null}
      {facePage ? (
        // In place of the camera check, which would hold the camera the browser needs.
        <>
          <Button label={faceWords.faceCheck} disabled={joining} onPress={() => void doFaceCheck()} />
          <Button label={faceWords.faceCheckDone} kind="plain" disabled={joining} onPress={() => void join()} />
        </>
      ) : (
        <Lobby words={words} joining={joining} straight={fromRing && justStarted(startsAt, now ?? Date.parse(room.serverNow))} onChoice={noteChoice} onLeft={lobbyLeft} onJoin={(byItself) => void join(byItself === true)} />
      )}
      {/* A call now cannot be cancelled once it is accepted (plans/151): whoever has not entered it can still end it. */}
      {payAfter?.goneSeconds && now !== null && now >= startsAt ? <Button
          label={own.endCall}
          kind="plain"
          disabled={joining}
          onPress={() =>
            // Beside "Join call", a slip of the finger would end the call for both: the phone asks first.
            askAt(own.endSureTitle, undefined, [
              { text: own.endSureNo, style: "cancel" },
              // (The box's "yes" is the button's own name.)
              { text: own.endCall, style: "destructive", onPress: () => void endNow() },
            ])
          }
        /> : null}
      <Button label={words.backToCall} kind="plain" onPress={toCall} />
    </Page>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  clock: { fontSize: type.heading, fontWeight: "800", lineHeight: 28 },
  bold: { fontSize: type.body, fontWeight: "700", lineHeight: 22 },
  fold: { minHeight: 44, justifyContent: "center" },
  over: { position: "absolute", end: 16, start: 16, top: "38%" },
  overNotice: { borderWidth: 1, borderRadius: 16, padding: 16 },
  overWords: { fontSize: type.body, lineHeight: 22 },
});
