import { barPixels, RESULTS, type ChartDay } from "@/lib/posts/result-rules";
import { RESULT_WORDS } from "@/lib/posts/words";

/**
 * The chart on a host's page "Post results" (plans/161-post-results.md, R7): one bar for each of the last 28 days,
 * as tall as the requests sent to her that day, with the number over it; under the line, a dot on each day she
 * posted. Plain boxes, as the week bars of a followed host are (week-bars.tsx): no chart library.
 *
 * It claims nothing about which post brought which request. Someone who cannot see it is told it in one sentence.
 */
export function ResultsChart({ days }: { days: ChartDay[] }) {
  const most = Math.max(0, ...days.map((day) => day.requests));
  const total = days.reduce((sum, day) => sum + day.requests, 0);
  const posted = days.filter((day) => day.posts > 0);
  return (
    <figure className="mt-3" data-results-chart>
      <div role="img" aria-label={RESULT_WORDS.chartSaid(days.length, total, posted.map((day) => day.label))}>
        {/* Room for the tallest bar and the number over it. */}
        <div className="flex items-end gap-[2px] border-b border-[#a8a29e]" style={{ height: RESULTS.barPixels + 14 }}>
          {days.map((day) => (
            <div key={day.day} className="flex min-w-0 flex-1 flex-col items-center justify-end" title={RESULT_WORDS.daySaid(day.label, day.requests, day.posts)} data-results-day={day.day} data-requests={day.requests} data-posts={day.posts}>
              {day.requests > 0 && (
                <>
                  <span className="text-[9px] leading-none text-[#57534e]">{day.requests}</span>
                  <span className="mt-[2px] block w-full rounded-t-[2px] bg-[#0f766e]" style={{ height: barPixels(day.requests, most) }} />
                </>
              )}
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-[2px]">
          {days.map((day) => (
            <span key={day.day} className="flex h-2 min-w-0 flex-1 justify-center">
              {day.posts > 0 && <span className="block h-2 w-2 shrink-0 rounded-full bg-[#9a3412]" />}
            </span>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs text-[#78716c]">
          <span>{days[0]?.label}</span>
          <span>{days[days.length - 1]?.label}</span>
        </div>
      </div>
      {(total > 0 || posted.length > 0) && (
        <figcaption className="mt-2 flex flex-wrap items-center gap-x-4 text-sm">
          {/* Never "0 requests". */}
          {total > 0 && (
            <span className="font-bold" data-results-total={total}>
              {RESULT_WORDS.requests(total)}
            </span>
          )}
          {posted.length > 0 && (
            <span className="inline-flex items-center text-[#57534e]">
              <span aria-hidden className="mr-1 inline-block h-2 w-2 rounded-full bg-[#9a3412]" />
              {RESULT_WORDS.dot}
            </span>
          )}
        </figcaption>
      )}
    </figure>
  );
}
