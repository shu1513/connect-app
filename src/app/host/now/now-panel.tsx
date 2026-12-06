"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AboutCustomer } from "@/components/about-customer";
import { HostPhoto } from "@/components/host-photo";
import { SlideSwitch } from "@/components/slide-switch";
import { warm } from "@/components/warm-ui";
import { clockOf, NOW_WORDS } from "@/lib/booking/now-words";
import { moneyText } from "@/lib/format";

type Request = { id: string; customerName: string; customerRating: string; idConfirmed: boolean; about: string | null; photoId: string | null; lengthMinutes: number; totalCents: number; payAfter: boolean; pricePer15Cents: number; respondBy: string };
/** `period`: the name of the period that runs. `mine`: this tab started it (only then does this page keep it alive, and end it by closing). */
type State = { on: boolean; period: string | null; mine: boolean };
type Live = State & { requests: Request[] };

const POLL_MS = 3_000;
const HEARTBEAT_MS = 5_000;
/** With no confirmation from the server for this long, the page warns that availability may be over (the server's own limit). */
const STALE_MS = 15_000;

/**
 * Says "I am gone" in a way the browser still delivers while the page is closing. It names the
 * availability period it is ending, and this tab: the message can arrive late, after a reload and
 * a fresh switch-on, and must not end that new period.
 */
function sayGone(period: string, place: string) {
  navigator.sendBeacon("/api/host/now", new Blob([JSON.stringify({ on: false, period, place })], { type: "application/json" }));
}

/**
 * A name this page makes up for its tab, new each time the page is opened. It is no secret: it only tells this
 * tab from the host's other tabs and from her phone, so the server knows which place started a period.
 */
