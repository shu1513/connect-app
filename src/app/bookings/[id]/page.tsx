import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import { cardFormSecret, gatherRequest } from "@/lib/booking/request-page";
import { REQUEST_WORDS, requestPrice, requestTitle, stageWords } from "@/lib/booking/request-words";
import { cardStepOpen } from "@/lib/booking/rules";
import { onwardFrom } from "@/lib/booking/request-onward";
import { readNotice, withNotice } from "@/lib/notice";
import { stripePublishableKey } from "@/lib/payments/stripe";
import { requireUser } from "@/lib/session";
import { CardStep } from "./card-step";
import { SitePage } from "@/components/site-page";
import { HostPhoto } from "@/components/host-photo";

export const metadata: Metadata = { title: "Finish your request" };

/**
 * The old address of one request (plans/141-requests-on-the-home-page.md). A request no longer has a page of its own:
 * a customer's requests are on the home page, a host's on her list of requests. This address stays, because the
 * request form, "Call now", a member's booking, Stripe's way back from a bank's own app, and emails already in
 * people's inboxes lead to it. It does one of two things:
 *
 *  1. For the customer of a request whose card is not saved yet, it is the card step, as it always was.
 *  2. Everyone else is sent on to where they belong (`onwardFrom`): to the call the request became, to the home
 *     page (the customer), to the list of requests (the host). A message that came along goes with them.
 */
export default async function BookingPage(props: PageProps<"/bookings/[id]">) {
  const { id } = await props.params;
  // Emails link here: someone who has to log in first comes back to this request.
  const user = await requireUser(`/bookings/${id}`);
  // What is known of the request is gathered in one place, for this page and for the phone app (request-page.ts).
  const found = await gatherRequest(user.id, id, new Date());
  if (!found) notFound();
  const { booking, role, hostPhotoId, hostPageOpen, otherName, hostHandle, keptOver } = found;
  const notice = readNotice(`/bookings/${id}`, await props.searchParams);
  if (!(role === "customer" && booking.stage === "card")) {
    const onward = onwardFrom({ ...booking, keptOver }, role, otherName ?? null, notice);
    redirect(onward.notice ? withNotice(onward.path, onward.notice) : onward.path);
  }
  const price = requestPrice(booking, role);

  // The card form, for a paid request that has not been sent yet.
  // Past the card step's time the request is over, also in the moments before the helper has ended it: no card form then.
  const cardTooLate = !cardStepOpen(booking.createdAt, new Date());
  // Nor for a time the host kept and has since removed (or whose start has passed): saving a card would book nothing (plans/56).
  // Nor for a time that has meanwhile become too close to ask for: the reason is said at once (plans/101, rule 9).
  const cardTooSoon = cardTooLate || keptOver ? null : (found.cardClock?.tooSoon ?? null);
  const clientSecret = !cardTooLate && !cardTooSoon && !keptOver ? await cardFormSecret(booking, user, new Date()) : null;

  // Where the request stands, in one sentence. The card step itself has none (the founder, 14 December 2026), so no line is drawn there.
  const standing = cardTooLate ? REQUEST_WORDS.cardTooLate : (cardTooSoon ?? stageWords({ ...booking, keptOver }, role));

  return (
    <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
      <p className="text-sm">
        <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← Home
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold">{requestTitle(booking, role, otherName)}</h1>
      {/* The host, as the way to her page: her picture and name under the title (plans/120, decision 28, the founder). */}
      {hostHandle && otherName && hostPageOpen && (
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

      <dl className="mt-6 space-y-2 text-sm">
        <div>
          {/* A date and a price without the words "When" and "Price" (the founder, 14 December 2026); a screen reader still hears them. */}
          <dt className="sr-only">When</dt>
          <dd className="font-medium">
            <LocalTime iso={booking.startsAt.toISOString()} minutes={booking.payAfter ? undefined : booking.lengthMinutes} /> <span className={booking.payAfter ? undefined : "whitespace-nowrap"}>({booking.payAfter ? REQUEST_WORDS.noLength : `${booking.lengthMinutes} minutes`})</span>
          </dd>
        </div>
        <div>
          <dt className="sr-only">{price.label}</dt>
          <dd className="font-medium">{price.words}</dd>
        </div>
      </dl>

      {clientSecret && (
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

      {!cardTooLate && !cardTooSoon && !keptOver && !clientSecret && (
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
    </SitePage>
  );
}
