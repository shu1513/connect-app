import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HostNote } from "@/components/host-note";
import { ProposalChoice } from "@/components/proposal-choice";
import { CONFIRMED_MARK } from "@/lib/safety/identity-rules";
import { TimedSentence } from "@/components/timed-sentence";
import { hostNoteOfProposal } from "@/lib/booking/host-notes";
import { SitePage } from "@/components/site-page";
import { proposalPage, proposalPath } from "@/lib/booking/proposals";
import { proposalSaid } from "@/lib/booking/proposal-said";
import { sentOverSaid } from "@/lib/booking/proposal-words";
import { inviteChooseTitleSaid } from "@/lib/home/invite-words";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { readNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { takeBackProposalAction } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "proposal").pageTitle };
}

export const dynamic = "force-dynamic";

/**
 * One proposal of other times (plans/131-propose-all-free-times.md), for its two people. The one who chooses sees
 * the host's calendar with every time that can be chosen now, her usual times and the ones she added alike (no mark
 * tells them apart: the founder, 15 December 2026, found the stars confusing): a press on a time opens the box of any
 * request under it, and its one button books the call. The one who sent it sees how it stands, and can take it back.
 *
 * Both of them read it in their own language (plans/171, part 3, piece 3p). A notice in the address was made in the
 * reader's language by the step that sent them here (./actions.ts, and the form's own steps), and is shown as it is.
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
  const language = await viewerLanguage();
  const said = proposalSaid(language);
  const { proposal: P } = said;
  const notice = readNotice(proposalPath(proposal.id), query);
  const startDate = typeof query.start === "string" ? new Date(query.start) : null;
  const askedStart = startDate && !Number.isNaN(startDate.getTime()) ? startDate.toISOString() : null;
  const here = proposalPath(proposal.id);
  // Her own words with these times (plans/155), for the person who chooses.
  const hostNote = role === "chooser" && page.about === "request" ? hostNoteOfProposal(proposal, host.displayName, language) : null;
  // An invitation's title is the words of "Invite" (the area "invite").
  const title =
    role !== "chooser"
      ? say(P.sentTitle, { other: otherName }, language)
      : proposal.invitation
        ? inviteChooseTitleSaid(words(language, "invite"), otherName, proposal.lengthMinutes, language)
        : say(P.chooseTitle, { host: otherName, minutes: proposal.lengthMinutes }, language);

  return (
    <SitePage className="mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3">
          {notice}
        </p>
      )}

      {role === "chooser" ? (
        <div className="mt-2">
          {hostNote && <HostNote note={hostNote} report={words(language, "videos").report} />}
          <ProposalChoice page={page} base={`${here}?choose=1`} start={askedStart} on="page" now={now} confirmed={query[CONFIRMED_MARK] === "1"} />
        </div>
      ) : state !== "open" ? (
        // A proposal for a booked call (part 2): the call stays as it is unless a time is chosen, and the sentences say so.
        <p className="mt-4" data-proposal-over={state}>
          {sentOverSaid(said, page.about, state, otherName)}
        </p>
      ) : (
        <>
          <p className="mt-4" data-proposal-open="sender">
            <TimedSentence sentence={P.sentOpen} values={{ other: otherName }} at={proposal.expiresAt} language={language} />
          </p>
          <form action={takeBackProposalAction} className="mt-4">
            <input type="hidden" name="id" value={proposal.id} />
            <button type="submit" className="min-h-11 rounded border border-neutral-500 px-4 py-1.5">
              {P.takeBack}
            </button>
          </form>
        </>
      )}

      {proposal.callId ? (
        <p className="mt-6 text-sm">
          <Link href={`/calls/${proposal.callId}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
            {P.seeCall}
          </Link>
        </p>
      ) : (
        role === "chooser" && (
          <p className="mt-6 text-sm">
            <Link href={`/@${host.handle}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
              {say(P.hostPage, { host: host.displayName }, language)}
            </Link>
          </p>
        )
      )}
    </SitePage>
  );
}
