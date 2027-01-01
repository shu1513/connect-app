import Link from "next/link";
import { ConfirmIdBox, IdConfirmedLine } from "@/components/confirm-id-box";
import { RequestForm } from "@/components/request-form";
import { Sentence } from "@/components/sentence";
import { warm } from "@/components/warm-ui";
import { gatherBookPage } from "@/lib/booking/book-page";
import { partOfferLine } from "@/lib/membership/part-words";
import { memberTimeSaid } from "@/lib/membership/time-said";
import { bookSaid } from "@/lib/booking/book-said";
import { bookPoints, cardTermsMore, cardWords, formWords, keptOwnTakenSaid, pointsInView, tooSoonKeptWhySaid, tooSoonWhySaid } from "@/lib/booking/book-words";
import { CARD_CONSENT_VERSION, LIMITS } from "@/lib/booking/rules";
import { MAX_SAVED_CARDS } from "@/lib/booking/saved-card-rules";
import { savedCardsOf } from "@/lib/booking/saved-cards";
import { stripePublishableKey } from "@/lib/payments/stripe";
import { sellerLine } from "@/lib/profiles/profiles";
import { getSignedIn } from "@/lib/session";
import { say } from "@/lib/home/say";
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
 *
 * Every sentence is said in the reader's language (plans/171, piece 2g): the box's own (the area "booking") and
 * what the press agrees to about the card (the area "card-terms"). What stays English is named where it stands.
 */
