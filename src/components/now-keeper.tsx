"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { NowRequestsBox } from "./now-requests-box";
import { notReachedSaid, tabTitleSaid, type AvailableNowSaid } from "@/lib/home/available-now-words";
import { staysInCall } from "@/lib/call-page/in-call-now";
import { markStraightIn } from "@/lib/call-page/straight-in";

/** One person asking for a call right now, as the server hands her to the host's browser. `customerRating`: the person's average in words, in the host's language; `rating`: the same as numbers, or null for someone with too few ratings. */
export type NowRequest = { id: string; customerName: string; customerRating: string; rating?: { average: number; count: number } | null; idConfirmed: boolean; about: string | null; photoId: string | null; /** Missing in an answer kept from before plans/132. */ accounts?: Array<{ label: string; name: string; url: string }>; lengthMinutes: number; totalCents: number; payAfter: boolean; pricePer15Cents: number; respondBy: string };
/** `period`: the name of the period that runs. `mine`: this tab started it (only then does this tab keep it alive, and end it by closing). */
type State = { on: boolean; period: string | null; mine: boolean };
export type NowLive = State & { requests: NowRequest[]; /** A call now she accepted is over: this tab asks for her to be available again (plans/151, part 6). */ again?: true };

/** While she is on: a look for people asking this often. While she is off: this often, and only while the tab is in view. */
const POLL_MS = 3_000;
const IDLE_MS = 15_000;
const HEARTBEAT_MS = 5_000;
/** With no confirmation from the server for this long, the page warns that availability may be over (the server's own limit). */
const STALE_MS = 15_000;
/** A tab that comes back to Connect within this long after it left (a reload) slides on again by itself (plans/89, decision 5). */
const BACK_MS = 10_000;
const LEFT_KEY = "connect.now-left";

/**
 * Says "I am gone" in a way the browser still delivers while the page is closing. It names the
 * availability period it is ending, and this tab: the message can arrive late, after a reload and
 * a fresh switch-on, and must not end that new period.
 */
function sayGone(period: string, place: string) {
  navigator.sendBeacon("/api/host/now", new Blob([JSON.stringify({ on: false, period, place })], { type: "application/json" }));
}

/**
 * A name this page makes up for its tab, new each time a page is loaded. It is no secret: it only tells this
 * tab from the host's other tabs and from her phone, so the server knows which place started a period.
 */
function newPlace(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Sent with everything the keeper asks: whom this tab is showing. Someone else may have signed in in another tab
 * of this browser meanwhile; the server then answers "please sign in" and neither shows nor changes anything of
 * that other person.
 */
const FOR = "x-connect-for";

/** The device's clock, read when something happens (never while drawing). */
const clock = () => Date.now();

/**
 * The note a page leaves in its tab as it goes while it keeps her available: when, and for whom. Read once by the
 * next page loaded in that tab, and taken away. True: this tab left Connect a moment ago, for this same person.
 */
function cameStraightBack(userId: string): boolean {
  try {
    const raw = sessionStorage.getItem(LEFT_KEY);
    sessionStorage.removeItem(LEFT_KEY);
    if (!raw) return false;
    const note = JSON.parse(raw) as { at?: unknown; user?: unknown };
    const since = typeof note.at === "number" ? clock() - note.at : -1;
    return note.user === userId && since >= 0 && since < BACK_MS;
  } catch {
    return false;
  }
}

/** The ring for someone asking for a call now (plans/90-call-request-ring.md): the chime, then quiet, this often. */
const RING_MS = 3_000;
/** How the tabs of one browser tell each other whom she has put aside. */
const ASIDE_CHANNEL = "connect.now-aside";

/**
 * One chime of the ring: a soft two-note sound of Connect's own, made by the browser (no sound file). It is played
 * into `out`, so that taking `out` away silences it at once.
 */
function chime(audio: AudioContext, out: AudioNode) {
  const tone = (hertz: number, from: number) => {
    const voice = audio.createOscillator();
    const loudness = audio.createGain();
    voice.frequency.value = hertz;
    loudness.gain.setValueAtTime(0.0001, audio.currentTime + from);
    loudness.gain.exponentialRampToValueAtTime(0.2, audio.currentTime + from + 0.02);
    loudness.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + from + 0.3);
    voice.connect(loudness).connect(out);
    voice.start(audio.currentTime + from);
    voice.stop(audio.currentTime + from + 0.32);
  };
  tone(660, 0);
  tone(880, 0.35);
}

