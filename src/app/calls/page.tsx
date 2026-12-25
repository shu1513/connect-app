import type { Metadata } from "next";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { SitePage } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import { listCalls, pastCallRows } from "@/lib/home/list-calls";
import { plainCharge } from "@/lib/home/payment-line";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { refundStatusOf } from "@/lib/refunds/requests";
import { ownRatingsOf } from "@/lib/ratings/ratings";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "home").pastCalls };
}

// What a call's money line says changes as charges and refunds happen: always built fresh.
export const dynamic = "force-dynamic";

/**
 * "Past calls" (plans/36, decision 7): this person's calls that are over, the newest first. It
 * holds exactly the calls the home page does not: cancelled, ended with a report, or with their
 * booked end passed. Never a call the person is not part of.
 *
 * "My rating" (plans/69-home-page-in-order.md, decision 5): the stars this person gave, or "Rate" while the call
 * can still be rated, or nothing. Never what the other person gave.
 *
 * In the reader's language (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2k): the area "call",
 * with "Past calls" itself and "Unknown" from the areas that held them already.
 */
export default async function PastCallsPage(props: PageProps<"/calls">) {
  const user = await requireUser("/calls");
  const query = await props.searchParams;
  const page = typeof query.page === "string" && /^[1-9]\d{0,3}$/.test(query.page) ? Number(query.page) : 1;
  const now = new Date();
  const language = await viewerLanguage();
  const W = words(language, "call");

  // Which calls, and whether there are older ones: asked in one place, for this page and the phone app (list-calls.ts).
  const { calls, older } = await pastCallRows(user.id, page, now);

  // Each call described in the one place that decides who is named how and what the money line says, for this
  // page, the home page and the phone app alike.
  const rowOf = new Map((await listCalls(user.id, calls, now, language)).map((row) => [row.id, row]));
  const ratingOf = await ownRatingsOf(user.id, calls, now);
  const pageLink = (n: number) => (n === 1 ? "/calls" : `/calls?page=${n}`);
  const plainLink = "inline-flex min-h-11 items-center underline underline-offset-2";
  // Less to read (the founder, 21 December 2026): a row says only what is not ordinary. Which side the person was on
  // stands only in a list that holds both sides; "Finished" and a plain "Charged $50.00" are not said (the amount is
  // under "Details"); a cancelled call, a refund, a hold, money not paid and "needs review" keep their words.
  const bothSides = calls.some((call) => call.hostId === user.id) && calls.some((call) => call.hostId !== user.id);
  // (Told by the money line's own sentence, as it is said to this reader: the line is not English for everyone.)
  const plain = plainCharge(words(language, "payment-line"));
  const moneyOf = (call: (typeof calls)[number]) => {
    const line = rowOf.get(call.id)?.payment ?? "";
    return !call.cancelledAt && plain.test(line) ? "" : line;
  };
  // A refund request's short status, for both people of the call (the founder, 24 December 2026): "Refund requested"
  // while it waits, then "Full refund", "Partial refund" or "No refund". A cancelled call keeps "Cancelled".
  const refundOf = await refundStatusOf(calls.map((call) => call.id), language);
  const statusOf = (call: (typeof calls)[number]) => (call.cancelledAt ? W.statusCancelled : (refundOf.get(call.id) ?? null));
  const anyStatus = calls.some((call) => statusOf(call) !== null);
  const anyMoney = calls.some((call) => moneyOf(call) !== "");

  return (
    <SitePage className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
      <p className="text-sm">
        <Link href="/" className={plainLink}>
          {W.toHome}
        </Link>
      </p>
      <h1 className={`${warm.title} mt-2`}>{words(language, "home").pastCalls}</h1>

      {calls.length === 0 ? (
        <p className="mt-6 text-sm opacity-70">{page === 1 ? W.noPast : W.noMore}</p>
      ) : (
        <div className="mt-6 overflow-x-auto" data-calls="earlier">
          {/* Under 640 pixels wide the styles draw each row as a small card (warm-ui.css); each call is on the page once (plans/75, part 3). */}
          {/* A heading cell stands in the middle by itself unless it is told its side: "left" on the table told it, "start" does not. */}
          <table className={`${warm.calls} w-full text-start text-sm [&_th]:text-start`}>
            <thead className="border-b border-neutral-400">
              <tr>
                <th className="py-2 pe-4 font-medium">{W.headStarted}</th>
                <th className="py-2 pe-4 font-medium">{W.headWith}</th>
                {bothSides ? <th className="py-2 pe-4 font-medium">{W.headRole}</th> : null}
                {anyStatus ? <th className="py-2 pe-4 font-medium">{W.headStatus}</th> : null}
                {anyMoney ? <th className="py-2 pe-4 font-medium">{W.headPayment}</th> : null}
                <th className="py-2 pe-4 font-medium">{W.headRating}</th>
                <th className="py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {calls.map((call) => {
                const rating = ratingOf.get(call.id);
                return (
                <tr key={call.id} className="border-b border-neutral-300/40" data-call={call.id}>
                  <td className="py-2 pe-4" data-cell="when">
                    <LocalTime iso={call.startsAt.toISOString()} year />
                  </td>
                  <td className="py-2 pe-4" data-cell="with">{rowOf.get(call.id)?.name ?? words(language, "small").unknown}</td>
                  {bothSides ? <td className="py-2 pe-4" data-cell="role">{call.hostId === user.id ? W.roleHost : W.roleCustomer}</td> : null}
                  {anyStatus ? <td className="py-2 pe-4" data-cell="status" data-refund-status={refundOf.has(call.id) && !call.cancelledAt ? "" : undefined}>{statusOf(call)}</td> : null}
                  {anyMoney ? <td className="py-2 pe-4" data-cell="payment">{moneyOf(call) || null}</td> : null}
                  <td className="pe-4 whitespace-nowrap" data-cell="rating" data-own-rating={rating === "open" ? "open" : (rating?.stars ?? "")}>
                    {rating === "open" ? (
                      <Link href={`/calls/${call.id}/results`} className={plainLink}>
                        {W.rate}
                      </Link>
                    ) : rating ? (
                      say(W.stars, { stars: rating.stars }, language)
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap" data-cell="link">
                    <Link href={`/calls/${call.id}/results`} className={plainLink}>
                      {W.rowDetails}
                    </Link>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {(page > 1 || older) && (
        <p className="mt-4 flex flex-wrap gap-x-6 text-sm">
          {page > 1 && (
            <Link href={pageLink(page - 1)} className={plainLink}>
              {W.newer}
            </Link>
          )}
          {older && (
            <Link href={pageLink(page + 1)} className={plainLink}>
              {W.older}
            </Link>
          )}
        </p>
      )}
    </SitePage>
  );
}
