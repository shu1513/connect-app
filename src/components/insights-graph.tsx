import Link from "next/link";
import { endSide, followerLineSaid, GRAPH, graphPoints, graphSaidIn, type FollowerGraph } from "@/lib/follows/graph-rules";
import { countSaid, graphDaySaid, insightsDay, numberSaid, requestsSaid, type InsightsSaid } from "@/lib/home/insights-words";
import { barParts, crowdedNumber, RESULTS, type ChartDay } from "@/lib/posts/result-rules";
import { totalSaid, totalsAbout, type TotalPart } from "@/lib/posts/words";
import { words as areaWords } from "@/words/areas";
import { AboutPop } from "./about-pop";
import { Sentence } from "./sentence";

/** The bars' two colours: her requests, and the part of them that came from a post (the colour the post dots had). */
const GREEN = "#0f766e";
const WARM = "#9a3412";
/** The mark of a change of her price: a small dark diamond, under its day and in front of its line of words. */
const diamond = "inline-block h-[7px] w-[7px] shrink-0 rotate-45 bg-[#44403c]";
/** One part of the line of words under the graph, with its dot in front of it. */
const part = "whitespace-nowrap before:inline-block before:w-[1em] before:text-center before:font-normal before:text-[#57534e] before:content-['·']";

/**
 * The line right under the heading "Last 30 days", over the graph (part 6): "9 hours 30 minutes talked · $412.50
 * earned · 12 members · $300.00 a month". Each amount stands out; in a narrow column the line breaks between its parts, and no line
 * starts with a dot (as in the line of requests below). At its end a small "i": a press says what the numbers
 * count. Nothing without a part to say.
 *
 * `said`: the area "insights" in the reader's language (plans/171, piece 3u), here and in the graph below. Each part
 * is one sentence with its amount in it. The parts about her members and the line that names tips are two areas of
 * their own (part 4, piece 4d: "insights-members", and "insights-web", which only the website reads).
 */
export function InsightsTotals({ totals: counted, members, tips, said, close }: { totals: ReadonlyArray<TotalPart>; members: ReadonlyArray<TotalPart>; tips: boolean; said: InsightsSaid; /** What a screen reader hears for the ✕ of the "i", in the reader's language. */ close: string }) {
  const totals = [...counted, ...members];
  if (totals.length === 0) return null;
  const more = { members: areaWords(said.language, "insights-members"), tips: areaWords(said.language, "insights-web") };
  const about = totalsAbout(totals, RESULTS.chartDays, tips, said, more);
  return (
    // (No paragraph: the "i" brings its little box with it, and a box cannot stand inside a paragraph. Positioned: that box hangs under this line, and greys out nothing (the founder, 23 December 2026). Cut at the sides only, where the first dot is pulled out of sight: the "i" is taller than the line.)
    <div className="relative mt-1 overflow-x-clip text-sm" data-insights-totals>
      <div className="-ms-[1em] flex flex-wrap items-center">
        {totals.map((one) => (
          <span key={one.kind} className={part} data-total={one.word}>
            <Sentence parts={totalSaid(one, said, more)} />
          </span>
        ))}
        {about.length > 0 && <AboutPop label={said.words.about} lines={about} close={close} />}
      </div>
    </div>
  );
}

/**
 * The one graph of a host's numbers (plans/161-post-results.md, part 5): in its upper part the line of how many
 * people followed her at the end of each of the last 30 days, with the first and the last number at its ends; in
 * its lower part one bar a day for the requests she got, with the number over it. Both stand in one frame over the
 * same 30 days, a day's point exactly over the middle of that day's bar, and each has its own room, so the line
 * and the bars never touch. The lower part of a bar, in the warm colour, is the requests of that day that came from
 * a post. A plain drawing: no chart library.
 *
 * A change of her own price (F20) is a small diamond under its day, in a narrow room of its own above the dates,
 * and one line under the graph that is always there to read: "Dec 5 · $50.00 → $60.00 for 30 minutes". Nothing to
 * press. Without a change there is no such room.
 *
 * A part with nothing to show is not there: no line for a host nobody followed on any of the days (`graph` null),
 * no bars and no baseline without a request. Whoever draws this has seen that one of the two is there. Someone who
 * cannot see the drawing is told both parts in words; a day says its numbers under the pointer.
 */
