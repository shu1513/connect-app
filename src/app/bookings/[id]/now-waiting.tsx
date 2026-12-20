"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { clockOf, NOW_WORDS } from "@/lib/booking/now-words";
import { markStraightIn, takeAskedHere } from "@/lib/call-page/straight-in";

type Live = { stage: string; callId: string | null; respondBy: string | null; endedReason: string | null };

const POLL_MS = 2_000;

/**
 * The customer's wait for an instant request. Asks every couple of seconds
 * where things stand; when the host accepts, goes to the call page, and
 * straight into the call (plans/151, part 2).
 *
 * `plain`: inside a row of "Your requests" on the home page (plans/141-requests-on-the-home-page.md), where the
 * person waits after asking: the same words and the same way into the call, without the box around them.
 */
export function NowWaiting(props: { bookingId: string; respondBy: string; hostName: string; plain?: boolean }) {
  const router = useRouter();
  // Empty until the page is running in the browser, so the server and the browser draw the same thing first.
  const [now, setNow] = useState<number | null>(null);
  const [live, setLive] = useState<Live | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const clock = setInterval(update, 1000);
    return () => clearInterval(clock);
  }, []);

  useEffect(() => {
    let stopped = false;
    // Set when this page is left: an answer still on its way must not move the person anywhere.
    let left = false;
    let timer: ReturnType<typeof setTimeout>;
    const ask = async () => {
      if (inFlight.current) return;
      inFlight.current = true;
      try {
        const response = await fetch(`/api/bookings/${props.bookingId}/live`, { cache: "no-store" });
        if (response.ok) {
          const next = (await response.json()) as Live;
          if (left) return;
          setLive(next);
          if (next.stage === "accepted" && next.callId) {
            stopped = true;
            // His waiting page turns into the call: he presses nothing (plans/151, part 2). Only in the tab he asked
            // in, and once: another tab or computer of his, or this page come back to with "Back", shows "Join call".
            // (A tab that is out of view when her yes arrives is not the phone he is holding: its note is used up, no mark.)
            if (takeAskedHere(props.bookingId) && document.visibilityState === "visible") markStraightIn(next.callId);
            router.push(`/calls/${next.callId}`);
            return;
          }
          if (next.stage !== "waiting") {
            stopped = true;
            router.refresh();
            return;
          }
        } else if (response.status === 401 || response.status === 404) {
          // No longer signed in as this request's customer (signed out, or another account, in another tab): the page
          // is asked for again, which shows whose it is now. Nothing more is asked from here.
          stopped = true;
          if (!left) router.refresh();
          return;
        }
      } catch {
        // The next poll tries again.
      } finally {
        inFlight.current = false;
      }
    };
    const tick = async () => {
      await ask();
      if (!stopped) timer = setTimeout(tick, POLL_MS + Math.random() * 400);
    };
    timer = setTimeout(tick, POLL_MS);
    const onFocus = () => void ask();
    window.addEventListener("focus", onFocus);
    return () => {
      stopped = true;
      left = true;
      clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [props.bookingId, router]);

  const seconds = now === null ? null : Math.max(0, Math.round((new Date(live?.respondBy ?? props.respondBy).getTime() - now) / 1000));
  const waitWords = seconds === null ? "" : seconds > 0 ? `${NOW_WORDS.theyHaveBefore}${clockOf(seconds)}${NOW_WORDS.theyHaveAfter}` : NOW_WORDS.theirTimeUp;
  if (props.plain) {
    return (
      <p aria-live="polite" data-now-waiting={props.bookingId}>
        {/* The row's first line is the host's name already, so "Asking …" is not said a second time. */}
        {waitWords}
        {NOW_WORDS.whileWaiting("website")}
      </p>
    );
  }
  return (
    <section className="mt-6 rounded border-2 border-green-700 p-4" aria-live="polite">
      <p className="text-lg font-semibold">{NOW_WORDS.asking(props.hostName)}</p>
      <p className="mt-1 text-sm">
        {waitWords}
        {NOW_WORDS.whileWaiting("website")}
      </p>
    </section>
  );
}
