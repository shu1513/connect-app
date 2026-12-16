import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { RequestBox } from "@/components/request-box";
import { SlotPicker } from "@/components/slot-picker";
import { warm } from "@/components/warm-ui";
import type { ProposalPage } from "@/lib/booking/proposals";
import { PROPOSAL_WORDS } from "@/lib/booking/proposal-words";
import { noneOfTheseAction } from "@/app/proposals/[id]/actions";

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
  if (state === "chosen" && page.chosen) {
    return (
      <p data-proposal-over="chosen">
        {PROPOSAL_WORDS.chose}
        <LocalTime iso={page.chosen.startsAt.toISOString()} minutes={proposal.lengthMinutes} />
.{" "}
        <Link href={`/bookings/${page.chosen.bookingId}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
          {PROPOSAL_WORDS.seeCall}
        </Link>
      </p>
    );
  }
  if (state !== "open") return <p data-proposal-over={state}>{state === "taken_back" ? PROPOSAL_WORDS.over.taken_back(otherName) : PROPOSAL_WORDS.over[state]}</p>;
  return (
    <>
      <p data-proposal-open="chooser">
        {PROPOSAL_WORDS.chooseUntil}
        <LocalTime iso={proposal.expiresAt.toISOString()} />.
      </p>
      {page.offer === null ? (
        <p className="mt-4" data-proposal-starts="closed">
          {PROPOSAL_WORDS.notTaking(otherName)}
        </p>
      ) : page.starts.length === 0 ? (
        <p className="mt-4" data-proposal-starts="0">
          {PROPOSAL_WORDS.noStarts(otherName)}{" "}
          {on === "messages" && (
            <Link href={`/h/${host.handle}`} className="underline underline-offset-2">
              {PROPOSAL_WORDS.hostPage(host.displayName)}
            </Link>
          )}
        </p>
      ) : (
        <div className={warm.slots}>
          <SlotPicker
            starts={page.starts.map((one) => one.startsAt.toISOString())}
            hrefBase={base}
            goOn={PROPOSAL_WORDS.chooseSend}
            box={{ start, node: start ? <RequestBox profile={host} asked={{ start, proposal: proposal.id }} here={`${base}&start=${encodeURIComponent(start)}`} now={now} /> : null }}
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
