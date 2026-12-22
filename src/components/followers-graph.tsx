import { endSide, followerLine, GRAPH, GRAPH_WORDS, graphPoints, graphSaid, type FollowerGraph } from "@/lib/follows/graph-rules";

/**
 * The followers graph (plans/161-post-results.md, F3 to F5): a line of how many people followed her at the end of
 * each of the last 28 days, between her lowest and her highest number, with the first and the last number written
 * at its ends, the first and the last day under it, and one line of words ("128 followers · 10 more than 28 days
 * ago"). A plain drawing: no chart library. Each day stands right over the same day of the chart of requests under
 * it, and says its number under the pointer. Someone who cannot see it is told the first and the last number, the
 * lowest and the highest, and each day on which the number changed.
 */
export function FollowersGraph({ graph }: { graph: FollowerGraph }) {
  const { days } = graph;
  const points = graphPoints(days);
  const [first, last] = [days[0], days[days.length - 1]];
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
    <figure data-followers-graph>
      {/* Room over and under the line for the two numbers. */}
      <div className="py-5" role="img" aria-label={graphSaid(days)}>
        <div className="relative h-16">
          <svg viewBox={`0 0 ${GRAPH.width} ${GRAPH.height}`} preserveAspectRatio="none" className="h-full w-full overflow-visible" aria-hidden>
            <polyline points={points.map((point) => `${point.x},${point.y}`).join(" ")} fill="none" stroke="#0f766e" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {end(first.followers, points[0].y, "first")}
          {end(last.followers, points[points.length - 1].y, "last")}
          {/* One unseen column a day, over the line: its number under the pointer. */}
          <div className="absolute inset-0 flex" aria-hidden>
            {days.map((day) => (
              <span key={day.day} className="flex-1" title={GRAPH_WORDS.daySaid(day)} data-followers-day={day.day} data-followers={day.followers} />
            ))}
          </div>
        </div>
      </div>
      <div className="flex justify-between text-xs text-[#78716c]" aria-hidden>
        <span>{first.label}</span>
        <span>{last.label}</span>
      </div>
      <figcaption className="mt-2 text-sm font-bold" data-followers-line>
        {followerLine(graph)}
      </figcaption>
    </figure>
  );
}
