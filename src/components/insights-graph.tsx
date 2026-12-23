import { endSide, followerLine, GRAPH, graphPoints, graphSaid, type FollowerGraph } from "@/lib/follows/graph-rules";
import { barParts, RESULTS, type ChartDay } from "@/lib/posts/result-rules";
import { RESULT_WORDS } from "@/lib/posts/words";

/** The bars' two colours: her requests, and the part of them that came from a post (the colour the post dots had). */
const GREEN = "#0f766e";
const WARM = "#9a3412";

/**
 * The one graph of a host's numbers (plans/161-post-results.md, part 5): in its upper part the line of how many
 * people followed her at the end of each of the last 28 days, with the first and the last number at its ends; in
 * its lower part one bar a day for the requests she got, with the number over it. Both stand in one frame over the
 * same 28 days, a day's point exactly over the middle of that day's bar, and each has its own room, so the line
 * and the bars never touch. The lower part of a bar, in the warm colour, is the requests of that day that came from
 * a post. A plain drawing: no chart library.
 *
 * A part with nothing to show is not there: no line for a host nobody followed on any of the days (`graph` null),
 * no bars and no baseline without a request. Whoever draws this has seen that one of the two is there. Someone who
 * cannot see the drawing is told both parts in words; a day says its numbers under the pointer.
 */
export function InsightsGraph({ graph, days, fromPosts, fromNow }: { graph: FollowerGraph | null; days: ChartDay[]; fromPosts: number; fromNow: number }) {
  const total = days.reduce((sum, day) => sum + day.requests, 0);
  const most = Math.max(0, ...days.map((day) => day.requests));
  const points = graph ? graphPoints(graph.days) : [];
  const said = [graph ? graphSaid(graph.days) : null, total > 0 ? RESULT_WORDS.requestsSaid(total, fromPosts, fromNow, days) : null].filter(Boolean).join(" ");
  // A number at an end of the line: over the end, or under it where the line beside it is higher.
  const end = (followers: number, y: number, which: "first" | "last") => (
    <span
      className={`absolute text-xs leading-none text-[#57534e] ${which === "first" ? "left-0" : "right-0"} ${endSide(points, which) === "over" ? "-mt-1.5 -translate-y-full" : "mt-1.5"}`}
      style={{ top: `${(y / GRAPH.height) * 100}%` }}
      data-followers-end={which}
    >
      {followers.toLocaleString("en-US")}
    </span>
  );
  return (
    <figure data-insights-graph>
      <div className="relative" role="img" aria-label={said}>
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
            {days.map((day) => {
              const { whole, warm } = barParts(day.requests, day.fromPosts, most);
              return (
                // Room for the tallest bar and the number over it. The line under the bars is each column's own, so it runs unbroken.
                <div key={day.day} className="flex min-w-0 flex-1 flex-col items-center justify-end border-b border-[#a8a29e] px-px" style={{ height: RESULTS.barPixels + 14 }}>
                  {day.requests > 0 && (
                    <>
                      <span className="text-[9px] leading-none text-[#57534e]">{day.requests}</span>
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
              title={RESULT_WORDS.graphDay(day.label, graph ? graph.days[index].followers : null, total > 0 ? day.requests : null, day.fromPosts)}
              data-graph-day={day.day}
              data-followers={graph ? graph.days[index].followers : undefined}
              data-requests={day.requests}
              data-from-posts={day.fromPosts}
            />
          ))}
        </div>
      </div>
      <div className="mt-1 flex justify-between text-xs text-[#78716c]" aria-hidden>
        <span>{days[0]?.label}</span>
        <span>{days[days.length - 1]?.label}</span>
      </div>
      <figcaption className="mt-2 text-sm">
        {graph && (
          <p className="font-bold" data-followers-line>
            {followerLine(graph)}
          </p>
        )}
        {/* Never "0 requests", and never "0 from posts". */}
        {total > 0 && (
          <p className="flex flex-wrap items-center gap-x-1.5" data-requests-line>
            <span className="font-bold" data-results-total={total}>
              {RESULT_WORDS.requests(total)}
            </span>
            {fromPosts > 0 && (
              <span className="inline-flex items-center text-[#57534e]" data-from-posts-total={fromPosts}>
                <span aria-hidden className="mr-1.5">
                  ·
                </span>
                <span aria-hidden className="mr-1 inline-block h-2 w-2 rounded-[1px]" style={{ backgroundColor: WARM }} />
                {RESULT_WORDS.fromPosts(fromPosts)}
              </span>
            )}
            {fromNow > 0 && (
              <span className="inline-flex items-center text-[#57534e]" data-from-now-total={fromNow}>
                <span aria-hidden className="mr-1.5">
                  ·
                </span>
                {RESULT_WORDS.fromNow(fromNow)}
              </span>
            )}
          </p>
        )}
      </figcaption>
    </figure>
  );
}
