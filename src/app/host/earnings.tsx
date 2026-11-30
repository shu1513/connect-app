import { randomUUID } from "node:crypto";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { formatMoney } from "@/lib/payments/access";
import { disputePagesOf } from "@/lib/disputes/pages";
import { debtsOfHost } from "@/lib/disputes/takeback";
import { DISPUTE_MESSAGE_WAITING, disputeMessageWaiting, lastCollectionOf, unsentEarnings, wouldCollect, type Earning } from "@/lib/payments/collect";
import { callsPiece, collectWords, EARNINGS_WORDS, fromWords, lastCollectionWords, readyWords, waitingWords } from "@/lib/payments/earnings-words";
import { STARTED_BY_CONNECT } from "@/lib/payments/uncollected-words";
import { collectEarningsAction } from "./actions";

const sum = (earnings: Earning[]) => earnings.reduce((total, e) => total + e.shareCents, 0);

/** What the host has earned and not collected yet, the button to collect it, and what their last collection really did. */
export async function Earnings({ hostId, payoutsReady, abroad, now }: { hostId: string; payoutsReady: boolean; abroad: boolean; now: Date }) {
  const earnings = await unsentEarnings(now, hostId);
  const ready = earnings.filter((e) => e.heldBack === null);
  const waiting = earnings.filter((e) => e.heldBack !== null);
  const collection = await lastCollectionOf(hostId);
  const would = wouldCollect(ready);
  const tooSoon = collection !== null && now < collection.againAt;
  // Only what a call earned counts as "a call". What has no call is said in words: tips, contributions to her project, expired member time.
  const calls = new Set(ready.flatMap((e) => (e.call ? [e.call.id] : []))).size;
  const tips = ready.filter((e) => e.tip).length;
  const contributions = ready.filter((e) => !e.call && !e.tip && e.payment.kind === "contribution").length;
  const expired = ready.filter((e) => !e.call && e.payment.kind !== "contribution").length;
  const from = [
    ...(calls > 0 ? [callsPiece(calls)] : []),
    ...(tips > 0 ? [`${tips} ${tips === 1 ? "tip" : "tips"}`] : []),
    ...(contributions > 0 ? [`${contributions} ${contributions === 1 ? "contribution" : "contributions"}`] : []),
    ...(expired > 0 ? [EARNINGS_WORDS.expiredPiece] : []),
  ];
  // A press would be refused for this reason, so the button is not offered while it lasts (minutes).
  const waitForStripe = would !== null && payoutsReady && !tooSoon && (await disputeMessageWaiting());
  // Where the host can read about each disputed payment (plans/47). A dispute the app has no record of yet has no page.
  const disputePage = await disputePagesOf(waiting.filter((e) => e.heldBack === "dispute").map((e) => e.payment));
  // A share collected before a bank dispute was lost is taken back (plans/47, part 3): what is owed, from when, and what was taken.
  const takeBacks = await debtsOfHost(hostId);

  return (
    <div className="mt-5 rounded border border-neutral-400 p-4 text-sm" data-earnings>
      <h3 className="text-base font-semibold">{EARNINGS_WORDS.title}</h3>

      <p className="mt-2">
        <span className="font-medium">{readyWords(formatMoney(sum(ready)))}</span>
        {fromWords(from)}
      </p>
      {ready.length > 0 && !would && <p className="mt-1 opacity-80">{EARNINGS_WORDS.tooLittle}</p>}
      {would && !payoutsReady && <p className="mt-1 opacity-80">{EARNINGS_WORDS.payoutNotReady}</p>}
      {would && payoutsReady && tooSoon && (
        <p className="mt-1 opacity-80">
          {EARNINGS_WORDS.collectAgain} <LocalTime iso={collection.againAt.toISOString()} />.
        </p>
      )}
      {waitForStripe && <p className="mt-1 opacity-80">{DISPUTE_MESSAGE_WAITING}</p>}
      {would && payoutsReady && !tooSoon && !waitForStripe && (
        <form action={collectEarningsAction} className="mt-2">
          <input type="hidden" name="collectionId" value={randomUUID()} />
          <p>{collectWords({ ready: formatMoney(sum(ready)), charge: formatMoney(would.feeCents), sent: formatMoney(would.sendCents), abroad })}</p>
          <button type="submit" className="mt-2 rounded bg-blue-600 px-4 py-2 font-medium text-white">
            {EARNINGS_WORDS.collectButton}
          </button>
        </form>
      )}

      {waiting.length > 0 && (
        // A busy host can have dozens of these. The total is always in sight; the list opens on request once it is long.
        <details className="mt-4" open={waiting.length <= 6}>
          <summary className="cursor-pointer">
            <span className="font-medium">{waitingWords(formatMoney(sum(waiting)))}</span> (from {waiting.length}{" "}
            {waiting.length === 1 ? "payment" : "payments"}; the reason is beside each)
          </summary>
          <ul className="mt-1 space-y-1">
            {waiting.map(({ payment, call, month, project, tip, shareCents, heldBack }) => (
              <li key={payment.id}>
                {call ? (
                  <Link href={`/calls/${call.id}/results`} className="underline underline-offset-2">
                    {EARNINGS_WORDS.callOn} <LocalTime iso={call.startsAt.toISOString()} />
                  </Link>
                ) : tip ? (
                  // A tip (plans/44): kept like a contribution, and named by the call it was given for.
                  <Link href={`/calls/${tip.callId}/results`} className="underline underline-offset-2" data-tip>
                    Tip for the call{tip.callStartsAt ? <> on <LocalTime iso={tip.callStartsAt.toISOString()} /></> : null}
                  </Link>
                ) : payment.kind === "contribution" ? (
                  // A contribution to her project: it has no call to link to either.
                  <span data-contribution>
                    Contribution{project ? <> to &ldquo;{project}&rdquo;</> : null}
                    {payment.chargedAt ? <>, taken <LocalTime iso={payment.chargedAt.toISOString()} /></> : null}
                  </span>
                ) : (
                  // A membership month's unused time that expired: it has no call to link to.
                  <span data-expired-time>
                    {EARNINGS_WORDS.expiredTime}
                    {month?.endsAt ? (
                      <>
                        {EARNINGS_WORDS.monthTo} <LocalTime iso={month.endsAt.toISOString()} />
                      </>
                    ) : null}
                  </span>
                )}
                {payment.extensionId ? EARNINGS_WORDS.addedTime : ""}, {formatMoney(shareCents)}:{" "}
                {heldBack === "dispute" ? (
                  disputePage.has(payment.id) ? (
                    <Link href={disputePage.get(payment.id)!.path} className="underline underline-offset-2" data-dispute-link>
                      {disputePage.get(payment.id)!.lost ? EARNINGS_WORDS.disputeLost : EARNINGS_WORDS.disputeOpen}
                    </Link>
                  ) : (
                    EARNINGS_WORDS.disputeOpen
                  )
                ) : heldBack === "refund" ? (
                  EARNINGS_WORDS.refundOnItsWay
                ) : heldBack === "founder" ? (
                  "held back by Connect for now"
                ) : heldBack === "request" ? (
                  EARNINGS_WORDS.request
                ) : heldBack === "answer_applying" ? (
                  EARNINGS_WORDS.answerApplying
                ) : heldBack === "being_sent" ? (
                  EARNINGS_WORDS.beingSent
                ) : payment.transferDueAt ? (
                  <>
                    {EARNINGS_WORDS.readyOn} <LocalTime iso={payment.transferDueAt.toISOString()} />
                  </>
                ) : (
                  EARNINGS_WORDS.notYet
                )}
              </li>
            ))}
          </ul>
        </details>
      )}

      {collection && (
        <p className="mt-4" data-last-collection>
          <span className="font-medium">
            {EARNINGS_WORDS.lastHead} <LocalTime iso={collection.last.acceptedAt.toISOString()} />:
          </span>{" "}
          {/* What was sent, what is being checked and what was not sent: every case is in the shared words. */}
          {lastCollectionWords(collection.last, formatMoney)}
          {/* A collection the helper started, after 12 months without one (plans/46, part 3b). */}
          {collection.last.startedAs === "helper" && <span data-started-by-connect> {STARTED_BY_CONNECT}</span>}
          {/* Said once: beside the money that is ready when there is some, otherwise here. */}
          {tooSoon && !would && (
            <>
              {" "}
              {EARNINGS_WORDS.collectAgain} <LocalTime iso={collection.againAt.toISOString()} />.
            </>
          )}
        </p>
      )}

      {takeBacks.length > 0 && (
        <div className="mt-4" data-take-backs>
          <p className="font-medium">Money you owe back, or that was taken back</p>
          <ul className="mt-1 space-y-1">
            {takeBacks.map((debt) => (
              <li key={debt.id} data-take-back={debt.status}>
                {/* For one that is over: all that was owed (what the app took and what a person at Connect took by hand), never the row's own remainder, which can be nothing. */}
                {formatMoney(debt.status === "taken" ? debt.amountCents + debt.byHandCents : debt.amountCents)}
                {debt.status === "taken" ? (
                  <>
                    {" "}
                    was taken back from your Stripe balance
                    {/* A day only for what the app itself took: a part a person at Connect took by hand has its own day at Stripe. */}
                    {debt.amountCents > 0 && debt.takenAt ? (
                      <>
                        {debt.byHandCents > 0 ? `, the last ${formatMoney(debt.amountCents)}` : ""} on <LocalTime iso={debt.takenAt.toISOString()} />
                      </>
                    ) : null}
                    .
                    {debt.leftoverToldAt ? " It has since turned out not to be owed: a person at Connect gives it back to you." : ""}
                    {debt.overpaidCents > 0 ? ` Another ${formatMoney(debt.overpaidCents)} was taken on top of it: a person at Connect gives that back to you.` : ""}
                  </>
                ) : debt.status === "taking" ? (
                  " is being taken back now."
                ) : debt.status === "settled" ? (
                  " was settled with Connect outside the app. Nothing more is owed for it."
                ) : debt.status === "waiting" ? (
                  " is owed back: Connect refunded a payment you had already collected. Connect does not take it by itself; a person at Connect will write to you about it."
                ) : debt.status === "objected" ? (
                  " is owed back, and you told us this is wrong. Nothing is taken until we have answered you."
                ) : (
                  <>
                    {" "}
                    is owed back: you had collected your share of a payment {debt.refundId ? "that Connect then refunded" : "the customer's bank then took back"}. Connect asks Stripe to take it from your Stripe balance{" "}
                    {debt.dueAt ? (
                      <>
                        from <LocalTime iso={debt.dueAt.toISOString()} />.
                      </>
                    ) : debt.status === "answered" ? (
                      "not before 3 days after our answer to your objection reached you by email."
                    ) : (
                      "not before 14 days after our email about it reached you."
                    )}
                    {!debt.dueAt && debt.noticeProblemToldAt && " We could not reach you by email about this, so nothing is taken for now; please check the email address of your account."}
                    {debt.status === "told" && " If you think this is wrong, you can say so on its page; nothing is taken then until we have answered you."}
                  </>
                )}{" "}
                <Link href={debt.path} className="underline underline-offset-2">
                  {debt.refundId ? "Read about this" : "Read about this dispute"}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {abroad ? (
        // No number of days is promised to a host abroad: it was only ever measured for hosts in the United States.
        <p className="mt-4 opacity-70" data-earnings-abroad>
          {EARNINGS_WORDS.afterAbroad}
        </p>
      ) : (
        <p className="mt-4 opacity-70">{EARNINGS_WORDS.afterHome}</p>
      )}
    </div>
  );
}
