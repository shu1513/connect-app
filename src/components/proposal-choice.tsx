import Link from "next/link";
import { RequestBox } from "@/components/request-box";
import { SlotPicker } from "@/components/slot-picker";
import { TimedSentence } from "@/components/timed-sentence";
import { warm } from "@/components/warm-ui";
import type { ProposalPage } from "@/lib/booking/proposals";
import { proposalSaid } from "@/lib/booking/proposal-said";
import { overSaid } from "@/lib/booking/proposal-words";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { words as wordsOf } from "@/words/areas";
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
 *
 * Every sentence is said in the reader's language (plans/171, part 3, piece 3p), on both pages: it asks for the
 * language itself, as the request box under a chosen time does.
 */
export async function ProposalChoice({ page, base, start, on, now, confirmed }: { page: Found; base: string; start: string | null; on: "messages" | "page"; now: Date; /** The address says the person has just come back from the identity check (plans/200, rule 6): the request box's green line. */ confirmed?: boolean }) {
  const { proposal, host, otherName, state } = page;
  const language = await viewerLanguage();
  const said = proposalSaid(language);
  // A booked call that would move (part 2) has sentences of its own: nothing is "booked", the call "stays as it is".
  const forCall = page.about === "call";
  const { proposal: P, move: M } = said;
  if (state === "chosen" && page.chosen) {
    return (
      <p data-proposal-over="chosen">
        <TimedSentence sentence={forCall ? M.chose : P.chose} at={page.chosen.startsAt} minutes={proposal.lengthMinutes} language={language} />{" "}
        <Link href={page.chosen.href} className="inline-flex min-h-11 items-center underline underline-offset-2">
          {P.seeCall}
        </Link>
      </p>
    );
  }
  if (state !== "open") return <p data-proposal-over={state}>{overSaid(said, page.about, state, otherName)}</p>;
  return (
    <>
      {page.callStartsAt && (
        <p className="mb-1" data-proposal-call-now>
          <TimedSentence sentence={M.chooserNow} at={page.callStartsAt} minutes={proposal.lengthMinutes} language={language} /> {M.chooserStays}
        </p>
      )}
      <p data-proposal-open="chooser">
        <TimedSentence sentence={P.chooseUntil} at={proposal.expiresAt} language={language} />
      </p>
      {!page.canChoose ? (
        <p className="mt-4" data-proposal-starts="closed">
          {forCall ? said.refusals.notMovable : say(P.notTaking, { host: otherName }, language)}
        </p>
      ) : page.starts.length === 0 ? (
        <p className="mt-4" data-proposal-starts="0">
          {forCall ? M.noStarts : say(P.noStarts, { host: otherName }, language)}{" "}
          {page.about === "request" && on === "messages" && (
            <Link href={`/@${host.handle}`} className="underline underline-offset-2">
              {say(P.hostPage, { host: host.displayName }, language)}
            </Link>
          )}
        </p>
      ) : (
        <div className={warm.slots}>
          <SlotPicker
            said={{ language, times: wordsOf(language, "open-times"), zones: said.zones }}
            starts={page.starts.map((one) => one.startsAt.toISOString())}
            hrefBase={base}
            goOn={P.chooseSend}
            box={{
              start,
              node: !start ? null : forCall && !page.starts.some((one) => one.startsAt.getTime() === new Date(start).getTime()) ? (
                // Taken meanwhile: said here, with no button to press for it.
                <p className="mt-4 rounded-xl border border-neutral-400 p-4" role="alert" data-request-box="gone">
                  {said.refusals.startGone}
                </p>
              ) : forCall ? (
                // A booked call: no card step and no words to agree to again. One line and the one button. (The line
                // is what the press agrees to: the area "move-terms".)
                <form action={chooseMovedTimeAction} className="mt-4 rounded-xl border border-neutral-400 p-4" data-request-box="move">
                  <input type="hidden" name="id" value={proposal.id} />
                  <input type="hidden" name="start" value={start} />
                  <input type="hidden" name="on" value={on} />
                  <p>
                    <TimedSentence sentence={said.terms.moves} at={start} minutes={proposal.lengthMinutes} language={language} /> {said.terms.same}
                  </p>
                  <button type="submit" className={`${warm.button} mt-4 w-full`} data-request-send>
                    {P.chooseSend}
                  </button>
                </form>
              ) : (
                <RequestBox profile={host} asked={{ start, proposal: proposal.id }} here={`${base}&start=${encodeURIComponent(start)}`} now={now} confirmed={confirmed} />
              ),
            }}
          />
        </div>
      )}
      <form action={noneOfTheseAction} className="mt-6">
        <input type="hidden" name="id" value={proposal.id} />
        <input type="hidden" name="on" value={on} />
        <button type="submit" className="min-h-11 rounded border border-neutral-500 px-4 py-1.5" data-proposal-none>
          {P.none}
        </button>
      </form>
    </>
  );
}
