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
 *
 * The look (the founder, 31 December 2026: "bigger", "more centered", "more eye-pleasing"): the lines stand in the
 * middle, the first one large, under a small turning circle (which stands still for someone who asked their device
 * for less movement). `whole`: on the waiting screen, which holds nothing else, they stand in the middle of the
 * screen's height too; in a box they have room above and below. The "longer than usual" line has no circle.
 */
export function IdWaiting({ said, whole = false }: { said: { verifying: string; how: string; long: string }; whole?: boolean }) {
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
  const frame = `flex flex-col items-center text-center ${whole ? "min-h-[55vh] justify-center" : "py-8"}`;
  return long ? (
    <div data-id-waiting="long" className={frame}>
      <p className="text-[17px]">{said.long}</p>
    </div>
  ) : (
    <div data-id-waiting="verifying" className={frame}>
      <span aria-hidden="true" className="mb-5 h-8 w-8 animate-spin rounded-full border-[3px] border-black/10 border-t-[#c2410c] motion-reduce:animate-none" />
      <p className={`font-semibold ${whole ? "text-2xl" : "text-xl"}`}>{said.verifying}</p>
      <p className={`mt-2 opacity-70 ${whole ? "text-base" : "text-[15px]"}`}>{said.how}</p>
    </div>
  );
}
