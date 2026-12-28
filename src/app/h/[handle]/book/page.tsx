import { headers } from "next/headers";
import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import { gatherBookPage } from "@/lib/booking/book-page";
import { bookSaid } from "@/lib/booking/book-said";
import { priceSaid, tooSoonWhySaid } from "@/lib/booking/book-words";
import { isUuid } from "@/lib/booking/rules";
import { CARD_CONSENT_VERSION } from "@/lib/booking/rules";
import { readNotice } from "@/lib/notice";
import { hostForMemberByHandle } from "@/lib/membership/access";
import { gatherMemberBook } from "@/lib/membership/member-page";
import { memberBookSaidIn } from "@/lib/membership/book-said";
import { BookingHeading } from "@/components/host-heading";
import { hostHeading, type HostHeading } from "@/lib/profiles/host-page-words";
import { publicProfile } from "@/lib/profiles/profiles";
import { SellerLine } from "@/components/seller-line";
import { ConfirmIdFirst } from "@/components/confirm-id-first";
import { getSignedIn } from "@/lib/session";
import { bookMember } from "./actions";
import { RequestBox } from "@/components/request-box";
import { Sentence } from "@/components/sentence";
import { SitePage } from "@/components/site-page";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { roughFigureFor } from "@/lib/rates/reader";
import { words } from "@/words/areas";

/** The tab's name, in the reader's language (plans/171, piece 2g). */
export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "booking").pageTitle };
}

