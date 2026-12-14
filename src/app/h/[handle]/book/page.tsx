import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import { gatherBookPage } from "@/lib/booking/book-page";
import { BOOK_WORDS, bookPoints, cardTermsMore, cardTermsWords, pointsInView, type Part } from "@/lib/booking/book-words";
import { isUuid } from "@/lib/booking/rules";
import { CARD_CONSENT_VERSION, LIMITS } from "@/lib/booking/rules";
import { readNotice } from "@/lib/notice";
import { hostForMemberByHandle } from "@/lib/membership/access";
import { gatherMemberBook } from "@/lib/membership/member-page";
import { MEMBER_BOOK_WORDS } from "@/lib/membership/member-words";
import { BookingHeading } from "@/components/host-heading";
import { hostHeading, type HostHeading } from "@/lib/profiles/host-page-words";
import { publicProfile, sellerLine } from "@/lib/profiles/profiles";
import { SellerLine } from "@/components/seller-line";
import { ConfirmIdFirst } from "@/components/confirm-id-first";
import { getSignedIn } from "@/lib/session";
import { bookMember, sendRequest } from "./actions";
import { SitePage } from "@/components/site-page";

export const metadata: Metadata = { title: "Call with a host" };

export const dynamic = "force-dynamic";

/** A sentence given in parts (book-words.ts): stressed words in bold, a moment in the browser's own time zone. */
function Sentence({ parts }: { parts: Part[] }) {
  return (
    <>
      {parts.map((part, index) =>
        typeof part === "string" ? part : "bold" in part ? <strong key={index}>{part.bold}</strong> : <LocalTime key={index} iso={part.time} />,
      )}
    </>
  );
}

