"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

/** How often the server is asked again, and for how long (plans/200-confirm-id-where-you-book.md, choice E). */
const ASK_EVERY_MS = 5_000;
const ASK_FOR_MS = 3 * 60_000;

/**
 * What a person reads while Stripe is looking at their identity check (`ID_CHECK_WORDS.verifying`), on the waiting
 * screen and in the box on a host's page (plans/200, decision 6). Nothing to press. Every five seconds, while the
 * tab is in front, the page is asked for again: the server asks Stripe, and either draws this again or shows what
 * comes next (the waiting screen sends the person on; the box becomes the form for the request). After three
 * minutes the asking stops and the lines say so. Coming back to the tab asks once more, at any time.
 */
export function IdWaiting({ said }: { said: { verifying: string; how: string; long: string } }) {
  const router = useRouter();
  const began = useRef<number | null>(null);
  const [long, setLong] = useState(false);
  // One question at a time: while the server is still answering (it asks Stripe), no second one is sent after it.
  const [asking, startAsking] = useTransition();
  const busy = useRef(false);
  useEffect(() => {
    busy.current = asking;
  }, [asking]);
  useEffect(() => {
    began.current ??= Date.now();
    const over = () => Date.now() - began.current! >= ASK_FOR_MS;
    const askAgain = () => {
      if (document.visibilityState === "visible" && !busy.current) startAsking(() => router.refresh());
    };
    const tick = window.setInterval(() => {
      if (over()) {
        window.clearInterval(tick);
        setLong(true);
      } else askAgain();
    }, ASK_EVERY_MS);
    const back = () => askAgain();
    document.addEventListener("visibilitychange", back);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", back);
    };
  }, [router]);
  return long ? (
    <p data-id-waiting="long">{said.long}</p>
  ) : (
    <div data-id-waiting="verifying">
      <p className="font-semibold">{said.verifying}</p>
      <p className="mt-1 text-sm opacity-70">{said.how}</p>
    </div>
  );
}
