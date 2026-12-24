import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, isNull, lt, or } from "drizzle-orm";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { db, schema } from "@/db";
import { disputesForFounder } from "@/lib/disputes/record";
import { planFor } from "@/lib/disputes/rules";
import { reasonWords, standingOf } from "@/lib/disputes/status";
import { memberDecisionDeadline } from "@/lib/membership/calls";
import { readNotice } from "@/lib/notice";
import { membershipsToLookAt } from "@/lib/membership/health";
import { memberPartPaymentIds } from "@/lib/membership/part-call";
import { formatMoney } from "@/lib/payments/access";
import { currentSplit } from "@/lib/payments/actions";
import { unsentEarnings } from "@/lib/payments/collect";
import { decisionDeadline } from "@/lib/payments/rules";
import { isDecided, moneyPlan } from "@/lib/payments/take";
import { standInReferenceOf } from "@/lib/safety/stand-in-words";
import { requireAdmin } from "@/lib/session";
import { keptRecords } from "@/lib/kept-for-case";
import { refundAction } from "../calls/[id]/actions";
import { chargeReviewed, finalCollection, releaseReviewed } from "./actions";
import { OldZoneDataBox } from "@/components/old-zone-data-box";
import { SitePage } from "@/components/site-page";
import { APP_NAME } from "@/lib/home/app-name";

export const metadata: Metadata = { title: "Admin" };

const STATUS_LABEL: Record<string, string> = {
  awaiting_payment: "Waiting for payment",
  held: "Held",
  charged: "Charged",
  closed_uncharged: "Closed, not charged",
};

