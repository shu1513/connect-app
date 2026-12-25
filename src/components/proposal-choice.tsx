import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { RequestBox } from "@/components/request-box";
import { SlotPicker } from "@/components/slot-picker";
import { warm } from "@/components/warm-ui";
import type { ProposalPage } from "@/lib/booking/proposals";
import { MOVE_WORDS, PROPOSAL_WORDS } from "@/lib/booking/proposal-words";
import { OPEN_TIMES_ENGLISH } from "@/lib/home/open-times-words";
import { chooseMovedTimeAction, noneOfTheseAction } from "@/app/proposals/[id]/actions";

type Found = Extract<ProposalPage, { kind: "found" }>;

/**
 * The times a host proposed, for the person who chooses (plans/131-propose-all-free-times.md): her calendar with
 * every time that can be chosen now, the box of a request under the chosen time, and "None of these work". Once it
 * is over, one sentence. Drawn inside its message on the Messages page (the founder, 15 December 2026: "so no extra
 * clicking or extra screen jump"), and on the proposal's own page, where the email's link leads.
 *
 * `base`: the address of the page it stands on, naming this proposal, with a "?" in it: a chosen time is added as
 * "&start=". `start`: the time in the address, if it is this proposal's. `on`: which of the two pages, so that
 * "None of these work" comes back to the same one.
 */
export function ProposalChoice({ page, base, start, on, now }: { page: Found; base: string; start: string | null; on: "messages" | "page"; now: Date }) {
  const { proposal, host, otherName, state } = page;
  // A booked call that would move (part 2) has sentences of its own: nothing is "booked", the call "stays as it is".
  const words = page.about === "call" ? MOVE_WORDS : PROPOSAL_WORDS;
  if (state === "chosen" && page.chosen) {
    return (
      <p data-proposal-over="chosen">
        {words.chose}
        <LocalTime iso={page.chosen.startsAt.toISOString()} minutes={proposal.lengthMinutes} />
.{" "}
        <Link href={page.chosen.href} className="inline-flex min-h-11 items-center underline underline-offset-2">
          {words.seeCall}
        </Link>
      </p>
    );
  }
  if (state !== "open") return <p data-proposal-over={state}>{state === "replaced" ? MOVE_WORDS.over.replaced : state === "taken_back" ? words.over.taken_back(otherName) : words.over[state]}</p>;
  return (
    <>
      {page.callStartsAt && (
        <p className="mb-1" data-proposal-call-now>
          {MOVE_WORDS.chooserNow}
          <LocalTime iso={page.callStartsAt.toISOString()} minutes={proposal.lengthMinutes} />. {MOVE_WORDS.chooserStays}
        </p>
      )}
      <p data-proposal-open="chooser">
        {PROPOSAL_WORDS.chooseUntil}
        <LocalTime iso={proposal.expiresAt.toISOString()} />.
      </p>
      {!page.canChoose ? (
        <p className="mt-4" data-proposal-starts="closed">
          {page.about === "call" ? MOVE_WORDS.notMovable : PROPOSAL_WORDS.notTaking(otherName)}
        </p>
      ) : page.starts.length === 0 ? (
        <p className="mt-4" data-proposal-starts="0">
          {page.about === "call" ? MOVE_WORDS.noStarts : PROPOSAL_WORDS.noStarts(otherName)}{" "}
          {page.about === "request" && on === "messages" && (
            <Link href={`/h/${host.handle}`} className="underline underline-offset-2">
              {PROPOSAL_WORDS.hostPage(host.displayName)}
            </Link>
          )}
        </p>
      ) : (
        <div className={warm.slots}>
          {/* plans/171, part 3: the times a host proposed, moved later. Until then the calendar says English here. */}
          <SlotPicker
            said={OPEN_TIMES_ENGLISH}
            starts={page.starts.map((one) => one.startsAt.toISOString())}
            hrefBase={base}
            goOn={PROPOSAL_WORDS.chooseSend}
            box={{
              start,
              node: !start ? null : page.about === "call" && !page.starts.some((one) => one.startsAt.getTime() === new Date(start).getTime()) ? (
                // Taken meanwhile: said here, with no button to press for it.
                <p className="mt-4 rounded-xl border border-neutral-400 p-4" role="alert" data-request-box="gone">
                  {MOVE_WORDS.startGone}
                </p>
              ) : page.about === "call" ? (
                // A booked call: no card step and no words to agree to again. One line and the one button.
                <form action={chooseMovedTimeAction} className="mt-4 rounded-xl border border-neutral-400 p-4" data-request-box="move">
                  <input type="hidden" name="id" value={proposal.id} />
                  <input type="hidden" name="start" value={start} />
                  <input type="hidden" name="on" value={on} />
                  <p>
                    {MOVE_WORDS.boxLine}
                    <LocalTime iso={start} minutes={proposal.lengthMinutes} />. {MOVE_WORDS.boxSame}
                  </p>
                  <button type="submit" className={`${warm.button} mt-4 w-full`} data-request-send>
                    {PROPOSAL_WORDS.chooseSend}
                  </button>
                </form>
              ) : (
                <RequestBox profile={host} asked={{ start, proposal: proposal.id }} here={`${base}&start=${encodeURIComponent(start)}`} now={now} />
              ),
            }}
          />
        </div>
      )}
      <form action={noneOfTheseAction} className="mt-6">
        <input type="hidden" name="id" value={proposal.id} />
        <input type="hidden" name="on" value={on} />
        <button type="submit" className="min-h-11 rounded border border-neutral-500 px-4 py-1.5" data-proposal-none>
          {PROPOSAL_WORDS.none}
        </button>
      </form>
    </>
  );
}