/** The summary a customer sees before sending a request. */
export default async function BookPage(props: PageProps<"/h/[handle]/book">) {
  const { handle } = await props.params;
  const query = await props.searchParams;
  const { start, length } = query;
  const person = await getSignedIn();
  // A page hidden from the public still opens for a member of this host (asked of the membership's own access rules).
  const profile = (await publicProfile(handle)) ?? (person && !person.closed ? await hostForMemberByHandle(person.id, handle) : null);
  if (!profile) notFound();
  // A time this host keeps for the person looking (plans/56): the address carries its id, and the start and the length
  // are read from the kept time itself, whatever else the address says. It is booked as an ordinary request, also by a member.
  const kept = query.kept;
  const asMember = query.as === "member" && kept === undefined;
  // This page's own address, to come back to after logging in or signing up. Opened without a time, that is the host's page.
  // A kept time's id is kept through all of it (only an id as the database makes them is ever put into an address).
  const here =
    typeof kept === "string" && isUuid(kept)
      ? `/h/${profile.handle}/book?kept=${kept}`
      : typeof start === "string" && typeof length === "string"
        ? `/h/${profile.handle}/book?${asMember ? "as=member&" : ""}length=${encodeURIComponent(length)}&start=${encodeURIComponent(start)}`
        : `/h/${profile.handle}`;
  if (!person || person.closed || !person.emailVerified) redirect(`/login?next=${encodeURIComponent(here)}`);
  if (!person.welcomed) redirect(`/welcome?next=${encodeURIComponent(here)}`);

  // Only a message this site made for this page is shown; words put in a link by someone else are not.
  const problem = readNotice(`/h/${profile.handle}/book`, query);
  const now = new Date();
  // Her confirmed account as the big line, at the top of the page where the customer says yes (plans/62-stand-in-hosts.md,
  // decision 28). A page hidden from the public, opened by a member, has none to show.
  const heading = hostHeading(profile.displayName, "socials" in profile ? profile.socials[0] : null);
  if (asMember) return <MemberBook profile={profile} heading={heading} person={person} minutes={Number(length)} startsAt={new Date(String(start))} now={now} problem={problem} here={here} />;
  // What this page shows is gathered in one place, for this page and for the phone app (book-page.ts).
  const page = await gatherBookPage(person, profile, { start, length, kept }, now);

  if (page.kind === "too_soon") {
    // Only too close (plans/101-booking-on-short-notice.md, rule 9): the reason is said, with the way back to her times.
    return (
      <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
        <h1 className="text-2xl font-semibold">{BOOK_WORDS.tooSoonTitle}</h1>
        <p className="mt-4">{page.kept ? BOOK_WORDS.tooSoonKeptWhy : BOOK_WORDS.tooSoonWhy(profile.displayName, page.noticeMinutes)}</p>
        <p className="mt-4">
          <Link href={`/h/${profile.handle}?length=${page.minutes || ""}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
            {BOOK_WORDS.chooseAnother}
          </Link>
        </p>
      </SitePage>
    );
  }
  if (page.kind === "gone") {
    return (
      <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
        <h1 className="text-2xl font-semibold">{BOOK_WORDS.gone}</h1>
        <p className="mt-4">
          <Link href={`/h/${profile.handle}?length=${page.minutes || ""}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
            {BOOK_WORDS.chooseAnother}
          </Link>
        </p>
      </SitePage>
    );
  }
  if (page.kind === "own") {
    return (
      <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
        <h1 className="text-2xl font-semibold">{BOOK_WORDS.ownTitle}</h1>
        <p className="mt-4">{BOOK_WORDS.own}</p>
      </SitePage>
    );
  }
  if (page.kind === "confirm_id") return <ConfirmIdFirst reason={page.reason} hostName={profile.displayName} next={here} />;
  const { offer, startsAt, minutes, totalCents: total, paid } = page;
  // For a kept time the sentences say what really happens: the call is booked at once, and nobody else can ask for it.
  const forKept = page.keptTimeId !== null;
  const points = bookPoints({ hostName: profile.displayName, totalCents: total, freeCancelMinutes: offer.freeCancelMinutes, answerBy: page.answerBy, payBy: page.payBy, cancelPassed: page.cancelPassed, hostToo: page.hostToo, kept: forKept });
  // One line is in view (the founder, 14 December 2026; a kept time has two); the others are on the page too, folded under
  // "Full details" (plans/75-easier-to-use.md, choices V and W). Every point is there once, in its own words. (The member's
  // page below is not folded: choice X.)
  const inView = pointsInView({ totalCents: total, hostToo: page.hostToo, kept: forKept, freeCancelMinutes: offer.freeCancelMinutes, cancelPassed: page.cancelPassed });
  const folded = points.filter((_, at) => !inView.includes(at));
  // Whether she offers calls as a business or as a private person: under "Full details" too, after the points (see SellerLine).
  const seller = await sellerLine(profile.userId, profile.displayName);

  return (
    <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
      <p className="text-sm">
        <Link href={`/h/${profile.handle}?length=${minutes || ""}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← Other times
        </Link>
      </p>
      <BookingHeading heading={heading} />
      <h1 className="mt-4 text-2xl font-semibold">{forKept ? BOOK_WORDS.keptTitle(profile.displayName) : BOOK_WORDS.title(profile.displayName)}</h1>

      {problem && (
        <p role="alert" className="mt-4 rounded border border-red-600 p-3">
          {problem}
        </p>
      )}

      {/* The time and the price stand without the words "When" and "Price", and without the same moment in the host's time zone (the
          founder, 14 December 2026: nobody should have to read what they can see). The two words stay for a screen reader. */}
      <dl className="mt-6 space-y-2">
        <div>
          <dt className="sr-only">When</dt>
          <dd className="font-medium">
            <LocalTime iso={startsAt.toISOString()} /> ({minutes} minutes)
          </dd>
        </div>
        <div>
          <dt className="sr-only">Price</dt>
          <dd className="font-medium">{BOOK_WORDS.price(total, minutes)}</dd>
        </div>
      </dl>

      {/* A kept time the person cannot book right now, because they are taken then themselves: said plainly, with no promise and no button. */}
      {page.ownTaken && (
        <section className="mt-6 rounded border border-neutral-400 p-4" data-own-taken>
          <p>{BOOK_WORDS.keptOwnTaken}</p>
          <p className="mt-2">
            <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-2">
              {BOOK_WORDS.keptOwnTakenLink}
            </Link>
          </p>
        </section>
      )}

      {!page.ownTaken && (
        <>
          <section className="mt-6 rounded border border-neutral-400 p-4">
            <h2 className="font-semibold">{forKept ? BOOK_WORDS.keptPointsTitle : BOOK_WORDS.pointsTitle(profile.displayName)}</h2>
            <div className="mt-2 space-y-1" data-points="view">
              {points
                .filter((_, at) => inView.includes(at))
                .map((point, index) => (
                  <p key={index}>
                    <Sentence parts={point} />
                  </p>
                ))}
            </div>
            {/* The browser's own fold: it opens without scripts, and nobody has to open it before pressing the button. */}
            {(folded.length > 0 || seller) && (
              <details data-full-details>
                <summary className="cursor-pointer py-3 underline underline-offset-2">{BOOK_WORDS.fullDetails}</summary>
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
              </details>
            )}
          </section>

          <form action={sendRequest} className="mt-6 space-y-4">
            <input type="hidden" name="handle" value={profile.handle} />
            <input type="hidden" name="start" value={startsAt.toISOString()} />
            <input type="hidden" name="length" value={minutes} />
            <input type="hidden" name="requestKey" value={randomUUID()} />
            {/* A kept time: its id. The start and the length above then count for nothing; they are read from the kept time when the request is made. */}
            {page.keptTimeId && <input type="hidden" name="kept" value={page.keptTimeId} />}
            {/* What this page showed. If the host has changed either since, the request is not sent. */}
            <input type="hidden" name="seenPrice" value={offer.pricePer15Cents} />
            <input type="hidden" name="seenFreeCancel" value={offer.freeCancelMinutes} />
            <label className="block">
              {BOOK_WORDS.note(profile.displayName)}
              <textarea name="note" rows={3} maxLength={LIMITS.noteMax} className="mt-1 w-full rounded border border-neutral-400 bg-transparent px-3 py-2" />
            </label>
            {paid && (
              <label className="flex items-start gap-2">
                <input type="checkbox" name="cardTerms" required className="mt-1.5" />
                {/* Which wording this box stands beside. If it has been changed by the time the form arrives, nothing is sent. */}
                <input type="hidden" name="cardTermsVersion" value={CARD_CONSENT_VERSION} />
                <span>{cardTermsWords(total, forKept)}</span>
              </label>
            )}
            {/* The rest of what that tick stands for, one press away, right under the box (`cardTermsMore`). */}
            {paid && (
              <details data-card-terms>
                <summary className="cursor-pointer underline underline-offset-2">{BOOK_WORDS.cardTermsTitle}</summary>
                <p className="mt-2 text-sm opacity-70">{cardTermsMore(total, forKept)}</p>
              </details>
            )}
            {page.idConfirmed && <p className="text-sm opacity-70">{BOOK_WORDS.idLine(profile.displayName)}</p>}
            <button type="submit" className="w-full rounded bg-blue-600 px-4 py-2 font-medium text-white">
              {forKept ? BOOK_WORDS.keptButton(paid) : BOOK_WORDS.button(paid)}
            </button>
          </form>
        </>
      )}
    </SitePage>
  );
}

/** The summary a member sees before booking with their membership time. The call is booked at once. What it shows is gathered and worded where the phone app's address gets it too (src/lib/membership/member-page.ts, member-words.ts). */
async function MemberBook(props: { profile: { userId: string; handle: string; displayName: string }; heading: HostHeading; person: { id: string }; minutes: number; startsAt: Date; now: Date; problem: string | null; here: string }) {
  const { profile, person, minutes, startsAt, now, problem } = props;
  const back = `/h/${profile.handle}?mlength=${minutes || ""}#member`;
  const page = await gatherMemberBook(person, profile, minutes, startsAt, now);
  if (page.kind === "gone" || page.kind === "too_soon") {
    return (
      <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
        {/* Only too close (plans/101-booking-on-short-notice.md, rule 9): the reason is said. */}
        <h1 className="text-2xl font-semibold">{page.kind === "too_soon" ? BOOK_WORDS.tooSoonTitle : BOOK_WORDS.gone}</h1>
        {page.kind === "too_soon" && <p className="mt-4">{BOOK_WORDS.tooSoonWhy(profile.displayName, page.noticeMinutes)}</p>}
        {problem && (
          <p role="alert" className="mt-4 rounded border border-red-600 p-3">
            {problem}
          </p>
        )}
        <p className="mt-4">
          <Link href={`/h/${profile.handle}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
            {BOOK_WORDS.chooseAnother}
          </Link>
        </p>
      </SitePage>
    );
  }
  if (page.kind === "confirm_id") return <ConfirmIdFirst reason="host" hostName={profile.displayName} next={props.here} />;
  const { view, cents } = page;
  const { month, offer } = view;

  return (
    <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
      <p className="text-sm">
        <Link href={back} className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← Other times
        </Link>
      </p>
      <BookingHeading heading={props.heading} />
      <h1 className="mt-4 text-2xl font-semibold">{MEMBER_BOOK_WORDS.title(profile.displayName)}</h1>

      {problem && (
        <p role="alert" className="mt-4 rounded border border-red-600 p-3">
          {problem}
        </p>
      )}

      <dl className="mt-6 space-y-2">
        <div>
          <dt className="sr-only">When</dt>
          <dd className="font-medium">
            <LocalTime iso={startsAt.toISOString()} /> ({minutes} minutes){page.membersOnly ? ` · ${MEMBER_BOOK_WORDS.membersOnly}` : ""}
          </dd>
        </div>
        <div>
          <dt className="text-sm opacity-70">{MEMBER_BOOK_WORDS.paidLabel}</dt>
          <dd className="font-medium">{MEMBER_BOOK_WORDS.paid(minutes, cents, view.freeCents)}</dd>
        </div>
      </dl>

      <section className="mt-6 rounded border border-neutral-400 p-4">
        <h2 className="font-semibold">{MEMBER_BOOK_WORDS.pointsTitle}</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {MEMBER_BOOK_WORDS.points({ hostName: profile.displayName, minutes, heldCents: month.status === "held" ? month.totalCents : null, freeCancelMinutes: offer.freeCancelMinutes, monthEndsAt: view.monthEndsAt, cancelPassed: page.cancelPassed, hostToo: page.hostToo }).map((point, at) => (
            <li key={at}>
              <Sentence parts={point} />
            </li>
          ))}
        </ul>
        <SellerLine hostId={profile.userId} name={profile.displayName} />
      </section>

      <form action={bookMember} className="mt-6 space-y-4">
        <input type="hidden" name="handle" value={profile.handle} />
        <input type="hidden" name="start" value={startsAt.toISOString()} />
        <input type="hidden" name="length" value={minutes} />
        <input type="hidden" name="requestKey" value={randomUUID()} />
        {/* What this page showed. If either has changed since, nothing is booked. */}
        <input type="hidden" name="seenPrice" value={month.pricePer15Cents} />
        <input type="hidden" name="seenFreeCancel" value={offer.freeCancelMinutes} />
        {/* The version of the words above about the call's charge: the booking records it, and is only ever held to these words. */}
        <input type="hidden" name="wordsVersion" value={CARD_CONSENT_VERSION} />
        <button type="submit" className="w-full rounded bg-blue-600 px-4 py-2 font-medium text-white">
          {MEMBER_BOOK_WORDS.button}
        </button>
      </form>
    </SitePage>
  );
}
