import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import { HostNote } from "@/components/host-note";
import { ProposalChoice } from "@/components/proposal-choice";
import { hostNoteOfProposal } from "@/lib/booking/host-notes";
import { SitePage } from "@/components/site-page";
import { proposalPage, proposalPath } from "@/lib/booking/proposals";
import { INVITE_WORDS, MOVE_WORDS, PROPOSAL_WORDS } from "@/lib/booking/proposal-words";
import { readNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { takeBackProposalAction } from "./actions";

export const metadata: Metadata = { title: "Proposed times" };

export const dynamic = "force-dynamic";

/**
 * One proposal of other times (plans/131-propose-all-free-times.md), for its two people. The one who chooses sees
 * the host's calendar with every time that can be chosen now, her usual times and the ones she added alike (no mark
 * tells them apart: the founder, 15 December 2026, found the stars confusing): a press on a time opens the box of any
 * request under it, and its one button books the call. The one who sent it sees how it stands, and can take it back.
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
  // Her own words with these times (plans/155), for the person who chooses.
  const hostNote = role === "chooser" && page.about === "request" ? hostNoteOfProposal(proposal, host.displayName) : null;
  // A proposal for a booked call (part 2): the call stays as it is unless a time is chosen, and the sentences say so.
  const sentOver = page.about === "call" ? MOVE_WORDS.sentOver : PROPOSAL_WORDS.sentOver;

  return (
    <SitePage className="mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="text-2xl font-semibold">{role === "chooser" ? (proposal.invitation ? INVITE_WORDS : PROPOSAL_WORDS).chooseTitle(otherName, proposal.lengthMinutes) : PROPOSAL_WORDS.sentTitle(otherName)}</h1>
      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3">
          {notice}
        </p>
      )}

      {role === "chooser" ? (
        <div className="mt-2">
          {hostNote && <HostNote note={hostNote} />}
          <ProposalChoice page={page} base={`${here}?choose=1`} start={askedStart} on="page" now={now} />
        </div>
      ) : state !== "open" ? (
        <p className="mt-4" data-proposal-over={state}>
          {state === "replaced" ? MOVE_WORDS.sentOver.replaced() : state === "taken_back" ? sentOver.taken_back : sentOver[state](otherName)}
        </p>
      ) : (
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
      )}

      {proposal.callId ? (
        <p className="mt-6 text-sm">
          <Link href={`/calls/${proposal.callId}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
            {MOVE_WORDS.seeCall}
          </Link>
        </p>
      ) : (
        role === "chooser" && (
          <p className="mt-6 text-sm">
            <Link href={`/h/${host.handle}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
              {PROPOSAL_WORDS.hostPage(host.displayName)}
            </Link>
          </p>
        )
      )}
    </SitePage>
  );
}
