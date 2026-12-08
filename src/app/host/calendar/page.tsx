import type { Metadata } from "next";
import Link from "next/link";
import { TimeZoneSelect } from "@/components/time-zone-select";
import { HoursGrid } from "@/components/hours-grid";
import { db } from "@/db";
import { calendarOf, dayInZone, hasHours, hoursAndTimeOff, inZone, mayKeepMemberHours } from "@/lib/booking/calendar";
import { lengthsHintFor } from "@/lib/booking/calendar-words";
import { ownDaysOf } from "@/lib/booking/own-days";
import { todayIn } from "@/lib/booking/slots";
import { addDays } from "@/lib/home/calendar";
import { AFTER_CALL_MINUTES, BREAK_CHOICES_MINUTES, DEFAULT_LENGTHS, firstLength, HORIZON_CHOICES_WEEKS, LENGTH_CHOICES_MINUTES, lengthWords, NOTICE_CHOICES_HOURS, readLengths } from "@/lib/booking/rules";
import { ownBookingsTakingTime } from "@/lib/booking/bookings";
import { keptIntroWords, keptTimesOfHost, peopleToKeepFor } from "@/lib/booking/kept-times";
import { KEPT_WORDS } from "@/lib/booking/kept-words";
import { readNotice } from "@/lib/notice";
import { profileCountry } from "@/lib/payments/hosts";
import { paymentTermsFor } from "@/lib/payments/pay-way";
import { requireUser } from "@/lib/session";
import { timeZones } from "@/lib/time-zones";
import { addOff, keepTimeAction, removeKeptAction, removeOff, saveChoices } from "./actions";
import { SitePage } from "@/components/site-page";

export const metadata: Metadata = { title: "Available hours" };

