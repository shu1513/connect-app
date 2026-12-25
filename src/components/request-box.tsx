import Link from "next/link";
import { RequestForm } from "@/components/request-form";
import { Sentence } from "@/components/sentence";
import { warm } from "@/components/warm-ui";
import { gatherBookPage } from "@/lib/booking/book-page";
import { partOfferLine } from "@/lib/membership/part-words";
import { BOOK_WORDS, bookPoints, CARD_WORDS, cardTermsMore, CONFIRM_ID_FIRST, pointsInView } from "@/lib/booking/book-words";
import { PROPOSAL_WORDS } from "@/lib/booking/proposal-words";
import { CARD_CONSENT_VERSION, LIMITS } from "@/lib/booking/rules";
import { MAX_SAVED_CARDS } from "@/lib/booking/saved-card-rules";
import { savedCardsOf } from "@/lib/booking/saved-cards";
import { stripePublishableKey } from "@/lib/payments/stripe";
import { sellerLine } from "@/lib/profiles/profiles";
import { getSignedIn } from "@/lib/session";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";

/**
 * Asking for a call, in one box (plans/122-book-on-the-calendar.md): what the call costs and when, a message to
 * the host, the card, and the one button that sends the request. It stands right under the time the person chose
 * on the host's calendar, and on the page of a time the host keeps for them. There is no page of its own for it,
 * and no tick box (plans/121-saved-cards.md): pressing the button is the agreement, and its words are under "Card terms".
 *
 * `asked`: the time, as the address names it (a start and a length, or the id of a kept time). `here`: this page's
 * address with that time, to come back to after logging in or the identity check.
 */
