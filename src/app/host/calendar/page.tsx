import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { TimeZoneSelect } from "@/components/time-zone-select";
import { CallLengthsField } from "@/components/call-lengths-field";
import { HoursGrid } from "@/components/hours-grid";
import { KeepTime } from "@/components/keep-time";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { calendarOf, dayInZone, hasHours, hoursAndTimeOff, inZone, mayKeepMemberHours } from "@/lib/booking/calendar";
import { ownDaysOf } from "@/lib/booking/own-days";
import { todayIn } from "@/lib/booking/slots";
import { addDays } from "@/lib/home/calendar";
import { AFTER_CALL_MINUTES, BREAK_CHOICES_MINUTES, DEFAULT_LENGTHS, firstLength, HORIZON_CHOICES_WEEKS, lengthWords, NOTICE_CHOICES_MINUTES, readLengths, SHORTEST_NOTICE_MINUTES } from "@/lib/booking/rules";
import { offLineSaid, ownLineParts } from "@/lib/home/hours-words";
import type { Language } from "@/lib/home/languages";
import { lengthSaid, noticeSaid } from "@/lib/home/length-words";
import { weeksSaid } from "@/lib/home/time-words";
import { viewerLanguage } from "@/lib/language";
import { ownBookingsTakingTime } from "@/lib/booking/bookings";
import { keepWeekFor, keptTimesOfHost, peopleToKeepFor } from "@/lib/booking/kept-times";
import { KEPT_WORDS } from "@/lib/booking/kept-words";
import { readNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { timeZones } from "@/lib/time-zones";
import { addOff, removeKeptAction, removeOff, saveChoices } from "./actions";
import { SitePage } from "@/components/site-page";
import { waitNumbersOf } from "@/lib/waits/numbers";
import { words } from "@/words/areas";
import { hoursGridSaid } from "@/lib/hours-grid-said";

/** The name of the browser's tab, in the reader's language. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "hours").title };
}

/**
 * "Available hours". The page's own sentences are said in the reader's language (plans/171, part 3, piece 3l): its
 * frame, her own bookings, her time off and "My choices" from the area "hours", a length and a number of weeks by
 * the writers of the areas "lengths" and "time", her time zone's list from "zones". A notice arrives already said
 * (./actions.ts). The calendar she paints on and "A time for one person" say their own words.
 */
export default async function HostCalendarPage(props: PageProps<"/host/calendar">) {
  const user = await requireUser("/host/calendar");
  const params = await props.searchParams;
  const notice = readNotice("/host/calendar", params);
  const language = await viewerLanguage();
  const said = words(language, "hours");
  const lengthsSaid = words(language, "lengths");
  const calendar = await calendarOf(user.id, user.timeZone);
  const { hours, off } = await hoursAndTimeOff(user.id, new Date());
  // The dates that have their own hours, and today's date: both in her calendar's time zone, as everything on this page is.
  const ownDays = await ownDaysOf(db, user.id);
  const today = todayIn(calendar.timeZone, new Date());
  // "Nobody can book you" only when that is so: without weekly hours she may still have a date with its own hours (plans/94).
  const anyHours = await hasHours(user.id, new Date());
  // Calls and requests she has as a customer close her own page too: shown, so a missing time explains itself (plans/42).
  const ownBookings = await ownBookingsTakingTime(user.id, new Date());
  // The "Members only" tick is offered to a host who may offer a membership, or who already has such hours (one rule, also the save's).
  const forMembers = await mayKeepMemberHours(user.id);
  // A time kept for one person (plans/56): who she can keep one for, and the ones she is keeping.
  const keepFor = await peopleToKeepFor(user.id, new Date());
  const keptTimes = await keptTimesOfHost(user.id, new Date());
  // What the calendar in that section is drawn from (plans/97): what she is taken for, and how soon and how far ahead a kept time may start.
  const keepWeek = await keepWeekFor(user.id, new Date());
  // Her one to three call lengths (plans/146-three-typed-call-lengths.md), and her price, which stands beside each as the price of such a call.
  const saved = readLengths(calendar.lengths);
  const lengths = saved.length > 0 ? saved : DEFAULT_LENGTHS;
  const [ownProfile] = await db.select({ pricePer15Cents: schema.hostProfiles.pricePer15Cents }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, user.id));
  const ownPrice = ownProfile && ownProfile.pricePer15Cents > 0 ? ownProfile.pricePer15Cents : null;
  // How many people asked to be told when a time opens, for each hour of her week (plans/149, part 2): numbers only.
  const waiting = await waitNumbersOf(user.id, calendar.timeZone, new Date());
  // A moment in her calendar's time zone, in the language of the sentence it is put into.
  const written = (moment: Date, into: Language) => inZone(calendar.timeZone, moment, into);
  const field = "mt-1 rounded border border-neutral-400 bg-transparent px-3 py-2";
  const button = "rounded border border-neutral-500 px-3 py-1.5 text-sm";

  return (
    <SitePage className="mx-auto w-full max-w-4xl px-4 py-10">
      <p className="text-sm">
        <Link href="/host" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {said.back}
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold">{said.title}</h1>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {/* Her hours, set on a calendar she paints on (plans/94): the old "Add hours" form and the list of weekly hours are both this. */}
      {!anyHours && <p className="mt-4 text-sm">{said.noHours}</p>}
      <HoursGrid
        // What the calendar says, in the reader's language (plans/171, part 3, piece 3m).
        said={await hoursGridSaid(calendar.timeZone)}
        owner={user.id}
        timeZone={calendar.timeZone}
        today={today}
        weekly={hours.map((h) => ({ id: h.id, weekday: h.weekday, startMinute: h.startMinute, endMinute: h.endMinute, membersOnly: h.membersOnly }))}
        // The days of this week that have passed are drawn too, so a date's own hours are sent from a week back.
        dates={ownDays.filter((date) => date.day >= addDays(today, -7))}
        off={off.map((t) => ({ startsAt: t.startsAt.toISOString(), endsAt: t.endsAt.toISOString() }))}
        forMembers={forMembers}
        // From "Add hours just for members" on her Hosting page: what she paints on the calendar now is for members only.
        startMembers={params.members === "1"}
        waiting={waiting}
        // What she is taken for, drawn grey (plans/162): the list the "Keep a time" calendar below is drawn from.
        taken={keepWeek.taken}
        // From "… waiting for an opening" on her home page: the calendar opens at the most wanted hour she can still open.
        land={params.waiting === "1"}
        booking={{ noticeMinutes: Math.max(calendar.noticeMinutes, SHORTEST_NOTICE_MINUTES), horizonWeeks: calendar.horizonWeeks }}
      />

      {ownBookings.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold">{said.ownTitle}</h2>
          <ul className="mt-3 space-y-1 text-sm">
            {ownBookings.map((own) => (
              <li key={own.bookingId}>
                {/* One whole sentence; the stretch it marks (when the booking runs) is the link to it. */}
                {ownLineParts(said, own, language, written).map((part, place) =>
                  typeof part === "string" ? (
                    <Fragment key={place}>{part}</Fragment>
                  ) : (
                    <Link key={place} href={`/bookings/${own.bookingId}`} className="underline underline-offset-2">
                      {part.link}
                    </Link>
                  ),
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-lg font-semibold">{said.offTitle}</h2>
        {off.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm">
            {off.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3">
                <span>{offLineSaid(said, t, language, written)}</span>
                <form action={removeOff}>
                  <input type="hidden" name="id" value={t.id} />
                  <button type="submit" className="underline underline-offset-2">
                    {said.remove}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form action={addOff} className="mt-4 flex flex-wrap items-end gap-2 text-sm">
          <label>
            {said.from}
            <input name="from" type="datetime-local" required className={`${field} block`} />
          </label>
          <label>
            {said.to}
            <input name="to" type="datetime-local" required className={`${field} block`} />
          </label>
          <button type="submit" className={button}>
            {said.addOff}
          </button>
        </form>
      </section>

      <section className="mt-10" data-kept-times>
        <h2 className="text-lg font-semibold">{KEPT_WORDS.title}</h2>
        <p className="mt-1 text-sm opacity-70">{KEPT_WORDS.words}</p>
        {keepFor.length === 0 ? (
          <p className="mt-3 text-sm">{KEPT_WORDS.noPeople}</p>
        ) : (
          // The person's card, and a calendar for the time (plans/97). What it sends is held to every rule of plans/56 by the step it always was.
          <KeepTime
            owner={user.id}
            // The date of the last call stands beside the name, so two people with one name can be told apart (plans/75-easier-to-use.md, choice U). Who is chosen is the value, never the words.
            people={keepFor.map((person) => ({ id: person.userId, words: KEPT_WORDS.personLine(person.name, dayInZone(calendar.timeZone, person.lastCallAt)) }))}
            timeZone={calendar.timeZone}
            today={today}
            startLabel={KEPT_WORDS.start(calendar.timeZone)}
            lengths={lengths.map((minutes) => ({ minutes, words: lengthWords(minutes) }))}
            firstLength={firstLength(lengths)}
            week={keepWeek}
          />
        )}
        {keptTimes.length > 0 && (
          <>
            <h3 className="mt-5 text-sm font-semibold">{KEPT_WORDS.listTitle}</h3>
            <ul className="mt-2 space-y-1 text-sm">
              {keptTimes.map((kept) => (
                <li key={kept.id} className="flex flex-wrap items-center gap-3">
                  <span>{KEPT_WORDS.line(inZone(calendar.timeZone, kept.startsAt), kept.lengthMinutes, kept.name)}</span>
                  <form action={removeKeptAction}>
                    <input type="hidden" name="id" value={kept.id} />
                    <button type="submit" className="underline underline-offset-2">
                      {KEPT_WORDS.remove}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">{said.choicesTitle}</h2>
        <form action={saveChoices} className="mt-3 max-w-md space-y-4 text-sm">
          <label className="block">
            {said.zoneLabel}
            <TimeZoneSelect zones={timeZones()} saved={calendar.timeZone} words={words(language, "zones")} />
          </label>
          {/* (The key: when her saved lengths change the rows are drawn afresh, shortest first; after a refused save, or a save of something else on this page, what she typed stays.) */}
          <CallLengthsField
            key={lengths.join(",")}
            saved={lengths}
            pricePer15Cents={ownPrice}
            className={field}
            words={{ lengthsLabel: said.lengthsLabel, lengthsMinutes: said.lengthsMinutes, lengthsPrice: said.lengthsPrice, addLength: said.addLength, removeLength: said.removeLength }}
            lengths={lengthsSaid}
          />
          <label className="block">
            {said.noticeLabel}
            <select name="noticeMinutes" defaultValue={calendar.noticeMinutes} className={`${field} block`}>
              {NOTICE_CHOICES_MINUTES.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {noticeSaid(lengthsSaid, minutes, language)}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            {said.horizonLabel}
            <select name="horizonWeeks" defaultValue={calendar.horizonWeeks} className={`${field} block`}>
              {HORIZON_CHOICES_WEEKS.map((weeks) => (
                <option key={weeks} value={weeks}>
                  {weeksSaid(words(language, "time"), weeks, language)}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            {said.breakLabel}
            <select name="breakMinutes" defaultValue={Math.max(calendar.breakMinutes, AFTER_CALL_MINUTES)} className={`${field} block`}>
              {BREAK_CHOICES_MINUTES.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {lengthSaid(lengthsSaid, minutes, language)}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className={button}>
            {said.save}
          </button>
        </form>
      </section>
    </SitePage>
  );
}
