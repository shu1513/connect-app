import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { SitePage } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import { listCalls } from "@/lib/home/list-calls";
import { viewerLanguage } from "@/lib/language";
import { unsentEarnings } from "@/lib/payments/collect";
import { earningsSaidIn } from "@/lib/payments/earnings-said";
import { EARNINGS_WEB_WORDS } from "@/lib/payments/earnings-web-words";
import { sharesText, shareText } from "@/lib/payments/own-money";
import { readyLinked } from "@/lib/payments/ready-link";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { EarningWhat } from "../earning-what";

/**
 * What a host's ready money is from (plans/186-collect-on-home.md): the page that "5 calls" on her Home page
 * opens. Each call with its time, the person, her share and the way to the call's own page; what has no call (a
 * tip, a contribution, a membership month) is named as the earnings box names it. Nothing is collected here.
 */
export default async function ReadyPage() {
  const user = await requireUser("/host/ready");
  const language = await viewerLanguage();
  const now = new Date();
  const web = words(language, "earnings-web");
  const said = earningsSaidIn(language, { said: web, english: EARNINGS_WEB_WORDS });
  const W = words(language, "call");
  const ready = (await unsentEarnings(now, user.id)).filter((one) => one.heldBack === null);
  // Who each call was with, named in the one place that decides how a person is named (list-calls.ts).
  const rowOf = new Map((await listCalls(user.id, ready.flatMap((one) => (one.call ? [one.call] : [])), now, language)).map((row) => [row.id, row]));
  const plainLink = "inline-flex min-h-11 items-center underline underline-offset-2";

  return (
    <SitePage className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
      <p className="text-sm">
        <Link href="/" className={plainLink}>
          {W.toHome}
        </Link>
      </p>
      <h1 className={`${warm.title} mt-2`} data-ready-title>
        {readyLinked(said.ready, sharesText(ready), []).stressed}
      </h1>

      {ready.length > 0 && (
        <div className="mt-6 overflow-x-auto" data-ready-list>
          <table className="w-full text-start text-sm">
            <thead className="border-b border-neutral-400">
              <tr className="text-start">
                <th className="py-2 pe-4 font-medium">{W.headStarted}</th>
                <th className="py-2 pe-4 font-medium">{W.headWith}</th>
                <th className="py-2 pe-4 font-medium">{web.myShare}</th>
                <th className="py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {ready.map((one) => (
                <tr key={one.payment.id} className="border-b border-neutral-300/40" data-ready-row={one.call && !one.addedTime ? "call" : "other"}>
                  {one.call && !one.addedTime ? (
                    <>
                      <td className="py-2 pe-4" data-cell="when">
                        <LocalTime iso={one.call.startsAt.toISOString()} year />
                      </td>
                      <td className="py-2 pe-4" data-cell="with">
                        {rowOf.get(one.call.id)?.name ?? words(language, "small").unknown}
                      </td>
                    </>
                  ) : (
                    // What has no call of its own to show: named as the earnings box names it (a tip leads to the call it was given for).
                    <td className="py-2 pe-4" colSpan={2} data-cell="what">
                      <EarningWhat earning={one} line={said.line} web={said.line.webNames!} />
                    </td>
                  )}
                  <td className="py-2 pe-4" data-cell="share">
                    {shareText(one.shareCents, one.payment.currency, one.own)}
                  </td>
                  <td className="whitespace-nowrap" data-cell="link">
                    {one.call && !one.addedTime ? (
                      <Link href={`/calls/${one.call.id}/results`} className={plainLink}>
                        {W.rowDetails}
                      </Link>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-4 text-sm">
        <Link href="/calls" className={plainLink}>
          {web.allCalls}
        </Link>
      </p>
    </SitePage>
  );
}