export default async function HostCalendarPage(props: PageProps<"/host/calendar">) {
  const user = await requireUser("/host/calendar");
  const notice = readNotice("/host/calendar", await props.searchParams);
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
  // A host sets a shortest and a longest call. A list saved before that (ticked lengths) shows as its two ends.
  const saved = readLengths(calendar.lengths);
  const lengths = saved.length > 0 ? saved : DEFAULT_LENGTHS;
  const shortest = lengths[0];
  const longest = lengths[lengths.length - 1];
  const field = "mt-1 rounded border border-neutral-400 bg-transparent px-3 py-2";
  const button = "rounded border border-neutral-500 px-3 py-1.5 text-sm";

  return (
    <SitePage className="mx-auto w-full max-w-4xl px-4 py-10">
      <p className="text-sm">
        <Link href="/host" className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← Hosting
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold">Available hours</h1>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {/* Her hours, set on a calendar she paints on (plans/94): the old "Add hours" form and the list of weekly hours are both this. */}
      {!anyHours && <p className="mt-4 text-sm">You have no hours yet, so nobody can book you.</p>}
      <HoursGrid
        owner={user.id}
        timeZone={calendar.timeZone}
        today={today}
        weekly={hours.map((h) => ({ id: h.id, weekday: h.weekday, startMinute: h.startMinute, endMinute: h.endMinute, membersOnly: h.membersOnly }))}
        // The days of this week that have passed are drawn too, so a date's own hours are sent from a week back.
        dates={ownDays.filter((date) => date.day >= addDays(today, -7))}
        off={off.map((t) => ({ startsAt: t.startsAt.toISOString(), endsAt: t.endsAt.toISOString() }))}
        forMembers={forMembers}
      />

      {ownBookings.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold">Taken by your own bookings</h2>
          <p className="mt-1 text-sm opacity-70">
            Calls you booked with other hosts, and requests of yours that wait for an answer. Nobody can book you at these times, or
            in your break after them.
          </p>
          <ul className="mt-3 space-y-1 text-sm">
            {ownBookings.map((own) => (
              <li key={own.bookingId}>
                <Link href={`/bookings/${own.bookingId}`} className="underline underline-offset-2">
                  {inZone(calendar.timeZone, own.startsAt)} to {inZone(calendar.timeZone, own.endsAt)}
                </Link>
                : {own.waiting ? `your request to ${own.hostName}, waiting for an answer` : `your call with ${own.hostName}`}. You can be
                booked again from {inZone(calendar.timeZone, own.freeAgainAt)}.
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-lg font-semibold">Time off</h2>
        <p className="mt-1 text-sm opacity-70">A holiday or an afternoon when you cannot take calls, whatever your hours say.</p>
        {off.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm">
            {off.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3">
                <span>
                  {inZone(calendar.timeZone, t.startsAt)} to {inZone(calendar.timeZone, t.endsAt)}
                </span>
                <form action={removeOff}>
                  <input type="hidden" name="id" value={t.id} />
                  <button type="submit" className="underline underline-offset-2">
                    Remove
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form action={addOff} className="mt-4 flex flex-wrap items-end gap-2 text-sm">
          <label>
            From
            <input name="from" type="datetime-local" required className={`${field} block`} />
          </label>
          <label>
            To
            <input name="to" type="datetime-local" required className={`${field} block`} />
          </label>
          <button type="submit" className={button}>
            Add time off
          </button>
        </form>
      </section>

      <section className="mt-10" data-kept-times>
        <h2 className="text-lg font-semibold">{KEPT_WORDS.title}</h2>
        <p className="mt-1 text-sm opacity-70">{await keptIntroWords(user.id)}</p>
        {keepFor.length === 0 ? (
          <p className="mt-3 text-sm">{KEPT_WORDS.noPeople}</p>
        ) : (
          <form action={keepTimeAction} className="mt-4 flex flex-wrap items-end gap-2 text-sm">
            {/* Never wider than the screen: a long name with its date would push the list past the edge of a phone. */}
            <label className="max-w-full">
              {KEPT_WORDS.person}
              <select name="person" required className={`${field} block max-w-full`}>
                {keepFor.map((person) => (
                  // The date of the last call stands beside the name, so two people with one name can be told apart (plans/75-easier-to-use.md, choice U). Who is chosen is the value, never the words.
                  <option key={person.userId} value={person.userId}>
                    {KEPT_WORDS.personLine(person.name, dayInZone(calendar.timeZone, person.lastCallAt))}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {KEPT_WORDS.start(calendar.timeZone)}
              <input name="start" type="datetime-local" required className={`${field} block`} />
            </label>
            <label>
              {KEPT_WORDS.length}
              <select name="length" defaultValue={firstLength(lengths) ?? undefined} className={`${field} block`}>
                {lengths.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {lengthWords(minutes)}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className={button}>
              {KEPT_WORDS.keep}
            </button>
          </form>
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
        <h2 className="text-lg font-semibold">Your choices</h2>
        <form action={saveChoices} className="mt-3 max-w-md space-y-4 text-sm">
          <label className="block">
            Calendar time zone
            <TimeZoneSelect zones={timeZones()} saved={calendar.timeZone} />
            <span className="mt-1 block opacity-70">Changing this moves your future open times. Calls already booked do not move.</span>
          </label>
          <fieldset>
            <legend>Call lengths you offer</legend>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-2">
              <label className="block">
                Shortest call
                <select name="shortest" defaultValue={shortest} className={`${field} block`}>
                  {LENGTH_CHOICES_MINUTES.map((minutes) => (
                    <option key={minutes} value={minutes}>
                      {lengthWords(minutes)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                Longest call
                <select name="longest" defaultValue={longest} className={`${field} block`}>
                  {LENGTH_CHOICES_MINUTES.map((minutes) => (
                    <option key={minutes} value={minutes}>
                      {lengthWords(minutes)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="mt-1 opacity-70">
              {lengthsHintFor(paymentTermsFor((await profileCountry(user.id)) ?? "US").feeFixedCents)}
            </p>
          </fieldset>
          <label className="block">
            Shortest notice
            <select name="noticeHours" defaultValue={calendar.noticeHours} className={`${field} block`}>
              {NOTICE_CHOICES_HOURS.map((hours) => (
                <option key={hours} value={hours}>
                  {hours / 24} {hours === 24 ? "day" : "days"}
                </option>
              ))}
            </select>
            <span className="mt-1 block opacity-70">
              Paid calls sometimes need a little longer than this, so there is time for you to answer and for the price to be
              held on the customer&apos;s card.
            </span>
          </label>
          <label className="block">
            How far ahead you can be booked
            <select name="horizonWeeks" defaultValue={calendar.horizonWeeks} className={`${field} block`}>
              {HORIZON_CHOICES_WEEKS.map((weeks) => (
                <option key={weeks} value={weeks}>
                  {weeks} weeks
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            Break after each call
            <select name="breakMinutes" defaultValue={Math.max(calendar.breakMinutes, AFTER_CALL_MINUTES)} className={`${field} block`}>
              {BREAK_CHOICES_MINUTES.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes} minutes
                </option>
              ))}
            </select>
            <span className="mt-1 block opacity-70">
              With a short break, your next customer may already be waiting in their room while you finish. Their waiting is
              never counted.
            </span>
          </label>
          <button type="submit" className={button}>
            Save
          </button>
        </form>
      </section>
    </SitePage>
  );
}
