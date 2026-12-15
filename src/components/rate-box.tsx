import { rateCallAction } from "@/app/calls/[id]/actions";
import { RESULTS_WORDS } from "@/lib/call-page/results-words";
import { StarsSoon } from "./stars-soon";

/**
 * The stars: "How was your call with Sam?", one of five, and "Send rating". They are on the page
 * after a call and on the screen after "End call now", and come the moment a call is over
 * (plans/125-stars-at-once.md; the founder, 14 December 2026: "just like after an uber ride, right
 * away you get the rating box"). Nobody has to rate: the box is simply left alone. Sending leads to
 * the call's page, which says that the rating was saved.
 *
 * `soon`: the call is over and the stars only wait for the video service to say that both have
 * left it, a second or two. Nothing is shown and nothing is said for that moment; the page reads
 * itself again, and the stars appear. (The page that draws this puts no box round it then.)
 */
export function RateBox({ callId, otherName, soon = false }: { callId: string; otherName: string; soon?: boolean }) {
  if (soon) {
    return (
      <span hidden data-stars="soon">
        <StarsSoon />
      </span>
    );
  }
  return (
    <form action={rateCallAction} data-stars="open">
      <input type="hidden" name="callId" value={callId} />
      <fieldset>
        <legend className="text-base font-semibold">{RESULTS_WORDS.rateTitle(otherName)}</legend>
        <p className="mt-1 opacity-70">{RESULTS_WORDS.rateHint(otherName)}</p>
        <div className="mt-3 flex flex-wrap gap-4">
          {[1, 2, 3, 4, 5].map((stars) => (
            <label key={stars} className="flex items-center gap-1">
              <input type="radio" name="stars" value={stars} required /> {RESULTS_WORDS.stars(stars)}
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" className="mt-3 rounded bg-blue-600 px-4 py-2 font-medium text-white">
        {RESULTS_WORDS.rateSend}
      </button>
    </form>
  );
}
