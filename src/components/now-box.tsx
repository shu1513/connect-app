import { hourOf } from "@/lib/home/hourly-price";
import Link from "next/link";
import { RequestForm } from "@/components/request-form";
import { Sentence } from "@/components/sentence";
import { warm } from "@/components/warm-ui";
import { bookSaid } from "@/lib/booking/book-said";
import { cardWords, confirmIdWordsSaid, formWords } from "@/lib/booking/book-words";
import { gatherNowPage } from "@/lib/booking/now-page";
import { perMinuteCents } from "@/lib/booking/now-rules";
import { nowSaid } from "@/lib/booking/now-said";
import { goneSaid, nowPoints, payAfterCardTermsMore, payAfterPoints, payAfterPrice } from "@/lib/booking/now-words";
import { LIMITS, PAY_AFTER_CARD_VERSION } from "@/lib/booking/rules";
import { MAX_SAVED_CARDS } from "@/lib/booking/saved-card-rules";
import { lengthChoiceIn } from "@/lib/profiles/host-page-words";
import { savedCardsForNow } from "@/lib/booking/saved-cards";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { formatMoney } from "@/lib/payments/access";
import { stripePublishableKey } from "@/lib/payments/stripe";
import { sellerLine } from "@/lib/profiles/profiles";
import { getSignedIn } from "@/lib/session";
import { words } from "@/words/areas";

/**
 * Asking for a call right now, in the box under "Available now" on the host's page
 * (plans/151-call-now-starts-at-accept.md, part 5): the card and the one button. It opens in place when "Call now"
 * is pressed, as the box under a chosen time does (request-box.tsx), and there is no page of its own for it and no
 * tick box: pressing the button is the agreement, and its words are under "Card terms". The price stands in the
 * box already (the page writes it).
 *
 * `length`: the length the address names, for a host who does not charge. `here`: this page's address with the
 * box open, to come back to after the identity check. (Someone who is not signed in never gets here: the page
 * sends them to sign up first.)
 *
 * Every sentence is said in the reader's language (plans/171, piece 2j): the box's own (the area "call-now"), what
 * the press agrees to about the card (the area "now-card-terms"), and the fold lines, the card's labels and "one
 * thing first", which the request box under a chosen time says too (the area "booking").
 */
export async function NowBox({ profile, length, here, now }: { profile: { userId: string; handle: string; displayName: string }; length: unknown; here: string; now: Date }) {
  const person = await getSignedIn();
  if (!person || person.closed || !person.emailVerified || !person.welcomed) return null;
  const language = await viewerLanguage();
  const said = nowSaid(language);
  const booking = bookSaid(language);
  const { book } = booking;
  // What the box shows is gathered in one place, for the website and for the phone app (now-page.ts).
  const page = await gatherNowPage(person, profile, length, now);
  if (page.kind !== "ok") {
    return (
      <div className="mt-4" data-now-box={page.kind} role="status">
        {page.kind === "confirm_id" ? (
          <>
            <p className="font-semibold">{book.confirmId.title}</p>
            <p className="mt-2 text-sm">{confirmIdWordsSaid(booking, page.reason, profile.displayName)}</p>
            <p className="mt-2 text-sm opacity-70">{say(book.confirmId.small, { host: profile.displayName }, language)}</p>
            <p className="mt-4">
              <Link href={`/identity?next=${encodeURIComponent(here)}`} className={`${warm.button} ${warm.reserve}`}>
                {book.confirmId.button}
              </Link>
            </p>
          </>
        ) : page.kind === "own" ? (
          <p>{book.own}</p>
        ) : (
          <p>{goneSaid(said, profile.displayName)}</p>
        )}
      </div>
    );
  }

  const { offer, paid, payAfter } = page;
  const per15 = formatMoney(offer.pricePer15Cents, offer.currency);
  const perMinute = formatMoney(perMinuteCents(offer.pricePer15Cents), offer.currency);
  // Everything there is to know stays in the box, folded: nobody has to open it before pressing the button.
  const points = payAfter ? payAfterPoints({ hostName: profile.displayName, per15, perMinute, hostToo: page.hostToo, where: "website" }, said) : nowPoints({ hostName: profile.displayName, hostToo: page.hostToo, where: "website" }, said);
  const seller = await sellerLine(profile.userId, profile.displayName, booking);
  // The person's cards (plans/121-saved-cards.md): one that has expired, or that cannot pay for a call now, is shown and cannot be chosen.
  const { cards, notForNow } = paid ? await savedCardsForNow(person.id, now, language) : { cards: [], notForNow: [] };

  return (
    <div className="mt-2" data-now-box="ok">
      {/* The price, from the same look at her offer that the button sends as the price seen. */}
      <p className="font-medium" data-now-price={payAfter ? "by-the-minute" : "length"}>
        {payAfter ? payAfterPrice(formatMoney(hourOf(offer.pricePer15Cents), offer.currency), perMinute, "customer", said) : lengthChoiceIn({ page: words(language, "host-page"), lengths: booking.lengths }, page.minutes, offer.pricePer15Cents, language, offer.currency)}
      </p>
      {paid && (
        <p className="mt-3" data-now-nothing>
          {said.terms.nothingNow}
        </p>
      )}
      <details data-full-details>
        <summary className="cursor-pointer py-3 underline underline-offset-2">{book.fullDetails}</summary>
        <ul className="list-disc space-y-1 ps-5" data-points="folded">
          {points.map((point, index) => (
            <li key={index}>
              <Sentence parts={point} />
            </li>
          ))}
        </ul>
        {seller && (
          <p className="mt-2 text-sm opacity-70" data-seller-kind>
            {seller}
          </p>
        )}
      </details>
      <RequestForm
        // Other terms are another form (her price changed while the box stood open): nothing begun under the old ones is gone on with.
        key={`${offer.pricePer15Cents}:${offer.currency}:${page.minutes}:${payAfter}`}
        asked={null}
        now={{ handle: profile.handle, length: payAfter ? null : page.minutes, seenPrice: offer.pricePer15Cents, seenCurrency: offer.currency, cardTermsVersion: paid ? PAY_AFTER_CARD_VERSION : null }}
        notHere={{ ids: notForNow, words: said.now.notForNow }}
        paid={paid}
        cards={cards}
        full={cards.filter((card) => !card.expired).length >= MAX_SAVED_CARDS}
        publishableKey={paid ? stripePublishableKey() : null}
        words={{
          note: null,
          noteMax: LIMITS.noteMax,
          button: said.now.callNow,
          idLine: page.idConfirmed ? say(book.idLine, { host: profile.displayName }, language) : null,
          card: cardWords(booking),
          form: formWords(booking),
          termsTitle: book.cardTermsTitle,
          termsNew: payAfterCardTermsMore(per15, perMinute, "new", said),
          termsFor: Object.fromEntries(cards.map((card) => [card.id, payAfterCardTermsMore(per15, perMinute, { label: card.label }, said)])),
        }}
      />
    </div>
  );
}