function newPlace(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** The device's clock, read when something happens (never while drawing). */
const clock = () => Date.now();

const money = moneyText;

function secondsLeft(iso: string, now: number): number {
  return Math.max(0, Math.round((new Date(iso).getTime() - now) / 1000));
}

/**
 * The host's live "Available now" panel: one slide, on or off, with no time to
 * choose (plans/84-available-now-slide.md). While it is open and availability is
 * on, it tells the server every 5 seconds that the host is still here, and
 * asks every 3 seconds whether anyone is waiting. Closing the tab, reloading
 * or leaving this page ends availability at once (the page says so as it
 * goes); if it cannot say so (a crash, a lost connection), the missing sign
 * of life ends it within 15 seconds.
 *
 * All of that only for a period this very tab switched on
 * (plans/45-phone-apps/11-available-now.md, decision 2). A period that was
 * started in another tab, or on the host's phone, is shown here with its
 * requests and can be switched off here on purpose; this page's being open
 * does not keep it alive, and its closing does not end it.
 *
 * `home`: the same panel on the home page (plans/87-available-now-on-home.md). The slide then stands beside the
 * greeting, the explanation is folded behind a small "i", and the people asking are listed only while someone
 * asks. Everything else is the same: the home page is then the page to keep open.
 */
export function NowPanel(props: { initial: Live; toldAboutPayAfter: boolean; home?: { greeting: string } }) {
  const router = useRouter();
  // A page that has only just been opened has started nothing: whatever runs was switched on somewhere else.
  const [live, setLive] = useState<Live>({ ...props.initial, mine: false });
  const [place] = useState(newPlace);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // The clock for the countdowns. Empty until the page is running in the browser: a time worked out on the
  // server and again in the browser would differ by a moment, and the page must be drawn the same in both.
  const [now, setNow] = useState<number | null>(null);
  const inFlight = useRef(false);
  // Counts the host's own switches on and off. An answer to a question asked before the latest one is out of date.
  const switches = useRef(0);
  // When the server last confirmed "still here" (or the switch-on). Shown as a warning when it gets old.
  const [confirmedAt, setConfirmedAt] = useState(() => Date.now());
  // A request the host has pressed "Decline and block" on, waiting for their yes; and one whose block has still to go through.
  const [confirmBlock, setConfirmBlock] = useState<string | null>(null);
  const [retryBlock, setRetryBlock] = useState<string | null>(null);
  // This tab's own period has ended without the host sliding it off here (a request ran out unanswered, the
  // connection dropped, the tab was hidden too long, it was switched off somewhere else): said until she slides again.
  const [lapsed, setLapsed] = useState(false);
  // The period this tab is keeping alive, as the page last showed it; null: none.
  const on = useRef<string | null>(null);
  // She has just slid it off herself, here. A look at the server that sees "off" before her own press has come back
  // (or whose answer got lost) is then no news to her. "sending": her press is on its way. "sent": it is over, with
  // or without an answer; a look that then still finds her on means it never arrived, and a later "off" is news again.
  const slidOff = useRef<"no" | "sending" | "sent">("no");
  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    const asked = switches.current;
    // Only a look begun after her press was over can say that the press never arrived.
    const pressOver = slidOff.current === "sent";
    try {
      const response = await fetch(`/api/host/now?place=${place}`, { cache: "no-store" });
      if (!response.ok || asked !== switches.current) return;
      const next = (await response.json()) as Live;
      if (asked !== switches.current) return;
      if (next.on && pressOver && slidOff.current === "sent") slidOff.current = "no";
      if (on.current && !next.on && slidOff.current === "no") setLapsed(true);
      setLive(next);
    } catch {
      // The next poll tries again.
    } finally {
      inFlight.current = false;
    }
  }, [place]);

  // The clock for the countdowns.
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);

  // Polling, with a little jitter so many hosts do not all ask at once, and a refresh when the tab comes back.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const tick = async () => {
      await refresh();
      if (!stopped) timer = setTimeout(tick, POLL_MS + Math.random() * 500);
    };
    timer = setTimeout(tick, POLL_MS);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [refresh]);

  // The sign of life, only while a period this tab started is on.
  const keeping = live.on && live.mine;
  useEffect(() => {
    if (!keeping) return;
    const asked = switches.current;
    const beat = async () => {
      try {
        const response = await fetch("/api/host/now", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ heartbeat: true, place }) });
        if (!response.ok || asked !== switches.current) return;
        const state = (await response.json()) as State;
        // (Reading the answer takes a moment too: a switch pressed meanwhile makes it an old answer.)
        if (asked !== switches.current) return;
        if (state.on && state.mine) setConfirmedAt(clock());
        // The server says it is over (a request ran out unanswered, or the signs of life stopped for too long), or
        // that the period that runs now is another place's.
        else {
          if (!state.on && slidOff.current === "no") setLapsed(true);
          setLive((current) => ({ ...current, on: state.on, period: state.period, mine: state.mine }));
        }
      } catch {
        // No connection: the warning below appears once the last confirmation is old.
      }
    };
    void beat();
    const timer = setInterval(beat, HEARTBEAT_MS);
    return () => clearInterval(timer);
  }, [keeping, place]);

  // Leaving ends availability at once, if this tab started the period that runs. `pagehide` is the tab closing,
  // reloading or going to another site; the cleanup is moving to another page inside Connect, where the browser fires nothing.
  useEffect(() => {
    on.current = keeping ? live.period : null;
  }, [keeping, live.period]);
  const shown = useRef(false);
  useEffect(() => {
    const leaving = () => {
      if (on.current) sayGone(on.current, place);
    };
    shown.current = true;
    window.addEventListener("pagehide", leaving);
    return () => {
      window.removeEventListener("pagehide", leaving);
      shown.current = false;
      // Looked at a moment later: while developing, React takes a page down and puts it straight back once.
      setTimeout(() => {
        if (!shown.current) leaving();
      }, 0);
    };
  }, [place]);

  async function setAvailability(to: boolean) {
    setBusy("availability");
    setProblem(null);
    slidOff.current = to ? "no" : "sending";
    try {
      const response = await fetch("/api/host/now", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ on: to, place }) });
      const body = (await response.json()) as Partial<Live> & { error?: string };
      if (!response.ok) {
        // The server refused: nothing was slid off.
        slidOff.current = "no";
        setProblem(body.error ?? "Something went wrong.");
      } else {
        switches.current++;
        setConfirmedAt(clock());
        setLapsed(false);
        setLive((current) => ({ ...current, on: Boolean(body.on), period: body.period ?? null, mine: Boolean(body.mine) }));
      }
    } catch {
      setProblem("Could not reach Connect. Please try again.");
    } finally {
      if (slidOff.current === "sending") slidOff.current = "sent";
      setBusy(null);
    }
  }

  async function answer(id: string, what: "accept" | "decline" | "block") {
    setBusy(id);
    setProblem(null);
    setConfirmBlock(null);
    setRetryBlock(null);
    try {
      const response = await fetch(`/api/bookings/${id}/answer`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ answer: what }) });
      const body = (await response.json()) as { callId?: string; error?: string; retryBlock?: boolean };
      if (!response.ok) {
        setProblem(body.error ?? "Something went wrong.");
        if (body.retryBlock) setRetryBlock(id);
        await refresh();
      } else if (what === "accept" && body.callId) {
        router.push(`/calls/${body.callId}`);
        return;
      } else {
        await refresh();
      }
    } catch {
      setProblem("Could not reach Connect. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  const problemBox = problem && (
    <p role="alert" className="mt-4 rounded border border-red-600 p-3 text-sm">
      {problem}
      {retryBlock && (
        <button type="button" onClick={() => answer(retryBlock, "block")} disabled={busy !== null} className="ml-3 rounded border border-red-600 px-3 py-1">
          {NOW_WORDS.blockAgain}
        </button>
      )}
    </p>
  );
  const staleWarning = live.on && live.mine && now !== null && now - confirmedAt > STALE_MS && (
    <p role="alert" className="mt-2 text-sm text-red-600">
      Connect has not heard from this page for a while. Check your internet connection: you may no longer be shown as available.
    </p>
  );
  // What she is told before she takes a call that is paid for afterwards (plans/85, decisions 11 and 18).
  const payAfterNote = (
    <div className="mt-3 rounded border border-neutral-400 p-3 text-sm" data-pay-after-host>
      <p>{NOW_WORDS.payAfterHost}</p>
      <p className="mt-2 opacity-80">{NOW_WORDS.payAfterHostFee}</p>
    </div>
  );
  const requestList = live.requests.length > 0 && (
    <ul className="mt-3 space-y-3">
      {live.requests.map((request) => {
        const seconds = now === null ? null : secondsLeft(request.respondBy, now);
        return (
          <li key={request.id} className="rounded border-2 border-green-700 p-4">
            <div className="flex items-center gap-3">
              <HostPhoto photoId={request.photoId} name={request.customerName} small />
              <p className="text-lg font-semibold">
                {request.customerName} — {request.payAfter ? NOW_WORDS.payAfterRequest(money(request.pricePer15Cents)) : `${request.lengthMinutes} minutes${request.totalCents > 0 ? `, ${money(request.totalCents)}` : ", free"}`}
              </p>
            </div>
            <p className="mt-1 text-sm">
              As a customer: {request.customerRating === "New" ? "New: not enough ratings yet" : `★ ${request.customerRating}`}
              {request.idConfirmed && <span className="text-green-700"> · ID confirmed</span>}
            </p>
            {request.about && <AboutCustomer name={request.customerName} text={request.about} />}
            <p className="mt-1 text-sm opacity-80">
              {seconds === null ? "" : seconds > 0 ? `${NOW_WORDS.answerWithinBefore}${clockOf(seconds)}${NOW_WORDS.answerWithinAfter}` : NOW_WORDS.timeUp}
              {NOW_WORDS.acceptHint}
            </p>
            <div className="mt-3 flex flex-wrap gap-3 text-sm">
              <button type="button" onClick={() => answer(request.id, "accept")} disabled={busy !== null} className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
                {NOW_WORDS.accept}
              </button>
              <button type="button" onClick={() => answer(request.id, "decline")} disabled={busy !== null} className="rounded border border-neutral-500 px-4 py-2">
                {NOW_WORDS.decline}
              </button>
              <button type="button" onClick={() => setConfirmBlock(request.id)} disabled={busy !== null} className="rounded border border-red-600 px-4 py-2 text-red-600">
                {NOW_WORDS.declineAndBlock}
              </button>
            </div>
            {/* Asked on the page itself: a browser's own "are you sure" box would freeze this page, signs of life included. */}
            {confirmBlock === request.id && (
              <p className="mt-3 text-sm">
                {NOW_WORDS.blockSure(request.customerName, "website")}{" "}
                <button type="button" onClick={() => answer(request.id, "block")} disabled={busy !== null} className="ml-2 rounded bg-red-600 px-3 py-1 font-medium text-white">
                  {NOW_WORDS.blockYes}
                </button>
                <button type="button" onClick={() => setConfirmBlock(null)} className="ml-3 underline underline-offset-2">
                  {NOW_WORDS.blockNo}
                </button>
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );

  // On the home page (plans/87-available-now-on-home.md): the slide beside the greeting, and under it only what there is to say.
  if (props.home) {
    return (
      <HomeNowRow greeting={props.home.greeting} on={live.on} busy={busy === "availability"} onChange={setAvailability} payAfter={props.toldAboutPayAfter}>
        {problemBox}
        {lapsed && !live.on && (
          <p role="status" className="mt-3 rounded border border-neutral-400 p-3 text-sm">
            {NOW_WORDS.lapsed("website")}
          </p>
        )}
        {live.on && (
          <div className="mt-3 rounded border border-green-700 p-3 text-sm" data-home-now-on>
            {/* (Said to a screen reader by the line below, which is always on the page.) */}
            <p className="font-semibold" aria-hidden>
              {NOW_WORDS.onHeading}
            </p>
            {/* What keeps it on stands on the page while it is on, not behind the "i": leaving this page switches it off. */}
            <p className="mt-1">{live.mine ? NOW_WORDS.keepOpen("website") : NOW_WORDS.elsewhere("website")}</p>
            {staleWarning}
            {/* She is told the moment she slides it on, before anyone can ask (plans/85, decisions 11 and 18). */}
            {props.toldAboutPayAfter && payAfterNote}
          </div>
        )}
        {/* Always on the page: a screen reader is told when it goes on or off, also when another tab that kept it on is closed. */}
        <p role="status" className="sr-only">
          {live.on ? NOW_WORDS.onHeading : NOW_WORDS.offHeading}
        </p>
        {/*
          Always on the page, and empty until someone asks: a screen reader then says that someone is asking, and is
          not read the countdown every second. With the names, so that one person asking right after another is said too.
        */}
        <p role="status" className="sr-only">
          {live.requests.length > 0 ? `${NOW_WORDS.requestsHeading(live.requests.length)}: ${live.requests.map((request) => request.customerName).join(", ")}` : ""}
        </p>
        {live.requests.length > 0 && (
          <section className="mt-4">
            <h2 className="text-lg font-bold">{NOW_WORDS.requestsHeading(live.requests.length)}</h2>
            {!props.toldAboutPayAfter && live.requests.some((request) => request.payAfter) && payAfterNote}
            {requestList}
          </section>
        )}
      </HomeNowRow>
    );
  }

  return (
    <div>
      {problemBox}

      <section className="mt-6 rounded border border-neutral-400 p-4">
        <div className="flex items-center justify-between gap-4">
          <p className="text-lg font-semibold" aria-live="polite">
            {live.on && <span aria-hidden className="mr-2 inline-block h-3 w-3 rounded-full bg-green-600" />}
            {live.on ? NOW_WORDS.onHeading : NOW_WORDS.offHeading}
          </p>
          <SlideSwitch on={live.on} label={NOW_WORDS.slide} busy={busy === "availability"} onChange={setAvailability} />
        </div>
        {lapsed && !live.on && (
          <p role="status" className="mt-2 rounded border border-neutral-400 p-3 text-sm">
            {NOW_WORDS.lapsed("website")}
          </p>
        )}
        <p className="mt-1 text-sm opacity-80">{!live.on ? NOW_WORDS.offWords : live.mine ? NOW_WORDS.keepOpen("website") : NOW_WORDS.elsewhere("website")}</p>
        {staleWarning}
      </section>

      <section className="mt-6" aria-live="polite">
        <h2 className="text-lg font-semibold">{NOW_WORDS.requestsHeading(live.requests.length)}</h2>
        {/* Calls paid for afterwards were switched on while this page was open: she is told before she accepts one, as the page tells her when it is opened (plans/85, decisions 11 and 18). */}
        {!props.toldAboutPayAfter && live.requests.some((request) => request.payAfter) && payAfterNote}
        {requestList || <p className="mt-2 text-sm opacity-70">{live.on ? NOW_WORDS.nobodyYet : NOW_WORDS.switchOnFirst}</p>}
      </section>
    </div>
  );
}

/**
 * The top of the home page for a host (plans/87-available-now-on-home.md): her greeting, and beside it the words
 * "Available now", the slide, and a small "i" that unfolds what it is. `children`: what stands under the row (that
 * it is on, a waiting request).
 *
 * `locked`: she cannot switch it on yet. The slide is then drawn greyed, and `why` (the reason, with the way out)
 * is in the explanation behind the "i".
 */
export function HomeNowRow(props: { greeting: string; on: boolean; busy?: boolean; onChange?: (on: boolean) => void; payAfter: boolean; locked?: boolean; why?: ReactNode; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
        <h1 className={warm.title}>{props.greeting}</h1>
        <div className="flex items-center gap-1" data-home-now={props.locked ? "locked" : props.on ? "on" : "off"}>
          <span className={`mr-1 text-sm font-semibold ${props.locked ? "opacity-50" : ""}`}>
            {props.on && <span aria-hidden className="mr-2 inline-block h-3 w-3 rounded-full bg-green-600" />}
            {NOW_WORDS.title}
          </span>
          <span className={props.locked ? "opacity-40" : ""}>
            <SlideSwitch on={props.on} label={NOW_WORDS.slide} busy={props.busy} disabled={props.locked} onChange={props.onChange} />
          </span>
          <button type="button" aria-label={NOW_WORDS.about} aria-expanded={open} aria-controls="about-available-now" onClick={() => setOpen((was) => !was)} className="inline-flex shrink-0 items-center justify-center">
            <span aria-hidden className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-current font-serif text-sm font-semibold italic">
              i
            </span>
          </button>
        </div>
      </div>
      {open && (
        <div id="about-available-now" className="mt-2 rounded border border-neutral-400 p-3 text-sm" data-about-now>
          <p>{NOW_WORDS.intro}</p>
          {props.why && <div className="mt-2 font-medium">{props.why}</div>}
          {/* While it is on, what keeps it on stands on the page itself, just below. */}
          {!props.on && !props.locked && <p className="mt-2">{NOW_WORDS.keepOpen("website")}</p>}
          {!props.on && props.payAfter && (
            <>
              <p className="mt-2">{NOW_WORDS.payAfterHost}</p>
              <p className="mt-2 opacity-80">{NOW_WORDS.payAfterHostFee}</p>
            </>
          )}
          {!props.on && (
            <p className="mt-2">
              <Link href="/connection-test" className="underline underline-offset-2">
                Test your connection
              </Link>{" "}
              <span className="opacity-70">before you switch it on.</span>
            </p>
          )}
        </div>
      )}
      {props.children}
    </>
  );
}