export async function RequestBox({ profile, asked, here, now, sentTo, confirmed }: { /** The address says the person has just come back from the identity check (plans/200, rule 6). The green line is shown only if the server also sees that they have passed. */ confirmed?: boolean; profile: { userId: string; handle: string; displayName: string }; asked: { start?: unknown; length?: unknown; kept?: unknown; /** With the person's member time and the rest by card (plans/169). */ part?: unknown; /** A proposal of this host's to the person, with `start`: the start they chose out of it (plans/131). */ proposal?: unknown }; here: string; now: Date; /** Where to go once the request has reached the host, in place of the request's own page (request-form.tsx). Written by the page that draws the box, never read from the address. */ sentTo?: string }) {
  const box = `mt-4 rounded-xl border border-neutral-400 p-4`;
  const person = await getSignedIn();
  const language = await viewerLanguage();
  const said = bookSaid(language);
  const { book } = said;
  if (!person || person.closed || !person.emailVerified || !person.welcomed) {
    // Looking needs no account; asking does. The way in leads back to this same time, with this box in view
    // (`#request`: the calendar brings it on screen, slot-picker.tsx).
    const signedOut = !person || person.closed || !person.emailVerified;
    const back = encodeURIComponent(`${here}#request`);
    // The two ways in for someone who is signed out, which the sign-up pages say too (the area "on-the-way").
    const way = words(language, "on-the-way");
    return (
      <div className={box} data-request-box="sign-in">
        {/* Someone who came by her link is new, most likely: straight to sign-up (plans/147-sign-up-to-book.md). */}
        <Link href={`${signedOut ? "/signup" : "/welcome"}?next=${back}`} className={`${warm.button} ${warm.reserve}`}>
          {signedOut ? way.toBook : book.termsFirst}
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
          // Back from the check, the person lands on this box again (`#request`: the calendar brings it on screen).
          <ConfirmIdBox userId={person.id} reason={page.reason} hostName={profile.displayName} next={`${here}#request`} stand={page.stand} />
        ) : page.kind === "own" ? (
          <p>{book.own}</p>
        ) : page.kind === "too_soon" ? (
          // Only too close (plans/101-booking-on-short-notice.md, rule 9): the reason is said.
          <p>{page.kept ? tooSoonKeptWhySaid(said) : tooSoonWhySaid(said, profile.displayName, page.noticeMinutes)}</p>
        ) : (
          <p>{book.gone}</p>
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
        <p>{keptOwnTakenSaid(said)}</p>
        <p className="mt-2">
          <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-2">
            {book.keptOwnTakenLink}
          </Link>
        </p>
      </section>
    );
  }
  const points = bookPoints({ hostName: profile.displayName, totalCents: total, freeCancelMinutes: offer.freeCancelMinutes, answerBy: page.answerBy, payBy: page.payBy, cancelPassed: page.cancelPassed, hostToo: page.hostToo, kept: forKept, proposed: page.proposalId !== null, currency: offer.currency }, said);
  // One line is in view (the founder, 14 December 2026; a kept time has two); the others are in the box too, folded under
  // "Full details" (plans/75-easier-to-use.md, choices V and W). Every point is there once, in its own words.
  const proposed = page.proposalId !== null;
  const inView = pointsInView({ totalCents: total, hostToo: page.hostToo, kept: forKept, proposed, freeCancelMinutes: offer.freeCancelMinutes, cancelPassed: page.cancelPassed, askedBefore: page.askedBefore });
  const folded = points.filter((_, at) => !inView.includes(at));
  // Whether she offers calls as a business or as a private person: under "Full details" too, after the points.
  const seller = await sellerLine(profile.userId, profile.displayName, said);
  // A time out of a proposal (the founder, 15 December 2026, on the picture of this box: "how about remove all of that
  // and instead of 'Book this call' button, we have 'Choose new time'"): no message to the host (the first request
  // carried one) and no line about the ID (said at the first request). What stays is what the press agrees to: the
  // amount, the card, and the two folds with the full words.
  // ("Choose this time" is the words of "Propose another time": the area "proposal", piece 3p.)
  const button = proposed ? words(language, "proposal").chooseSend : forKept ? book.keptSend : book.send;
  // The person's cards (plans/121-saved-cards.md): one that has expired is shown, and cannot be chosen. Each is
  // named in the reader's language ("Visa ending 4242": plans/171, piece 2h).
  const cards = paid ? await savedCardsOf(person.id, now, language) : [];

  return (
    <section className={box} data-request-box="ok">
      {confirmed && page.idConfirmed && <IdConfirmedLine />}
      {/* No title over a time out of a proposal (the founder, 15 December 2026): the message it stands in is its title. */}
      {!proposed && <h3 className="font-semibold">{forKept ? book.keptPointsTitle : say(book.pointsTitle, { host: profile.displayName }, language)}</h3>}
      {/* A call with member time (plans/169, rule 1): the two parts, always in view. (A sentence of the area "member-time": plans/171, part 4, piece 4c.) */}
      {page.part && (
        <p className="mt-2" data-part-offer>
          {partOfferLine({ ...page.part, currency: offer.currency }, memberTimeSaid(language))}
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
          title: book.fullDetails,
          points:
            folded.length > 0 || seller ? (
              <>
                {folded.length > 0 && (
                  <ul className="list-disc space-y-1 ps-5" data-points="folded">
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
        key={`${startsAt.toISOString()}:${minutes}:${page.keptTimeId ?? ""}:${page.proposalId ?? ""}:${offer.pricePer15Cents}:${offer.currency}:${offer.freeCancelMinutes}:${total}:${page.part?.memberMinutes ?? ""}`}
        asked={{ handle: profile.handle, start: startsAt.toISOString(), length: minutes, kept: page.keptTimeId, proposal: page.proposalId, part: page.part ? { memberMinutes: page.part.memberMinutes, cardCents: page.part.cardCents } : null, seenPrice: offer.pricePer15Cents, seenCurrency: offer.currency, seenFreeCancel: offer.freeCancelMinutes, cardTermsVersion: paid ? CARD_CONSENT_VERSION : null }}
        paid={paid}
        cards={cards}
        full={cards.filter((card) => !card.expired).length >= MAX_SAVED_CARDS}
        publishableKey={paid ? stripePublishableKey() : null}
        sentTo={sentTo}
        words={{
          note: proposed ? null : say(book.note, { host: profile.displayName }, language),
          noteMax: LIMITS.noteMax,
          button,
          idLine: page.idConfirmed && !proposed ? say(book.idLine, { host: profile.displayName }, language) : null,
          card: cardWords(said),
          form: formWords(said),
          termsTitle: book.cardTermsTitle,
          termsNew: cardTermsMore(total, forKept, { button, card: "new" }, said, offer.currency),
          termsFor: Object.fromEntries(cards.map((card) => [card.id, cardTermsMore(total, forKept, { button, card: { label: card.label } }, said, offer.currency)])),
        }}
      />
    </section>
  );
}
