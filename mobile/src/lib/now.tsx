/**
 * A host's "available now" in the app, kept in one place above every screen
 * (plans/45-phone-apps/11-available-now.md, decisions 1, 3 and 6).
 *
 * In the app, "available now" follows the website's rule: it is on while the app is open at the
 * front. So this is not one screen's business: while a period that this phone started runs, the
 * app says "still here" as often as the server asks, whichever screen is in front; when the app
 * leaves the front it says "gone" for that period; and when it comes back it asks the server how
 * things stand and shows nothing from memory. The phone's "still here" may be late and its
 * "gone" may never be sent (a phone can stop an app without warning): the server's own 15
 * seconds decide, never this file.
 *
 * A period started somewhere else (a browser tab, another phone) is only shown: this phone's
 * being open does not keep it alive, and its leaving does not end it.
 *
 * While this phone is the place that keeps her available, a request makes it ring: the phone vibrates, and on a
 * phone that allows notifications it sounds (lib/phone-notices.ts), every few seconds until she has answered, put
 * the request aside with "Later", or its time is up (plans/90-call-request-ring.md). A phone that only shows a
 * period kept somewhere else (a browser tab) is silent: that place rings. If another screen than "Available now" is in front,
 * a box comes up over it with the person asking and the buttons to answer (requests/now-box.tsx,
 * plans/89-available-now-everywhere.md): it is drawn from what is read here.
 */
import { usePathname } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, Vibration } from "react-native";
import type { AppNow, AppNowAgain, AppNowAnswered } from "../../../src/lib/app-door/types";
import { ask, tell, unreachable } from "./api";
import type { Answer } from "./api-rules";
import { hasLapsed, isNow, isNowAgain, isNowAnswered, isPlace, keptAfter, makePlace, newRequests, secondsLeft } from "./now-rules";
import { useOpening } from "./opening";
import { askForNotices, clearUrgent, phoneIsAsking, soundOnce } from "./phone-notices";
import { forgetKeptFeed } from "./kept-feed";
import { blockSent } from "./requests-fresh";

/** Where the name this phone made up for itself is kept, so that it is the same phone after the app was closed and opened again. */
const PLACE_KEY = "connect.now-place";

/** This phone's name for itself: the one it kept, or a new one (kept if the phone can keep it). */
async function placeOfThisPhone(): Promise<string> {
  try {
    const kept = await SecureStore.getItemAsync(PLACE_KEY);
    if (isPlace(kept)) return kept;
  } catch {
    // The phone could not read what it keeps: a name for this run of the app will do.
  }
  const made = makePlace();
  await SecureStore.setItemAsync(PLACE_KEY, made).catch(() => {});
  return made;
}

/** The ring: the vibration and the sound, this often (plans/90-call-request-ring.md, decision 6). */
const RING_MS = 4_000;
/** After a call now she accepted: how often the phone asks whether she can be available again, until that call is over. */
const AGAIN_MS = 15_000;

/** One buzz of the phone for someone asking. A phone that will not vibrate still shows the request. */
function buzz() {
  try {
    Vibration.vibrate([0, 400, 200, 400]);
  } catch {
    // Nothing to do.
  }
}

/** The screen that shows "available now": coming back to the front on it, the app asks how things stand also for someone who is not a host here. */
const SCREEN = "/now";

type Read = { now: AppNow; at: number };
type Value = {
  /** The server's newest answer and when the phone heard it; null until one has come in since the app was last at the front. */
  read: Read | null;
  /** Why nothing can be shown, or why what is shown may be old: the server's own sentence, or "cannot reach Connect". */
  problem: string | null;
  /** This phone's own period has ended without the host ending it here: said until she switches on again or puts it away. */
  lapsed: boolean;
  /** What was just done, or why a step was refused. */
  said: string | null;
  /** A request whose decline went through while the block did not: the block can be tried again. */
  blockAgain: string | null;
  /** A step is under way (switching, answering). Until it is over no other step is taken, so the slide and every button wait for it. */
  working: boolean;
  /** The people she has put aside with "Later" (and a failed block she has put aside): no box and no ring for them. */
  aside: string[];
  /** Puts these aside, in place of whoever was. */
  putAside: (ids: string[]) => void;
  /** Asks the server how things stand. */
  look: () => Promise<void>;
  /** Slides it on, or off. It has no time to choose (plans/84-available-now-slide.md). */
  set: (on: boolean) => Promise<void>;
  /** Accept, decline, or decline and block one request. Gives back the call that accepting made, or null. */
  answer: (id: string, step: "accept" | "decline" | "block") => Promise<string | null>;
};

const NowContext = createContext<Value>({ read: null, problem: null, lapsed: false, said: null, blockAgain: null, working: false, aside: [], putAside: () => {}, look: async () => {}, set: async () => {}, answer: async () => null });

