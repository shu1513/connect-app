import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import type { Interval } from "@/lib/attendance/calc";
import type { Part } from "@/lib/booking/book-words";
import { currentSplit } from "@/lib/payments/actions";
import { BlockButton } from "@/components/block-button";
import { DatedNotes } from "@/components/dated-notes";
import { NoteForm } from "@/components/note-form";
import { FollowButton } from "@/components/follow-button";
import { askOnlineAction, unfollowAction } from "@/app/following/actions";
import { readNotice } from "@/lib/notice";
import { NOTE_MAX } from "@/lib/people/contacts";
import { comingDatedNotes } from "@/lib/people/dated-notes";
import { DATED_NOTE } from "@/lib/people/note-rules";
import { getSignedIn, isAdminSession } from "@/lib/session";
import { keptFor } from "@/lib/kept-for-case";
import { requireUser } from "@/lib/session";
import { owedPaymentOf } from "@/lib/payments/owing";
import { askAfterCall } from "@/lib/projects/ask";
import { tipAfterCall } from "@/lib/contributions/tips";
import { cardPaidCents } from "@/lib/contributions/tip-rules";
import { firstLines } from "@/lib/projects/rules";
import { conversationsOn } from "@/lib/safety/switches";
import { WriteTo } from "@/components/write-to";
import { gatherRefund } from "@/lib/call-page/refund";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { refundLineWords, type GiveBackWords } from "@/lib/call-page/refund-words";
import { gatherResults, type ResultsReceipt } from "@/lib/call-page/results";
import { receiptWords, RESULTS_WORDS } from "@/lib/call-page/results-words";
import { CONTACTS_WORDS } from "@/lib/people/people-words";
import { inviteAfterCallAction, rateCallAction, refundAction } from "../actions";
import { SitePage } from "@/components/site-page";
import { RefundRequest } from "./refund-request";
import { TipAsk, TipLine } from "./tip";

export const metadata: Metadata = { title: "Call results" };

const EVENT_LABEL: Record<string, string> = {
  participant_joined: "Connected",
  participant_left: "Disconnected",
  participant_connection_aborted: "Connection attempt failed",
  room_started: "Room started",
  room_finished: "Room finished",
};

/** A sentence given in parts, as the browser draws it: a moment is written in the viewer's own time zone. */
function Parts({ parts, seconds = false }: { parts: Part[]; seconds?: boolean }) {
  return <>{parts.map((part, at) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={at} iso={part.time} seconds={seconds} /> : <strong key={at}>{part.bold}</strong>))}</>;
}

