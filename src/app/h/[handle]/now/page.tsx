import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BOOK_WORDS, type Part } from "@/lib/booking/book-words";
import { gatherNowPage } from "@/lib/booking/now-page";
import { perMinuteCents } from "@/lib/booking/now-rules";
import { NOW_WORDS, nowPoints, payAfterCardTermsWords, payAfterPoints, payAfterPrice } from "@/lib/booking/now-words";
import { PAY_AFTER_CARD_VERSION } from "@/lib/booking/rules";
import { readNotice } from "@/lib/notice";
import { formatMoney } from "@/lib/payments/access";
import { BookingHeading } from "@/components/host-heading";
import { hostHeading } from "@/lib/profiles/host-page-words";
import { publicProfile } from "@/lib/profiles/profiles";
import { SellerLine } from "@/components/seller-line";
import { ConfirmIdFirst } from "@/components/confirm-id-first";
import { getSignedIn } from "@/lib/session";
import { sendNowRequest } from "./actions";
import { SitePage } from "@/components/site-page";

export const metadata: Metadata = { title: "Call now" };

export const dynamic = "force-dynamic";

/** A sentence given in parts (now-words.ts): stressed words in bold. */
function Sentence({ parts }: { parts: Part[] }) {
  return <>{parts.map((part, index) => (typeof part === "string" ? part : "bold" in part ? <strong key={index}>{part.bold}</strong> : null))}</>;
}

/** The summary a customer sees before asking for a call right now. What it shows is gathered in one place, for this page and for the phone app (now-page.ts). */
export default async function CallNowPage(props: PageProps<"/h/[handle]/now">) {
  const { handle } = await props.params;
  const query = await props.searchParams;
  const profile = await publicProfile(handle);
  if (!profile) notFound();
  const minutes = Number(query.length);
  const here = `/h/${profile.handle}/now?length=${minutes || ""}`;
  const person = await getSignedIn();
  // Someone new, most likely, who came by her link: straight to sign-up, which names her (plans/147-sign-up-to-book.md).
  if (!person || person.closed || !person.emailVerified) redirect(`/signup?next=${encodeURIComponent(here)}`);
  if (!person.welcomed) redirect(`/welcome?next=${encodeURIComponent(here)}`);
  const problem = readNotice(`/h/${profile.handle}/now`, query);
  const page = await gatherNowPage(person, profile, query.length, new Date());

  if (page.kind === "gone") {
    return (
      <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
        <h1 className="text-2xl font-semibold">{NOW_WORDS.goneTitle(profile.displayName)}</h1>
        <p className="mt-4 text-sm">
          <Link href={`/h/${profile.handle}`} className="underline underline-offset-2">
            {NOW_WORDS.goneBack}
          </Link>{" "}
          — you can still ask for a call at a later time there.
        </p>
      </SitePage>
    );
  }
  if (page.kind === "own") {
    return (
      <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
        <h1 className="text-2xl font-semibold">{BOOK_WORDS.ownTitle}</h1>
        <p className="mt-4 text-sm">{BOOK_WORDS.own}</p>
      </SitePage>
    );
  }
  if (page.kind === "confirm_id") return <ConfirmIdFirst reason={page.reason} hostName={profile.displayName} next={here} />;
  const { offer, totalCents: total, paid, idConfirmed, payAfter } = page;
  // A call now that is paid for after the call has no length and no total: its price is shown by the minute (plans/85, decisions 1 and 2).
  const per15 = formatMoney(offer.pricePer15Cents);
  const perMinute = formatMoney(perMinuteCents(offer.pricePer15Cents));

  return (
    <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
      <p className="text-sm">
        <Link href={`/h/${profile.handle}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← Back
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold">{NOW_WORDS.callTitle(profile.displayName)}</h1>
      <BookingHeading heading={hostHeading(profile.displayName, profile.socials[0])} />

      {problem && (
        <p role="alert" className="mt-4 rounded border border-red-600 p-3 text-sm">
          {problem}
        </p>
      )}

      <dl className="mt-6 space-y-2 text-sm">
        {!payAfter && (
          <div>
            <dt className="opacity-70">Length</dt>
            <dd className="font-medium">{minutes} minutes</dd>
          </div>
        )}
        <div>
          <dt className="opacity-70">Price</dt>
          <dd className="font-medium" data-now-price={payAfter ? "by-the-minute" : "total"}>
            {payAfter ? payAfterPrice(per15, perMinute) : BOOK_WORDS.price(total, minutes)}
          </dd>
        </div>
      </dl>

      <section className="mt-6 rounded border border-neutral-400 p-4 text-sm">
        <h2 className="font-semibold">{NOW_WORDS.pointsTitle}</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {(payAfter
            ? payAfterPoints({ hostName: profile.displayName, per15, perMinute, hostToo: page.hostToo, where: "website" })
            : nowPoints({ hostName: profile.displayName, hostToo: page.hostToo, where: "website" })
          ).map((point, index) => (
            <li key={index}>
              <Sentence parts={point} />
            </li>
          ))}
        </ul>
        <SellerLine hostId={profile.userId} name={profile.displayName} />
      </section>

      <form action={sendNowRequest} className="mt-6 space-y-4 text-sm">
        <input type="hidden" name="handle" value={profile.handle} />
        {/* No length is sent for a call that is paid for afterwards; its tick is given for words of its own, and says which. */}
        {payAfter ? <input type="hidden" name="cardTermsVersion" value={PAY_AFTER_CARD_VERSION} /> : <input type="hidden" name="length" value={minutes} />}
        <input type="hidden" name="requestKey" value={randomUUID()} />
        <input type="hidden" name="seenPrice" value={offer.pricePer15Cents} />
        {/* Only a call that costs something has a card box, and such a call is always paid for afterwards. */}
        {payAfter && (
          <label className="flex items-start gap-2">
            <input type="checkbox" name="cardTerms" required className="mt-1" />
            <span>{payAfterCardTermsWords(per15, perMinute)}</span>
          </label>
        )}
        {idConfirmed && <p className="opacity-70">{BOOK_WORDS.idLine(profile.displayName)}</p>}
        <button type="submit" className="rounded bg-green-700 px-4 py-2 font-medium text-white">
          {NOW_WORDS.button(paid)}
        </button>
      </form>
    </SitePage>
  );
}
