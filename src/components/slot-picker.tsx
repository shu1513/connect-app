"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useDateLocale, usePageLanguage } from "@/components/page-language";
import { ViewZone, browserZone, chooseZone, useViewZone } from "@/components/view-zone";
import { warm } from "@/components/warm-ui";
import { type Shown, foldedAfterPress, monthAfter, monthBefore, openDays, opensEarlier, opensLater, partHeadingWords, showMonth, timesInParts, weeksOf, whatToShow } from "@/lib/home/month";
import { type OpenTimesSaid, chosenSaid, daySaid, goOnSaid, timeSaid, zoneLineNamed } from "@/lib/home/open-times-words";
import { dayOf } from "@/lib/home/rules";
import { partsOf, say, sayPart } from "@/lib/home/say";
import { weekInfoOf, weekStartFor } from "@/lib/home/week-start";
import { zoneChoices, zoneName } from "@/lib/home/zone-list";


/** Noon of a calendar day, read as a plain date: its name never slips to a neighbour. */
const plain = (day: string) => new Date(`${day}T12:00:00Z`);
/**
 * The numbers in the calendar are the Gregorian calendar's. So are the names of its days and months, also where the
 * browser's language would count by another calendar (Persian, for one): the day pressed is the day named.
 */
const namedIn = (locale: string | undefined) => (day: string, parts: Intl.DateTimeFormatOptions) => plain(day).toLocaleDateString(locale, { ...parts, calendar: "gregory", timeZone: "UTC" });
/** A time of day in the zone the days are grouped by. With `which`, also which clock ("EDT"). */
const timeNameIn = (locale: string | undefined) => (iso: string, timeZone: string, which = false) => new Date(iso).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit", timeZone, ...(which ? { timeZoneName: "short" as const } : {}) });
/** 15 November 2026 is a Sunday: the short name of a day of the week (0 Sunday … 6 Saturday). */
const weekdayNameIn = (locale: string | undefined) => (weekday: number) => plain(`2026-11-${15 + weekday}`).toLocaleDateString(locale, { weekday: "short", timeZone: "UTC" });

/**
 * The open times as a month calendar (plans/70-open-times-calendar.md): the days with open times
 * can be pressed (green), the others are grey, and the chosen day's times stand beside the calendar (under
 * it on a phone). A press on a time chooses it (blue, like the chosen day), and a button under the times goes on with it. It opens on the first open day; an arrow chooses its month's first open day.
 *
 * Everything is in the visitor's own time zone. The server cannot know that zone, so it sends
 * exact moments and the browser says which day each falls on. The rules are in `src/lib/home/month.ts`,
 * which the phone apps read too.
 *
 * The line above the calendar names the zone in plain words ("Pacific Time (Los Angeles)"). With `zoneChoice` (a
 * host's own page) it is a list, and the visitor can look at the times in another zone
 * (plans/148-time-zone-on-a-host-page.md, `view-zone.tsx`): a time that was chosen stays chosen, on the day it
 * falls on there.
 *
 * `said`: the calendar's own words, with the names of the time zones, as the page says them to its reader
 * (plans/171, piece 2e); a page whose own sentences have not been moved yet hands `OPEN_TIMES_ENGLISH`. The names of
 * days and months, and the day a week starts on, follow the page's language whatever is handed here.
 */