export function InsightsGraph({
  graph,
  days,
  fromPosts,
  fromNow,
  prices,
  followersHref,
  said: words,
}: {
  graph: FollowerGraph | null;
  days: ChartDay[];
  fromPosts: number;
  fromNow: number;
  prices: ReadonlyArray<{ day: string; line: string; said: string }>;
  /** Where the sentence about her followers leads: her list of followers. */
  followersHref: string;
  said: InsightsSaid;
}) {
  const total = days.reduce((sum, day) => sum + day.requests, 0);
  const counts = days.map((day) => day.requests);
  const most = Math.max(0, ...counts);
  const points = graph ? graphPoints(graph.days) : [];
  // Her followers in words, and the sentence about them under the graph, are their own sentences (the area "people"), in the reader's language.
  const people = areaWords(words.language, "people");
  const said = [graph ? graphSaidIn(people, graph.days, words.language) : null, total > 0 ? requestsSaid(total, fromPosts, fromNow, days, words) : null].filter(Boolean).join(" ");
  // A number at an end of the line: over the end, or under it where the line beside it is higher. (The drawing
  // runs from the left in every language, so its first number stands at the left and its last at the right.)
  const end = (followers: number, y: number, which: "first" | "last") => (
    <span
      className={`absolute text-xs leading-none text-[#57534e] ${which === "first" ? "left-0" : "right-0"} ${endSide(points, which) === "over" ? "-mt-1.5 -translate-y-full" : "mt-1.5"}`}
      style={{ top: `${(y / GRAPH.height) * 100}%` }}
      data-followers-end={which}
    >
      {numberSaid(followers, words.language)}
    </span>
  );
  return (
    <figure data-insights-graph>
      {/* A graph with time along the bottom runs from the left in every language (plans/171, part 6, rule 2): the
          drawing, the price marks under its days and the two dates at its ends say so (`dir="ltr"`). The words
          under it turn with the page. */}
      <div className="relative" role="img" aria-label={said} dir="ltr">
        {graph && (
          // Room over and under the line for the two numbers.
          <div className="py-5" data-graph-line>
            <div className="relative h-16">
              <svg viewBox={`0 0 ${GRAPH.width} ${GRAPH.height}`} preserveAspectRatio="none" className="h-full w-full overflow-visible" aria-hidden>
                <polyline points={points.map((point) => `${point.x},${point.y}`).join(" ")} fill="none" stroke={GREEN} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </svg>
              {end(graph.days[0].followers, points[0].y, "first")}
              {end(graph.days[graph.days.length - 1].followers, points[points.length - 1].y, "last")}
            </div>
          </div>
        )}
        {total > 0 && (
          <div className="flex" aria-hidden data-graph-bars>
            {days.map((day, index) => {
              const { whole, warm } = barParts(day.requests, day.fromPosts, most);
              return (
                // Room for the tallest bar and the number over it. The line under the bars is each column's own, so it runs unbroken.
                <div key={day.day} className="flex min-w-0 flex-1 flex-col items-center justify-end border-b border-[#a8a29e] px-px" style={{ height: RESULTS.barPixels + 14 }}>
                  {day.requests > 0 && (
                    <>
                      {/* A number too wide for a phone's column beside another day's is left out there: it would run into it. */}
                      <span className={`text-[9px] leading-none tracking-tighter whitespace-nowrap text-[#57534e] ${crowdedNumber(counts, index) ? "max-sm:hidden" : ""}`}>{day.requests}</span>
                      <span className="mt-[2px] block w-full overflow-hidden rounded-t-[2px]" style={{ height: whole }}>
                        <span className="block" style={{ height: whole - warm, backgroundColor: GREEN }} />
                        <span className="block" style={{ height: warm, backgroundColor: WARM }} />
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {/* One unseen column a day, over both parts: the day's numbers under the pointer. */}
        <div className="absolute inset-0 flex" aria-hidden>
          {days.map((day, index) => (
            <span
              key={day.day}
              className="flex-1"
              title={graphDaySaid(day.day, graph ? graph.days[index].followers : null, day.requests, day.fromPosts, words) ?? undefined}
              data-graph-day={day.day}
              data-followers={graph ? graph.days[index].followers : undefined}
              data-requests={day.requests}
              data-from-posts={day.fromPosts}
            />
          ))}
        </div>
      </div>
      {prices.length > 0 && (
        <div className="mt-1 flex h-3 items-center" aria-hidden dir="ltr" data-graph-prices>
          {days.map((day) => (
            // One mark a day, also for a day with two changes: on a phone a day's column has no room for two. Each change has its own line below.
            <span key={day.day} className="flex min-w-0 flex-1 items-center justify-center">
              {prices.some((price) => price.day === day.day) && <span className={diamond} data-price-mark={day.day} />}
            </span>
          ))}
        </div>
      )}
      <div className="mt-1 flex justify-between text-xs text-[#78716c]" aria-hidden dir="ltr">
        {/* A day drawn alone: written the reader's way at once. */}
        <span>{days[0] && insightsDay(days[0].day, words)}</span>
        <span>{days.length > 0 && insightsDay(days[days.length - 1].day, words)}</span>
      </div>
      <figcaption className="mt-2 text-sm">
        {prices.map((price, index) => (
          <p key={index} className="flex items-center gap-x-2 text-[#57534e]" data-price-line>
            <span aria-hidden className={diamond} />
            <span aria-hidden>{price.line}</span>
            <span className="sr-only">{price.said}</span>
          </p>
        ))}
        {graph && (
          <p className={`-mb-2 ${prices.length > 0 ? "" : "-mt-2"}`}>
            <Link href={followersHref} className="inline-flex min-h-11 items-center font-bold underline-offset-2 hover:underline" data-followers-line>
              {followerLineSaid(people, graph, words.language)}
            </Link>
          </p>
        )}
        {/* Never "0 requests", and never "0 from posts". In a narrow column the line breaks between its parts, and no
            line starts with a dot: every part brings its dot in front of it, and the row is pulled toward its start by a dot's
            width, so the first dot of each line is cut off (as under a post, src/components/result-line.tsx). */}
        {total > 0 && (
          <p className="overflow-hidden" data-requests-line>
            <span className="-ms-[1em] flex flex-wrap items-center">
              <span className={`${part} font-bold`} data-results-total={total}>
                {countSaid("requests", total, words)}
              </span>
              {fromPosts > 0 && (
                <span className={`${part} text-[#57534e]`} data-from-posts-total={fromPosts}>
                  <span aria-hidden className="me-1 inline-block h-2 w-2 rounded-[1px]" style={{ backgroundColor: WARM }} />
                  {countSaid("fromPosts", fromPosts, words)}
                </span>
              )}
              {fromNow > 0 && (
                <span className={`${part} text-[#57534e]`} data-from-now-total={fromNow}>
                  {countSaid("fromNow", fromNow, words)}
                </span>
              )}
            </span>
          </p>
        )}
      </figcaption>
    </figure>
  );
}
