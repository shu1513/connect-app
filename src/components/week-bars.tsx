import Link from "next/link";
import { type WeekDay, weekLabel } from "@/lib/follows/week-rules";
import { FOLLOWING_WORDS } from "@/lib/home/following-words";

/**
 * A followed host's week, very small (plans/154-week-bars-for-followed-hosts.md): seven bars, today first, teal on
 * a day with a time to book, the day's letter under each. It leads to where she is booked.
 */
export function WeekBars({ handle, week }: { handle: string; week: WeekDay[] }) {
  return (
    <Link href={`/h/${handle}#ask`} className="inline-flex min-h-11 items-center gap-[3px]" aria-label={weekLabel(week)} data-followed-week>
      {week.map((day) => (
        <span key={day.day} aria-hidden className="flex flex-col items-center gap-[2px]">
          <span className={`block h-4 w-[10px] rounded-[2px] ${day.open ? "bg-[#0f766e]" : "bg-[#e7e5e4]"}`} data-week-day={day.open ? "open" : "none"} />
          <span className="text-[9px] leading-none text-[#78716c]">{day.letter}</span>
        </span>
      ))}
    </Link>
  );
}

/**
 * "Available now" at the right of a followed host's row: a green dot and small teal words that lead to her page,
 * where a call is asked for. No "Call now" beside it (the founder, 20 December 2026: less like selling, and one
 * thing in the row, not two).
 *
 * `label`: the words, as the page says them to its reader (plans/171, piece 2f: the list "Hosts I follow"). A page
 * whose own sentences have not been moved yet hands none, and shows the English ones.
 */
export function AvailableNowLink({ handle, label = FOLLOWING_WORDS.available }: { handle: string; label?: string }) {
  return (
    <Link href={`/h/${handle}`} className="inline-flex min-h-11 shrink-0 items-center text-sm font-bold text-[#0f766e] hover:underline" data-followed-available>
      <span aria-hidden className="mr-2 inline-block h-3 w-3 rounded-full bg-green-600" />
      {label}
    </Link>
  );
}