export function SlotPicker({ starts, hrefBase, goOn, marked, markedLabel, box, zoneChoice = false, said }: { said: OpenTimesSaid; starts: string[]; hrefBase: string; /** The words of the button that goes on with the chosen time: "Reserve". */ goOn: string; /** Times to mark (for example, times for members only), with the words that say what the mark means. */ marked?: string[]; markedLabel?: string; /** Asking right here (plans/122-book-on-the-calendar.md): a press on a time puts it into the page's address (`hrefBase` + the start), and the server's box for the time in the address (`node`, for `start`) stands under the times. Without it, a button leads on to `hrefBase` + the start. */ box?: { start: string | null; node: React.ReactNode }; /** A host's own page: the line that names the time zone is a list, and the visitor can pick another zone to look at the times in. */ zoneChoice?: boolean }) {
  const zone = useViewZone(zoneChoice);
  const { language, times: words, zones: zoneWords } = said;
  // Dates and clock times follow the language of the page (plans/171, part 2, rule 7): the browser's own way in English.
  const locale = useDateLocale();
  const pageLanguage = usePageLanguage();
  const named = namedIn(locale);
  const dayName = (day: string) => named(day, { weekday: "long", month: "long", day: "numeric" });
  const timeName = timeNameIn(locale);
  const weekdayName = weekdayNameIn(locale);
  const today = zone ? dayOf(new Date(), zone) : null;
  const open = useMemo(() => (zone ? openDays(starts, zone) : []), [starts, zone]);
  const [last, setLast] = useState<Shown | null>(null);
  // The time that was pressed. It counts only while its day is the one shown: another day starts with no time chosen.
  const [picked, setPicked] = useState<string | null>(null);
  // The parts of the day the person folded away ("Morning", "Afternoon", "Evening"): none when the page opens.
  const [folded, setFolded] = useState<string[]>([]);
  const dayHeading = useRef<HTMLHeadingElement>(null);
  const router = useRouter();
  // The time the page was last asked to draw a box for (at first, the one in the address).
  const going = useRef(box?.start ?? null);
  // The box of a time that was just pressed is brought into view when it arrives: on a phone it stands under the
  // times, below the screen's edge, and a press that seems to do nothing is a dead end. Just far enough to show it
  // (the times stay in view above it where they fit), and only after a press: a page opened with a time stays put.
  const boxPlace = useRef<HTMLDivElement>(null);
  const pressed = useRef<string | null>(null);
  const boxStart = box?.start ?? null;
  // The address named a time and no longer does (the page was opened afresh from the menu, or a time was pressed in
  // another calendar on the same page): this calendar is back to no time chosen. Without this it would wait for ever
  // for a box that is not coming, and a second press on the same time would ask for nothing.
  const [lastBoxStart, setLastBoxStart] = useState(boxStart);
  if (lastBoxStart !== boxStart) {
    setLastBoxStart(boxStart);
    if (boxStart === null) setPicked(null);
  }
  // Another time zone was picked: a time that is chosen stays chosen, so the calendar goes to the day it falls on
  // there (11:30 PM in Los Angeles is the next day in New York). With no time chosen, the day shown stays.
  const [lastZone, setLastZone] = useState(zone);
  if (lastZone !== zone) {
    setLastZone(zone);
    const kept = picked ?? boxStart;
    if (zone && lastZone && kept && starts.includes(kept)) {
      // Only a time that was the chosen one on the day shown: a time pressed on Monday is not brought back when
      // the person has since opened Tuesday (Astra on plan 148).
      const dayIn = (iso: string, where: string) => {
        const day = dayOf(new Date(iso), where);
        return { month: day.slice(0, 7), day };
      };
      const was = whatToShow(openDays(starts, lastZone), last ?? (boxStart ? dayIn(boxStart, lastZone) : null));
      if (was?.day === dayIn(kept, lastZone).day) setLast(dayIn(kept, zone));
    }
  }
  const showBox = () => boxPlace.current?.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  useEffect(() => {
    if (boxStart === null) going.current = null;
    if (boxStart === null || pressed.current !== boxStart) return;
    pressed.current = null;
    showBox();
  }, [boxStart]);
  // Someone who comes back from signing up or signing in (plans/147-sign-up-to-book.md): the address they return to
  // ends in "#request", and the box is brought into view once, when the calendar is there. Any other page opened
  // with a time stays put, as before.
  const cameBack = useRef(false);
  useEffect(() => {
    if (!zone || cameBack.current || boxStart === null || window.location.hash !== "#request") return;
    cameBack.current = true;
    showBox();
  }, [zone, boxStart]);
  // Before the browser has said its time zone no calendar can be drawn. The box for the time in the address is in
  // the page all the same, as the server sent it: a page opened with a time shows its request at once.
  if (!zone)
    return (
      <>
        <p className="mt-4 text-sm opacity-70">{words.loading}</p>
        {box?.node}
      </>
    );

  // A page opened with a time in its address (a link from before, or coming back from logging in) opens on that time's day, with the time chosen.
  const asked = box?.start && starts.includes(box.start) ? box.start : null;
  // A time in the address that is no longer open (taken while the person signed up, say) still opens its own day
  // when that day has other times: they stand right above "That time is no longer open". With none left that day,
  // `whatToShow` falls back to her first open day.
  const askedDay = box?.start ? dayOf(new Date(box.start), zone) : null;
  const shown = whatToShow(open, last ?? (askedDay ? { month: askedDay.slice(0, 7), day: askedDay } : null));
  // The page writes its own sentence for a host with no open times, and never draws an empty calendar.
  if (!shown) return null;

  const isMarked = new Set(marked ?? []);
  // The short list is built around the browser's own zone, which is always on it (by its city where no line stands for it).
  const own = browserZone();
  const zones = zoneChoices(zoneWords, own);
  const offered = [...(zones.first ? [zones.first.zone] : []), ...zones.groups.flatMap((group) => group.choices.map((choice) => choice.zone))];
  const monthName = named(`${shown.month}-15`, { month: "long", year: "numeric" });
  // The day a week starts on follows the page's language (plans/171, piece 2e): on an English page the browser's
  // own way, as before (Sunday when it cannot say); in another language that language's custom (src/lib/home/week-start.ts).
  const firstWeekday = weekStartFor(pageLanguage, navigator.language, weekInfoOf(navigator.language));
  // What a star on a time means, in the words of the page that marks the times; null where no time is marked.
  const starMeans = isMarked.size > 0 && markedLabel ? markedLabel : null;
  const timesOf = new Map(open.map((one) => [one.day, one.starts]));
  const chosenName = shown.day ? dayName(shown.day) : null;
  const times = shown.day ? (timesOf.get(shown.day) ?? []) : [];
  // On the night the clocks go back, two different moments have the same time of day: then each says which clock it
  // means ("1:30 AM EDT", "1:30 AM EST"), as in the phone apps, and the buttons are wider for it.
  const twice = new Set(times.map((iso) => timeName(iso, zone))).size < times.length;
  const label = (iso: string) => timeName(iso, zone, twice);
  const pickedNow = picked ?? asked;
  const chosenTime = pickedNow !== null && times.includes(pickedNow) ? pickedNow : null;
  // The time the box was drawn for is not among the open times (taken meanwhile, say), and it is the one chosen
  // last (the one in the address, or the one pressed): the server's box says why. Not for an older choice, and
  // never for a time that is open on ANOTHER day than the one shown: its request box under this day's times
  // would ask for that other day.
  const leftOver = box && box.start !== null && !starts.includes(box.start) && chosenTime === null && (picked ?? box.start) === box.start;
  const pick = (iso: string) => {
    setPicked(iso);
    if (!box) return;
    // The box of this time is already there, and nothing else is on its way: only brought into view again.
    if (iso === box.start && going.current === iso) return void showBox();
    // The page stays where it is: only the box under the times is drawn anew, for this time. Asked for at every other
    // press: pressing A, B and A again quickly must end with A's box, not wait for ever under A for the box of B; and
    // with two calendars on one page, a press in the other one may have taken this one's place in the address, so
    // the same time pressed again asks again.
    pressed.current = iso;
    going.current = iso;
    router.replace(`${hrefBase}&start=${encodeURIComponent(iso)}`, { scroll: false });
  };

  // The line that names the zone as a list to choose from: one sentence, with the list where its mark stands. The
  // marks are cut first and the blank is filled after, so a label with a mark's letters in it stays the letters it is.
  const zoneLine = partsOf(starMeans ? words.zoneChoiceMarked : words.zoneChoice);
  const listAt = zoneLine.findIndex((part) => typeof part !== "string" && part.mark === "zone");
  const zoneWordsIn = (from: number, to?: number) => zoneLine.slice(from, to).map((part) => (typeof part === "string" ? sayPart(part, { mark: starMeans ?? "" }, language, starMeans ? words.zoneChoiceMarked : words.zoneChoice) : part.text)).join("");

  const earlier = opensEarlier(open, shown.month);
  const later = opensLater(open, shown.month);

  const choose = (day: string) => {
    // The keyboard's place goes to the day's heading once it names this day, so the next Tab is the day's first time.
    flushSync(() => setLast({ month: shown.month, day }));
    dayHeading.current?.focus();
  };

  return (
    <div className="mt-4">
      <p className="text-sm opacity-70">
        {zoneChoice ? (
          // The line is the list itself: a press opens the phone's or the browser's own chooser. A list is as wide as its
          // longest line by nature; where the browser can (`field-sizing`), it is only as wide as the zone it shows,
          // and stands on the line beside "Time zone:". Elsewhere it stands under it, at full width.
          // The words up to the list name it (they are its label); what follows it (what a star means) stands after
          // the label, as it always did.
          <>
            <label>
              {zoneWordsIn(0, listAt === -1 ? undefined : listAt)}
              {/* A language that puts the list first ("<zone></zone> als Zeitzone") has no words before it for the label to hold: the words after the list name it then. English is as it was. */}
              <select value={zone} onChange={(event) => chooseZone(event.target.value)} aria-label={listAt !== -1 && zoneWordsIn(0, listAt).trim() === "" ? zoneWordsIn(listAt + 1).trim() || undefined : undefined} className="max-w-full cursor-pointer bg-transparent underline underline-offset-2 [field-sizing:content]" data-zone-choice>
                {/* The zone shown always has a line: also one picked before the device's own zone changed, mid-visit. */}
                {offered.includes(zone) ? null : <option value={zone}>{zoneName(zoneWords, zone, own)}</option>}
                {zones.first ? <option value={zones.first.zone}>{zones.first.name}</option> : null}
                {zones.groups.map((group) => (
                  <optgroup key={group.title} label={group.title}>
                    {group.choices.map((choice) => (
                      <option key={choice.zone} value={choice.zone}>
                        {choice.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            {listAt === -1 ? "" : zoneWordsIn(listAt + 1)}
          </>
        ) : (
          zoneLineNamed(words, zoneWords, zone, own, starMeans, language)
        )}
      </p>
      <div className="mt-3 grid gap-5 sm:grid-cols-[18rem_minmax(0,1fr)] sm:gap-6">
        <div>
          <div className="flex items-center justify-between gap-2">
            <button type="button" className={warm.monthArrow} aria-label={words.previousMonth} aria-disabled={!earlier} onClick={() => earlier && setLast(showMonth(open, monthBefore(shown.month)))}>
              {/* The two signs point the way the days run: on a page written from the right the browser itself draws "‹" as "›", like a bracket (plans/171, part 6, rule 3). */}
              <span aria-hidden>‹</span>
            </button>
            <p className="font-semibold" aria-live="polite">
              {monthName}
            </p>
            {/* Filled while a later month has open days, and off otherwise. Off is said, not switched off: an arrow
                that was just pressed keeps the keyboard's place when it reaches the last month. */}
            <button type="button" className={`${warm.monthArrow} ${warm.monthNext}`} aria-label={words.nextMonth} aria-disabled={!later} onClick={() => later && setLast(showMonth(open, monthAfter(shown.month)))}>
              <span aria-hidden>›</span>
            </button>
          </div>
          <div className="mt-2 grid grid-cols-7 text-center text-xs text-[#57534e]" aria-hidden>
            {Array.from({ length: 7 }, (_, index) => (
              <span key={index}>{weekdayName((firstWeekday + index) % 7)}</span>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-0.5" role="group" aria-label={monthName}>
            {weeksOf(shown.month, firstWeekday)
              .flat()
              .map((day, index) => {
                if (!day) return <span key={index} />;
                const count = timesOf.get(day)?.length ?? 0;
                const mark = day === today ? ` ${warm.dayToday}` : "";
                if (count === 0) {
                  return (
                    <span key={day} className={`${warm.dayOff}${mark}`}>
                      <span aria-hidden>{Number(day.slice(8))}</span>
                      <span className="sr-only">{daySaid(words, dayName(day), 0, false, language)}</span>
                    </span>
                  );
                }
                return (
                  <button
                    key={day}
                    type="button"
                    className={`${warm.day}${mark}`}
                    aria-pressed={day === shown.day}
                    aria-label={daySaid(words, dayName(day), count, day === today, language)}
                    onClick={() => choose(day)}
                  >
                    {Number(day.slice(8))}
                  </button>
                );
              })}
          </div>
        </div>
        <div className="min-w-0">
          {chosenName ? (
            <>
              <h3 ref={dayHeading} tabIndex={-1} className={`${warm.focus} text-sm font-medium`}>
                {chosenName}
              </h3>
              {/* More than eight times stand under "Morning", "Afternoon" and "Evening", in the visitor's own time zone; every
                  time is in view. The buttons stand in columns of one width, the same in every group (plans/75, choices F and G). */}
              {timesInParts(times, zone).map((part) => (
                <div key={part.heading ?? "all"} className="mt-2" data-times-part={part.heading ?? ""}>
                  {/* A press on the heading folds its times away, another brings them back (the founder, 23 December 2026); all are open at first.
                      (Every button of the site is 44 pixels tall, to be easy to tap: this one reaches 14 pixels over the line above and the one below, so the headings stand where they stood.) */}
                  {part.heading && (
                    <h4 className="mb-1 text-xs font-semibold text-[#57534e]">
                      <button type="button" className={`${warm.focus} -my-[14px] flex w-fit items-center pe-2 text-start`} aria-expanded={!folded.includes(part.heading)} data-fold-part={part.heading} onClick={() => setFolded(foldedAfterPress(folded, part.heading!))}>
                        {/* The folded sign points toward the words: the other way on a page written from the right (plans/171, part 6, rule 3). Only the sign turns; the gap after it stays after it. */}
                        <span aria-hidden className="whitespace-pre"><span className="inline-block rtl:-scale-x-100">{folded.includes(part.heading) ? "▸" : "▾"}</span> </span>
                        {partHeadingWords(words, part.heading, part.starts.length, folded.includes(part.heading), language)}
                      </button>
                    </h4>
                  )}
                  {part.heading !== null && folded.includes(part.heading) ? null : (
                  <div className={`grid gap-2 ${twice ? "grid-cols-[repeat(auto-fill,minmax(8rem,1fr))]" : "grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))]"}`}>
                    {part.starts.map((iso) => {
                      const star = isMarked.has(iso) && markedLabel ? markedLabel : null;
                      return (
                        // A press chooses the time (it turns blue); the button under the times goes on with it. Narrow sides, so three fit in a row on a phone.
                        // ("data-go": where that button will lead for this time, for the check scripts to read.)
                        <button key={iso} type="button" data-go={`${hrefBase}&start=${encodeURIComponent(iso)}`} aria-pressed={iso === chosenTime} aria-label={timeSaid(words, chosenName, label(iso), star, language)} className={warm.time} onClick={() => pick(iso)}>
                          {label(iso)}
                          {isMarked.has(iso) && (
                            <span title={markedLabel} className="ms-1" aria-hidden>
                              ★
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  )}
                </div>
              ))}
              {/* The one button that goes on, there once a time is chosen (the founder, 14 December 2026). A link, so it also opens in a new tab. */}
              <p className="sr-only" role="status">
                {chosenTime ? chosenSaid(words, label(chosenTime), box ? null : goOn, language) : ""}
              </p>
              {box && leftOver && <div ref={boxPlace}><ViewZone value={zone}>{box.node}</ViewZone></div>}
              {box && chosenTime && (chosenTime === box.start ? <div ref={boxPlace}><ViewZone value={zone}>{box.node}</ViewZone></div> : <p className="mt-4 text-sm opacity-70">{words.oneMoment}</p>)}
              {!box && chosenTime && (
                <p className="mt-4">
                  <Link href={`${hrefBase}&start=${encodeURIComponent(chosenTime)}`} className={`${warm.button} ${warm.reserve}`} aria-label={goOnSaid(words, goOn, chosenName, label(chosenTime), null, language)} data-reserve>
                    {goOn}
                  </Link>
                </p>
              )}
            </>
          ) : (
            <p className="text-sm opacity-70">{say(words.noneInMonth, { month: named(`${shown.month}-15`, { month: "long" }) }, language)}</p>
          )}
        </div>
      </div>
    </div>
  );
}
