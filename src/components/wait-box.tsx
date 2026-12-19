"use client";

import Link from "next/link";
import { useState } from "react";
import { saveWaitAction, stopWaitAction } from "@/app/h/[handle]/wait-actions";
import { dayShort, dayWhole, hourName, markOf, marksInZone, WAIT_WORDS, weekdaysFrom } from "@/lib/home/wait-hours";
import { useViewZone } from "./view-zone";
import { warm } from "./warm-ui";
import { weekStart } from "./week-start";

const link = "inline-flex min-h-11 cursor-pointer items-center underline underline-offset-2";
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

/**
 * "Tell me when a time opens" on a host's page (plans/149-tell-me-when-a-time-opens.md): the link, the small week
 * a person marks whole hours on, and what stands in the link's place once he has asked. The hours are on the clock
 * the calendar above shows (plans/148), and hold for every week.
 *
 * `saved`: what he asked for before, with the clock it was marked on. `signIn`: where someone who is not signed in
 * is sent in place of the box; his marks are not carried through sign-up.
 */
export function WaitBox({ handle, hostId, length, saved, back, signIn }: { handle: string; hostId: string; length: number; saved: { id: string; marks: number[]; timeZone: string } | null; back: string; signIn: string | null }) {
  const zone = useViewZone(true);
  const [open, setOpen] = useState(false);
  const [marks, setMarks] = useState<Set<number>>(new Set());

  if (signIn) {
    return (
      <p className="mt-4 text-sm" data-wait="sign-in">
        <Link href={signIn} className={link}>
          {WAIT_WORDS.link}
        </Link>
      </p>
    );
  }
  // Before the browser has said its time zone there is no clock to mark hours on.
  if (!zone) return null;

  function begin() {
    setMarks(new Set(saved && zone ? marksInZone(saved.marks, saved.timeZone, zone, Date.now()) : []));
    setOpen(true);
  }
  function toggle(mark: number) {
    setMarks((before) => {
      const after = new Set(before);
      if (!after.delete(mark)) after.add(mark);
      return after;
    });
  }

  if (!open) {
    return saved ? (
      <div className="mt-4 flex flex-wrap items-center gap-x-4 text-sm" data-wait="saved">
        <span>{WAIT_WORDS.saved}</span>
        <button type="button" onClick={begin} className={link}>
          {WAIT_WORDS.change}
        </button>
        <form action={stopWaitAction}>
          <input type="hidden" name="hostId" value={hostId} />
          <input type="hidden" name="back" value={back} />
          <button type="submit" className={`${link} opacity-70`}>
            {WAIT_WORDS.stop}
          </button>
        </form>
      </div>
    ) : (
      <p className="mt-4 text-sm" data-wait="link">
        <button type="button" onClick={begin} className={link}>
          {WAIT_WORDS.link}
        </button>
      </p>
    );
  }

  const days = weekdaysFrom(weekStart());
  return (
    <form action={saveWaitAction} className="mt-4 text-sm" data-wait="box">
      <input type="hidden" name="handle" value={handle} />
      <input type="hidden" name="length" value={length} />
      <input type="hidden" name="timeZone" value={zone} />
      <input type="hidden" name="back" value={back} />
      {saved && <input type="hidden" name="waitId" value={saved.id} />}
      <input type="hidden" name="marks" value={JSON.stringify([...marks].sort((a, b) => a - b))} />
      <h3 className="font-semibold">{WAIT_WORDS.title}</h3>
      <div className="mt-2 grid grid-cols-[3rem_repeat(7,minmax(0,1fr))] gap-1" role="group" aria-label={WAIT_WORDS.title}>
        <span />
        {days.map((weekday) => (
          <span key={weekday} className="text-center text-xs font-semibold">
            {dayShort(weekday)}
          </span>
        ))}
        {HOURS.map((hour) => (
          <div key={hour} className="contents">
            <span className="self-center whitespace-nowrap text-xs opacity-70">{hourName(hour)}</span>
            {days.map((weekday) => {
              const mark = markOf(weekday, hour);
              const on = marks.has(mark);
              return (
                <button
                  key={mark}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${dayWhole(weekday)} ${hourName(hour)}`}
                  data-mark={mark}
                  onClick={() => toggle(mark)}
                  // The site's own style makes every button at least 44 pixels tall and a pill; a square of a week is neither.
                  style={{ minHeight: 0, minWidth: 0 }}
                  className={`h-7 cursor-pointer rounded-md border ${on ? "border-[#2563eb] bg-[#2563eb]" : "border-stone-400 bg-white hover:border-[#2563eb] hover:bg-[#eff6ff]"}`}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4">
        <button type="submit" disabled={marks.size === 0} className={`${warm.button} disabled:opacity-50`}>
          {WAIT_WORDS.save}
        </button>
        <button type="button" onClick={() => setOpen(false)} className={`${link} opacity-70`}>
          {WAIT_WORDS.cancel}
        </button>
      </div>
    </form>
  );
}
