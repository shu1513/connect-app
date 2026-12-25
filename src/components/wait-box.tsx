"use client";

import Link from "next/link";
import { useState } from "react";
import { saveWaitAction, stopWaitAction } from "@/app/h/[handle]/wait-actions";
import { marksInZone, sameMarks, WAIT_WORDS, weekdaysFrom } from "@/lib/home/wait-hours";
import { ZONE_WORDS, zoneName } from "@/lib/home/zone-list";
import { browserZone, useViewZone } from "./view-zone";
import { WaitWeek } from "./wait-week";
import { warm } from "./warm-ui";
import { weekStart } from "./week-start";

const link = "inline-flex min-h-11 cursor-pointer items-center underline underline-offset-2";

/**
 * "Notify me when a time opens" on a host's page (plans/149-tell-me-when-a-time-opens.md): the link, the small week
 * a person marks whole hours on (a calendar to drag on, `WaitWeek`, plans/150), and what stands in the link's place
 * once he has asked. The hours are on the clock
 * the calendar above shows (plans/148), and hold for every week. The small week names that clock itself: a host
 * with no open times has no calendar above it.
 *
 * The marks are kept with the clock they were made on. Another zone picked from the calendar while the small week
 * is open moves them to that clock; hours he did not touch are sent back exactly as they were saved.
 *
 * `name`: the host's name, for the heading over the small week. `saved`: what he asked for before, with the clock it was marked on. `signIn`: where someone who is not signed in
 * is sent in place of the box; his marks are not carried through sign-up.
 *
 * `link`: the link's own words, "Notify me when a time opens", as her page says them to its reader (plans/171, piece
 * 2e). Everything the link opens is piece 2f of that plan, and English until then.
 */
export function WaitBox({ handle, hostId, name, length, saved, back, signIn, link: linkWords }: { handle: string; hostId: string; name: string; length: number; saved: { id: string; marks: number[]; timeZone: string } | null; back: string; signIn: string | null; link: string }) {
  const zone = useViewZone(true);
  const [edit, setEdit] = useState<{ id: string | null; marks: number[]; zone: string; at: number; touched: boolean } | null>(null);

  if (signIn) {
    return (
      <p className="mt-4 text-sm" data-wait="sign-in">
        <Link href={signIn} className={link}>
          {linkWords}
        </Link>
      </p>
    );
  }
  // Before the browser has said its time zone there is no clock to mark hours on.
  if (!zone) return null;

  const here = zone;
  const marks = new Set(edit ? marksInZone(edit.marks, edit.zone, here, edit.at) : []);
  function begin() {
    // With the hours it was opened for: hours he stopped in another tab in the meantime must not come back with this save.
    setEdit({ id: saved?.id ?? null, marks: saved?.marks ?? [], zone: saved?.timeZone ?? here, at: Date.now(), touched: false });
  }
  function change(after: number[]) {
    // A press or a drag that leaves the hours as they are is not a change: untouched hours go back exactly as they were saved.
    if (!edit || sameMarks(after, marks)) return;
    setEdit({ ...edit, marks: after, zone: here, touched: true });
  }

  if (!edit) {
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
          {linkWords}
        </button>
      </p>
    );
  }

  const days = weekdaysFrom(weekStart());
  return (
    <form action={saveWaitAction} className="mt-4 text-sm" data-wait="box">
      <input type="hidden" name="handle" value={handle} />
      <input type="hidden" name="length" value={length} />
      <input type="hidden" name="timeZone" value={edit.touched ? here : edit.zone} />
      <input type="hidden" name="back" value={back} />
      {edit.id && <input type="hidden" name="waitId" value={edit.id} />}
      <input type="hidden" name="marks" value={JSON.stringify(edit.touched ? [...marks].sort((a, b) => a - b) : edit.marks)} />
      <h3 className="font-semibold">{WAIT_WORDS.title(name)}</h3>
      <p className="text-xs opacity-70" data-wait-zone>
        {/* plans/171, part 2: this screen is moved by a later piece. */}
        Time zone: {zoneName(ZONE_WORDS, here, browserZone())}
      </p>
      {/* Drawn anew for another time zone: a drag that was going on is over, and the marks stand where that clock puts them. */}
      <WaitWeek key={here} label={WAIT_WORDS.title(name)} days={days} marks={marks} onChange={change} />
      <div className="mt-1 flex flex-wrap items-center gap-x-4">
        <button type="submit" disabled={marks.size === 0} className={`${warm.button} disabled:opacity-50`}>
          {WAIT_WORDS.save}
        </button>
        <button type="button" onClick={() => setEdit(null)} className={`${link} opacity-70`}>
          {WAIT_WORDS.cancel}
        </button>
      </div>
    </form>
  );
}
