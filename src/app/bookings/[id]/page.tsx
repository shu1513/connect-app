import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import { cardFormSecret, gatherRequest } from "@/lib/booking/request-page";
import { endedWords, REQUEST_WORDS, requestPrice, requestTitle, stageWords } from "@/lib/booking/request-words";
import { cardStepOpen } from "@/lib/booking/rules";
import { REPORT_WORDS } from "@/lib/safety/report-words";
import { readNotice } from "@/lib/notice";
import { stripePublishableKey } from "@/lib/payments/stripe";
import { requireUser } from "@/lib/session";
import { MEMBER_BOOK_WORDS } from "@/lib/membership/member-words";
import { acceptAction, continueMemberAction, declineAction, takeBackAction } from "./actions";
import { CardStep } from "./card-step";
import { NowWaiting } from "./now-waiting";
import { BlockButton } from "@/components/block-button";
import { NotePage } from "@/components/note-page";
import { Rating } from "@/components/rating";
import { NOTE_MAX } from "@/lib/people/contacts";
import { SitePage } from "@/components/site-page";
import { CustomerAccounts } from "@/components/customer-accounts";
import { HostPhoto } from "@/components/host-photo";
import { WriteTo } from "@/components/write-to";
import { HostIdNeeded } from "@/components/host-id-needed";
import { hostIdStand, identityState } from "@/lib/safety/identity";
import { HOST_ID_WORDS } from "@/lib/safety/identity-words";
import { conversationsOn } from "@/lib/safety/switches";
import { requestsWithTimeTaken } from "@/lib/booking/bookings";
import { WAITING_WORDS } from "@/lib/booking/waiting-words";

export const metadata: Metadata = { title: "Request for a call" };