/** `hosting`: this person is a host who may use "available now" in the app. Only then does the app ask by itself. */
export function NowProvider({ hosting, children }: { hosting: boolean; children: ReactNode }) {
  const { refresh: askOpening, opening } = useOpening();
  const me = opening.kind === "ready" ? (opening.start.me?.id ?? null) : null;
  const [place, setPlace] = useState<string | null>(null);
  const [read, setRead] = useState<Read | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [lapsed, setLapsed] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [blockAgain, setBlockAgain] = useState<string | null>(null);
  /** Only the answer to the newest question counts. */
  const newest = useRef(0);
  /** A step is under way (switching, answering): nothing else is asked meanwhile, so no older answer overtakes its own. */
  const acting = useRef(false);
  /** The same, for the screen: what is greyed out meanwhile. */
  const [working, setWorking] = useState(false);
  const [aside, setAside] = useState<string[]>([]);
  /** The period this phone is keeping alive, as the server last said; null: none. */
  const kept = useRef<string | null>(null);
  /**
   * The same, and how often to say "still here", as state the sign of life goes by. Kept apart from what the screen
   * shows: when Connect cannot be reached the screen shows nothing from before, and the signs of life go on.
   */
  const [keeping, setKeeping] = useState<string | null>(null);
  const [every, setEvery] = useState<number | null>(null);
  /** A sign of life is on its way: the next one waits for its answer, so a slow answer is never dropped for a newer question. */
  const beating = useRef(false);
  /** When the server last answered with how things stand. */
  const heardAt = useRef(0);
  /** A reading is on its way. */
  const looking = useRef(false);
  /** A reading was asked for while a step was under way: it is done when the step is over. */
  const owed = useRef(false);
  /** The requests this phone has already shown: each makes it vibrate once. */
  const seen = useRef(new Set<string>());
  const onScreen = useRef(false);
  const path = usePathname();
  useEffect(() => {
    onScreen.current = path === SCREEN;
  }, [path]);

  useEffect(() => {
    let there = true;
    void placeOfThisPhone().then((name) => {
      if (there) setPlace(name);
    });
    return () => {
      there = false;
    };
  }, []);

  /**
   * Takes an answer that should be the host's "available now". `byHost`: the host herself just ended the period
   * here (she switched off, or accepted a call), so its ending is not said as something that happened to her.
   */
  const again = useRef(false);
  /** Counts the calls accepted here: an answer asked for before the newest one does not take its reason to ask away. */
  const againFor = useRef(0);
  const againBusy = useRef(false);
  /** The reading, and the asking to be available again, as they stand: called from steps written before them. */
  const lookNow = useRef<() => Promise<void>>(async () => {});
  const backOnNow = useRef<() => Promise<void>>(async () => {});
  const take = useCallback(
    (answer: Answer<AppNow>, mine: number, byHost = false): boolean => {
      if (mine !== newest.current) return false;
      if (answer.ok && isNow(answer.data)) {
        const now = answer.data;
        if (!byHost && hasLapsed(kept.current, now)) setLapsed(true);
        kept.current = keptAfter(now);
        setKeeping(kept.current);
        setEvery(now.hereSeconds);
        const fresh = newRequests(seen.current, now);
        for (const id of fresh) seen.current.add(id);
        // Only the place that keeps her available rings: a period kept by a browser tab rings there.
        if (fresh.length > 0 && now.on?.mine) {
          buzz();
          // And a plain sound on a phone that allows notifications. (The box with the person asking follows the list
          // of requests itself: it needs no word from here. So does the ring, below.)
          void soundOnce();
        }
        // Nobody is asking any more: an alert about someone asking, still on the phone, is taken away.
        if (now.requests.list.length === 0) void clearUrgent();
        heardAt.current = Date.now();
        setRead({ now, at: Date.now() });
        setProblem(null);
        // A call now she accepted is over, and she is not on yet: this phone asks for her to be available again.
        if (now.again && !now.on) {
          again.current = true;
          void backOnNow.current();
        }
        return true;
      }
      if (!answer.ok && answer.code !== "unreachable" && answer.code !== "not_valid" && answer.code !== "not_found") {
        // Not for this person as things stand (paused, switched off for the apps, signed out, this copy too old):
        // nothing is shown, and nothing is kept alive.
        kept.current = null;
        setKeeping(null);
        setRead(null);
        setProblem(answer.message);
        if (answer.code !== "paused" && answer.code !== "switched_off") void askOpening();
      } else if (!answer.ok && answer.code !== "unreachable") {
        // A step that was refused, in the server's own sentence. What is on the screen stays.
        setSaid(answer.message);
      } else {
        // Not reached: whether the period still runs is the server's to say, so nothing from before is shown as
        // standing ("You are available now" from memory would be a promise). The signs of life go on meanwhile.
        setRead(null);
        setProblem(answer.ok ? unreachable() : answer.message);
      }
      return false;
    },
    [askOpening],
  );

  // After a call now she accepted (plans/151, part 6): when it is over, a phone that is in front asks for her to be
  // available again, so she does not have to slide it on after every call. The server keeps the call. `again`: there
  // is reason to ask (she accepted here, a reading said so, or the app has just opened), until the server says the call is over.
  const backOn = useCallback(async () => {
    // Only with the app in front, and never in the way of a press of hers.
    if (!place || !again.current || againBusy.current || acting.current || AppState.currentState !== "active") return;
    againBusy.current = true;
    const before = newest.current;
    const accepted = againFor.current;
    const heard = await ask<AppNowAgain>("/api/app/now/again", { body: { place } });
    againBusy.current = false;
    // (She accepted another call meanwhile: that one's reason to ask stays.)
    const done = () => {
      if (accepted === againFor.current) again.current = false;
    };
    if (!heard.ok || !isNowAgain(heard.data)) {
      // Not reached: asked again in a while. Refused (a server from before this step): not asked again.
      if (!heard.ok && heard.code !== "unreachable") done();
      return;
    }
    // Still running: asked again in a while. Over: this was the one try.
    if (heard.data.wait) return;
    done();
    const on = heard.data.now.on;
    if (AppState.currentState !== "active") {
      // The app left the front meanwhile: a period this answer started here has nobody to keep it alive.
      if (on?.mine) void tell("/api/app/now/off", { place, period: on.period });
      return;
    }
    // She pressed something meanwhile, or another reading went out: what stands is read anew, not taken from here.
    if (before !== newest.current || acting.current) return void lookNow.current();
    take({ ok: true, data: heard.data.now }, ++newest.current, true);
  }, [place, take]);
  useEffect(() => {
    backOnNow.current = backOn;
  }, [backOn]);

  const look = useCallback(async () => {
    if (!place) return;
    if (acting.current) {
      owed.current = true;
      return;
    }
    // One reading at a time: on a slow connection a second question would only make the first one's answer count for nothing.
    if (looking.current) return;
    looking.current = true;
    const mine = ++newest.current;
    const heard = await ask<AppNow>(`/api/app/now?place=${place}`);
    looking.current = false;
    take(heard, mine);
  }, [place, take]);

  useEffect(() => {
    lookNow.current = look;
  }, [look]);
  // Asked on every change of screen (the screen that follows a call's end is one), and again every little while
  // until that call is over.
  useEffect(() => {
    const ask = () => void backOn();
    ask();
    const timer = setInterval(ask, AGAIN_MS);
    return () => clearInterval(timer);
  }, [path, backOn]);

  const set = useCallback(
    async (on: boolean) => {
      if (!place || acting.current) return;
      // (Her own hand on the slide is the last word: the server forgets the call with it.)
      again.current = false;
      acting.current = true;
      setWorking(true);
      const mine = ++newest.current;
      setSaid(null);
      if (on) setLapsed(false);
      take(await ask<AppNow>(`/api/app/now/${on ? "on" : "off"}`, { body: { place } }), mine, !on);
      acting.current = false;
      setWorking(false);
      if (owed.current) {
        owed.current = false;
        void look();
      }
      // Having switched on is one of the two moments the app asks whether it may send notifications (once, with
      // one sentence on why). Asked after the switching, which it neither holds up nor undoes.
      if (on && me) void askForNotices("host", me);
    },
    [place, take, look, me],
  );

  const answer = useCallback(
    async (id: string, step: "accept" | "decline" | "block"): Promise<string | null> => {
      if (!place || acting.current) return null;
      acting.current = true;
      setWorking(true);
      const mine = ++newest.current;
      setSaid(null);
      setBlockAgain(null);
      // The feed kept on the phone for the next opening may hold that person's videos: it is forgotten, whatever
      // becomes of the answer (plans/119).
      if (step === "block") forgetKeptFeed();
      const done = await ask<AppNowAnswered>(`/api/app/now/${step}`, { body: { place, id } });
      let callId: string | null = null;
      if (done.ok && isNowAnswered(done.data)) {
        callId = done.data.callId;
        // When this call is over she is available again (plans/151, part 6).
        if (callId) {
          again.current = true;
          againFor.current++;
        }
        // A block was sent: the list of requests elsewhere in the app is read anew before it shows that person again.
        if (step === "block") blockSent();
        // Accepting ends the period: that is the host's own doing.
        if (take({ ok: true, data: done.data.now }, mine, callId !== null)) {
          setSaid(done.data.notice);
          setBlockAgain(done.data.blockAgain);
        }
      } else take(done.ok ? { ok: false, code: "unreachable", message: unreachable() } : done, mine);
      acting.current = false;
      setWorking(false);
      // Refused, or not reached: the screen is read again, so it shows where things really stand.
      if (!done.ok) {
        const again = ++newest.current;
        take(await ask<AppNow>(`/api/app/now?place=${place}`), again);
      }
      if (owed.current) {
        owed.current = false;
        void look();
      }
      return callId;
    },
    [place, take, look],
  );

  // "Still here", only while a period this phone started runs, as often as the server says. Each answer is the
  // screen as it stands, so a new request is seen with it.
  const period = keeping;
  const hereSeconds = every;
  useEffect(() => {
    if (!place || !period || !hereSeconds) return;
    const beat = () => {
      // No answer for more than two signs of life (a connection that hangs does not fail at once): nothing from
      // before is shown as standing any more. The sign of life that is on its way, and the next ones, go on.
      if (AppState.currentState === "active" && Date.now() - heardAt.current > (2 * hereSeconds + 1) * 1000) {
        setRead(null);
        setProblem(unreachable());
      }
      if (AppState.currentState !== "active" || acting.current || beating.current) return;
      beating.current = true;
      const mine = ++newest.current;
      void ask<AppNow>("/api/app/now/here", { body: { place } }).then((answer) => {
        beating.current = false;
        take(answer, mine);
      });
    };
    // At once, too: reading how things stand renews nothing, and the last sign of life may be some seconds old.
    beat();
    const timer = setInterval(beat, hereSeconds * 1000);
    return () => clearInterval(timer);
  }, [place, period, hereSeconds, take]);

  // The ring: while this phone is the place that keeps her available and someone is asking whom she has not put
  // aside, the buzz and the sound are repeated. (The first of each came with the request itself, above.) It ends with
  // the list: answered, put aside, or the time up as the server says with the next "still here".
  // It is quiet from her press on Accept or Decline, while the answer is on its way, and once nobody's time is left
  // by the server's own clocks. It goes with what is shown: when the phone cannot reach Connect, nothing from
  // before is shown as standing (see `take`), the box goes, and nothing rings until the server is heard again.
  const ringing = !working && Boolean(read?.now.on?.mine) && (read?.now.requests.list ?? []).some((request) => !aside.includes(request.id));
  const ringFor = useRef<{ read: Read; aside: string[] } | null>(null);
  useEffect(() => {
    ringFor.current = read ? { read, aside } : null;
  }, [read, aside]);
  useEffect(() => {
    if (!ringing) return;
    const timer = setInterval(() => {
      if (AppState.currentState !== "active") return;
      const last = ringFor.current;
      if (!last || !last.read.now.requests.list.some((request) => !last.aside.includes(request.id) && secondsLeft(request.respondBy, last.read.now.serverNow, Date.now() - last.read.at) > 0)) return;
      buzz();
      void soundOnce();
    }, RING_MS);
    return () => {
      clearInterval(timer);
      Vibration.cancel();
    };
  }, [ringing]);

  // Leaving the front ends this phone's own period at once, as closing the website's page does: the app says
  // "gone" for exactly that period (best effort: the server's 15 seconds are what decide). Coming back, it asks
  // how things stand, and until the answer is in it shows nothing from before.
  useEffect(() => {
    if (!place) return;
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        // An answer still on its way was for the app at the front.
        newest.current++;
        // Not while the phone's own notification question is open: on Android that question alone reports
        // "background", right after switching on, and the host has not left.
        if (kept.current && !phoneIsAsking()) void tell("/api/app/now/off", { place, period: kept.current });
        setRead(null);
      } else if (state === "active" && (hosting || onScreen.current)) {
        // Back at the front: the reading that is asked for now gets its own time to answer. (One that was on its
        // way when the app left no longer counts, so it does not stand in this one's way.)
        heardAt.current = Date.now();
        looking.current = false;
        void look();
      }
    });
    return () => listener.remove();
  }, [place, hosting, look]);

  // When the app opens: a host is asked about once, so a period this phone started a moment ago (the app was
  // closed and opened again within the server's 15 seconds) is kept alive again, and one that lapsed is said.
  // A call now she accepted before the app was closed may still be running, and no reading says so while it runs:
  // so the question whether she can be available again is asked once too (the server answers "wait" until then).
  useEffect(() => {
    if (!hosting) return;
    again.current = true;
    void look();
  }, [hosting, look]);

  return <NowContext.Provider value={{ read, problem, lapsed, said, blockAgain, working, aside, putAside: setAside, look, set, answer }}>{children}</NowContext.Provider>;
}

export function useNow(): Value {
  return useContext(NowContext);
}