/** What a press that did not go through says when the server sent no sentence, and when the server was not reached, in her language. */
const wrongOf = (said: AvailableNowSaid | null) => said?.now.wrong ?? null;
const notReachedOf = (said: AvailableNowSaid | null) => (said ? notReachedSaid(said.now, said.language) : null);

type Who = { userId: string; hosting: boolean; payAfter: boolean };
type Keeper = {
  /** Whose "available now" this is; null: nobody the top bar has told about. */
  who: Who | null;
  /** How things stand; null for anyone but a host who can switch it on. */
  live: NowLive | null;
  /** A press of the slide is on its way. */
  switching: boolean;
  problem: string | null;
  /** A request whose decline went through while the block did not: the block can be tried again. */
  retryBlock: string | null;
  /** This tab's own period has ended without her sliding it off here: said until she slides again. */
  lapsed: boolean;
  /** This tab keeps her on, and the server has not confirmed it for a while. */
  stale: boolean;
  /** The lines behind the "i" are unfolded. */
  about: boolean;
  /** She pressed the "i" herself: everything there is to read stands in the box (when it opened by itself, only what is needed just then). */
  aboutAll: boolean;
  /** `all`: opened with the "i". */
  setAbout: (open: boolean, all?: boolean) => void;
  /** How many people are asking whose box she has put aside. */
  aside: number;
  /** Brings the box back. */
  reopen: () => void;
  /** The top bar says who is looking, with each page: a host who can switch it on (with how things stand, and the words of the slide and the box in her language), or anyone else. */
  see: (userId: string | null, slide: { payAfter: boolean; initial: NowLive; said: AvailableNowSaid } | null) => void;
  setAvailability: (on: boolean) => void;
  tryBlockAgain: () => void;
  /** Before signing out: says "gone" for this tab's own period while she is still signed in, and forgets everything. */
  leave: () => Promise<void>;
};

const idle: Keeper = { who: null, live: null, switching: false, problem: null, retryBlock: null, lapsed: false, stale: false, about: false, aboutAll: false, setAbout: () => {}, aside: 0, reopen: () => {}, see: () => {}, setAvailability: () => {}, tryBlockAgain: () => {}, leave: async () => {} };
const KeeperContext = createContext<Keeper>(idle);

export function useNowKeeper(): Keeper {
  return useContext(KeeperContext);
}

/**
 * A host's "Available now" on the website, kept in the frame around all pages (plans/89-available-now-everywhere.md).
 *
 * The frame is not drawn again when she moves between pages, so this is where the signs of life and the look for
 * people asking live: she slides it on once, on any page, and stays available wherever she goes on Connect in this
 * tab. A request pops out in a box over whatever page is in front (`NowRequestsBox`).
 *
 * It does nothing until the top bar, which is drawn with every page, says that a host is looking (`see`). What the
 * bar hands over is the server's view without this tab's name: it starts things off, and afterwards it is only a
 * reason to ask the server again. It never overwrites "this tab keeps it on". Another person, nobody, or "please
 * sign in" from the server drops everything, and a late answer for the person before counts for nothing.
 *
 * While availability is on and this tab switched it on, it tells the server every 5 seconds that the host is still
 * here. Closing the tab or loading a page anew says "gone" at once; if it cannot say so (a crash, a lost
 * connection), the missing sign of life ends it within 15 seconds. A tab that loads Connect again within 10 seconds
 * slides it on again by itself. A period started in another tab, or on the host's phone, is shown with its
 * requests and can be switched off here on purpose; this tab neither keeps it alive nor ends it by closing
 * (plans/45-phone-apps/11-available-now.md, decision 2).
 */
