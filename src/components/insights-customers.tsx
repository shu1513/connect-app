"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type CustomerRow = { id: string; name: string; href: string | null; member: boolean; earned: string | null; talked: string | null; calls: string | null };

/**
 * "Your customers" on "Insights" (plans/161-post-results.md, part 7): the people she earned from or talked with in
 * the graph's days. `rows` come with the one she earned the most from first; `byTime` is the same list by the time
 * talked, as places in `rows`. The first few are shown, and "Show all 23" brings the rest. Each time the page is
 * opened it starts with "Most earned". The two-way choice is only there with more than one person.
 *
 * Both words of the choice stay buttons, so a keyboard keeps its place on the one that was pressed; and after
 * "Show all" the place moves to the first row that came, since the button itself is gone.
 */
export function InsightsCustomers({
  rows,
  byTime,
  shown,
  words,
}: {
  rows: ReadonlyArray<CustomerRow>;
  byTime: ReadonlyArray<number>;
  shown: number;
  words: { title: string; byEarned: string; byTime: string; member: string; earned: string; talked: string; showAll: string };
}) {
  const [order, setOrder] = useState<"earned" | "time">("earned");
  const [all, setAll] = useState(false);
  const firstNew = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (all) firstNew.current?.focus();
  }, [all]);
  if (rows.length === 0) return null;
  const ordered = order === "earned" ? rows : byTime.map((at) => rows[at]);
  const listed = all ? ordered : ordered.slice(0, shown);
  const dot = <span className="text-[#57534e]"> · </span>;
  const choice = (which: "earned" | "time", label: string) => (
    <button
      type="button"
      aria-pressed={order === which}
      onClick={() => setOrder(which)}
      className={`inline-flex min-h-11 items-center ${order === which ? "font-bold" : "underline underline-offset-2"}`}
      data-customers-order={which}
      data-customers-chosen={order === which ? which : undefined}
    >
      {label}
    </button>
  );
  return (
    <section className="mt-10 text-sm" data-insights-customers>
      <h2 className="font-bold">{words.title}</h2>
      {rows.length > 1 && (
        <p className="flex min-h-11 items-center gap-x-4">
          {choice("earned", words.byEarned)}
          {choice("time", words.byTime)}
        </p>
      )}
      <ul className={`${rows.length > 1 ? "" : "mt-2"} space-y-3`}>
        {listed.map((one, at) => (
          <li key={one.id} ref={at === shown ? firstNew : undefined} tabIndex={at === shown ? -1 : undefined} className="outline-none" data-customer>
            <span className="block">
              {one.href ? (
                <Link href={one.href} className="underline underline-offset-2">
                  {one.name}
                </Link>
              ) : (
                one.name
              )}
              {one.member && (
                <span className="text-[#57534e]">
                  {" · "}
                  {words.member}
                </span>
              )}
            </span>
            <span className="block">
              {one.earned && (
                <>
                  <strong>{one.earned}</strong> {words.earned}
                </>
              )}
              {one.earned && one.talked && dot}
              {one.talked && (
                <>
                  <strong>{one.talked}</strong> {words.talked}
                </>
              )}
              {one.calls && (
                <span className="text-[#57534e]">
                  {(one.earned || one.talked) && " · "}
                  {one.calls}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      {!all && rows.length > shown && (
        <p>
          <button type="button" onClick={() => setAll(true)} className="inline-flex min-h-11 items-center underline underline-offset-2" data-customers-all>
            {words.showAll}
          </button>
        </p>
      )}
    </section>
  );
}
