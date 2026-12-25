import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import { cardFormSecret, gatherRequest } from "@/lib/booking/request-page";
import { bookSaid } from "@/lib/booking/book-said";
import { requestSaid } from "@/lib/booking/request-said";
import { requestPrice, requestTitle, stageWords } from "@/lib/booking/request-words";
import { cardStepOpen } from "@/lib/booking/rules";
import { onwardFrom, openedFromHome } from "@/lib/booking/request-onward";
import { weeksOfOwnAsks } from "@/lib/booking/own-ask-weeks";
import { detailsWithheld } from "@/lib/booking/details-withheld";
import { FOLLOW } from "@/lib/follows/rules";
import { cancelQuestion } from "@/lib/home/request-words";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { readNotice, withNotice } from "@/lib/notice";
import { stripePublishableKey } from "@/lib/payments/stripe";
import { requireUser } from "@/lib/session";
import { slotStripSaid } from "@/lib/home/home-calendar-words";
import { words } from "@/words/areas";
import { takeBackAction } from "./actions";
import { CardStep } from "./card-step";
import { CancelRequestLink } from "@/components/cancel-request-link";
import { Marked } from "@/components/marked";
import { RefreshEvery } from "@/components/refresh-every";
import { SitePage } from "@/components/site-page";
import { HostPhoto } from "@/components/host-photo";
import { SlotStrip } from "@/components/slot-strip";

// True of both things the page can be: a request at its card step, and one opened from the home page (plans/143). It read "Finish your request".
export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "request").pageTitle };
}

/**
 * The old address of one request (plans/141-requests-on-the-home-page.md). A request no longer has a page of its own:
 * a customer's requests are on the home page, a host's on her list of requests. This address stays, because the
 * request form, "Call now", a member's booking, Stripe's way back from a bank's own app, and emails already in
 * people's inboxes lead to it. It does one of three things:
 *
 *  1. For the customer of a request whose card is not saved yet, it is the card step, as it always was.
 *  2. For the customer of a request that waits for the host's answer, opened by "Open" on the home page
 *     (plans/143-home-rows-say-what-they-are.md, rule C1; the link says so with `?open=1`): the request itself, who,
 *     when, how long, the price, the small picture of that week, "Pending", and under them "Cancel request". Only that link shows it: right after a
 *     request is sent, and after the card step, this address still leads on as in 3.
 *  3. Everyone else is sent on to where they belong (`onwardFrom`): to the call the request became, to the home
 *     page (the customer), to the list of requests (the host). A message that came along goes with them.
 */
