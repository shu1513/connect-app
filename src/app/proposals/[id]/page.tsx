import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import { RequestBox } from "@/components/request-box";
import { SitePage } from "@/components/site-page";
import { SlotPicker } from "@/components/slot-picker";
import { warm } from "@/components/warm-ui";
import { proposalPage, proposalPath } from "@/lib/booking/proposals";
import { PROPOSAL_WORDS } from "@/lib/booking/proposal-words";
import { lengthWords } from "@/lib/booking/rules";
import { readNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { noneOfTheseAction, takeBackProposalAction } from "./actions";

export const metadata: Metadata = { title: "Proposed times" };

export const dynamic = "force-dynamic";

/**
 * One proposal of other times (plans/131-propose-all-free-times.md), for its two people. The one who chooses sees
 * the host's calendar with every time that can be chosen now: a press on a time opens the box of any request under
 * it, and its one button books the call. The one who sent it sees how it stands, and can take it back.
 */
export default async function ProposalPage(props: PageProps<"/proposals/[id]">) {
  const { id } = await props.params;
  const query = await props.searchParams;
  // The message links here: someone who has to log in first comes back to this proposal.
  const user = await requireUser(proposalPath(id));
  const now = new Date();
  const page = await proposalPage(user.id, id, now);
  if (page.kind === "none") notFound();
  const { proposal, role, host, otherName, state } = page;
  const notice = readNotice(proposalPath(proposal.id), query);
  const startDate = typeof query.start === "string" ? new Date(query.start) : null;
  const askedStart = startDate && !Number.isNaN(startDate.getTime()) ? startDate.toISOString() : null;
  const here = proposalPath(proposal.id);

  return (
    <SitePage className="mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="text-2xl font-semibold">{role === "chooser" ? PROPOSAL_WORDS.chooseTitle(otherName) : PROPOSAL_WORDS.sentTitle(otherName)}</h1>
      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3">
          {notice}
        </p>
      )}

      {state !== "open" ? (
        <p className="mt-4" data-proposal-over={state}>
          {role === "chooser" ? (state === "taken_back" ? PROPOSAL_WORDS.over.taken_back(otherName) : PROPOSAL_WORDS.over[state]) : state === "taken_back" ? PROPOSAL_WORDS.sentOver.taken_back : PROPOSAL_WORDS.sentOver[state](otherName)}
        </p>
      ) : role === "sender" ? (
        <>
          <p className="mt-4" data-proposal-open="sender">
            {PROPOSAL_WORDS.sentOpen(otherName)}
            <LocalTime iso={proposal.expiresAt.toISOString()} />.
          </p>
          <form action={takeBackProposalAction} className="mt-4">
            <input type="hidden" name="id" value={proposal.id} />
            <button type="submit" className="min-h-11 rounded border border-neutral-500 px-4 py-1.5">
              {PROPOSAL_WORDS.takeBack}
            </button>
          </form>
        </>
      ) : (
        <>
          <p className="mt-4" data-proposal-open="chooser">
            {lengthWords(proposal.lengthMinutes)}. {PROPOSAL_WORDS.chooseUntil}
            <LocalTime iso={proposal.expiresAt.toISOString()} />.
          </p>
          {page.starts.length === 0 ? (
            <p className="mt-4" data-proposal-starts="0">
              {PROPOSAL_WORDS.noStarts(otherName)}
            </p>
          ) : (
            <div className={warm.slots}>
              <SlotPicker
                starts={page.starts.map((one) => one.startsAt.toISOString())}
                hrefBase={`${here}?choose=1`}
                goOn={PROPOSAL_WORDS.chooseSend}
                marked={page.starts.filter((one) => one.extra).map((one) => one.startsAt.toISOString())}
                markedLabel={PROPOSAL_WORDS.markedLabel}
                box={{
                  start: askedStart,
                  node: askedStart ? <RequestBox profile={host} asked={{ start: askedStart, proposal: proposal.id }} here={`${here}?choose=1&start=${encodeURIComponent(askedStart)}`} now={now} /> : null,
                }}
              />
            </div>
          )}
          <form action={noneOfTheseAction} className="mt-8">
            <input type="hidden" name="id" value={proposal.id} />
            <button type="submit" className="min-h-11 rounded border border-neutral-500 px-4 py-1.5" data-proposal-none>
              {PROPOSAL_WORDS.none}
            </button>
          </form>
        </>
      )}

      {role === "chooser" && (
        <p className="mt-6 text-sm">
          <Link href={`/h/${host.handle}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
            {PROPOSAL_WORDS.hostPage(host.displayName)}
          </Link>
        </p>
      )}
    </SitePage>
  );
}
