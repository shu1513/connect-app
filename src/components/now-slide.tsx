"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { NOW_WORDS } from "@/lib/booking/now-words";
import { useNowKeeper, type NowLive } from "./now-keeper";
import { SlideSwitch } from "./slide-switch";
import { warm } from "./warm-ui";

/**
 * In the top bar of every page, for a host (plans/89-available-now-everywhere.md): her greeting, and beside it the
 * words "Available now", the slide, and a small "i" that unfolds what it is. Under the bar, when unfolded: the
 * explanation, what keeps it on, why it went off, or why she cannot switch it on yet.
 *
 * The bar is drawn anew with every page; what goes on between pages is the keeper's (`NowKeeper`, in the frame
 * around all pages). This piece tells the keeper who is looking and how things stood when the page was drawn, and
 * shows what the keeper knows. Until the keeper has taken that in (the page as the server sent it, and the first
 * moment in the browser), it shows what the server said.
 *
 * `initial`: how things stand, for a host who can switch it on; null for one who cannot yet, and `why` then says
 * the reason and the way out. `payAfter`: a call now is paid for after the call for her (plans/85): she is told.
 */
export function NowSlide(props: { userId: string; greeting: string; payAfter: boolean; initial: NowLive | null; why?: ReactNode }) {
  const { userId, initial, payAfter } = props;
  const keeper = useNowKeeper();
  const { see } = keeper;
  useEffect(() => {
    see(userId, initial ? { payAfter, initial } : null);
  }, [see, userId, initial, payAfter]);

  const locked = initial === null;
  const known = keeper.who?.userId === userId && keeper.who.hosting && keeper.live ? keeper.live : null;
  const live = locked ? null : (known ?? { ...initial, mine: false });
  const on = Boolean(live?.on);
  const open = keeper.about;
  return (
    <>
      <div className={warm.greet} data-site-now={locked ? "locked" : on ? "on" : "off"}>
        {props.greeting ? <span className={warm.hello}>{props.greeting}</span> : null}
        <span className="inline-flex items-center gap-1">
          <span className={`inline-flex items-center gap-2 text-sm font-semibold ${locked ? "opacity-50" : ""}`}>
            {on && <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full bg-green-600" />}
            {NOW_WORDS.title}
          </span>
          {locked ? (
            <span className="opacity-40" aria-disabled="true">
              <SlideSwitch on={false} label={NOW_WORDS.slide} disabled />
            </span>
          ) : (
            <SlideSwitch on={on} label={NOW_WORDS.slide} busy={keeper.switching} onChange={keeper.setAvailability} />
          )}
          <button type="button" aria-label={NOW_WORDS.about} aria-expanded={open && keeper.aboutAll} aria-controls="about-available-now" onClick={() => (open && keeper.aboutAll ? keeper.setAbout(false) : keeper.setAbout(true, true))} className="inline-flex h-11 w-11 shrink-0 items-center justify-center">
            <span aria-hidden className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-current font-serif text-sm font-semibold italic">
              i
            </span>
          </button>
          {/* She has put the box aside: the way back to it. */}
          {keeper.aside > 0 && (
            <button type="button" onClick={keeper.reopen} className="min-h-11 rounded-full bg-green-700 px-4 text-sm font-semibold text-white" data-now-reopen>
              {NOW_WORDS.reopen(keeper.aside)}
            </button>
          )}
        </span>
      </div>
      {/* Always on the page: a screen reader is told when it goes on or off, also when another place that kept it on is gone. */}
      {!locked && (
        <p role="status" className="sr-only">
          {on ? NOW_WORDS.onHeading : NOW_WORDS.offHeading}
        </p>
      )}
      {open && (
        <div id="about-available-now" className={warm.nowBox} data-about-now>
          {keeper.problem && (
            <p role="alert" className="mb-3 rounded border border-red-600 p-3">
              {keeper.problem}
              {keeper.retryBlock && (
                <button type="button" onClick={keeper.tryBlockAgain} className="ml-3 min-h-11 rounded border border-red-600 px-3 py-1">
                  {NOW_WORDS.blockAgain}
                </button>
              )}
            </p>
          )}
          {keeper.stale && (
            <p role="alert" className="mb-3 text-red-700">
              {NOW_WORDS.stale}
            </p>
          )}
          {!locked && !on && keeper.lapsed && (
            <p role="status" className="mb-3 rounded border border-neutral-400 p-3">
              {NOW_WORDS.lapsed("website")}
            </p>
          )}
          {/* What it is. That it is on, the green dot and the slide say: no "You are available now" and no line on what
              keeps it on (the founder, 20 December 2026: "it is common sense"; plans/153, part 5). */}
          <p>{NOW_WORDS.intro}</p>
          {/* Switched on somewhere else: only that place keeps it going. */}
          {on && live && !live.mine && <p className="mt-2">{NOW_WORDS.elsewhere("website")}</p>}
          {/* Why she cannot switch it on yet, and where to go. */}
          {locked && <div className="mt-3">{props.why}</div>}
          {/* A call now that is paid for afterwards (plans/85, decisions 11 and 18): behind the "i", not in the box that
              unfolds by itself as she slides it on (the founder, 20 December 2026: "Shorten it"; plans/153, part 4). */}
          {payAfter && keeper.aboutAll && (
            <div className="mt-3 rounded border border-neutral-400 p-3" data-pay-after-host>
              <p>{NOW_WORDS.payAfterHost}</p>
              <p className="mt-2 opacity-80">{NOW_WORDS.payAfterHostFee}</p>
            </div>
          )}
          <p className="mt-2 flex flex-wrap items-center justify-between gap-x-4">
            {!on ? (
              <span>
                <Link href="/connection-test" className="underline underline-offset-2">
                  Test your connection
                </Link>{" "}
                <span className="opacity-70">before you switch it on.</span>
              </span>
            ) : (
              <span />
            )}
            <button type="button" onClick={() => keeper.setAbout(false)} className="min-h-11 underline underline-offset-2">
              {NOW_WORDS.close}
            </button>
          </p>
        </div>
      )}
    </>
  );
}

/**
 * In the top bar for everyone else (a customer, a host who is paused or not approved, nobody): tells the keeper
 * who is looking, so that nothing of a host who was signed in before in this tab stays.
 */
export function NowNobody({ userId }: { userId: string | null }) {
  const { see } = useNowKeeper();
  useEffect(() => {
    see(userId, null);
  }, [see, userId]);
  return null;
}
