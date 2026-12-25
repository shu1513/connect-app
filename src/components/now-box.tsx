import Link from "next/link";
import { RequestForm } from "@/components/request-form";
import { Sentence } from "@/components/sentence";
import { warm } from "@/components/warm-ui";
import { BOOK_WORDS, CARD_WORDS, CONFIRM_ID_FIRST, ENGLISH_BOOK, formWords } from "@/lib/booking/book-words";
import { gatherNowPage } from "@/lib/booking/now-page";
import { perMinuteCents } from "@/lib/booking/now-rules";
import { NOW_WORDS, nowPoints, payAfterCardTermsMore, payAfterPoints, payAfterPrice } from "@/lib/booking/now-words";
import { LIMITS, PAY_AFTER_CARD_VERSION } from "@/lib/booking/rules";
import { MAX_SAVED_CARDS } from "@/lib/booking/saved-card-rules";
import { lengthChoice } from "@/lib/profiles/host-page-words";
import { savedCardsForNow } from "@/lib/booking/saved-cards";
import { formatMoney } from "@/lib/payments/access";
import { stripePublishableKey } from "@/lib/payments/stripe";
import { sellerLine } from "@/lib/profiles/profiles";
import { getSignedIn } from "@/lib/session";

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
 */
export async function NowBox({ profile, length, here, now }: { profile: { userId: string; handle: string; displayName: string }; length: unknown; here: string; now: Date }) {
  const person = await getSignedIn();
  if (!person || person.closed || !person.emailVerified || !person.welcomed) return null;
  // What the box shows is gathered in one place, for the website and for the phone app (now-page.ts).
  const page = await gatherNowPage(person, profile, length, now);
  if (page.kind !== "ok") {
    return (
      <div className="mt-4" data-now-box={page.kind} role="status">
        {page.kind === "confirm_id" ? (
          <>
            <p className="font-semibold">{CONFIRM_ID_FIRST.title}</p>
            <p className="mt-2 text-sm">{CONFIRM_ID_FIRST.words(page.reason, profile.displayName)}</p>
            <p className="mt-2 text-sm opacity-70">{CONFIRM_ID_FIRST.small(profile.displayName)}</p>
            <p className="mt-4">
              <Link href={`/identity?next=${encodeURIComponent(here)}`} className={`${warm.button} ${warm.reserve}`}>
                {CONFIRM_ID_FIRST.button}
              </Link>
            </p>
          </>
        ) : page.kind === "own" ? (
          <p>{BOOK_WORDS.own}</p>
        ) : (
          <p>{NOW_WORDS.goneTitle(profile.displayName)}</p>
        )}
      </div>
    );
  }

  const { offer, paid, payAfter } = page;
  const per15 = formatMoney(offer.pricePer15Cents);
  const perMinute = formatMoney(perMinuteCents(offer.pricePer15Cents));
  // Everything there is to know stays in the box, folded: nobody has to open it before pressing the button.
  const points = payAfter ? payAfterPoints({ hostName: profile.displayName, per15, perMinute, hostToo: page.hostToo, where: "website" }) : nowPoints({ hostName: profile.displayName, hostToo: page.hostToo, where: "website" });
  const seller = await sellerLine(profile.userId, profile.displayName);
  // The person's cards (plans/121-saved-cards.md): one that has expired, or that cannot pay for a call now, is shown and cannot be chosen.
  const { cards, notForNow } = paid ? await savedCardsForNow(person.id, now) : { cards: [], notForNow: [] };

  return (
    <div className="mt-2" data-now-box="ok">
      {/* The price, from the same look at her offer that the button sends as the price seen. */}
      <p className="font-medium" data-now-price={payAfter ? "by-the-minute" : "length"}>
        {payAfter ? payAfterPrice(per15, perMinute) : lengthChoice(page.minutes, offer.pricePer15Cents)}
      </p>
      {paid && (
        <p className="mt-3" data-now-nothing>
          {NOW_WORDS.nothingNow}
        </p>
      )}
      <details data-full-details>
        <summary className="cursor-pointer py-3 underline underline-offset-2">{BOOK_WORDS.fullDetails}</summary>
        <ul className="list-disc space-y-1 pl-5" data-points="folded">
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
        key={`${offer.pricePer15Cents}:${page.minutes}:${payAfter}`}
        asked={null}
        now={{ handle: profile.handle, length: payAfter ? null : page.minutes, seenPrice: offer.pricePer15Cents, cardTermsVersion: paid ? PAY_AFTER_CARD_VERSION : null }}
        notHere={{ ids: notForNow, words: NOW_WORDS.notForNow }}
        paid={paid}
        cards={cards}
        full={cards.filter((card) => !card.expired).length >= MAX_SAVED_CARDS}
        publishableKey={paid ? stripePublishableKey() : null}
        words={{
          note: null,
          noteMax: LIMITS.noteMax,
          button: NOW_WORDS.callNow,
          idLine: page.idConfirmed ? BOOK_WORDS.idLine(profile.displayName) : null,
          card: CARD_WORDS,
          // plans/171, piece 2j: "Call now", moved later. Until then its box says the form's sentences in English, as the rest of it.
          form: formWords(ENGLISH_BOOK),
          termsTitle: BOOK_WORDS.cardTermsTitle,
          termsNew: payAfterCardTermsMore(per15, perMinute, "new"),
          termsFor: Object.fromEntries(cards.map((card) => [card.id, payAfterCardTermsMore(per15, perMinute, { label: card.label })])),
        }}
      />
    </div>
  );
}