export async function RequestBox({ profile, asked, here, now, sentTo }: { profile: { userId: string; handle: string; displayName: string }; asked: { start?: unknown; length?: unknown; kept?: unknown; /** With the person's member time and the rest by card (plans/169). */ part?: unknown; /** A proposal of this host's to the person, with `start`: the start they chose out of it (plans/131). */ proposal?: unknown }; here: string; now: Date; /** Where to go once the request has reached the host, in place of the request's own page (request-form.tsx). Written by the page that draws the box, never read from the address. */ sentTo?: string }) {
  const box = `mt-4 rounded-xl border border-neutral-400 p-4`;
  const person = await getSignedIn();
  if (!person || person.closed || !person.emailVerified || !person.welcomed) {
    // Looking needs no account; asking does. The way in leads back to this same time, with this box in view
    // (`#request`: the calendar brings it on screen, slot-picker.tsx).
    const signedOut = !person || person.closed || !person.emailVerified;
    const back = encodeURIComponent(`${here}#request`);
    // What someone who is signed out reads here, in their language (plans/171, piece 2e): the two ways in, which the
    // sign-up pages say too. The rest of this box is piece 2g of that plan, and English until then.
    const way = words(await viewerLanguage(), "on-the-way");
    return (
      <div className={box} data-request-box="sign-in">
        {/* Someone who came by her link is new, most likely: straight to sign-up (plans/147-sign-up-to-book.md). */}
        <Link href={`${signedOut ? "/signup" : "/welcome"}?next=${back}`} className={`${warm.button} ${warm.reserve}`}>
          {signedOut ? way.toBook : BOOK_WORDS.termsFirst}
        </Link>
        {signedOut && (
          <p className="mt-3 text-sm">
            <Link href={`/login?next=${back}`} className="underline underline-offset-2">
              {way.signInLink}
            </Link>
          </p>
        )}
      </div>
    );
  }

  // What the box shows is gathered in one place, for the website and for the phone app (book-page.ts).
  const page = await gatherBookPage(person, profile, asked.kept !== undefined ? { start: undefined, length: undefined, kept: asked.kept } : asked.proposal !== undefined ? { start: asked.start, length: undefined, proposal: asked.proposal } : asked.part !== undefined ? { start: asked.start, length: undefined, part: asked.part } : { start: asked.start, length: asked.length }, now);
  if (page.kind !== "ok") {
    return (
      <div className={box} data-request-box={page.kind} role="status">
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
        ) : page.kind === "too_soon" ? (
          // Only too close (plans/101-booking-on-short-notice.md, rule 9): the reason is said.
          <p>{page.kept ? BOOK_WORDS.tooSoonKeptWhy : BOOK_WORDS.tooSoonWhy(profile.displayName, page.noticeMinutes)}</p>
        ) : (
          <p>{BOOK_WORDS.gone}</p>
        )}
      </div>
    );
  }

  const { offer, startsAt, minutes, totalCents: total, paid } = page;
  // For a kept time the sentences say what really happens: the call is booked at once, and nobody else can ask for it.
  // The same holds for a start chosen out of the times she proposed: she has already said yes (plans/131).
  const forKept = page.keptTimeId !== null || page.proposalId !== null;
  // A kept time the person cannot book right now, because they are taken then themselves: said plainly, with no promise and no button.
  if (page.ownTaken) {
    return (
      <section className={box} data-request-box="own-taken" data-own-taken>
        <p>{BOOK_WORDS.keptOwnTaken}</p>
        <p className="mt-2">
          <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-2">
            {BOOK_WORDS.keptOwnTakenLink}
          </Link>
        </p>
      </section>
    );
  }
  const points = bookPoints({ hostName: profile.displayName, totalCents: total, freeCancelMinutes: offer.freeCancelMinutes, answerBy: page.answerBy, payBy: page.payBy, cancelPassed: page.cancelPassed, hostToo: page.hostToo, kept: forKept, proposed: page.proposalId !== null });
  // One line is in view (the founder, 14 December 2026; a kept time has two); the others are in the box too, folded under
  // "Full details" (plans/75-easier-to-use.md, choices V and W). Every point is there once, in its own words.
  const proposed = page.proposalId !== null;
  const inView = pointsInView({ totalCents: total, hostToo: page.hostToo, kept: forKept, proposed, freeCancelMinutes: offer.freeCancelMinutes, cancelPassed: page.cancelPassed, askedBefore: page.askedBefore });
  const folded = points.filter((_, at) => !inView.includes(at));
  // Whether she offers calls as a business or as a private person: under "Full details" too, after the points.
  const seller = await sellerLine(profile.userId, profile.displayName);
  // A time out of a proposal (the founder, 15 December 2026, on the picture of this box: "how about remove all of that
  // and instead of 'Book this call' button, we have 'Choose new time'"): no message to the host (the first request
  // carried one) and no line about the ID (said at the first request). What stays is what the press agrees to: the
  // amount, the card, and the two folds with the full words.
  const button = proposed ? PROPOSAL_WORDS.chooseSend : forKept ? BOOK_WORDS.keptSend : BOOK_WORDS.send;
  // The person's cards (plans/121-saved-cards.md): one that has expired is shown, and cannot be chosen.
  const cards = paid ? await savedCardsOf(person.id, now) : [];

  return (
    <section className={box} data-request-box="ok">
      {/* No title over a time out of a proposal (the founder, 15 December 2026): the message it stands in is its title. */}
      {!proposed && <h3 className="font-semibold">{forKept ? BOOK_WORDS.keptPointsTitle : BOOK_WORDS.pointsTitle(profile.displayName)}</h3>}
      {/* A call with member time (plans/169, rule 1): the two parts, always in view. */}
      {page.part && (
        <p className="mt-2" data-part-offer>
          {partOfferLine(page.part)}
        </p>
      )}
      {/* (Nothing is in view for someone who has asked before, where the host has no cancelling rule to show: every point is under "Full details".) */}
      {inView.length > 0 && (
        <div className={proposed ? "space-y-1" : "mt-2 space-y-1"} data-points="view">
          {points
            .filter((_, at) => inView.includes(at))
            .map((point, index) => (
              <p key={index}>
                <Sentence parts={point} />
              </p>
            ))}
        </div>
      )}
      {/* "Full details" is one fold, right above the button, with the card terms inside it (the founder, 21 December
          2026: "Card terms should be in Full detail and Full detail is right above the Request to book button"). The
          form draws it; these are the points and the seller line that stand in it. */}
      <RequestForm
        details={{
          title: BOOK_WORDS.fullDetails,
          points:
            folded.length > 0 || seller ? (
              <>
                {folded.length > 0 && (
                  <ul className="list-disc space-y-1 pl-5" data-points="folded">
                    {folded.map((point, index) => (
                      <li key={index}>
                        <Sentence parts={point} />
                      </li>
                    ))}
                  </ul>
                )}
                {seller && (
                  <p className="mt-2 text-sm opacity-70" data-seller-kind>
                    {seller}
                  </p>
                )}
              </>
            ) : null,
        }}
        // Another time is another form: nothing typed for one time is sent for the next. So are other terms (her
        // price or her cancelling rule changed while the box stood open): a request that was begun on the old ones,
        // and whose card the bank refused, is not gone on with under words that now say something else.
        key={`${startsAt.toISOString()}:${minutes}:${page.keptTimeId ?? ""}:${page.proposalId ?? ""}:${offer.pricePer15Cents}:${offer.freeCancelMinutes}:${total}:${page.part?.memberMinutes ?? ""}`}
        asked={{ handle: profile.handle, start: startsAt.toISOString(), length: minutes, kept: page.keptTimeId, proposal: page.proposalId, part: page.part ? { memberMinutes: page.part.memberMinutes, cardCents: page.part.cardCents } : null, seenPrice: offer.pricePer15Cents, seenFreeCancel: offer.freeCancelMinutes, cardTermsVersion: paid ? CARD_CONSENT_VERSION : null }}
        paid={paid}
        cards={cards}
        full={cards.filter((card) => !card.expired).length >= MAX_SAVED_CARDS}
        publishableKey={paid ? stripePublishableKey() : null}
        sentTo={sentTo}
        words={{
          note: proposed ? null : BOOK_WORDS.note(profile.displayName),
          noteMax: LIMITS.noteMax,
          button,
          idLine: page.idConfirmed && !proposed ? BOOK_WORDS.idLine(profile.displayName) : null,
          card: CARD_WORDS,
          termsTitle: BOOK_WORDS.cardTermsTitle,
          termsNew: cardTermsMore(total, forKept, { button, card: "new" }),
          termsFor: Object.fromEntries(cards.map((card) => [card.id, cardTermsMore(total, forKept, { button, card: { label: card.label } })])),
        }}
      />
    </section>
  );
}
