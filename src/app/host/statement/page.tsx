import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Fragment } from "react";
import { Sentence } from "@/components/sentence";
import { SitePage } from "@/components/site-page";
import { APP_NAME } from "@/lib/home/app-name";
import { monthSaid } from "@/lib/home/day-names";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { viewerLanguage } from "@/lib/language";
import { formatMoney } from "@/lib/payments/access";
import { basedInLine, COLUMNS, columnTitle, meaningValues, movesInYear, paidRowSaid, readYear, sourcesShown, statementsFor, statementYears } from "@/lib/payments/statement";
import { STATEMENT_WORDS } from "@/lib/payments/statement-words";
import { requireUser } from "@/lib/session";
import { signupNameById } from "@/lib/account/display-name";
import { words } from "@/words/areas";

/** The name on the browser's tab, in the reader's language (plans/171, part 3, piece 3j). */
export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "statement").title };
}
export const dynamic = "force-dynamic";

/**
 * A host's statement of one calendar year (plans/46, part 5): a page made for printing, and a link to the same
 * numbers as a file for a spreadsheet. A summary for her own records, not a tax form.
 *
 * Every sentence is the area "statement" in the reader's language (plans/171, part 3, piece 3j); the months are
 * the date helper's. Money is written as everywhere.
 *
 * Amounts of two moneys are never added (plans/182, rule 4; part 12): a host with payments in two moneys has a
 * table for each, under the money's three capital letters. A host with one money has the one table, with no such
 * line over it.
 */
export default async function StatementPage(props: PageProps<"/host/statement">) {
  const user = await requireUser("/host/statement");
  const years = await statementYears(user.id, new Date());
  if (!years) redirect("/host");
  const language = await viewerLanguage();
  const said = words(language, "statement");
  const query = await props.searchParams;
  // Last year's is the one a host comes for in January; before a first full year, this year's.
  const year = readYear(query.year, years.first, years.last) ?? Math.max(years.first, years.last - 1);
  const statements = await statementsFor(user.id, year);
  // A year in which she moved to another country says so, with the day (plans/83, part 2).
  const based = basedInLine(said, await movesInYear(user.id, year), language);
  const all = Array.from({ length: years.last - years.first + 1 }, (_, index) => years.last - index);
  const cell = "border border-neutral-400 px-2 py-1 text-end tabular-nums";
  const head = "border border-neutral-400 px-2 py-1 text-start align-bottom";

  // What each column means: folded on the screen, written out on a printed page (21 December 2026). One sentence
  // for each column, in the columns' order, and a last one for what no column holds.
  const columns = (
      <ul className="mt-2 list-disc space-y-1 ps-5 text-sm">
        {COLUMNS.map((column) => (
          <li key={column.key}>
            <Sentence parts={sentenceParts(said.means[column.key], meaningValues(said.means[column.key], STATEMENT_WORDS.means[column.key], language, words(language, "hosting").app.earnings), {}, language)} />
          </li>
        ))}
        <li>
          <Sentence parts={sentenceParts(said.notIncluded, {}, {}, language)} />
        </li>
      </ul>
  );
  return (
    <SitePage className="mx-auto w-full max-w-5xl px-4 py-10">
      <p className="text-sm print:hidden">
        <Link href="/host" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {said.back}
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold" data-statement-year={year}>
        {say(said.heading, { year }, language)}
      </h1>
      {/* The name she signed up with, not her display name (plans/204-one-display-name.md): a paper for outside the app. */}
      <p className="mt-1 text-sm">{await signupNameById(user.id, user.name)}</p>
      {based ? (
        <p className="mt-1 text-sm" data-statement-based>
          {based}
        </p>
      ) : null}
      <p className="mt-3 rounded border border-neutral-400 p-3 text-sm">
        {/* (With an amount in another money the box names none: plans/182, part 12.) */}
        <Sentence parts={sentenceParts(statements.some((one) => one.currency !== "usd") ? said.noticeMoney : said.notice, { app: APP_NAME }, {}, language)} />
      </p>
      <p className="mt-3 text-sm print:hidden">
        {said.year}{" "}
        {all.map((one) => (
          <Link key={one} href={`/host/statement?year=${one}`} className={`me-3 underline underline-offset-2 ${one === year ? "font-bold" : ""}`} aria-current={one === year ? "page" : undefined}>
            {one}
          </Link>
        ))}
        <a href={`/host/statement/csv?year=${year}`} className="ms-2 underline underline-offset-2" data-statement-file>
          {say(said.download, { year }, language)}
        </a>
        <span className="ms-3 opacity-70">{said.keepCopy}</span>
      </p>

      {statements.map(({ currency, statement }) => (
        <Fragment key={currency}>
          {/* Only where she has two moneys: which money this table is in. (No translated name of a money fits: the three letters are the same in every language.) */}
          {statements.length > 1 ? (
            <h2 className="mt-6 text-lg font-semibold" data-statement-money={currency}>
              {currency.toUpperCase()}
            </h2>
          ) : null}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-sm" data-statement>
              <thead>
                <tr>
                  <th scope="col" className={head}>
                    {said.month}
                  </th>
                  {COLUMNS.map((column) => (
                    <th key={column.key} scope="col" className={head}>
                      {columnTitle(said, column.key, language)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {statement.months.map((sums, index) => (
                  <tr key={index}>
                    {/* A month's name is drawn alone, as a row's name: the date helper writes it in the reader's language. */}
                    <th scope="row" className={`${head} font-normal`}>
                      {monthSaid(index + 1, "long", language)}
                    </th>
                    {COLUMNS.map((column) => (
                      <td key={column.key} className={cell}>
                        {formatMoney(sums[column.key], currency)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr data-statement-total>
                  <th scope="row" className={head}>
                    {say(said.yearRow, { year }, language)}
                  </th>
                  {COLUMNS.map((column) => (
                    <td key={column.key} className={`${cell} font-bold`} data-total={column.key}>
                      {formatMoney(statement.total[column.key], currency)}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>

          <h2 className="mt-6 text-lg font-semibold">{said.paidForHeading}</h2>
          <ul className="mt-2 list-disc ps-5 text-sm">
            {sourcesShown(statement).map((source) => (
              <li key={source} data-paid-by={source}>
                {paidRowSaid(said, source, formatMoney(statement.paidBy[source], currency), language)}
              </li>
            ))}
          </ul>
        </Fragment>
      ))}

      {/* Folded (the founder, 21 December 2026: less to read). Nothing is dropped: a press opens it, and a printed page has it written out. */}
      <details className="mt-6 print:hidden" data-columns-fold>
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-lg font-semibold">{said.columnsMean}</summary>
        {columns}
      </details>
      <div className="mt-6 hidden print:block">
        <h2 className="text-lg font-semibold">{said.columnsMean}</h2>
        {columns}
      </div>
    </SitePage>
  );
}