export default async function BookingPage(props: PageProps<"/bookings/[id]">) {
  const { id } = await props.params;
  // Emails link here: someone who has to log in first comes back to this request.
  const user = await requireUser(`/bookings/${id}`);
  // The reader's language (plans/171, piece 2i). Everything this page draws is drawn for the request's customer, and
  // is said in it: the request's own words (`said`), and the few it shares with the request box before it (`book`).
  const language = await viewerLanguage();
  const said = requestSaid(language);
  const { request } = said;
  const book = words(language, "booking");
  // What is known of the request is gathered in one place, for this page and for the phone app (request-page.ts).
  const found = await gatherRequest(user.id, id, new Date(), { book: bookSaid(language), thisHost: request.thisHost });
  if (!found) notFound();
  const { booking, role, hostPhotoId, hostPageOpen, otherName, hostHandle, keptOver, keptProposed } = found;
  const query = await props.searchParams;
  const notice = readNotice(`/bookings/${id}`, query);
  // Opened by "Open" in "My requests" on the home page: the request itself is shown (plans/143, rule C1).
  // Not a request whose details are held back (the host is paused or closed, or a block between the two): its row on
  // the home page has no "Open", and this address leads on as if `?open=1` were not there.
  const opened = openedFromHome(booking, role, query.open) && !(await detailsWithheld(user, booking));
  if (!(role === "customer" && booking.stage === "card") && !opened) {
    // What a customer is told on the home page is written in their language before it travels. (A host is told on
    // her list of requests, which `onwardFrom` says in English until part 3 of the plan.)
    const onward = onwardFrom({ ...booking, keptOver }, role, notice, said);
    redirect(onward.notice ? withNotice(onward.path, onward.notice) : onward.path);
  }
  // A call now that was begun with a saved card and left while the bank was asked (plans/151, part 5): it has no
  // card form of its own. The box on her page is where it is asked again, and asking again replaces this one.
  if (role === "customer" && booking.stage === "card" && booking.source === "now" && booking.stripePaymentMethodId && hostHandle) {
    redirect(`/h/${hostHandle}?call=now#call-now`);
  }
  const price = requestPrice(booking, role, said);

  // The card form, for a paid request that has not been sent yet.
  // Past the card step's time the request is over, also in the moments before the helper has ended it: no card form then.
  const cardTooLate = !opened && !cardStepOpen(booking.createdAt, new Date());
  // Nor for a time the host kept and has since removed (or whose start has passed): saving a card would book nothing (plans/56).
  // Nor for a time that has meanwhile become too close to ask for: the reason is said at once (plans/101, rule 9).
  const cardTooSoon = cardTooLate || keptOver ? null : (found.cardClock?.tooSoon ?? null);
  const clientSecret = !opened && !cardTooLate && !cardTooSoon && !keptOver ? await cardFormSecret(booking, user, new Date()) : null;

  // Where the request stands, in one sentence. The card step itself has none (the founder, 14 December 2026), so no line is drawn there.
  // (An opened request says "Pending" under its time and price, below.)
  const standing = opened ? "" : cardTooLate ? request.cardTooLate : (cardTooSoon ?? stageWords({ ...booking, keptOver, keptProposed }, role, said));
  // The small week of an opened request (plans/143; the founder, 17 December 2026): what the person already has that
  // week, read as the home page reads it for "My requests". Null when there are more calls than are read: then none is drawn.
  const ownWeek = opened ? await weeksOfOwnAsks(user.id, [booking.startsAt.toISOString()]) : null;
  // "Cancel request" with the home page's own question, which names the host and says that cancelling is free.
  const cancel = cancelQuestion(request, otherName, language);

  return (
    <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
      <p className="text-sm">
        <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {request.backHome}
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold">{requestTitle(booking, role, otherName, said)}</h1>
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
          <dt className="sr-only">{book.when}</dt>
          <dd className="font-medium">
            <LocalTime iso={booking.startsAt.toISOString()} minutes={booking.payAfter ? undefined : booking.lengthMinutes} /> <span className={booking.payAfter ? undefined : "whitespace-nowrap"}>{booking.payAfter ? request.noLengthInBrackets : say(book.minutesInBrackets, { minutes: booking.lengthMinutes }, language)}</span>
          </dd>
        </div>
        <div>
          <dt className="sr-only">{price.label}</dt>
          <dd className="font-medium">{price.words}</dd>
        </div>
      </dl>

      {/* A request that waits, opened from the home page (plans/143, rule C1). "Cancel request" is small grey words with the home page's own question, which names the host and says that cancelling is free; after it she is on the home page. */}
      {opened && (
        <section className="mt-2 text-sm" data-opened-request>
          {/* A page left open asks the server again, as the home page does (plans/143): once the host has answered, the fresh page leads on to the call or the home page, and "Pending" and "Cancel request" do not stay. */}
          <RefreshEvery seconds={FOLLOW.refreshSeconds} />
          {/* The same small week the home page has beside a waiting request, under the time and the price (plans/143; the founder, 17 December 2026). The home page hides it on a phone, where the row would only get taller; this page has the room, so it is shown at every width. */}
          {ownWeek && (
            <div className="my-4 w-56" data-opened-week>
              <SlotStrip start={booking.startsAt.toISOString()} ends={[booking.endsAt.toISOString()]} taken={ownWeek(booking.startsAt.toISOString())} said={slotStripSaid(language, words(language, "home-calendar"))} />
            </div>
          )}
          {/* "Pending" is the home page's word for a request that waits: the row that led here says it too. */}
          <p className="font-medium">{words(language, "home").pending}</p>
          <form action={takeBackAction} className="mt-4">
            <input type="hidden" name="id" value={booking.id} />
            <input type="hidden" name="from" value="home" />
            <CancelRequestLink label={cancel.label} sure={cancel} />
          </form>
        </section>
      )}

      {clientSecret && (
        <section className="mt-6">
          <h2 className="mt-4 text-lg font-semibold">{request.cardTitle}</h2>
          {/* A time the host kept for this customer is booked as soon as the card is saved: the button says so (plans/56). */}
          <CardStep bookingId={booking.id} clientSecret={clientSecret} publishableKey={stripePublishableKey()} button={booking.keptTimeId ? request.keptCardButton : request.cardButton} said={{ notSaved: words(language, "booking").cardNotSaved, notConfirmed: request.cardNotConfirmedWeb, saving: request.cardSaving }} />
        </section>
      )}

      {(cardTooLate || cardTooSoon) && (
        <section className="mt-6 text-sm">
          <p>
            <Link href={hostHandle ? `/h/${hostHandle}` : "/"} className="underline underline-offset-2">
              {request.chooseAgain}
            </Link>
          </p>
        </section>
      )}

      {!opened && !cardTooLate && !cardTooSoon && !keptOver && !clientSecret && (
        <section className="mt-6 text-sm">
          <p role="alert">{request.cardNotLoaded}</p>
          <p className="mt-2">
            <Marked
              sentence={request.cardReload}
              marks={{
                again: (text) => (
                  <Link href={hostHandle ? `/h/${hostHandle}` : "/"} className="underline underline-offset-2">
                    {text}
                  </Link>
                ),
              }}
            />
          </p>
        </section>
      )}
    </SitePage>
  );
}