export default async function ResultsPage(props: PageProps<"/calls/[id]/results">) {
  const { id } = await props.params;
  const user = await requireUser(`/calls/${id}/results`);
  const query = await props.searchParams;
  const notice = readNotice(`/calls/${id}/results`, query);
  // The founder's login. Kept apart from the role below: a founder who was in the call is "host" or
  // "customer" there (for the rating and the receipt), and still sees the raw record.
  const founder = await isAdminSession(await getSignedIn());
  // Everything the page shows that the phone app's screen shows too is read in one place (src/lib/call-page/results.ts).
  const now = new Date();
  const results = await gatherResults(user.id, id, now, { founder });
  if (!results) notFound();
  const { call, payment, role, receipts, attendance, addedMinutes, request, nameOf, otherName, hostProfile, openPage, bookAgain, follow, rating, note, invite, oldStop, endedBy, endMoney } = results;
  // The refund box, and what the host can still give back of each payment: one reading for this page and for the
  // phone app (src/lib/call-page/refund.ts).
  const refund = await gatherRefund(results, now, { founder, asking: typeof query.ask === "string" ? query.ask : null });
  const { result, events } = attendance;
  // A call that was paid for afterwards, whose card payment did not go through: the customer pays it on the call's page (plans/85, decision 8).
  const owes = role === "customer" && call.payAfter ? (await owedPaymentOf(call.id))?.status === "awaiting_payment" : false;
  // The host's notes with a date about this customer (plans/69, decision 3), behind the notepad's own check.
  const datedNotes = note?.allowed ? ((await comingDatedNotes(user.id, [call.customerId], now)).get(call.customerId) ?? []) : [];
  // The host's project, for a customer after a call that took place (plans/23, "After a call"). Asked of its own
  // function, which asks more than "Book another call" does. Only read: showing the box writes nothing.
  const ask = await askAfterCall({ role, call, attendance, hostPage: openPage });
  // A tip (plans/44): the box that asks the customer, when the rule says so, and the tip of this call for whoever may
  // see it. Asked of its own function, which reads everything itself. Only read: showing the box writes nothing.
  const tips = await tipAfterCall({ viewerId: user.id, role, call, now });
  const who = (identity: string | null) =>
    identity === call.hostId
      ? `${nameOf.get(identity) ?? "Host"} (host)`
      : identity === call.customerId
        ? `${nameOf.get(identity) ?? "Customer"} (customer)`
        : identity
          ? `Unknown (${identity})`
          : "—";

  const status = { ...RESULTS_WORDS.record(result), tone: { complete: "text-green-700", in_progress: "text-amber-700", needs_review: "text-red-700" }[result.status] };

  return (
    <SitePage className="mx-auto w-full max-w-4xl px-4 py-10">
      <p className="text-sm">
        <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← Your calls
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold">{RESULTS_WORDS.title}</h1>
      <p className="mt-1 text-sm opacity-70">
        {who(call.hostId)} and {who(call.customerId)}. <Parts parts={RESULTS_WORDS.booked(call, addedMinutes)} seconds />
      </p>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {owes && (
        <p className="mt-4 rounded border border-red-600 p-3 text-sm" data-owed="results">
          <Link href={`/calls/${call.id}`} className="underline underline-offset-2">
            {RESULTS_WORDS.payOwed}
          </Link>
        </p>
      )}

      {rating && (rating.mine !== null || rating.state === "open" || rating.state === "not_yet") && (
        <section className="mt-4 rounded border border-blue-600 p-4 text-sm">
          {rating.mine !== null ? (
            <p>{RESULTS_WORDS.rated(otherName, rating.mine)}</p>
          ) : rating.state === "open" ? (
            <form action={rateCallAction}>
              <input type="hidden" name="callId" value={call.id} />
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
          ) : (
            <p className="opacity-80">{RESULTS_WORDS.rateNotYet()}</p>
          )}
        </section>
      )}

      {/* For the host, right after a call: inviting this customer to her membership while the call is fresh (plans/124). */}
      {invite && (
        <section className="mt-4 rounded border border-neutral-400 p-4 text-sm" data-invite-after-call={invite.kind}>
          {invite.kind === "invite" ? (
            <form action={inviteAfterCallAction}>
              <input type="hidden" name="callId" value={call.id} />
              <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
                {CONTACTS_WORDS.invite(otherName)}
              </button>
            </form>
          ) : (
            <p>
              {CONTACTS_WORDS.invitedBefore} <LocalTime iso={invite.expiresAt.toISOString()} />
              {CONTACTS_WORDS.invitedAfter}
            </p>
          )}
        </section>
      )}

      {note?.allowed && (
        <section className="mt-4 rounded border border-neutral-400 px-4 pb-4 pt-1" data-host-note>
          <NoteForm customerId={call.customerId} name={otherName} text={note.text} max={NOTE_MAX} />
          <DatedNotes customerId={call.customerId} name={otherName} notes={datedNotes} back={`/calls/${call.id}/results`} max={DATED_NOTE.max} />
        </section>
      )}

      {follow && hostProfile && (
        <section className="mt-4 rounded border border-neutral-400 p-4 text-sm" data-follow-box={follow.box}>
          {follow.box === "following" ? (
            <>
              <p>{RESULTS_WORDS.following(otherName)}</p>
              {follow.askEmail && (
                <form action={askOnlineAction} className="mt-2" data-ask-email>
                  <input type="hidden" name="hostId" value={call.hostId} />
                  <input type="hidden" name="back" value={`/calls/${call.id}/results`} />
                  <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5">
                    {RESULTS_WORDS.emailWhenOnline(otherName)}
                  </button>
                  <span className="ml-2 opacity-70">{RESULTS_WORDS.emailWhenOnlineSmall}</span>
                </form>
              )}
              <div className="mt-1">
                <FollowButton state="following" hostId={call.hostId} handle={hostProfile.handle} name={otherName} back={`/calls/${call.id}/results`} />
              </div>
            </>
          ) : follow.box === "to-come" ? (
            <form action={unfollowAction}>
              <input type="hidden" name="hostId" value={call.hostId} />
              <input type="hidden" name="back" value={`/calls/${call.id}/results`} />
              <p>{RESULTS_WORDS.followToCome}</p>
              <button type="submit" className="mt-1 inline-flex min-h-11 items-center underline underline-offset-2">
                {RESULTS_WORDS.dontFollow(otherName)}
              </button>
            </form>
          ) : (
            <FollowButton state={follow.state} hostId={call.hostId} handle={hostProfile.handle} name={otherName} back={`/calls/${call.id}/results`} />
          )}
        </section>
      )}

      {ask && (
        <section className="mt-4 rounded border border-neutral-400 p-4 text-sm" data-project-ask>
          <h2 className="text-base font-semibold">
            {ask.hostName} is working on {ask.project.name}
          </h2>
          {ask.project.description && <p className="mt-1 opacity-80">{firstLines(ask.project.description, 200)}</p>}
          <p className="mt-2">
            <Link href={ask.href} className="inline-flex min-h-11 items-center underline underline-offset-2">
              See the project
            </Link>
          </p>
        </section>
      )}

      {/* Never beside the project's box (decision 3): asked of the box this page really drew, should the project end between the two reads. */}
      {tips.ask && !ask && <TipAsk callId={call.id} hostName={otherName} callCents={cardPaidCents(receipts)} />}
      {tips.tip && <TipLine view={tips.tip} role={role} otherName={otherName} />}

      {call.safetyEndedAt && endedBy && (
        <p className="mt-4 rounded border border-red-600 p-3 text-sm" data-ended-now={call.endedNowBy === "host" ? "host" : "customer"}>
          <Parts parts={RESULTS_WORDS.endedNow(endedBy, call.safetyEndedAt, endMoney)} />
        </p>
      )}
      {oldStop && call.safetyEndedAt && (
        <p className="mt-4 rounded border border-red-600 p-3 text-sm">
          <Parts parts={RESULTS_WORDS.endedOld(call.safetyEndedAt)} />
        </p>
      )}

      {bookAgain && hostProfile && (
        <p className="mt-4 text-sm">
          <Link href={`/h/${bookAgain}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
            {RESULTS_WORDS.bookAgain(hostProfile.displayName)}
          </Link>
        </p>
      )}

      {/* Not across a block, whoever made it (a report blocks too): nobody writes across one (plans/61-walk-findings.md). */}
      {role !== "admin" && !oldStop && !call.cancelledAt && (await conversationsOn()) && !(await isBlockedEitherWay(call.hostId, call.customerId)) && (
        <div className="mt-4">
          <WriteTo callId={call.id} name={otherName} back={`/calls/${call.id}/results`} />
        </div>
      )}

      {role !== "admin" && (
        <div className="mt-3 text-sm opacity-70">
          <Link href={`/report?call=${call.id}`} className="underline underline-offset-2">
            Report {nameOf.get(role === "host" ? call.customerId : call.hostId) ?? "the other person"}
          </Link>
          <span className="mx-2">·</span>
          <BlockButton userId={role === "host" ? call.customerId : call.hostId} name={nameOf.get(role === "host" ? call.customerId : call.hostId) ?? "this person"} back={`/calls/${call.id}/results`} />
        </div>
      )}

      {call.cancelledAt && (
        <p className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          <Parts parts={RESULTS_WORDS.cancelled({ cancelledAt: call.cancelledAt, cancelledBy: call.cancelledBy, cancelledLate: call.cancelledLate })} />
        </p>
      )}

      <RefundRequest call={call} role={role} founder={founder} refund={refund} view={request} asking={typeof query.ask === "string" ? query.ask : null} kept={founder && request ? await keptFor("request", request.request.id) : null} />

      {receipts.length > 0 ? (
        receipts.map((receipt) => <Receipt key={receipt.payment.id} {...receipt} role={role} callId={call.id} billing={call.billing} memberCall={payment?.kind === "member_call"} giveBack={refund.giveBack.get(receipt.payment.id)?.form ?? null} />)
      ) : (
        <p className="mt-4 text-sm opacity-70">{RESULTS_WORDS.free}</p>
      )}

      <section className="mt-6 rounded border border-neutral-400 p-4">
        <p className={`text-lg font-semibold ${status.tone}`}>{status.label}</p>
        <p className="text-sm opacity-80">{status.note}</p>
        {result.reasons.length > 0 && !founder && <p className="mt-2 text-sm">{RESULTS_WORDS.byHand}</p>}
        {result.reasons.length > 0 && founder && (
          <ul className="mt-2 list-disc pl-5 text-sm">
            {result.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        )}
        <dl className="mt-4 grid grid-cols-3 gap-4 text-center">
          <Total label={RESULTS_WORDS.hostTime} seconds={result.totals?.hostSeconds} />
          <Total label={RESULTS_WORDS.customerTime} seconds={result.totals?.customerSeconds} />
          <Total label={RESULTS_WORDS.timeTogether} seconds={result.totals?.togetherSeconds} />
        </dl>
        <p className="mt-3 text-xs opacity-70">
          {RESULTS_WORDS.counted(call.billing)}
          {founder ? (call.closedAt ? " Room confirmed closed." : " Room not confirmed closed yet.") : ""}
        </p>
      </section>

      <h2 className="mt-8 text-lg font-semibold">{RESULTS_WORDS.periodsTitle}</h2>
      <div className="mt-2 grid gap-4 sm:grid-cols-3">
        <Periods title={RESULTS_WORDS.periodsHost} intervals={result.hostIntervals} />
        <Periods title={RESULTS_WORDS.periodsCustomer} intervals={result.customerIntervals} />
        <Periods title={RESULTS_WORDS.periodsTogether} intervals={result.togetherIntervals} />
      </div>

      {/* The raw record, with connection codes: for the founder only. The two people see the totals and the periods above. */}
      {founder && <h2 className="mt-8 text-lg font-semibold">Messages received from the video service</h2>}
      {!founder ? null : events.length === 0 ? (
        <p className="mt-2 text-sm opacity-70">None yet.</p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-400">
              <tr>
                <th className="py-2 pr-4 font-medium">Time</th>
                <th className="py-2 pr-4 font-medium">What</th>
                <th className="py-2 pr-4 font-medium">Who</th>
                <th className="py-2 font-medium">Connection</th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id} className="border-b border-neutral-300/40">
                  <td className="py-1.5 pr-4 whitespace-nowrap">
                    <LocalTime iso={e.providerTime.toISOString()} seconds />
                  </td>
                  <td className="py-1.5 pr-4">{EVENT_LABEL[e.type] ?? e.type}</td>
                  <td className="py-1.5 pr-4">{who(e.participantIdentity)}</td>
                  <td className="py-1.5 font-mono text-xs">{e.participantSessionId ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SitePage>
  );
}

/**
 * What was paid and why, for one payment: the call's own, or the one for more time added during
 * the call. The customer sees the charge; the host also sees the split and their payout. Its
 * sentences and figures are the ones the phone app is sent (src/lib/call-page/results-words.ts),
 * and so are the words of the form that gives money back (`giveBack`, src/lib/call-page/refund-words.ts).
 */
function Receipt(
  props: ResultsReceipt & { role: "host" | "customer" | "admin"; callId: string; /** The call was booked with a membership. */ memberCall: boolean; billing: string; /** For the call's host, while she can still give back of this payment. */ giveBack: GiveBackWords["form"] },
) {
  const { payment, giveBack } = props;
  const words = receiptWords({ ...props, split: currentSplit(payment) });

  return (
    <section className="mt-6 rounded border border-neutral-400 p-4">
      <h2 className="text-lg font-semibold">{words.title}</h2>
      <p className="mt-1">{words.headline}</p>
      {words.toBe && (
        <p className="mt-1" data-to-be-charged>
          {words.toBe.label}: <span className="font-medium">{words.toBe.amount}</span>
          <Parts parts={words.toBe.after} />
        </p>
      )}
      {words.amountLater && <p className="mt-1 text-sm opacity-70">{words.amountLater}</p>}
      {words.closedNote && <p className="mt-1 text-sm opacity-70">{words.closedNote}</p>}

      {payment.status === "charged" && (
        <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {words.rows.map((row) => (
            <Row key={row.label} label={row.label} value={<Parts parts={row.value} />} />
          ))}
        </dl>
      )}

      {words.warnings.map((warning) => (
        <p key={warning} className="mt-3 text-sm text-amber-700">
          {warning}
        </p>
      ))}

      {words.refunds.length > 0 && (
        <ul className="mt-3 text-sm">
          {words.refunds.map((line) => {
            // With the message that went with it (the host's, or Connect's).
            const refund = props.refunds.find((one) => one.id === line.id);
            return <li key={line.id}>{refund ? refundLineWords(line.words, refund) : line.words}</li>;
          })}
        </ul>
      )}

      {giveBack && (
        <form action={refundAction} className="mt-4 flex flex-wrap items-end gap-3 border-t border-neutral-400/40 pt-4 text-sm">
          <input type="hidden" name="callId" value={props.callId} />
          <input type="hidden" name="paymentId" value={payment.id} />
          <input type="hidden" name="requestId" value={randomUUID()} />
          <label>
            {giveBack.label}
            <input
              name="amount"
              type="number"
              min={0.01}
              max={giveBack.maxCents / 100}
              step="0.01"
              required
              className="mt-1 block w-40 rounded border border-neutral-400 bg-transparent px-3 py-1.5"
            />
          </label>
          <label>
            {giveBack.messageLabel}
            <input name="reason" type="text" maxLength={300} className="mt-1 block w-64 rounded border border-neutral-400 bg-transparent px-3 py-1.5" />
          </label>
          <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5">
            {giveBack.button}
          </button>
          <p className="basis-full opacity-70">{giveBack.hint}</p>
        </form>
      )}
    </section>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-neutral-300/30 py-1">
      <dt className="opacity-70">{label}</dt>
      <dd className="text-right tabular-nums">{value}</dd>
    </div>
  );
}

function Total({ label, seconds }: { label: string; seconds: number | undefined }) {
  return (
    <div>
      <dt className="text-sm opacity-70">{label}</dt>
      <dd className="text-2xl font-semibold tabular-nums">{RESULTS_WORDS.total(seconds)}</dd>
    </div>
  );
}

function Periods({ title, intervals }: { title: string; intervals: Interval[] }) {
  return (
    <div>
      <h3 className="text-sm font-medium">{title}</h3>
      {intervals.length === 0 ? (
        <p className="text-sm opacity-70">{RESULTS_WORDS.noPeriods}</p>
      ) : (
        <ul className="text-sm tabular-nums">
          {intervals.map((i) => (
            <li key={i.start}>
              <Parts parts={RESULTS_WORDS.period(i)} seconds />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
