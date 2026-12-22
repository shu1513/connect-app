import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SitePage } from "@/components/site-page";
import { formatMoney } from "@/lib/payments/access";
import { basedInLine, COLUMNS, MONTH_NAMES, movesInYear, PAID_FOR, readYear, sourcesShown, statementFor, statementYears } from "@/lib/payments/statement";
import { requireUser } from "@/lib/session";
import { APP_NAME } from "@/lib/home/app-name";

export const metadata: Metadata = { title: "Yearly statement" };
export const dynamic = "force-dynamic";

/**
 * A host's statement of one calendar year (plans/46, part 5): a page made for printing, and a link to the same
 * numbers as a file for a spreadsheet. A summary for her own records, not a tax form.
 */
export default async function StatementPage(props: PageProps<"/host/statement">) {
  const user = await requireUser("/host/statement");
  const years = await statementYears(user.id, new Date());
  if (!years) redirect("/host");
  const query = await props.searchParams;
  // Last year's is the one a host comes for in January; before a first full year, this year's.
  const year = readYear(query.year, years.first, years.last) ?? Math.max(years.first, years.last - 1);
  const statement = await statementFor(user.id, year);
  // A year in which she moved to another country says so, with the day (plans/83, part 2).
  const based = basedInLine(await movesInYear(user.id, year));
  const all = Array.from({ length: years.last - years.first + 1 }, (_, index) => years.last - index);
  const cell = "border border-neutral-400 px-2 py-1 text-right tabular-nums";
  const head = "border border-neutral-400 px-2 py-1 text-left align-bottom";

  // What each column means: folded on the screen, written out on a printed page (21 December 2026).
  const columns = (
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
        <li>
          <strong>Paid by customers:</strong> what was charged to your customers. A member&apos;s month is counted when the member paid it. A tip is counted as the customer paid it; its payment fee is part of that.
        </li>
        <li>
          <strong>Given back:</strong> refunds, in the month the refund was written into our books. A payment of December given back in January is in two different years.
        </li>
        <li>
          <strong>{`Carried by ${APP_NAME}:`}</strong>{` what ${APP_NAME} paid itself after you had collected your share. Two things are in it: a refund of a contribution or a tip that ${APP_NAME} once gave from its own money without touching your share (such a refund now lowers your share, and you owe that part back), and what ${APP_NAME} decided not to take back from you of a share you owed back (after a refund, or after a bank dispute that was lost), in the month it decided so. If ${APP_NAME} later takes such a decision off its books again (the bank decided for you after all, say), that shows as a minus.`}
        </li>
        <li>
          <strong>{`${APP_NAME}'s fees:`}</strong>{` the fee on calls, memberships and contributions: Stripe's payment processing fee and ${APP_NAME}'s fee for hosting together. A fee we returned with a refund is taken off again, so a month can show a minus.`}
        </li>
        <li>
          <strong>Payment fees on tips:</strong> the card payment fee that is part of what your customers paid for tips.
        </li>
        <li>
          <strong>Your share:</strong>{` what you earned, after refunds. For a member's month it is counted as the calls happen, or when unused time runs out, so it can fall in a later month than the payment. (If your earnings wait in your own Stripe account, a member's month is counted whole in the month the member paid it.) A refund of a call lowers it, also when ${APP_NAME} then does not take the money back from you. A refund of a contribution or a tip lowers it in the same way (one that ${APP_NAME} once paid from its own money did not; that is in "Carried by ${APP_NAME}"). These columns are a record of the year, not a balance: what is still owed to you, or by you, is on your Hosting page under "Your earnings".`}
        </li>
        <li>
          <strong>Sent to you:</strong>{` what ${APP_NAME} sent to your payout account when you collected, after the collection charge. Nothing is taken off here for money that went back later.`}
        </li>
        <li>
          <strong>Taken back or paid back:</strong>{` what went back from you after it had been sent: a share taken back out of a transfer (after a lost bank dispute, or after a refund ${APP_NAME} gave once you had collected), or what you paid back to ${APP_NAME} yourself. (If your earnings wait in your own Stripe account, also a share that was taken out of that account after a lost bank dispute, before you had collected it.) It is counted in the month ${APP_NAME} wrote it into its books, which can be later than the day the money moved (a payment you made on 31 December and we recorded on 2 January is in January).`}
        </li>
        <li>
          <strong>Collection charges:</strong>{` the charge taken for each collection, yours or one ${APP_NAME} started for you. It is already off "Sent to you".`}
        </li>
        <li>
          <strong>Not included:</strong> the payment itself that a customer&apos;s bank took back in a dispute (it is not in &quot;Given back&quot;). If you had one, ask us for the
          amounts.
        </li>
      </ul>
  );
  return (
    <SitePage className="mx-auto w-full max-w-5xl px-4 py-10">
      <p className="text-sm print:hidden">
        <Link href="/host" className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← Hosting
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold" data-statement-year={year}>
        Your statement for {year}
      </h1>
      <p className="mt-1 text-sm">{user.name}</p>
      {based ? (
        <p className="mt-1 text-sm" data-statement-based>
          {based}
        </p>
      ) : null}
      <p className="mt-3 rounded border border-neutral-400 p-3 text-sm">
        <strong>This is a summary for your own records. It is not a tax form.</strong>{` You are responsible for reporting your own earnings. All amounts are in US dollars. Each amount is counted in the month it was written into ${APP_NAME}'s books, by the clock in UTC; that can be a little after your customer's bank moved the money, and it is not the day your own bank paid you.`}
      </p>
      <p className="mt-3 text-sm print:hidden">
        Year:{" "}
        {all.map((one) => (
          <Link key={one} href={`/host/statement?year=${one}`} className={`mr-3 underline underline-offset-2 ${one === year ? "font-bold" : ""}`} aria-current={one === year ? "page" : undefined}>
            {one}
          </Link>
        ))}
        <a href={`/host/statement/csv?year=${year}`} className="ml-2 underline underline-offset-2" data-statement-file>
          Download {year} as a file for a spreadsheet
        </a>
        <span className="ml-3 opacity-70">To keep a copy of this page, print it or save it as a PDF from your browser.</span>
      </p>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-sm" data-statement>
          <thead>
            <tr>
              <th scope="col" className={head}>
                Month
              </th>
              {COLUMNS.map((column) => (
                <th key={column.key} scope="col" className={head}>
                  {column.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {statement.months.map((sums, index) => (
              <tr key={MONTH_NAMES[index]}>
                <th scope="row" className={`${head} font-normal`}>
                  {MONTH_NAMES[index]}
                </th>
                {COLUMNS.map((column) => (
                  <td key={column.key} className={cell}>
                    {formatMoney(sums[column.key])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr data-statement-total>
              <th scope="row" className={head}>
                Year {year}
              </th>
              {COLUMNS.map((column) => (
                <td key={column.key} className={`${cell} font-bold`} data-total={column.key}>
                  {formatMoney(statement.total[column.key])}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>

      <h2 className="mt-6 text-lg font-semibold">What customers paid for</h2>
      <ul className="mt-2 list-disc pl-5 text-sm">
        {sourcesShown(statement).map((source) => (
          <li key={source} data-paid-by={source}>
            {PAID_FOR[source]}: {formatMoney(statement.paidBy[source])}
          </li>
        ))}
      </ul>

      {/* Folded (the founder, 21 December 2026: less to read). Nothing is dropped: a press opens it, and a printed page has it written out. */}
      <details className="mt-6 print:hidden" data-columns-fold>
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-lg font-semibold">What the columns mean</summary>
        {columns}
      </details>
      <div className="mt-6 hidden print:block">
        <h2 className="text-lg font-semibold">What the columns mean</h2>
        {columns}
      </div>
    </SitePage>
  );
}
