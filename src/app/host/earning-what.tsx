import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { TimedSentence } from "@/components/timed-sentence";
import { say } from "@/lib/home/say";
import { sentenceParts, type SentencePart } from "@/lib/home/sentence-parts";
import type { Earning } from "@/lib/payments/collect";
import type { EarningsSaid } from "@/lib/payments/earnings-lines";

/**
 * What one share of her earnings is for, as a line of "My earnings" names it: a call (a link to it), a tip, a
 * contribution to her project, a membership month. Drawn under "Not ready yet" and on the page of what is ready
 * (plans/186-collect-on-home.md). `web`: the website's own names for a tip and a contribution.
 */
export function EarningWhat({ earning, line, web }: { earning: Earning; line: EarningsSaid["line"]; web: NonNullable<EarningsSaid["line"]["webNames"]> }) {
  const { payment, call, month, project, tip, addedTime } = earning;
  /** A name with one moment in it, in the language the whole line is written in. */
  const timed = (sentence: string, at: Date) => <TimedSentence sentence={sentence} at={at} language={line.written} />;
  return call ? (
                addedTime ? (
                  <CallAdded sentence={line.names.callAdded} at={call.startsAt} href={`/calls/${call.id}/results`} language={line.written} />
                ) : (
                  <Link href={`/calls/${call.id}/results`} className="underline underline-offset-2">
                    {timed(line.names.call, call.startsAt)}
                  </Link>
                )
              ) : tip ? (
                // A tip (plans/44): kept like a contribution, and named by the call it was given for.
                <Link href={`/calls/${tip.callId}/results`} className="underline underline-offset-2" data-tip>
                  {tip.callStartsAt ? timed(web.tipOn, tip.callStartsAt) : web.tip}
                </Link>
              ) : payment.kind === "contribution" ? (
                // A contribution to her project: it has no call to link to either.
                // (Her project's name goes into the sentence's blank as the letters it is.)
                <span data-contribution>
                  {payment.chargedAt ? (
                    <TimedSentence sentence={project ? web.contributionToTaken : web.contributionTaken} values={project ? { project } : {}} at={payment.chargedAt} language={line.written} />
                  ) : project ? (
                    say(web.contributionTo, { project }, line.written)
                  ) : (
                    web.contribution
                  )}
                </span>
              ) : (
                // A membership month's unused time that expired: it has no call to link to.
                <span data-expired-time>
                  {month?.endsAt ? timed(payment.kind === "member_month" ? line.names.monthTo : line.names.expiredTo, month.endsAt) : payment.kind === "member_month" ? line.names.month : line.names.expired}
                </span>
              );
}

/**
 * "Call on Dec 21, 3:00 PM (added time)": the link is the call with its time, and what follows the time stands
 * after the link, as it always did. (A translation that puts the time first links the time alone.)
 */
function CallAdded({ sentence, at, href, language }: { sentence: string; at: Date; href: string; language: string }) {
  const parts = sentenceParts(sentence, {}, { when: at.toISOString() }, language);
  const cut = parts.findIndex((part) => typeof part !== "string" && "time" in part) + 1 || parts.length;
  const drawn = (part: SentencePart, index: number) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={index} iso={part.time} /> : part.bold);
  return (
    <>
      <Link href={href} className="underline underline-offset-2">
        {parts.slice(0, cut).map(drawn)}
      </Link>
      {parts.slice(cut).map(drawn)}
    </>
  );
}
