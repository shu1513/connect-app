import Link from "next/link";
import { type WeekDay, weekLabel } from "@/lib/follows/week-rules";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { words } from "@/words/areas";

/**
 * A followed host's week, very small (plans/154-week-bars-for-followed-hosts.md): seven bars, today first, teal on
 * a day with a time to book, the day's letter under each. It leads to where she is booked.
 *
 * `language`: the reader's, for what a screen reader says for the bars (plans/171, part 2, piece 2c: the home
 * page hands it over). Without it that is said in English: the Following page (piece 2f) does not hand one over yet.
 */
export function WeekBars({ handle, week, language = ENGLISH }: { handle: string; week: WeekDay[]; language?: Language }) {
  return (
    <Link href={`/h/${handle}#ask`} className="inline-flex min-h-11 items-center gap-[3px]" aria-label={weekLabel(week, words(language, "home"), language)} data-followed-week>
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
 * "Available now" at the far end of a followed host's row: a green dot and small teal words that lead to her page,
 * where a call is asked for. No "Call now" beside it (the founder, 20 December 2026: less like selling, and one
 * thing in the row, not two).
 *
 * The words are the ones every card of a host says (the area "host-card"), in the reader's language (plans/171,
 * piece 2c); a page that has its own words for it hands them as `label` (the list "Hosts I follow", piece 2f).
 */
export function AvailableNowLink({ handle, language = ENGLISH, label }: { handle: string; language?: Language; label?: string }) {
  return (
    <Link href={`/h/${handle}`} className="inline-flex min-h-11 shrink-0 items-center text-sm font-bold text-[#0f766e] hover:underline" data-followed-available>
      <span aria-hidden className="me-2 inline-block h-3 w-3 rounded-full bg-green-600" />
      {label ?? words(language, "host-card").availableNow}
    </Link>
  );
}