export const dynamic = "force-dynamic";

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
  // Her confirmed account under the title of the page where the customer says yes (plans/62-stand-in-hosts.md,
  // decision 28). A page hidden from the public, opened by a member, has none to show.
  const heading = hostHeading(profile.displayName, "socials" in profile ? profile.socials[0] : null);
  if (asMember) return <MemberBook profile={profile} heading={heading} person={person} minutes={Number(length)} startsAt={new Date(String(start))} now={now} problem={problem} here={here} />;
  // An ordinary time is asked for on her calendar itself (plans/122-book-on-the-calendar.md): an address of this
  // page from before opens her page with that time chosen.
  if (typeof kept !== "string" || !isUuid(kept)) {
    const date = typeof start === "string" ? new Date(start) : null;
    const minutes = Number(length);
    if (!date || Number.isNaN(date.getTime()) || !Number.isInteger(minutes)) redirect(`/h/${profile.handle}`);
    redirect(`/h/${profile.handle}?length=${minutes}&start=${encodeURIComponent(date.toISOString())}#ask`);
  }
  // A time she keeps for this person: no calendar to choose on, so the time and the price stand here, over the same box.
  const page = await gatherBookPage(person, profile, { start: undefined, length: undefined, kept }, now);
  // This page's sentences in the reader's language (plans/171, piece 2g).
  const language = await viewerLanguage();
  const said = bookSaid(language);
  const { book } = said;
  // The rough figure beside a price in another money than the reader's own (plans/182, part 13).
  const rough = await roughFigureFor({ timeZone: person.timeZone, headers: await headers() });
  if (page.kind === "confirm_id") return <ConfirmIdFirst reason={page.reason} hostName={profile.displayName} next={here} said={said} />;

  return (
    <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
      <p className="text-sm">
        <Link href={`/h/${profile.handle}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
          {book.otherTimes}
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold">{page.kind === "too_soon" ? book.tooSoonTitle : say(book.keptTitle, { host: profile.displayName }, language)}</h1>
      {/* Under a title that names her. ("This time starts too soon" names nobody, and nothing is booked there.) */}
      {page.kind !== "too_soon" && <BookingHeading heading={heading} />}

      {problem && (
        <p role="alert" className="mt-4 rounded border border-red-600 p-3">
          {problem}
        </p>
      )}

      {/* The time and the price stand without the words "When" and "Price" (the founder, 14 December 2026: nobody should
          have to read what they can see). The two words stay for a screen reader. */}
      {page.kind === "ok" && (
        <dl className="mt-6 space-y-2">
          <div>
            <dt className="sr-only">{book.when}</dt>
            <dd className="font-medium">
              <LocalTime iso={page.startsAt.toISOString()} minutes={page.minutes} /> <span className="whitespace-nowrap">{say(book.minutesInBrackets, { minutes: page.minutes }, language)}</span>
            </dd>
          </div>
          <div>
            <dt className="sr-only">{book.priceLabel}</dt>
            <dd className="font-medium">{priceSaid(said, page.totalCents, page.minutes, page.offer.currency, rough(page.totalCents, page.offer.currency))}</dd>
          </div>
        </dl>
      )}
      <RequestBox profile={profile} asked={{ kept }} here={here} now={now} />
    </SitePage>
  );
}

/**
 * The summary a member sees before booking with their membership time. The call is booked at once. What it shows is gathered and worded where the phone app's address gets it too (src/lib/membership/member-page.ts, book-words.ts).
 *
 * In the reader's language (plans/171, part 4, piece 4c): its own sentences (the areas "member-book" and "member-book-terms"), and the ones it shares with the request box (the area "booking").
 */
async function MemberBook(props: { profile: { userId: string; handle: string; displayName: string }; heading: HostHeading; person: { id: string }; minutes: number; startsAt: Date; now: Date; problem: string | null; here: string }) {
  const { profile, person, minutes, startsAt, now, problem } = props;
  const back = `/h/${profile.handle}?mlength=${minutes || ""}#member`;
  const page = await gatherMemberBook(person, profile, minutes, startsAt, now);
  const language = await viewerLanguage();
  const said = bookSaid(language);
  const { book } = said;
  const member = memberBookSaidIn(language);
  if (page.kind === "gone" || page.kind === "too_soon") {
    return (
      <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
        {/* Only too close (plans/101-booking-on-short-notice.md, rule 9): the reason is said. */}
        <h1 className="text-2xl font-semibold">{page.kind === "too_soon" ? book.tooSoonTitle : book.gone}</h1>
        {page.kind === "too_soon" && <p className="mt-4">{tooSoonWhySaid(said, profile.displayName, page.noticeMinutes)}</p>}
        {problem && (
          <p role="alert" className="mt-4 rounded border border-red-600 p-3">
            {problem}
          </p>
        )}
        <p className="mt-4">
          <Link href={`/h/${profile.handle}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
            {book.chooseAnother}
          </Link>
        </p>
      </SitePage>
    );
  }
  if (page.kind === "confirm_id") return <ConfirmIdFirst reason="host" hostName={profile.displayName} next={props.here} said={said} />;
  const { view, cents } = page;
  const { month, offer } = view;

  return (
    <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
      <p className="text-sm">
        <Link href={back} className="inline-flex min-h-11 items-center underline underline-offset-2">
          {book.otherTimes}
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold">{member.title(profile.displayName)}</h1>
      <BookingHeading heading={props.heading} />

      {problem && (
        <p role="alert" className="mt-4 rounded border border-red-600 p-3">
          {problem}
        </p>
      )}

      <dl className="mt-6 space-y-2">
        <div>
          <dt className="sr-only">{book.when}</dt>
          <dd className="font-medium">
            <LocalTime iso={startsAt.toISOString()} minutes={minutes} /> <span className="whitespace-nowrap">{say(book.minutesInBrackets, { minutes }, language)}</span>{page.membersOnly ? ` · ${member.membersOnly}` : ""}
          </dd>
        </div>
        <div>
          <dt className="text-sm opacity-70">{member.paidLabel}</dt>
          <dd className="font-medium">{member.paid(minutes, cents, view.freeCents, month.currency)}</dd>
        </div>
      </dl>

      <section className="mt-6 rounded border border-neutral-400 p-4">
        <h2 className="font-semibold">{member.pointsTitle}</h2>
        <ul className="mt-2 list-disc space-y-1 ps-5">
          {member.points({ hostName: profile.displayName, minutes, heldCents: month.status === "held" ? month.totalCents : null, currency: month.currency, freeCancelMinutes: offer.freeCancelMinutes, monthEndsAt: view.monthEndsAt, cancelPassed: page.cancelPassed, hostToo: page.hostToo }).map((point, at) => (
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
        {/* The month this page showed: a press on a page left open never books from another month. */}
        <input type="hidden" name="seenMonth" value={month.id} />
        {/* The version of the words above about the call's charge: the booking records it, and is only ever held to these words. */}
        <input type="hidden" name="wordsVersion" value={CARD_CONSENT_VERSION} />
        <button type="submit" className="w-full rounded bg-blue-600 px-4 py-2 font-medium text-white">
          {member.button}
        </button>
      </form>
    </SitePage>
  );
}
