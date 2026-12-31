import { rateCallAction } from "@/app/calls/[id]/actions";
import { ratedSaid, rateTitleSaid, starsSaid, type AfterCallSaid } from "@/lib/call-page/after-call";
import { StarRow, StarsGiven } from "./star-row";
import { StarsSoon } from "./stars-soon";

/**
 * The stars: "Rate Sam" and five stars to press. They are on the page after a
 * call, and come the moment a call is over (plans/125-stars-at-once.md; the founder, 14 December
 * 2026: "just like after an uber ride, right away you get the rating box"). Nobody has to rate: the
 * stars are simply left alone.
 *
 * A press on a star saves the rating at that press: there is no button to send it (the founder, 21
 * December 2026: "actual stars like Uber and no 'save' button"; plans/157-next-call-first.md). For a
 * few minutes the person can press another star (`given` with `canPress`); after that the stars are
 * only drawn. Once stars are given, the title says so in the question's place: "You gave Sam 5 stars."
 *
 * `soon`: the call is over and the stars only wait for the video service to say that both have
 * left it, a second or two. Nothing is shown and nothing is said for that moment; the page reads
 * itself again, and the stars appear. (The page that draws this puts no box round it then.)
 *
 * `said`: the words of the page after a call in the reader's language (plans/171, piece 2n).
 */
export function RateBox({ callId, otherName, said, soon = false, given = null, canPress = true, changeUntil = null }: { callId: string; otherName: string; said: AfterCallSaid; soon?: boolean; /** The stars this person gave already. */ given?: number | null; /** A star can be pressed: nothing was given yet, or it can still be changed. */ canPress?: boolean; /** Until when the stars given can be changed: at that moment the page reads itself again, and they are only drawn. */ changeUntil?: Date | null }) {
  if (soon) {
    return (
      <span hidden data-stars="soon">
        <StarsSoon />
      </span>
    );
  }
  // Once stars are given the question is answered: the title says what was given.
  const title = <h2 className="text-base font-semibold">{given === null ? rateTitleSaid(said, otherName) : ratedSaid(said, otherName, given)}</h2>;
  if (given !== null && !canPress) {
    return (
      <div data-stars="given">
        {title}
        <StarsGiven stars={given} words={ratedSaid(said, otherName, given)} />
      </div>
    );
  }
  return (
    <form action={rateCallAction} data-stars={given === null ? "open" : "change"}>
      <input type="hidden" name="callId" value={callId} />
      {title}
      <StarRow given={given} labels={[1, 2, 3, 4, 5].map((stars) => starsSaid(said, stars))} until={changeUntil?.toISOString() ?? null} />
    </form>
  );
}
