import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProposeTimes } from "@/components/propose-times";
import { SitePage } from "@/components/site-page";
import { TimedSentence } from "@/components/timed-sentence";
import { keepWeekFor } from "@/lib/booking/kept-times";
import { moveFormFor } from "@/lib/booking/move-call";
import { earliestProposedStart } from "@/lib/booking/proposal-rules";
import { openHoursAhead } from "@/lib/booking/proposals";
import { proposalSaid } from "@/lib/booking/proposal-said";
import { formSaid } from "@/lib/booking/proposal-words";
import { APP_NAME } from "@/lib/home/app-name";
import { dayOf } from "@/lib/home/rules";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { readNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

export async function generateMetadata(): Promise<Metadata> {
  // The tab is named as the button that leads here.
  return { title: words(await viewerLanguage(), "move-call").button };
}

export const dynamic = "force-dynamic";

/**
 * "Propose another time" for a call that is already booked (plans/131-propose-all-free-times.md, part 2), for either
 * of its two people. The host sees her own week: her open hours are part of what she offers, and she can add times.
 * The customer sees the host's open hours in green, on his own clock, and marks when he is free. Nothing changes
 * about the call here: it moves only when the other person chooses a time.
 *
 * Each of the two reads it in their own language (plans/171, part 3, piece 3p). A notice in the address was made in
 * the reader's language by the step that sent them back here (./actions.ts), and is shown as it is.
 */
export default async function MoveCallPage(props: PageProps<"/calls/[id]/move">) {
  const { id } = await props.params;
  const user = await requireUser(`/calls/${id}/move`);
  const now = new Date();
  const form = await moveFormFor(id, user.id, now);
  if (!form) notFound();
  const notice = readNotice(`/calls/${id}/move`, await props.searchParams);
  const { call, role, otherName, zone } = form;
  const language = await viewerLanguage();
  const said = proposalSaid(language);
  const { proposal: P, move: M } = said;
  // The form's sentences: a host's say what her form on a request says, a customer's are his own.
  const filled = formSaid(said, role === "host" ? "call-host" : "call-customer", { name: otherName, zone, minutes: form.minutes });
  const open = form.offer ? await openHoursAhead(call.hostId, now, form.offer) : { open: [], latest: now.toISOString() };
  // What the person is taken for: her own week for the host; his calls and requests for the customer.
  const week =
    role === "host"
      ? await keepWeekFor(call.hostId, now, form.offer)
      : { taken: form.customerTaken.map((one) => ({ startsAt: one.start.toISOString(), endsAt: one.end.toISOString() })), earliest: earliestProposedStart(now).toISOString(), latest: form.latest.toISOString(), breakMinutes: 0, lead: null };

  return (
    <SitePage className="mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="text-2xl font-semibold">{say(M.title, { other: otherName }, language)}</h1>
      {notice && (
        <p role="alert" className="mt-4 rounded border border-red-600 p-3">
          {notice}
        </p>
      )}
      <p className="mt-3">
        <TimedSentence sentence={M.nowAt} at={call.startsAt} minutes={form.minutes} language={language} />
      </p>
      {form.refused ? (
        <p className="mt-4" data-move-refused>
          {refusalSaid(form.refused, language)}
        </p>
      ) : (
        <>
          <p className="mt-1 text-[#57534e]">
            <TimedSentence sentence={P.listLine} values={{ name: otherName }} at={form.answerBy} language={language} />
          </p>
          {/* The clock the calendar runs on is the form's key: a time marked under one zone is never sent under another. */}
          <ProposeTimes
            key={zone}
            callId={call.id}
            bookingId=""
            from=""
            timeZone={zone}
            today={dayOf(now, zone)}
            minutes={form.minutes}
            personName={otherName}
            askedFor={call.startsAt.toISOString()}
            week={week}
            open={open.open}
            latest={form.latest.toISOString()}
            words={{
              included: filled.included,
              zone: filled.zone,
              keyOpen: filled.keyOpen,
              keyExtra: filled.keyExtra,
              noExtra: filled.noExtra,
              noExtraTouch: filled.noExtraTouch,
              hint: filled.hint,
              typedWrong: filled.tooShort,
              remove: filled.remove,
              send: filled.send,
              extraLine: said.form.extraLine,
              midnight: said.time.midnight,
              notSent: say(words(language, "host-requests").proposeNotSent, { app: APP_NAME }, language),
            }}
          />
        </>
      )}
      <p className="mt-6 text-sm">
        <Link href={`/calls/${call.id}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
          {M.back}
        </Link>
      </p>
    </SitePage>
  );
}
