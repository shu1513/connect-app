"use client";

import Link from "next/link";
import { useState } from "react";
import { saveWaitAction, stopWaitAction } from "@/app/h/[handle]/wait-actions";
import { notifyTitleSaid, notifyZoneSaid, type NOTIFY_WORDS } from "@/lib/home/notify-words";
import { marksInZone, sameMarks, weekdaysFrom } from "@/lib/home/wait-hours";
import { weekInfoOf, weekStartFor } from "@/lib/home/week-start";
import { zoneName, type ZONE_WORDS } from "@/lib/home/zone-list";
import { usePageLanguage } from "./page-language";
import { browserZone, useViewZone } from "./view-zone";
import { WaitWeek } from "./wait-week";
import { warm } from "./warm-ui";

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
 * 2e). `said`: everything the link opens, as the page says it to its reader (piece 2f): the box's own words, and
 * the names of the time zones. The names of the days and hours, and the day the small week starts on, follow the
 * page's language whatever is handed here.
 */
export function WaitBox({ handle, hostId, name, length, saved, back, signIn, link: linkWords, said }: { handle: string; hostId: string; name: string; length: number; saved: { id: string; marks: number[]; timeZone: string } | null; back: string; signIn: string | null; link: string; said: { notify: typeof NOTIFY_WORDS; zones: typeof ZONE_WORDS } }) {
  const zone = useViewZone(true);
  const language = usePageLanguage();
  const words = said.notify;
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
        <span>{words.saved}</span>
        <button type="button" onClick={begin} className={link}>
          {words.change}
        </button>
        <form action={stopWaitAction}>
          <input type="hidden" name="hostId" value={hostId} />
          <input type="hidden" name="back" value={back} />
          <button type="submit" className={`${link} opacity-70`}>
            {words.stop}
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

  // The day the small week starts on follows the page's language, as her month calendar does (plans/171, pieces 2e
  // and 2f): on an English page the browser's own way, as before (Sunday when it cannot say); in another language
  // that language's custom, unless it is the browser's own language too (src/lib/home/week-start.ts).
  const days = weekdaysFrom(weekStartFor(language, navigator.language, weekInfoOf(navigator.language)));
  const title = notifyTitleSaid(words, name, language);
  return (
    <form action={saveWaitAction} className="mt-4 text-sm" data-wait="box">
      <input type="hidden" name="handle" value={handle} />
      <input type="hidden" name="length" value={length} />
      <input type="hidden" name="timeZone" value={edit.touched ? here : edit.zone} />
      <input type="hidden" name="back" value={back} />
      {edit.id && <input type="hidden" name="waitId" value={edit.id} />}
      <input type="hidden" name="marks" value={JSON.stringify(edit.touched ? [...marks].sort((a, b) => a - b) : edit.marks)} />
      <h3 className="font-semibold">{title}</h3>
      <p className="text-xs opacity-70" data-wait-zone>
        {notifyZoneSaid(words, zoneName(said.zones, here, browserZone()), language)}
      </p>
      {/* Drawn anew for another time zone: a drag that was going on is over, and the marks stand where that clock puts them. */}
      <WaitWeek key={here} label={title} days={days} marks={marks} onChange={change} said={words} />
      <div className="mt-1 flex flex-wrap items-center gap-x-4">
        <button type="submit" disabled={marks.size === 0} className={`${warm.button} disabled:opacity-50`}>
          {words.save}
        </button>
        <button type="button" onClick={() => setEdit(null)} className={`${link} opacity-70`}>
          {words.cancel}
        </button>
      </div>
    </form>
  );
}
