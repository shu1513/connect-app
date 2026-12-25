import { eq } from "drizzle-orm";
import Link from "next/link";
import { CustomerAccounts } from "@/components/customer-accounts";
import { HostPhoto } from "@/components/host-photo";
import { LocalTime } from "@/components/local-time";
import { ProposeBox } from "@/components/propose-box";
import { ProposeTimes } from "@/components/propose-times";
import { Rating } from "@/components/rating";
import { ENGLISH } from "@/lib/home/languages";
import { SMALL_WORDS } from "@/lib/home/small-words";
import { db, schema } from "@/db";
import { offerOf } from "@/lib/booking/bookings";
import { keepWeekFor } from "@/lib/booking/kept-times";
import { INVITE } from "@/lib/booking/proposal-rules";
import { invitableFor, openHoursAhead } from "@/lib/booking/proposals";
import { INVITE_WORDS, PROPOSAL_WORDS } from "@/lib/booking/proposal-words";
import { aboutWaiting } from "@/lib/booking/waiting-list";
import { WAITING_WORDS } from "@/lib/booking/waiting-words";
import { callsBeforeWords, dayOf } from "@/lib/home/rules";
import { hostIdStand, identityState } from "@/lib/safety/identity";

/**
 * "Earlier requests" on a host's requests page (plans/155-away-pause-invitation-and-note.md, part 2): the people
 * whose request to her ended without a call, from her side, in the last 30 days, each once, with "Invite". Who is
 * on it is decided in one place (`invitableFor`), which the sending asks again.
 *
 * What is shown about each person is what a waiting request shows (`aboutWaiting`): nothing but the name across a
 * block or for a closed account, though such a person is not on the list in the first place.
 *
 * "Invite" opens the form of "Propose another time" for that one person (`invite` in the page's address), in a box
 * over the page (plans/156-propose-in-its-own-box.md): her open hours are in by themselves and she can add other
 * times, for the length he asked for. One form at a time, so a long list does not carry a calendar for every row. Where the sending would refuse her (she cannot be booked today, has
 * not passed the identity check, or no longer offers that length) there is no "Invite".
 */
export async function EarlierRequests({ hostId, inviteId }: { hostId: string; inviteId: string | null }) {
  const now = new Date();
  const people = (await invitableFor(db, hostId, now)).slice(0, INVITE.listed);
  if (people.length === 0) return null;
  const about = await aboutWaiting(hostId, people, now);
  const [calendar] = await db.select({ timeZone: schema.hostCalendars.timeZone }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId));
  // "Invite" only where the sending would go through: she can be booked today (not paused, hidden or without hours,
  // and able to be paid), has passed the identity check, and still offers the length he asked for.
  const offer = await offerOf(hostId);
  const hostCan = calendar !== undefined && offer !== null && offer.canTakePaid && hostIdStand(await identityState(hostId)) === "passed";
  const canInvite = (booking: { lengthMinutes: number }) => hostCan && offer.lengths.includes(booking.lengthMinutes);
  const opened = people.find(({ booking }) => booking.id === inviteId && canInvite(booking));
  const [week, ahead] = opened ? await Promise.all([keepWeekFor(hostId, now), openHoursAhead(hostId, now)]) : [null, null];

  return (
    <section className="mt-10" data-earlier-requests>
      <h2 className="text-lg font-semibold">{INVITE_WORDS.listTitle}</h2>
      <ul className="mt-2 divide-y divide-[#e7e5e4] text-sm">
        {people.map(({ booking, customerName }) => {
          const them = about.get(booking.id)!;
          return (
            <li key={booking.id} id={`earlier-${booking.id}`} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3" data-earlier={booking.id}>
              <div className="flex min-w-0 flex-1 basis-80 items-center gap-3">
                <HostPhoto photoId={them.photoId} name={customerName} small />
                <div className="min-w-0 flex-1">
                  <p>
                    <strong>{customerName}</strong>, {booking.lengthMinutes} minutes
                    {them.known && (
                      <>
                        {" "}
                        {/* plans/171, part 2: this screen is moved by a later piece. */}
                        · <Rating shown={them.rating} newText={WAITING_WORDS.newCustomer} words={SMALL_WORDS} language={ENGLISH} />
                      </>
                    )}
                  </p>
                  <CustomerAccounts accounts={them.accounts} />
                  {them.callsBefore > 0 && (
                    <p className="opacity-70">
                      {callsBeforeWords(them.callsBefore)}
                      {them.lastCallAt && (
                        <>
                          {" "}
                          <LocalTime iso={them.lastCallAt.toISOString()} dateOnly />
                        </>
                      )}
                    </p>
                  )}
                  {them.words && <p className="opacity-80">&ldquo;{them.words}&rdquo;</p>}
                  <p className="opacity-70">
                    {INVITE_WORDS.askedFor}
                    <LocalTime iso={booking.startsAt.toISOString()} />
                  </p>
                </div>
              </div>
              {canInvite(booking) && opened?.booking.id !== booking.id && (
                <Link href={`/host/requests?invite=${booking.id}#earlier-${booking.id}`} className="warm-secondary inline-flex items-center" data-invite={booking.id}>
                  {INVITE_WORDS.button}
                </Link>
              )}
              {calendar && week && ahead && opened?.booking.id === booking.id && (
                // The same box as "Propose another time" (plans/156): it stands open when the page comes, since "Invite"
                // led here; closed, its own "Invite" opens it again, with what she marked still in it.
                <ProposeBox
                  key={calendar.timeZone}
                  id={booking.id}
                  invite
                  openAtStart
                  label={INVITE_WORDS.button}
                  className="warm-secondary inline-flex items-center"
                  title={INVITE_WORDS.boxTitle(customerName)}
                  close={PROPOSAL_WORDS.boxClose}
                  detail={
                    <>
                      {INVITE_WORDS.askedFor}
                      <LocalTime iso={booking.startsAt.toISOString()} />
                    </>
                  }
                >
                  <ProposeTimes
                    key={calendar.timeZone}
                    bookingId={booking.id}
                    invite
                    words={{ hint: INVITE_WORDS.hint }}
                    from="requests"
                    timeZone={calendar.timeZone}
                    today={dayOf(now, calendar.timeZone)}
                    minutes={booking.lengthMinutes}
                    personName={customerName}
                    askedFor={booking.startsAt.toISOString()}
                    week={week}
                    open={ahead.open}
                    latest={ahead.latest}
                  />
                </ProposeBox>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