/** One request, for the customer who sent it or the host it was sent to. */
export default async function BookingPage(props: PageProps<"/bookings/[id]">) {
  const { id } = await props.params;
  // Emails link here: someone who has to log in first comes back to this request.
  const user = await requireUser(`/bookings/${id}`);
  // What this page shows is gathered in one place, for this page and for the phone app (request-page.ts).
  const found = await gatherRequest(user.id, id, new Date());
  if (!found) notFound();
  const { booking, role, byMember, hostPhotoId, hostPageOpen, otherName, hostHandle, showRating, customerRating, idConfirmed, note, customerPhotoId, customerAccounts, keptOver } = found;
  const notice = readNotice(`/bookings/${id}`, await props.searchParams);
  const price = requestPrice(booking, role);
  const ended = endedWords(booking, role);
  // "Write to …" for an agreed call, while messages are switched on (plans/49). Whether the two may write is decided when it is pressed.
  const canWrite = booking.stage === "accepted" && booking.callId !== null && (await conversationsOn());
  // A host who has not passed the identity check cannot accept yet (plans/82-id-check-before-the-first-call.md).
  const idStand = role === "host" && booking.stage === "waiting" ? hostIdStand(await identityState(user.id)) : "passed";
  const timeTaken = role === "host" && booking.stage === "waiting" && booking.source !== "now" && (await requestsWithTimeTaken([booking.id])).has(booking.id);

  // The card form, for a paid request that has not been sent yet.
  // Past the card step's time the request is over, also in the moments before the helper has ended it: no card form then.
  const cardTooLate = role === "customer" && booking.stage === "card" && !cardStepOpen(booking.createdAt, new Date());
  // Nor for a time the host kept and has since removed (or whose start has passed): saving a card would book nothing (plans/56).
  // Nor for a time that has meanwhile become too close to ask for: the reason is said at once (plans/101, rule 9).
  const cardTooSoon = cardTooLate || keptOver ? null : (found.cardClock?.tooSoon ?? null);
  const clientSecret = role === "customer" && booking.stage === "card" && !cardTooLate && !cardTooSoon && !keptOver ? await cardFormSecret(booking, user, new Date()) : null;

  // Where the request stands, in one sentence. The card step has none (the founder, 14 December 2026), so no line is drawn there.
  const standing = cardTooLate ? REQUEST_WORDS.cardTooLate : (cardTooSoon ?? stageWords({ ...booking, keptOver }, role));

  return (
    <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
      <p className="text-sm">
        <Link href={role === "host" ? "/host/requests" : "/"} className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← {role === "host" ? "Requests for calls" : "Your calls"}
        </Link>
      </p>
      <div className="mt-4 flex items-center gap-3">
        {role === "host" && <HostPhoto photoId={customerPhotoId} name={otherName ?? ""} small />}
        <h1 className="text-2xl font-semibold">
          {requestTitle(booking, role, otherName)}
        </h1>
      </div>
      {/* Words without a link for a request to call right now, as in its own box. */}
      {role === "host" && <CustomerAccounts accounts={customerAccounts} plain={booking.source === "now"} className="mt-1" />}
      {/* The host, as the way to her page: her picture and name under the title (plans/120, decision 28, the founder). */}
      {role === "customer" && hostHandle && otherName && hostPageOpen && (
        <Link href={`/h/${hostHandle}`} data-host-link className="mt-3 inline-flex min-h-11 items-center gap-3 font-medium underline underline-offset-2">
          <HostPhoto photoId={hostPhotoId} name={otherName} small />
          {otherName}
        </Link>
      )}

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {/* Past the card step's time, in the moments before the helper ends the request: said in place of "enter your card". */}
      {standing && (
        <p className="mt-4 font-medium" role={cardTooLate || cardTooSoon ? "alert" : undefined}>
          {standing}
        </p>
      )}
      {ended && <p className="mt-1 text-sm opacity-70">{ended}</p>}
      {role === "customer" && byMember && booking.stage === "paying" && (
        <form action={continueMemberAction} className="mt-4 text-sm">
          <input type="hidden" name="id" value={booking.id} />
          <p className="opacity-70">{MEMBER_BOOK_WORDS.paying}</p>
          <button type="submit" className="mt-3 rounded bg-blue-600 px-4 py-2 font-medium text-white">
            {MEMBER_BOOK_WORDS.finish}
          </button>
        </form>
      )}

      <dl className="mt-6 space-y-2 text-sm">
        <div>
          {/* A customer sees a date and a price without the words "When" and "Price" (the founder, 14 December 2026); a screen reader still hears them. */}
          <dt className={role === "customer" ? "sr-only" : "opacity-70"}>When</dt>
          <dd className="font-medium">
            <LocalTime iso={booking.startsAt.toISOString()} minutes={booking.payAfter ? undefined : booking.lengthMinutes} /> <span className={booking.payAfter ? undefined : "whitespace-nowrap"}>({booking.payAfter ? REQUEST_WORDS.noLength : `${booking.lengthMinutes} minutes`})</span>
          </dd>
        </div>
        <div>
          <dt className={role === "customer" ? "sr-only" : "opacity-70"}>{price.label}</dt>
          <dd className="font-medium">{price.words}</dd>
        </div>
        {showRating && (
          <div>
            <dt className="opacity-70">Their rating as a customer</dt>
            <dd className="font-medium">
              <Rating shown={customerRating} newText="New" />
            </dd>
          </div>
        )}
        {idConfirmed && (
          <div>
            <dt className="opacity-70">Their ID</dt>
            <dd className="font-medium text-green-700">Confirmed</dd>
          </div>
        )}
        {role === "host" && booking.note && (
          <div>
            <dt className="opacity-70">Their note</dt>
            <dd>{booking.note}</dd>
          </div>
        )}
        {booking.stage === "waiting" && booking.respondBy && (
          <div>
            <dt className="opacity-70">{REQUEST_WORDS.hearBy(role)}</dt>
            <dd className="font-medium">
              <LocalTime iso={booking.respondBy.toISOString()} />
            </dd>
          </div>
        )}
      </dl>

      {role === "customer" && booking.stage === "card" && clientSecret && (
        <section className="mt-6">
          <h2 className="mt-4 text-lg font-semibold">{REQUEST_WORDS.cardTitle}</h2>
          {/* A time the host kept for this customer is booked as soon as the card is saved: the button says so (plans/56). */}
          <CardStep bookingId={booking.id} clientSecret={clientSecret} publishableKey={stripePublishableKey()} button={booking.keptTimeId ? REQUEST_WORDS.keptCardButton : REQUEST_WORDS.cardButton} />
        </section>
      )}

      {(cardTooLate || cardTooSoon) && (
        <section className="mt-6 text-sm">
          <p>
            <Link href={hostHandle ? `/h/${hostHandle}` : "/"} className="underline underline-offset-2">
              Choose the time again
            </Link>
          </p>
        </section>
      )}

      {role === "customer" && booking.stage === "card" && !cardTooLate && !cardTooSoon && !keptOver && !clientSecret && (
        <section className="mt-6 text-sm">
          <p role="alert">{REQUEST_WORDS.cardNotLoaded}</p>
          <p className="mt-2">
            Reload this page in a moment, or{" "}
            <Link href={hostHandle ? `/h/${hostHandle}` : "/"} className="underline underline-offset-2">
              choose the time again
            </Link>
            . {REQUEST_WORDS.cardNotLoadedAfter}
          </p>
        </section>
      )}

      {role === "customer" && booking.stage === "waiting" && (
        <>
          {/* No paragraph under a request that waits (plans/120, decision 26, the founder): the page before said it. */}
          {booking.source === "now" && booking.respondBy ? (
            <NowWaiting bookingId={booking.id} respondBy={booking.respondBy.toISOString()} hostName={otherName ?? "the host"} />
          ) : null}
          <form action={takeBackAction} className="mt-4">
            <input type="hidden" name="id" value={booking.id} />
            <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5 text-sm">
              {REQUEST_WORDS.takeBack}
            </button>
          </form>
        </>
      )}

      {role === "host" && booking.stage === "waiting" && idStand !== "passed" && (
        <div className="mt-6">
          <HostIdNeeded stand={idStand} line={HOST_ID_WORDS.toAccept} next={`/bookings/${booking.id}`} />
        </div>
      )}
      {role === "host" && booking.stage === "waiting" && (
        <div className={`${idStand === "passed" ? "mt-6" : "mt-2"} flex gap-3 text-sm`}>
          {/* A call of hers has taken this time: no Accept (plans/135-a-clashing-request-stays.md). */}
          {timeTaken ? (
            <p className="flex flex-wrap items-center gap-x-3 opacity-80" data-time-taken>
              {WAITING_WORDS.taken}
              {/* The form for another time is on her list of requests. */}
              <Link href="/host/requests" className="underline underline-offset-2">
                {WAITING_WORDS.propose}
              </Link>
            </p>
          ) : (
            <form action={acceptAction}>
              <input type="hidden" name="id" value={booking.id} />
              <button type="submit" disabled={idStand !== "passed"} className="rounded bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-40">
                Accept
              </button>
            </form>
          )}
          <form action={declineAction}>
            <input type="hidden" name="id" value={booking.id} />
            <button type="submit" className="rounded border border-neutral-500 px-4 py-2">
              Decline
            </button>
          </form>
        </div>
      )}

      {note?.allowed && <NotePage key={user.id} hostId={user.id} customerId={booking.customerId} name={otherName ?? "this customer"} text={note.text} max={NOTE_MAX} />}

      {canWrite && booking.callId && (
        <div className="mt-6">
          <WriteTo callId={booking.callId} name={otherName ?? "this person"} back={`/bookings/${booking.id}`} />
        </div>
      )}

      {/* A customer whose request has not become a call reads neither here while the host's page is open (plans/120, decision 29): that page has both. */}
      {booking.stage !== "card" && (role === "host" || booking.callId !== null || !hostPageOpen) && (
        <div className="mt-8 text-sm opacity-70">
          <Link href={`/report?booking=${booking.id}`} className="underline underline-offset-2">
            {REPORT_WORDS.reportPerson(otherName ?? "this person")}
          </Link>
          <span className="mx-2">·</span>
          <BlockButton userId={role === "host" ? booking.customerId : booking.hostId} name={otherName ?? "this person"} back={`/bookings/${booking.id}`} />
        </div>
      )}

      {booking.callId && (
        <p className="mt-6 text-sm">
          <Link href={`/calls/${booking.callId}`} className="underline underline-offset-2">
            {REQUEST_WORDS.callPage}
          </Link>
          {role === "customer" && REQUEST_WORDS.callPageAlso(booking)}
        </p>
      )}
    </SitePage>
  );
}
