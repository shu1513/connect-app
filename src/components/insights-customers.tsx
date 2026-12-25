"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { HostPhoto } from "@/components/host-photo";
import { Sentence } from "@/components/sentence";
import type { SentencePart } from "@/lib/home/sentence-parts";
import { TWO_WORD_BAR } from "@/components/two-word-bar";

/** One part of a row: in one piece, with its dot before it (the way of the line over the graph). */
const part = "whitespace-nowrap before:inline-block before:w-[1em] before:text-center before:font-normal before:text-[#57534e] before:content-['·']";

/** `earned` and `talked`: "$312.40 earned" and "4 hours 15 minutes talked" as sentences in the reader's language, the amount to stand out. */
export type CustomerRow = { id: string; name: string; href: string | null; photoId: string | null; member: boolean; earned: SentencePart[] | null; talked: SentencePart[] | null; calls: string | null };

/**
 * "People I talked with" on "Insights" (plans/161-post-results.md, part 7): the people she earned from or talked
 * with in the graph's days, each with their small round picture, or the first letter of their name. `rows` come with the one she earned the most from first; `byTime` is the same list by the time
 * talked, as places in `rows`. The first few are shown, and "Show all 23" brings the rest. Each time the page is
 * opened it starts with "Most earned". The two-way choice is only there with more than one person.
 *
 * The choice is one bar with the two words in it (`TWO_WORD_BAR`). Both words stay buttons, so a keyboard keeps its place on the one that was pressed; and after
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
  words: { title: string; byEarned: string; byTime: string; member: string; showAll: string };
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
  const choice = (which: "earned" | "time", label: string) => (
    <button
      type="button"
      aria-pressed={order === which}
      onClick={() => setOrder(which)}
      className={TWO_WORD_BAR.half(order === which, which === "time")}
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
        <div className="mt-3 mb-4">
          <div className={TWO_WORD_BAR.bar} role="group" aria-label={words.title}>
            {choice("earned", words.byEarned)}
            {choice("time", words.byTime)}
          </div>
        </div>
      )}
      <ul className={`${rows.length > 1 ? "" : "mt-2"} space-y-3`}>
        {listed.map((one, at) => (
          <li key={one.id} ref={at === shown ? firstNew : undefined} tabIndex={at === shown ? -1 : undefined} className="flex items-center gap-x-3 outline-none" data-customer>
            <HostPhoto photoId={one.photoId} name={one.name} small />
            <span className="block min-w-0">
            <span className="block break-words">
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
            {/* Each part stays in one piece and brings its dot before it; the row is pulled toward its start by a dot's width and cut there, so a part that begins a line shows none (as the line over the graph does). */}
            <span className="block overflow-x-clip">
              <span className="-ms-[1em] flex flex-wrap">
                {one.earned && (
                  <span className={part}>
                    <Sentence parts={one.earned} />
                  </span>
                )}
                {one.talked && (
                  <span className={part}>
                    <Sentence parts={one.talked} />
                  </span>
                )}
                {one.calls && <span className={`${part} text-[#57534e]`}>{one.calls}</span>}
              </span>
            </span>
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
