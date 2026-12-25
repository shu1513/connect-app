"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { usePageLanguage } from "@/components/page-language";
import { warm } from "@/components/warm-ui";
import { OPEN_EARLY_SECONDS } from "@/lib/calls";
import { formatDuration } from "@/lib/format";
import { canEnterParts, type HomeWords } from "@/lib/home/home-words";
import { agoWords, countdownWords } from "@/lib/home/rules";
import { say } from "@/lib/home/say";
import type { SMALL_WORDS } from "@/lib/home/small-words";

/**
 * The countdown on the home page's "My next call" (plans/36): how long until the room of this
 * call can be entered, and the way in once the server says it is open.
 *
 * It follows the server's clock. The server sends its own time with the page (`serverNow`); from
 * there this only counts the time that passes, with the browser's steady counter, which does not
 * jump when the device's clock is changed. Every time the page is asked for again, the server's
 * time comes fresh and the count starts from it again.
 *
 * It never decides by itself that a room is open. At zero it says "Checking…" and asks the server
 * for the page again; the button "Enter the room" is drawn only from the server's own answer
 * (`open`). And the button is only a link: the call's page decides who may enter.
 *
 * A call whose price is not held on the customer's card yet has no countdown and no open room here: nobody can
 * enter it, so the card says who is waiting for what (`notHeld`).
 *
 * Every sentence is said in the reader's language (plans/171-the-app-in-your-language/02-a-customers-way.md, piece
 * 2c): the page hands over the card's own sentences (`said`, of the area "home") and the small words for "in 3
 * days" and "5 minutes ago" (`small`). The countdown is one sentence, "You can enter <b>in 3 days</b>", so a
 * language can put the large letters where they belong.
 *
 * Where it stands in the card (the founder, 7 December 2026: the card was too tall): on a wide screen it is the
 * card's far column (the right-hand one; the left-hand one on a page written from the right), beside the person; on a narrow one it is under the person, the words and the button
 * side by side where both fit. "You can enter" and the time left are one line.
 */
const side = "mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 md:mt-0 md:max-w-xs md:shrink-0 md:flex-col md:items-start md:justify-center md:border-s md:border-black/10 md:ps-6";

export function Countdown(props: {
  callId: string;
  /** The server's time when the page was drawn. */
  serverNow: string;
  opensAt: string;
  startsAt: string;
  endsAt: string;
  /** The server's answer, when the page was drawn: the room can be entered. */
  open: boolean;
  /**
   * The price of the call is not held on the customer's card yet, so nobody can enter: what the card says in place of
   * the countdown and of "The room is open" (`notHeldWords`). Null when nothing is missing.
   */
  notHeld: { title: string; small: string; button: string | null } | null;
  /** The card's own sentences, as said to the reader. */
  said: Pick<HomeWords, "checking" | "roomOpen" | "startsIn" | "startWas" | "startsNow" | "enterRoom" | "canEnter" | "inClock" | "opensBefore" | "openCall">;
  /** The small words, as said to the reader. */
  small: typeof SMALL_WORDS;
}) {
  const router = useRouter();
  const language = usePageLanguage();
  const { said, small } = props;
  const drawnAt = Date.parse(props.serverNow);
  // The server's time as far as this page knows it. Until the page runs in the browser, the time it was drawn.
  const [now, setNow] = useState(drawnAt);
  useEffect(() => {
    const startedAt = performance.now();
    const update = () => setNow(drawnAt + (performance.now() - startedAt));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [drawnAt]);

  const opensAt = Date.parse(props.opensAt);
  const startsAt = Date.parse(props.startsAt);
  const endsAt = Date.parse(props.endsAt);
  // The room should be open by now and the server has not said so yet, or the call's booked end has
  // passed: the server is asked once for each, for this call. (A new answer comes with a new `serverNow`.)
  // Also once when the count here has reached the booked start while the page was drawn before it: only the server's
  // own time says that the start has come (plans/61-walk-findings.md).
  const due = now >= endsAt ? "ended" : !props.open && now >= opensAt ? "opened" : props.open && now >= startsAt && drawnAt < startsAt ? "started" : null;
  const asked = useRef<string | null>(null);
  useEffect(() => {
    if (!due) return;
    const key = `${props.callId}:${due}:${props.serverNow}`;
    if (asked.current === key) return;
    asked.current = key;
    router.refresh();
  }, [due, props.callId, props.serverNow, router]);

  const href = `/calls/${props.callId}`;
  if (due === "ended") {
    return (
      <p className={`${side} text-[#57534e]`} data-countdown="checking" role="status">
        {said.checking}
      </p>
    );
  }
  if (props.notHeld) {
    // The host can only wait, so her way to the call's page is a plain button; the customer's is the main one.
    // (The home page asks the server again every few seconds while this is shown: `HOME.notHeldRefreshSeconds`.)
    return (
      <div className={side} data-countdown="not-held">
        <div className="min-w-0">
          <p className="text-lg font-bold">{props.notHeld.title}</p>
          <p className="mt-1 text-sm text-[#57534e]">{props.notHeld.small}</p>
        </div>
        <p>
          <Link href={href} className={props.notHeld.button ? warm.button : warm.secondary} data-enter="not-held">
            {props.notHeld.button ?? said.openCall}
          </Link>
        </p>
      </div>
    );
  }
  if (props.open) {
    const untilStart = (startsAt - now) / 1000;
    return (
      <div className={side} data-countdown="open">
        <div className="min-w-0">
          <p className="text-lg font-bold">{said.roomOpen}</p>
          <p className="mt-1 text-sm text-[#57534e]">{untilStart > 0 ? say(said.startsIn, { clock: formatDuration(untilStart) }, language) : drawnAt >= startsAt ? say(said.startWas, { ago: agoWords(small, -untilStart, language) }, language) : said.startsNow}</p>
        </div>
        <p>
          <Link href={href} className={warm.button} data-enter="open">
            {said.enterRoom}
          </Link>
        </p>
      </div>
    );
  }
  const words = countdownWords(small, (opensAt - now) / 1000, language);
  return (
    <div className={side} data-countdown={words ? "waiting" : "checking"}>
      <div className="min-w-0">
        {words ? (
          <p className="flex flex-wrap items-baseline gap-x-2">
            {/* One sentence in parts: its plain words small, its stressed words (the time left) large. */}
            {canEnterParts(said, words, language).map((part, at) => (
              <Fragment key={at}>
                {at > 0 && " "}
                {typeof part === "string" ? (
                  <span className="text-sm text-[#57534e]">{part.trim()}</span>
                ) : "bold" in part ? (
                  <span className={`font-extrabold tabular-nums ${words.everySecond ? "text-3xl" : "text-xl"}`} role="timer" aria-live="off">
                    {part.bold}
                  </span>
                ) : null}
              </Fragment>
            ))}
          </p>
        ) : (
          <p className="text-[#57534e]" role="status">
            {said.checking}
          </p>
        )}
        <p className="text-sm text-[#78716c]">{say(said.opensBefore, { minutes: OPEN_EARLY_SECONDS / 60 }, language)}</p>
      </div>
      <p>
        <Link href={href} className={warm.secondary} data-enter="not-open">
          {said.openCall}
        </Link>
      </p>
    </div>
  );
}