export default async function AdminPage(props: PageProps<"/admin">) {
  await requireAdmin();
  const notice = readNotice("/admin", await props.searchParams);

  const rows = await db
    .select({ payment: schema.payments, call: schema.calls })
    .from(schema.payments)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .orderBy(desc(schema.calls.startsAt))
    .limit(200);
  const people = await db.select({ id: schema.user.id, name: schema.user.name, closedAt: schema.user.closedAt, deletedByOwnerAt: schema.user.deletedByOwnerAt }).from(schema.user);
  // An account its owner deleted has no button: the helper sends what she left.
  const deletedByOwner = new Set(people.filter((p) => p.deletedByOwnerAt).map((p) => p.id));
  const nameOf = new Map(people.map((p) => [p.id, p.name]));
  const closed = new Set(people.filter((p) => p.closedAt).map((p) => p.id));

  // Everything earned and not yet sent to a host, read on its own (not from the "latest 200" list below),
  // so money that nobody collects, or that belongs to a host who can no longer log in, stays in sight.
  const uncollected = new Map<string, { totalCents: number; readyCents: number; oldestReady: Date | null }>();
  for (const earning of await unsentEarnings(new Date())) {
    // By whose money it is: the call's host or, for expired member time (which has no call), its membership's host.
    const row = uncollected.get(earning.hostId) ?? { totalCents: 0, readyCents: 0, oldestReady: null };
    row.totalCents += earning.shareCents;
    const readyAt = earning.payment.transferDueAt;
    if (earning.heldBack === null && readyAt) {
      row.readyCents += earning.shareCents;
      if (!row.oldestReady || readyAt < row.oldestReady) row.oldestReady = readyAt;
    }
    uncollected.set(earning.hostId, row);
  }
  const uncollectedTotal = [...uncollected.values()].reduce((sum, row) => sum + row.totalCents, 0);

  // Money still on hold after a call: it is taken about a day later, or when a refund request is answered.
  // Listed on its own, with the moment it is due, so a charge that was not taken in time is noticed here too.
  const endedOnHold = await db
    .selectDistinct({ call: schema.calls })
    .from(schema.payments)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .where(and(eq(schema.payments.status, "held"), eq(schema.payments.needsReview, false), isNull(schema.calls.cancelledAt), lt(schema.calls.endsAt, new Date())));
  const onHold = [];
  for (const { call } of endedOnHold) {
    const plan = await moneyPlan(call);
    if (plan.held.length > 0) onHold.push({ call, plan, heldCents: plan.held.reduce((sum, p) => sum + p.bookedCents, 0) });
  }
  onHold.sort((a, b) => (a.plan.timing?.takeAt.getTime() ?? 0) - (b.plan.timing?.takeAt.getTime() ?? 0));

  // Looked up on their own, never cut off by the "latest 200" limit above.
  const paymentsWithCalls = () =>
    db
      .select({ payment: schema.payments, call: schema.calls })
      .from(schema.payments)
      .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId));
  const [waiting, flagged] = await Promise.all([
    paymentsWithCalls()
      .where(and(eq(schema.payments.status, "held"), eq(schema.payments.needsReview, true)))
      .orderBy(asc(schema.calls.endsAt)),
    paymentsWithCalls()
      .where(or(eq(schema.payments.flaggedAfterCharge, true), eq(schema.payments.disputeOpen, true)))
      .orderBy(desc(schema.calls.startsAt)),
  ]);
  const memberParts = await memberPartPaymentIds(db, [...waiting, ...rows].map((row) => row.payment));
  const field = "mt-1 block w-32 rounded border border-neutral-400 bg-transparent px-2 py-1";
  // Memberships: only what went wrong and a person has to look at. (The full pages come with the membership pages.)
  const members = await membershipsToLookAt(new Date());
  const membersCount = members.withProblem.length + members.disputed.length + members.payBacks.length;
  // Bank disputes (plans/47): those that have not ended, and the latest that have.
  const bank = await disputesForFounder();
  const keptForCase = await keptRecords();

  return (
    <SitePage className="mx-auto w-full max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-semibold">Admin</h1>
      <OldZoneDataBox />
      <p className="mt-2 text-sm">
        <Link href="/admin/people" className="underline underline-offset-2">
          Hosts and accounts
        </Link>
        <Link href="/admin/reports" className="ml-4 underline underline-offset-2">
          Reports and safety
        </Link>
        <Link href="/admin/outbox" className="ml-4 underline underline-offset-2">
          Emails
        </Link>
        <Link href="/admin/projects" className="ml-4 underline underline-offset-2">
          Projects
        </Link>
        <Link href="/admin/memberships" className="ml-4 underline underline-offset-2">
          Memberships
        </Link>
        <Link href="/admin/refund" className="ml-4 underline underline-offset-2">
          Refund a call
        </Link>
        <Link href="/admin/debts" className="ml-4 underline underline-offset-2">
          Money hosts owe back
        </Link>
        <Link href="/admin/waiting-earnings" className="ml-4 underline underline-offset-2">
          Earnings that still wait
        </Link>
        <Link href="/admin/connection" className="ml-4 underline underline-offset-2">
          Connection record
        </Link>
      </p>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {/* So that no mark "kept for a case" is forgotten (plans/81, rule 2): it never switches itself off. */}
      {keptForCase.length > 0 && (
        <p className="mt-4 text-sm" data-kept-for-case-count={keptForCase.length}>
          <Link href="/admin/reports#kept-for-a-case" className="underline underline-offset-2">
            {keptForCase.length === 1 ? "1 record is kept for a case." : `${keptForCase.length} records are kept for a case.`}
          </Link>{" "}
          The oldest since <LocalTime iso={keptForCase[0].since.toISOString()} dateOnly />.
        </p>
      )}

      <h2 className="mt-8 text-lg font-semibold">Waiting for your decision ({waiting.length})</h2>
      <p className="mt-1 text-sm opacity-70">
        These calls have an incomplete record, so nothing was charged. Choose an amount or release the hold. If nothing is
        decided by the deadline, the hold is released and nothing is charged. A call is also listed here, whatever its record
        says, when its customer reported that someone else took it: that one is decided on its report.
      </p>
      {waiting.length === 0 ? (
        <p className="mt-3 text-sm opacity-70">Nothing is waiting.</p>
      ) : (
        <ul className="mt-3 space-y-4">
          {waiting.map(({ payment, call }) => (
            <li key={payment.id} className="rounded border border-neutral-400 p-4 text-sm">
              <p className="font-medium">
                {nameOf.get(call.hostId)} (host) and {nameOf.get(call.customerId)} (customer),{" "}
                <LocalTime iso={call.startsAt.toISOString()} />
              </p>
              <p className="mt-1">
                {payment.kind === "member_call" ? "Set aside from the customer's membership" : "Held"}: {formatMoney(payment.bookedCents)}. Decide by{" "}
                <strong>
                  <LocalTime
                    iso={(payment.kind === "member_call"
                      ? // No card hold that could run out: the limit is 3 days after the call.
                        memberDecisionDeadline(call)
                      : decisionDeadline({ callEndsAt: call.endsAt, holdExpiresAt: payment.holdExpiresAt ?? call.endsAt })
                    ).toISOString()}
                  />
                </strong>
                .
              </p>
              <p className="mt-1 opacity-80">
                {payment.reviewReason}
                {memberParts.has(payment.id)
                  ? " This is the member's time of a call that was booked with member time and the rest by card; the card payment is decided separately."
                  : payment.extensionId
                    ? " This is the payment for more time that was added during the call; the call's own payment is decided separately."
                    : ""}
              </p>
              <p className="mt-1">
                <Link href={`/calls/${call.id}/results`} className="inline-flex min-h-11 items-center underline underline-offset-2">
                  See the call&apos;s record
                </Link>
              </p>
              {standInReferenceOf(payment.reviewReason) !== null ? (
                // Held because a customer reported that someone else took the call: decided on that report, with its two buttons.
                <p className="mt-3">
                  <Link href={`/admin/reports#R-${standInReferenceOf(payment.reviewReason)}`} className="inline-flex min-h-11 items-center font-medium underline underline-offset-2">
                    Decide on report R-{standInReferenceOf(payment.reviewReason)}
                  </Link>
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap items-end gap-4">
                  <form action={chargeReviewed} className="flex items-end gap-2">
                    <input type="hidden" name="paymentId" value={payment.id} />
                    <label>
                      Charge (US dollars, up to {formatMoney(payment.bookedCents)})
                      <input name="amount" type="number" min={0.5} max={payment.bookedCents / 100} step="0.01" required className={field} />
                    </label>
                    <button type="submit" className="rounded bg-blue-600 px-3 py-1.5 font-medium text-white">
                      Charge
                    </button>
                  </form>
                  <form action={releaseReviewed}>
                    <input type="hidden" name="paymentId" value={payment.id} />
                    <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5">
                      Release the hold, charge nothing
                    </button>
                  </form>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {flagged.length > 0 && (
        <>
          <h2 className="mt-10 text-lg font-semibold">Flagged ({flagged.length})</h2>
          <ul className="mt-2 list-disc pl-5 text-sm">
            {flagged.map(({ payment, call }) => (
              <li key={payment.id}>
                <Link href={`/calls/${call.id}/results`} className="underline underline-offset-2">
                  {nameOf.get(call.hostId)} and {nameOf.get(call.customerId)}
                </Link>
                : {payment.disputeOpen ? "the customer's bank is disputing the charge. " : ""}
                {payment.flaggedAfterCharge ? "the record changed after the charge." : ""}
              </li>
            ))}
          </ul>
        </>
      )}

      {bank.open.length + bank.ended.length > 0 && (
        <>
          <h2 className="mt-10 text-lg font-semibold">Bank disputes ({bank.open.length} open)</h2>
          <p className="mt-1 text-sm opacity-70">
            A customer&apos;s bank is asking about a payment, or has taken it back until it decides. The money for a disputed payment stays where it is. The app answers the bank
            by itself: the host of a disputed payment chooses within 24 hours, and no choice counts as &quot;fight&quot;. Two kinds are left to you, and each says so: one the app does not fight, and an appeal in which the
            bank waits for an answer (the app sends nothing in an appeal).
          </p>
          <ul className="mt-2 list-disc pl-5 text-sm" data-bank-disputes>
            {[...bank.open, ...bank.ended].map((dispute) => {
              const standing = standingOf(dispute.status);
              return (
                <li key={dispute.id} data-standing={standing}>
                  <Link href={`/disputes/${dispute.id}`} className="underline underline-offset-2">
                    {nameOf.get(dispute.customerId)} (customer) and {nameOf.get(dispute.hostId)} (host), {formatMoney(dispute.amountCents)}
                  </Link>
                  : {dispute.stage === "question" ? "a bank's question" : "a dispute"}, {reasonWords(dispute.reason)}.{" "}
                  {dispute.status === "appeal_needs_response" && !dispute.noAnswer && (
                    <strong data-appeal-waits>
                      An appeal: the bank waits for an answer{dispute.dueBy ? <> by <LocalTime iso={dispute.dueBy.toISOString()} /></> : null}, and the app sends nothing in an appeal. If you want to answer, do it in Stripe.{" "}
                    </strong>
                  )}
                  {standing === "waiting" && !dispute.noAnswer && planFor(dispute) === "leave" && (
                    <strong data-left-to-founder>
                      The app does not fight this one (a compliance dispute under the amount you set). Fight it in Stripe{dispute.dueBy ? <> by <LocalTime iso={dispute.dueBy.toISOString()} /></> : null} if you want to.
                    </strong>
                  )}
                  {standing === "waiting" && !dispute.noAnswer && planFor(dispute) !== "leave" && (
                    <>
                      The bank waits for an answer{dispute.dueBy ? <> by <LocalTime iso={dispute.dueBy.toISOString()} /></> : null}; the app sends it.
                      {dispute.answerError ? <strong> The last try did not go through.</strong> : null}
                    </>
                  )}
                  {standing === "waiting" && dispute.noAnswer && "The bank takes no answer to this one."}
                  {standing === "with_bank" && "The bank is deciding."}
                  {standing === "won" && "Ended: the payment stands."}
                  {standing === "lost" && "Ended: the bank decided for the customer."}
                  {standing === "closed" && (dispute.stage === "question" ? "The bank closed its question." : "Closed without a decision by the bank.")}
                  {dispute.compliance ? " A compliance dispute: fighting it costs 500 dollars." : ""}
                </li>
              );
            })}
          </ul>
        </>
      )}

      {membersCount > 0 && (
        <>
          <h2 className="mt-10 text-lg font-semibold">Memberships to look at ({membersCount})</h2>
          <ul className="mt-2 list-disc pl-5 text-sm" data-memberships-to-look-at>
            {members.withProblem.map(({ month, hostId, customerId }) => (
              <li key={`problem-${month.id}`}>
                {nameOf.get(hostId)} (host) and {nameOf.get(customerId)} (member), month {month.number}: {month.problem}{" "}
                <span className="opacity-70">Payment at Stripe: {month.stripePaymentIntentId ?? "none"}.</span>
              </li>
            ))}
            {members.disputed.map(({ month, hostId, customerId }) => (
              <li key={`dispute-${month.id}`}>
                {nameOf.get(hostId)} (host) and {nameOf.get(customerId)} (member), month {month.number}:{" "}
                {month.dispute === "lost"
                  ? "the member's bank decided against us. The month stays frozen; please settle it by hand."
                  : "the member's bank is disputing the charge. Nothing new of this month is paid back or collected until it decides (a step that was already written down is still finished)."}{" "}
                <span className="opacity-70">Charge at Stripe: {month.stripeChargeId ?? "none"}.</span>
              </li>
            ))}
            {members.payBacks.map(({ refund, hostId, customerId }) => (
              <li key={`payback-${refund.id}`}>
                {nameOf.get(hostId)} (host) and {nameOf.get(customerId)} (member): {formatMoney(refund.amountCents)} has been owed back to the
                member since <LocalTime iso={refund.createdAt.toISOString()} />.{" "}
                {refund.lastFailedAt ? (
                  <>
                    The last try failed <LocalTime iso={refund.lastFailedAt.toISOString()} />; it is tried again every hour.
                  </>
                ) : (
                  "Stripe has not confirmed it yet."
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="mt-10 text-lg font-semibold">On hold after a call, to be taken ({onHold.length})</h2>
      <p className="mt-1 text-sm opacity-70">
        The money for a call is taken about a day after it, so that the customer can first ask for a refund. With a request it is taken when the
        host answers, and at the latest at the time shown. Refund requests are answered under{" "}
        <Link href="/admin/reports" className="underline underline-offset-2">
          Reports and safety
        </Link>
        .
      </p>
      {onHold.length === 0 ? (
        <p className="mt-3 text-sm opacity-70">Nothing is on hold after a call.</p>
      ) : (
        <ul className="mt-2 list-disc pl-5 text-sm" data-on-hold>
          {onHold.map(({ call, plan, heldCents }) => (
            <li key={call.id}>
              <Link href={`/calls/${call.id}/results`} className="underline underline-offset-2">
                {nameOf.get(call.hostId)} and {nameOf.get(call.customerId)}
              </Link>
              : {formatMoney(heldCents)} held.{" "}
              {isDecided(plan.request) ? (
                "The answer to a refund request is being applied."
              ) : plan.timing ? (
                <>
                  {plan.request ? "A refund request is waiting for the host. Taken at the latest on " : "Due to be taken on "}
                  <LocalTime iso={plan.timing.takeAt.toISOString()} />.
                </>
              ) : (
                ""
              )}
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10 text-lg font-semibold">Earned and not yet collected ({formatMoney(uncollectedTotal)})</h2>
      <p className="mt-1 text-sm opacity-70">
        Hosts collect their earnings themselves, so nothing is sent until a host presses the button. This is every host&apos;s money that
        has been charged and not sent yet, less our fee. A host whose account is closed cannot log in: run a final collection for them here. It takes the usual collection charge of 25 cents; 25 cents or less is sent whole. For a host who deleted her own account the helper does that by itself, once a day.
      </p>
      {uncollected.size === 0 ? (
        <p className="mt-3 text-sm opacity-70">Nothing is waiting to be collected.</p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-sm" data-uncollected>
            <thead className="border-b border-neutral-400">
              <tr>
                <th className="py-2 pr-3 font-medium">Host</th>
                <th className="py-2 pr-3 font-medium text-right">Not collected</th>
                <th className="py-2 pr-3 font-medium text-right">Of that, ready now</th>
                <th className="py-2 pr-3 font-medium">Ready since</th>
                <th className="py-2 font-medium">Closed account</th>
              </tr>
            </thead>
            <tbody>
              {[...uncollected.entries()].map(([hostId, row]) => (
                <tr key={hostId} className="border-b border-neutral-300/40 align-top">
                  <td className="py-1.5 pr-3">{nameOf.get(hostId)}</td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">{formatMoney(row.totalCents)}</td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">{formatMoney(row.readyCents)}</td>
                  <td className="py-1.5 pr-3">{row.oldestReady ? <LocalTime iso={row.oldestReady.toISOString()} /> : "—"}</td>
                  <td className="py-1.5">
                    {deletedByOwner.has(hostId) && "Deleted by its owner: the helper sends it"}
                    {closed.has(hostId) && !deletedByOwner.has(hostId) && (
                      <form action={finalCollection}>
                        <input type="hidden" name="hostId" value={hostId} />
                        <input type="hidden" name="collectionId" value={randomUUID()} />
                        <button type="submit" className="underline underline-offset-2">
                          Run a final collection
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="mt-10 text-lg font-semibold">Call payments (latest 200)</h2>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-neutral-400">
            <tr>
              <th className="py-2 pr-3 font-medium">Call</th>
              <th className="py-2 pr-3 font-medium">Host / customer</th>
              <th className="py-2 pr-3 font-medium">Status</th>
              <th className="py-2 pr-3 font-medium text-right">Booked</th>
              <th className="py-2 pr-3 font-medium text-right">Charged</th>
              <th className="py-2 pr-3 font-medium text-right">Refunded</th>
              <th className="py-2 pr-3 font-medium text-right">Our fee</th>
              <th className="py-2 pr-3 font-medium text-right">Host share</th>
              <th className="py-2 pr-3 font-medium">Host paid</th>
              <th className="py-2 font-medium">Full refund</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ payment, call }) => {
              const split = currentSplit(payment);
              const paid = (payment.chargedCents ?? 0) - payment.refundedCents;
              return (
                <tr key={payment.id} className="border-b border-neutral-300/40 align-top">
                  <td className="py-1.5 pr-3 whitespace-nowrap">
                    <Link href={`/calls/${call.id}/results`} className="underline underline-offset-2">
                      <LocalTime iso={call.startsAt.toISOString()} />
                    </Link>
                  </td>
                  <td className="py-1.5 pr-3">
                    {nameOf.get(call.hostId)} / {nameOf.get(call.customerId)}
                  </td>
                  <td className="py-1.5 pr-3">
                    {STATUS_LABEL[payment.status] ?? payment.status}
                    {payment.needsReview ? " (needs review)" : ""}
                    {memberParts.has(payment.id) ? " · member time of a call partly by card" : payment.extensionId ? " · more time" : ""}
                  </td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">{formatMoney(payment.bookedCents)}</td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">
                    {payment.chargedCents === null ? "—" : formatMoney(payment.chargedCents)}
                    {/* A lowered charge shows what the record gave and who lowered it. */}
                    {payment.loweredBy && payment.recordCents !== null && (
                      <span className="block text-xs opacity-70">
                        record gave {formatMoney(payment.recordCents)}; lowered by {payment.loweredBy === "admin" ? APP_NAME : "the host"}
                      </span>
                    )}
                  </td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">{payment.refundedCents ? formatMoney(payment.refundedCents) : "—"}</td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">{payment.status === "charged" ? formatMoney(split.feeCents) : "—"}</td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">{payment.status === "charged" ? formatMoney(split.hostShareCents) : "—"}</td>
                  <td className="py-1.5 pr-3">
                    {payment.transferStatus === "sent"
                      ? formatMoney(payment.transferCents ?? 0)
                      : payment.transferStatus === "not_owed"
                        ? "nothing owed"
                        : payment.transferDueAt
                          ? `not collected (ready ${payment.transferDueAt.toISOString().slice(0, 10)})`
                          : "—"}
                  </td>
                  <td className="py-1.5">
                    {payment.status === "charged" && paid > 0 && payment.transferStatus !== "sent" && !payment.disputeOpen && (
                      <form action={refundAction}>
                        <input type="hidden" name="callId" value={call.id} />
                        <input type="hidden" name="paymentId" value={payment.id} />
                        <input type="hidden" name="requestId" value={randomUUID()} />
                        <input type="hidden" name="amount" value={(paid / 100).toFixed(2)} />
                        <input type="hidden" name="reason" value="Full refund by the founder" />
                        <button type="submit" className="underline underline-offset-2">
                          Refund {formatMoney(paid)}
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </SitePage>
  );
}