export function NowKeeper({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [place] = useState(newPlace);
  const [who, setWho] = useState<Who | null>(null);
  const whoRef = useRef<Who | null>(null);
  const [live, setLive] = useState<NowLive | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [retryBlock, setRetryBlock] = useState<string | null>(null);
  const [lapsed, setLapsed] = useState(false);
  const [stale, setStale] = useState(false);
  const [about, setAbout] = useState(false);
  const [aboutAll, setAboutAll] = useState(false);
  // The words of the box, of the tab's title and of a press that did not go through, in her language (plans/171,
  // part 3, piece 3q): the top bar hands them over with each page. None until a host is looking, and nothing is said before.
  const [said, setSaid] = useState<AvailableNowSaid | null>(null);
  const saidRef = useRef<AvailableNowSaid | null>(null);
  const hear = useCallback((words: AvailableNowSaid | null) => {
    saidRef.current = words;
    setSaid(words);
  }, []);
  // The box as the page opens and closes it. (Where the keeper unfolds it by itself, what she asked for stays as it is.)
  const showAbout = useCallback((open: boolean, all = false) => {
    setAbout(open);
    setAboutAll(open && all);
  }, []);
  // The people asking whose box she has put aside (the Escape key, or a press beside the box): the box stays closed for them.
  const [asideIds, setAsideIds] = useState<string[]>([]);
  // Counts the people this keeper has been for. An answer to a question asked for the one before is dropped.
  const person = useRef(0);
  const inFlight = useRef(false);
  // Counts the host's own switches on and off. An answer to a question asked before the latest one is out of date.
  const switches = useRef(0);
  // After a call now she accepted (plans/151, part 6): one asking at a time for her to be available again.
  const againInFlight = useRef(false);
  // When the server last confirmed "still here" (or the switch-on).
  const confirmedAt = useRef(0);
  // The period this tab is keeping alive, as the page last showed it; null: none.
  const on = useRef<string | null>(null);
  // She has just slid it off herself, here (or accepted a call, which ends it). A look at the server that sees
  // "off" before her own press has come back (or whose answer got lost) is then no news to her. "sending": her press
  // is on its way. "sent": it is over, with or without an answer; a look that then still finds her on means it never
  // arrived, and a later "off" is news again.
  const slidOff = useRef<"no" | "sending" | "sent">("no");
  // What makes the ring. A browser only lets a page make sound once she has pressed something on it, so it is made
  // ready at her press on the slide (and at any press while this tab keeps her on), not when someone asks.
  const audio = useRef<AudioContext | null>(null);
  // The other tabs of this browser, for a box put aside.
  const tabs = useRef<BroadcastChannel | null>(null);
  // When the server last said who is asking. The ring only goes by a list that is fresh.
  const listedAt = useRef(0);
  // The warning "Connect has not heard from this tab" is showing: it unfolds the lines behind the "i" once.
  const staleNow = useRef(false);

  const forget = useCallback(() => {
    person.current++;
    switches.current++;
    whoRef.current = null;
    on.current = null;
    slidOff.current = "no";
    staleNow.current = false;
    setWho(null);
    setLive(null);
    setProblem(null);
    setBusy(null);
    setRetryBlock(null);
    setLapsed(false);
    setStale(false);
    setAbout(false);
    setAboutAll(false);
    setAsideIds([]);
    hear(null);
  }, [hear]);

  /** "Please sign in": signed out somewhere else, or someone else has signed in in this browser. Nothing of the person before stays, and the page is drawn anew for whoever is there now. */
  const gone = useCallback((answer: Response) => {
    // Not while this tab is in a call and she only has terms to accept: "please sign in" is said to her too, and the
    // page drawn anew for her is the terms' page, in the middle of her call (plans/184). Nothing changes until the
    // call is left; the next look after that ends here again, and goes on below.
    if (staysInCall(answer)) return;
    forget();
    router.refresh();
  }, [forget, router]);

  /** Makes the sound ready, or wakes it: only does anything during a press of hers, which is when a browser allows it. */
  const prime = useCallback(() => {
    try {
      if (!audio.current) {
        const Maker = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Maker) return;
        audio.current = new Maker();
      }
      // (Asleep, or cut off by the phone or the browser when she looked away: any state but running, and not closed.)
      if (audio.current.state !== "running" && audio.current.state !== "closed") void audio.current.resume().catch(() => {});
    } catch {
      // No sound, then. The box and the tab's title still show.
    }
  }, []);

  /**
   * Whom she has put aside (nobody: the box is back), here and in her other tabs of this browser.
   * The other tabs are told what she did, not this tab's whole list: a tab whose list is a moment old must not bring
   * back the ring for someone she put aside in another.
   */
  const putAside = useCallback((ids: string[]) => {
    // (Added to whom she had put aside already, a moment ago in another tab perhaps. Nobody: the box is back.)
    setAsideIds((already) => (ids.length > 0 ? [...new Set([...already, ...ids])] : []));
    try {
      if (whoRef.current) tabs.current?.postMessage(ids.length > 0 ? { user: whoRef.current.userId, add: ids } : { user: whoRef.current.userId, back: true });
    } catch {
      // The other tabs keep their own box, then.
    }
  }, []);

  /** The server has confirmed that this tab keeps her on. */
  const heardAgain = useCallback(() => {
    staleNow.current = false;
    setStale(false);
  }, []);

  /** Her own period has ended without her doing: said in the lines behind the "i", which unfold. */
  const lapse = useCallback(() => {
    setLapsed(true);
    setAbout(true);
  }, []);

  /**
   * A call now she accepted is over, the server says (plans/151, part 6): this tab asks for her to be available
   * again, so that she does not have to slide it on after every call. The server keeps the call, not this tab: a
   * reload during the call, or a yes given on the Requests page, changes nothing.
   */
  const backOn = useCallback(async () => {
    const user = whoRef.current?.hosting ? whoRef.current.userId : null;
    // Only from a tab she is looking at.
    if (!user || againInFlight.current || document.visibilityState !== "visible") return;
    againInFlight.current = true;
    const forWhom = person.current;
    const asked = switches.current;
    try {
      // (Given up after 10 seconds, the answer's reading included: an asking that never comes back would hold up every later one.)
      const response = await fetch("/api/host/now", {
        method: "POST",
        headers: { "content-type": "application/json", [FOR]: user },
        body: JSON.stringify({ again: true, place }),
        signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(10_000) : undefined,
      });
      const body = (await response.json()) as Partial<State> & { wait?: boolean };
      if (forWhom !== person.current) return;
      if (response.status === 401) return gone(response);
      // She has used the slide meanwhile, or accepted another call: this answer is about something that is past.
      if (asked !== switches.current || !response.ok || !body.on) return;
      switches.current++;
      slidOff.current = "no";
      confirmedAt.current = clock();
      heardAgain();
      setLapsed(false);
      setLive((current) => (current ? { ...current, on: true, period: body.period ?? null, mine: Boolean(body.mine), requests: [], again: undefined } : current));
    } catch {
      // The next look tries again.
    } finally {
      againInFlight.current = false;
    }
  }, [place, gone, heardAgain]);

  const refresh = useCallback(async () => {
    const user = whoRef.current?.hosting ? whoRef.current.userId : null;
    if (!user || inFlight.current) return;
    inFlight.current = true;
    const forWhom = person.current;
    const asked = switches.current;
    // Only a look begun after her press was over can say that the press never arrived.
    const pressOver = slidOff.current === "sent";
    try {
      // (A look that never comes back is given up after 10 seconds: it would hold up every later look.)
      const response = await fetch(`/api/host/now?place=${place}`, { cache: "no-store", headers: { [FOR]: user }, signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(10_000) : undefined });
      if (forWhom !== person.current) return;
      // Signed out somewhere else: nothing of hers stays on the screen.
      if (response.status === 401) return gone(response);
      if (!response.ok || asked !== switches.current) return;
      const next = (await response.json()) as NowLive;
      if (forWhom !== person.current || asked !== switches.current) return;
      if (next.on && pressOver && slidOff.current === "sent") slidOff.current = "no";
      if (on.current && !next.on && slidOff.current === "no") lapse();
      listedAt.current = clock();
      setLive(next);
      if (next.again && !next.on) void backOn();
    } catch {
      // The next look tries again.
    } finally {
      inFlight.current = false;
    }
  }, [place, gone, lapse, backOn]);

  const setAvailability = useCallback(
    async (to: boolean) => {
      const user = whoRef.current?.hosting ? whoRef.current.userId : null;
      if (!user) return;
      const forWhom = person.current;
      setBusy("availability");
      setProblem(null);
      slidOff.current = to ? "no" : "sending";
      try {
        const response = await fetch("/api/host/now", { method: "POST", headers: { "content-type": "application/json", [FOR]: user }, body: JSON.stringify({ on: to, place }) });
        const body = (await response.json()) as Partial<State> & { error?: string };
        if (forWhom !== person.current) return;
        if (response.status === 401) return gone(response);
        if (!response.ok) {
          // The server refused: nothing was slid off. She reads why.
          slidOff.current = "no";
          setProblem(body.error ?? wrongOf(saidRef.current));
          setAbout(true);
        } else {
          switches.current++;
          confirmedAt.current = clock();
          heardAgain();
          setLapsed(false);
          setLive((current) => (current ? { ...current, on: Boolean(body.on), period: body.period ?? null, mine: Boolean(body.mine), requests: body.on ? current.requests : [] } : current));
          // (Nothing unfolds as she slides it on: the slide says that it is on, and the rest is behind the "i". plans/153, part 5.)
        }
      } catch {
        if (forWhom !== person.current) return;
        setProblem(notReachedOf(saidRef.current));
        setAbout(true);
      } finally {
        if (slidOff.current === "sending") slidOff.current = "sent";
        if (forWhom === person.current) setBusy(null);
      }
    },
    [place, gone, heardAgain],
  );

  const see = useCallback<Keeper["see"]>(
    (userId, slide) => {
      const before = whoRef.current;
      if (!userId) {
        if (before) forget();
        return;
      }
      if (before?.userId === userId && before.hosting === Boolean(slide)) {
        if (!slide) return;
        hear(slide.said);
        // The same host on another page, or the same page fetched anew: a reason to ask again, with this tab's name.
        if (before.payAfter !== slide.payAfter) {
          whoRef.current = { ...before, payAfter: slide.payAfter };
          setWho(whoRef.current);
        }
        void refresh();
        return;
      }
      forget();
      whoRef.current = { userId, hosting: Boolean(slide), payAfter: slide?.payAfter ?? false };
      setWho(whoRef.current);
      if (!slide) return;
      hear(slide.said);
      // A page that has only just been loaded has started nothing: whatever runs was switched on somewhere else.
      setLive({ ...slide.initial, mine: false });
      // This tab kept her on and left Connect a moment ago (a reload): on again, by the rules of any switch-on.
      if (cameStraightBack(userId)) void setAvailability(true);
    },
    [forget, hear, refresh, setAvailability],
  );

  const answer = useCallback(
    async (id: string, what: "accept" | "decline" | "block") => {
      const forWhom = person.current;
      setBusy(id);
      setProblem(null);
      setRetryBlock(null);
      try {
        const response = await fetch(`/api/bookings/${id}/answer`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ answer: what }) });
        const body = (await response.json()) as { callId?: string; error?: string; retryBlock?: boolean };
        if (forWhom !== person.current) return;
        if (!response.ok) {
          setProblem(body.error ?? wrongOf(saidRef.current));
          if (body.retryBlock) setRetryBlock(id);
          setAbout(true);
          // (A look that was on its way before her answer counts for nothing: see below.)
          switches.current++;
          await refresh();
        } else if (what === "accept" && body.callId) {
          // Accepting ends the period: that is her own doing, and no news when the server says "off".
          switches.current++;
          slidOff.current = "sent";
          setLive((current) => (current ? { ...current, on: false, period: null, mine: false, requests: [] } : current));
          // Her press on "Accept" is the call being answered: she goes straight into it (plans/151, part 2).
          markStraightIn(body.callId);
          router.push(`/calls/${body.callId}`);
        } else {
          // Answered: that person leaves the box at once. A look that was already on its way, begun before her
          // answer, would bring them back with their buttons: it counts for nothing, and the next look says how
          // things stand.
          switches.current++;
          setLive((current) => (current ? { ...current, requests: current.requests.filter((request) => request.id !== id) } : current));
          await refresh();
        }
      } catch {
        if (forWhom !== person.current) return;
        setProblem(notReachedOf(saidRef.current));
        setAbout(true);
      } finally {
        if (forWhom === person.current) setBusy(null);
      }
    },
    [refresh, router],
  );

  const hosting = Boolean(who?.hosting);
  const isOn = Boolean(live?.on);
  const keeping = Boolean(live?.on && live.mine);
  const period = live?.period ?? null;

  // The look for people asking, with a little jitter so many hosts do not all ask at once, and at once when the tab
  // comes back into view. While she is off, a tab that is not in view asks nothing.
  useEffect(() => {
    if (!hosting) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const wait = () => (isOn ? POLL_MS : IDLE_MS) + Math.random() * 500;
    const tick = async () => {
      if (isOn || document.visibilityState === "visible") await refresh();
      if (!stopped) timer = setTimeout(tick, wait());
    };
    timer = setTimeout(tick, wait());
    const onFocus = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [hosting, isOn, refresh]);

  // The sign of life, only while a period this tab started is on.
  useEffect(() => {
    if (!keeping) return;
    const forWhom = person.current;
    const user = whoRef.current?.userId ?? "";
    // (A period this tab finds itself keeping starts its own count of how long the server has been silent.)
    confirmedAt.current = clock();
    const beat = async () => {
      // Each sign of life counts against the switches as they stood when it was sent. (Counted once for all of
      // them, a switch-on whose answer came after the first sign of life would make every later answer look old.)
      const asked = switches.current;
      // No connection, or no answer: said once the last confirmation is old, and the lines behind the "i" unfold
      // once, so the green slide does not stand there alone.
      if (clock() - confirmedAt.current > STALE_MS && !staleNow.current) {
        staleNow.current = true;
        setStale(true);
        setAbout(true);
      }
      try {
        const response = await fetch("/api/host/now", { method: "POST", headers: { "content-type": "application/json", [FOR]: user }, body: JSON.stringify({ heartbeat: true, place }) });
        if (forWhom !== person.current) return;
        if (response.status === 401) return gone(response);
        if (!response.ok || asked !== switches.current) return;
        const state = (await response.json()) as State;
        // (Reading the answer takes a moment too: a switch pressed meanwhile makes it an old answer.)
        if (forWhom !== person.current || asked !== switches.current) return;
        if (state.on && state.mine) {
          confirmedAt.current = clock();
          heardAgain();
        } else {
          // The server says it is over (a request ran out unanswered, a call of hers started, the signs of life
          // stopped for too long), or that the period that runs now is another place's.
          if (!state.on && slidOff.current === "no") lapse();
          heardAgain();
          setLive((current) => (current ? { ...current, on: state.on, period: state.period, mine: state.mine, requests: state.on ? current.requests : [] } : current));
        }
      } catch {
        // The next sign of life tries again.
      }
    };
    void beat();
    const timer = setInterval(beat, HEARTBEAT_MS);
    return () => clearInterval(timer);
  }, [keeping, place, gone, heardAgain, lapse]);

  // The tab closing, loading a page anew, or going to another site ends availability at once, if this tab started
  // the period that runs. (Moving to another page inside Connect ends nothing: this frame stays.) The page leaves a
  // note for the one that may load in this tab next.
  useEffect(() => {
    on.current = keeping ? period : null;
  }, [keeping, period]);
  useEffect(() => {
    const leaving = () => {
      if (!on.current || !whoRef.current) return;
      sayGone(on.current, place);
      // She has just slid it off herself and the answer is not in yet: the page that loads next leaves it off.
      if (slidOff.current !== "no") return;
      try {
        sessionStorage.setItem(LEFT_KEY, JSON.stringify({ at: clock(), user: whoRef.current.userId }));
      } catch {
        // A browser that keeps nothing for the tab: she slides it on again herself.
      }
    };
    // The browser brought this very page back as it was (the back button): to the server she has been gone since.
    const shownAgain = (event: PageTransitionEvent) => {
      if (!event.persisted || !whoRef.current?.hosting) return;
      if (cameStraightBack(whoRef.current.userId)) void setAvailability(true);
      else void refresh();
    };
    window.addEventListener("pagehide", leaving);
    window.addEventListener("pageshow", shownAgain);
    return () => {
      window.removeEventListener("pagehide", leaving);
      window.removeEventListener("pageshow", shownAgain);
    };
  }, [place, refresh, setAvailability]);

  // The box is up while someone is asking whom she has not put aside. A new person asking brings it up again.
  const waiting = live?.requests ?? [];
  const asideNow = waiting.filter((request) => asideIds.includes(request.id)).length;
  const boxOpen = waiting.length > 0 && asideNow < waiting.length;

  // A box put aside in one tab counts in her other tabs of this browser too (plans/90-call-request-ring.md, decision 4):
  // the tab that rings may not be the one she is looking at.
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(ASIDE_CHANNEL);
    channel.onmessage = (event: MessageEvent) => {
      const said = event.data as { user?: unknown; add?: unknown; back?: unknown } | null;
      if (!said || said.user !== whoRef.current?.userId) return;
      if (said.back === true) return setAsideIds([]);
      if (!Array.isArray(said.add)) return;
      const more = said.add.filter((id): id is string => typeof id === "string");
      setAsideIds((already) => [...new Set([...already, ...more])]);
    };
    tabs.current = channel;
    return () => {
      tabs.current = null;
      channel.close();
    };
  }, []);

  // While this tab keeps her on, any press of hers on the page wakes the sound: a tab that slid on again by itself
  // after a reload has had no press yet, and a browser lets it make no sound until one.
  useEffect(() => {
    if (!keeping) return;
    // (A touch counts as a press when the finger lifts, a mouse when its button goes down.)
    document.addEventListener("pointerdown", prime);
    document.addEventListener("pointerup", prime);
    document.addEventListener("keydown", prime);
    return () => {
      document.removeEventListener("pointerdown", prime);
      document.removeEventListener("pointerup", prime);
      document.removeEventListener("keydown", prime);
    };
  }, [keeping, prime]);

  // The ring (plans/90-call-request-ring.md): the chime, again and again with a pause between, while the box is up,
  // in the one place that keeps her available: this tab, if it does. It stops at once when the box goes (answered,
  // put aside, time up), and from her press on Accept or Decline, while the answer is on its way. Another tab, or
  // her phone, that keeps her on does its own ringing.
  const answering = busy !== null && busy !== "availability";
  const ringing = keeping && boxOpen && !answering;
  // Who is asking, by name: a new person asking chimes at once, not at the next turn of the ring.
  const ringFor = waiting
    .filter((request) => !asideIds.includes(request.id))
    .map((request) => request.id)
    .join(" ");
  useEffect(() => {
    if (!ringing) return;
    let out: GainNode | null = null;
    const once = () => {
      try {
        // It only rings for people the server has named in the last 15 seconds. The server takes a request off its
        // list when its time is up or it was answered somewhere else; a list that is no longer fresh (no connection,
        // a look that never comes back) says nothing about who is still asking. Her computer's clock is not asked:
        // it may be minutes wrong.
        if (clock() - listedAt.current > STALE_MS) return;
        const made = audio.current;
        // (Not allowed yet, or asleep: nothing is lined up, or it would all sound at once later.)
        if (!made || made.state !== "running") return;
        if (!out) {
          out = made.createGain();
          out.connect(made.destination);
        }
        chime(made, out);
      } catch {
        // No sound, then. The box and the tab's title still show.
      }
    };
    once();
    const timer = setInterval(once, RING_MS);
    return () => {
      clearInterval(timer);
      try {
        out?.disconnect();
      } catch {
        // It was never connected.
      }
    };
  }, [ringing, ringFor]);

  // The tab's title says so too, for a tab she is not looking at. (Set again on each page: a page brings its own title.)
  const asking = waiting.length;
  useEffect(() => {
    if (asking === 0 || !said) return;
    const base = document.title;
    const noted = tabTitleSaid(said.now, asking, base, said.language);
    document.title = noted;
    return () => {
      if (document.title === noted) document.title = base;
    };
  }, [asking, pathname, said]);

  const leave = useCallback(async () => {
    const ending = on.current;
    const user = whoRef.current?.userId ?? "";
    forget();
    if (ending) await fetch("/api/host/now", { method: "POST", keepalive: true, headers: { "content-type": "application/json", [FOR]: user }, body: JSON.stringify({ on: false, period: ending, place }) }).catch(() => {});
  }, [place, forget]);

  const value = useMemo<Keeper>(
    () => ({
      who,
      live,
      switching: busy === "availability",
      problem,
      retryBlock,
      lapsed,
      stale: keeping && stale,
      about,
      aboutAll,
      setAbout: showAbout,
      aside: asideNow,
      reopen: () => putAside([]),
      see,
      setAvailability: (to) => {
        // Her press on the slide: the moment a browser lets the page make the ring ready.
        if (to) prime();
        void setAvailability(to);
      },
      tryBlockAgain: () => (retryBlock ? void answer(retryBlock, "block") : undefined),
      leave,
    }),
    [who, live, busy, problem, retryBlock, lapsed, keeping, stale, about, aboutAll, showAbout, asideNow, see, setAvailability, answer, leave, prime, putAside],
  );

  return (
    <KeeperContext.Provider value={value}>
      {children}
      <NowRequestsBox said={said} open={boxOpen} requests={waiting} busy={busy} problem={problem} retryBlock={retryBlock} onAnswer={(id, what) => void answer(id, what)} onAside={() => putAside(waiting.map((request) => request.id))} />
    </KeeperContext.Provider>
  );
}
