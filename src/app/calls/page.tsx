import type { Metadata } from "next";
import Link from "next/link";
import { HostPhoto } from "@/components/host-photo";
import { LocalTime } from "@/components/local-time";
import { RowLink } from "@/components/row-link";
import { SitePage } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import { comingCallRows, listCalls, pastCallRows } from "@/lib/home/list-calls";
import { plainCharge } from "@/lib/home/payment-line";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { refundStatusOf } from "@/lib/refunds/requests";
import { ownRatingsOf } from "@/lib/ratings/ratings";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "call").myCalls };
}

// What a call's money line says changes as charges and refunds happen: always built fresh.
export const dynamic = "force-dynamic";

/**
 * "My calls" (plans/177-automatic-refund-row-and-my-calls.md, part 2; the founder, 25 December 2026): on top
 * "Coming calls", every call of this person's that is not over, the soonest first, also one far ahead that the home
 * page does not load; with none, that part is not drawn. Under it "Past calls" (plans/36, decision 7): the calls
 * that are over, the newest first: cancelled, ended with a report, or with their booked end passed. Never a call
 * the person is not part of. The phone apps' place of the same name shows the same two lists.
 *
 * Each list has its own pages, and turning a page of one leaves the other where it was (`coming` and `page` in the
 * web address). A link from here to a call says where it came from (`from=calls`), so the call's page leads back
 * here and not to the home page.
 *
 * "My rating" (plans/69-home-page-in-order.md, decision 5): the stars this person gave, or "Rate" while the call
 * can still be rated, or nothing. Never what the other person gave.
 *
 * In the reader's language (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2k): the area "call",
 * with "Past calls" itself and "Unknown" from the areas that held them already.
 */
export default async function MyCallsPage(props: PageProps<"/calls">) {
  const user = await requireUser("/calls");
  const query = await props.searchParams;
  // A page number that is not one is read as the first page.
  const pageOf = (value: unknown) => (typeof value === "string" && /^[1-9]\d{0,3}$/.test(value) ? Number(value) : 1);
  const page = pageOf(query.page);
  const comingPage = pageOf(query.coming);
  const now = new Date();
  const language = await viewerLanguage();
  const W = words(language, "call");

  // Which calls, and whether there are older ones: asked in one place, for this page and the phone app (list-calls.ts).
  const [{ calls, older }, { calls: coming, later }] = await Promise.all([pastCallRows(user.id, page, now), comingCallRows(user.id, comingPage, now)]);

  // Each call described in the one place that decides who is named how and what the money line says, for this
  // page, the home page and the phone app alike.
  const rowOf = new Map((await listCalls(user.id, [...coming, ...calls], now, language)).map((row) => [row.id, row]));
  const ratingOf = await ownRatingsOf(user.id, calls, now);
  // Both page numbers stand in every paging link: turning a page of one list leaves the other where it was.
  const pageLink = (comingAt: number, pastAt: number) => {
    const marks = [comingAt > 1 ? `coming=${comingAt}` : "", pastAt > 1 ? `page=${pastAt}` : ""].filter(Boolean);
    return marks.length > 0 ? `/calls?${marks.join("&")}` : "/calls";
  };
  // "Coming calls" is drawn only when there is one. (On a later page that has emptied meanwhile, the way back stays.)
  const comingShown = coming.length > 0 || comingPage > 1;
  const comingBoth = coming.some((call) => call.hostId === user.id) && coming.some((call) => call.hostId !== user.id);
  const home = words(language, "home");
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
      <h1 className={`${warm.title} mt-2`}>{W.myCalls}</h1>

      {comingShown && (
        <section className={`${warm.card} mt-6`} data-calls="coming">
          <h2 className="text-lg font-bold">{W.comingTitle}</h2>
          {coming.length === 0 ? <p className="mt-2 text-sm opacity-70">{W.noMore}</p> : null}
          {/* Each call as the home page draws a coming call: who, when and for how long, and the way to its page. */}
          <ul className="mt-2">
            {coming.map((call) => {
              const row = rowOf.get(call.id);
              if (!row) return null;
              return (
                <li key={call.id} className={`${warm.row} flex items-center gap-3 border-t border-[#e7e5e4] py-3 first:border-t-0`} data-coming-call={call.id}>
                  <HostPhoto photoId={row.photoId} name={row.name} small />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="text-base font-bold">{row.name}</p>
                    <p>
                      {/* A call now that is paid for afterwards has no booked end (plans/85): only its start. */}
                      <LocalTime iso={row.startsAt} minutes={row.noLength ? undefined : row.minutes} />
                    </p>
                    {row.hosting && comingBoth && <p className="text-[#57534e]">{home.hosting}</p>}
                  </div>
                  <RowLink href={`/calls/${call.id}?from=calls`} label={say(home.openNamed, { name: row.name }, language)} />
                </li>
              );
            })}
          </ul>
          {(comingPage > 1 || later) && (
            <p className="mt-2 flex flex-wrap gap-x-6 text-sm">
              {comingPage > 1 && (
                <Link href={pageLink(comingPage - 1, page)} className={plainLink} data-coming-earlier>
                  {W.earlierCalls}
                </Link>
              )}
              {later && (
                <Link href={pageLink(comingPage + 1, page)} className={plainLink} data-coming-later>
                  {W.laterCalls}
                </Link>
              )}
            </p>
          )}
        </section>
      )}

      {/* The heading of the list of past calls. A page with no call at all says only "No past calls yet.". */}
      {(calls.length > 0 || comingShown) && <h2 className="mt-8 text-lg font-bold">{home.pastCalls}</h2>}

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
                      <Link href={`/calls/${call.id}/results?from=calls`} className={plainLink}>
                        {W.rate}
                      </Link>
                    ) : rating ? (
                      say(W.stars, { stars: rating.stars }, language)
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap" data-cell="link">
                    <Link href={`/calls/${call.id}/results?from=calls`} className={plainLink}>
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
            <Link href={pageLink(comingPage, page - 1)} className={plainLink} data-past-newer>
              {W.newer}
            </Link>
          )}
          {older && (
            <Link href={pageLink(comingPage, page + 1)} className={plainLink} data-past-older>
              {W.older}
            </Link>
          )}
        </p>
      )}
    </SitePage>
  );
}
