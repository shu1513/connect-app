"use client";

import { type FormEvent, useEffect, useRef, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { proposeAction, proposeNow } from "@/app/bookings/[id]/actions";
import type { KeepWeek } from "@/lib/booking/kept-times";
import { KEPT_WORDS } from "@/lib/booking/kept-words";
import { WAITING_WORDS } from "@/lib/booking/waiting-words";
import { clockWords, dayLong } from "@/lib/home/hours-draft";
import { startOfField } from "@/lib/home/keep-draft";
import { hintOf, PickWeek } from "./pick-week";

/**
 * The form of "Propose another time" on one waiting request (plans/102-propose-on-a-calendar.md; the founder,
 * 8 December 2026: "a mini calendar where I can just click on that calendar and then confirm to propose the new
 * time. the calendar would include all my existing books and such so I don't/can't overlap the proposed time").
 *
 * It sends what it always sent: the request, a start ("2026-12-10T15:00", read in her calendar's time zone) and the
 * time zone the form names, to the step that holds a proposal to every rule (`proposeAsTyped`). The call is as long
 * as the person asked for: she chooses when, never how long. This piece helps her choose: a week of her calendar
 * with what she is taken for, on which a press puts the block of the call (`PickWeek`, the calendar of "A time for
 * one person"). The block and the typed field always hold the same time, and nothing is sent before she presses
 * "Propose this time": a proposal ends the person's request and cannot be undone.
 *
 * With the page's script a refusal is said beside the button and what she chose stays, so she moves the block and
 * presses again; a proposal that went through draws the page anew with its sentence at the top, as it always did.
 * Without the script the form is the plain one of before: the typed field and the button.
 */
export function ProposeTime({
  bookingId,
  from,
  timeZone,
  today,
  minutes,
  lengthWords,
  askedFor,
  asked,
  week,
}: {
  bookingId: string;
  /** The page the form is on, so the answer comes back to it. */
  from: string;
  /** Her calendar's time zone, and today's date in it. */
  timeZone: string;
  today: string;
  /** How long a call the person asked for, in minutes and in words. */
  minutes: number;
  lengthWords: string;
  /** The moment this request asked for: the calendar opens on it. */
  askedFor: string;
  /** Every time somebody asked her for that still waits for her answer, this request's included. */
  asked: Array<{ startsAt: string; endsAt: string }>;
  week: KeepWeek;
}) {
  const [start, setStart] = useState("");
  /**
   * The server's refusal of one time: shown while that time is the one chosen. (She may move the block while the
   * answer is on its way.) With no `start` it is not about a time at all: nothing came back, so the request may
   * already have ended, and that is said until she sends again, wherever the block is by then.
   */
  const [answer, setAnswer] = useState<{ start: string | null; refused: string } | null>(null);
  const [sending, startSend] = useTransition();
  // The calendar is drawn once the form is first in sight: the forms of all requests are on the page folded shut,
  // and a list of many requests would otherwise draw as many calendars nobody opened.
  const form = useRef<HTMLFormElement>(null);
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    const box = form.current;
    if (!box || opened) return;
    const sized = new ResizeObserver(() => {
      if (box.clientHeight > 0) setOpened(true);
    });
    sized.observe(box);
    return () => sized.disconnect();
  }, [opened]);

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    startSend(async () => {
      try {
        // Proposed: the server sends the browser to the page with the sentence, and nothing comes back here.
        setAnswer({ start, refused: (await proposeNow({ id: bookingId, from, start, zone: timeZone })).refused });
      } catch (error) {
        // Being sent on to another page is the router's to carry out, not a failure to say here.
        unstable_rethrow(error);
        setAnswer({ start: null, refused: WAITING_WORDS.proposeNotSent });
      }
    });
  };
  const refused = answer !== null && (answer.start === null || answer.start === start) ? answer.refused : null;

  const begun = startOfField(start);
  const hint = hintOf(week, start, minutes, timeZone);
  // Once the server has said the same sentence beside the button, the line under it does not say it a second time.
  const hintSaid = hint !== null && hint !== refused ? hint : null;

  return (
    <>
      <form ref={form} action={proposeAction} onSubmit={send} data-propose-form>
        <input type="hidden" name="id" value={bookingId} />
        <input type="hidden" name="from" value={from} />
        {/* The time zone shown beside the field: the step refuses if her calendar has another one by then. */}
        <input type="hidden" name="zone" value={timeZone} />
        {opened && <PickWeek timeZone={timeZone} today={today} week={week} minutes={minutes} start={start} onStart={setStart} asked={asked} opensOn={askedFor} hours={6} />}
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <label>
            {KEPT_WORDS.start(timeZone)}
            <input name="start" type="datetime-local" required value={start} className="block rounded border border-neutral-400 bg-transparent px-2 py-1.5" onChange={(event) => setStart(event.target.value)} />
          </label>
          <button type="submit" disabled={sending} className="min-h-11 rounded border border-neutral-500 px-4 py-1.5">
            {WAITING_WORDS.proposeSend}
          </button>
        </div>
        {/* The server's refusal, where she is looking: by the button. */}
        {refused && (
          <p role="alert" className="mt-3 max-w-xl rounded border border-red-600 p-3" data-propose-refused>
            {refused}
          </p>
        )}
        {/* What is chosen, in words, and what stands in its way: said aloud too, since the calendar is for the eye. */}
        <p className={`mt-2 ${hintSaid ? "font-semibold text-[#b91c1c]" : "text-[#57534e]"}`} role="status" data-propose-said={hintSaid ? "hint" : begun ? "chosen" : ""}>
          {begun ? `${KEPT_WORDS.chosen(dayLong(begun.day), clockWords(begun.minute), lengthWords)}${hintSaid ? ` ${hintSaid}` : ""}` : ""}
        </p>
      </form>
      <p className="mt-1 opacity-70">{KEPT_WORDS.proposeHint}</p>
    </>
  );
}
