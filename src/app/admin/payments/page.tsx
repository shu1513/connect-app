import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { and, count, desc, eq, inArray, isNull, lt } from "drizzle-orm";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { db, schema } from "@/db";
import { flaggedPayments, leftToStaff, waitingPayments } from "@/lib/admin/money-lists";
import { readPage } from "@/lib/admin/search-rules";
import { disputesForFounder } from "@/lib/disputes/record";
import { reasonWords, standingOf } from "@/lib/disputes/status";
import { APP_NAME } from "@/lib/home/app-name";
import { memberPartPaymentIds } from "@/lib/membership/part-call";
import { readNotice } from "@/lib/notice";
import { moneyNameOf, moneysText, sumByMoney } from "@/lib/home/money";
import { formatMoney } from "@/lib/payments/access";
import { currentSplit } from "@/lib/payments/actions";
import { unsentEarnings, type Earning } from "@/lib/payments/collect";
import { isDecided, moneyPlan } from "@/lib/payments/take";
import { requireAdmin } from "@/lib/session";
import { chargeReviewed, finalCollection, releaseReviewed } from "../actions";
import { AdminFrame } from "../admin-frame";
import { minChargeOf } from "@/lib/payments/pricing";

export const metadata: Metadata = { title: "Payments" };

/** How many call payments one page of the table holds. */
const PAYMENTS_PER_PAGE = 50;

const STATUS_LABEL: Record<string, string> = {
  awaiting_payment: "Waiting for payment",
  held: "Held",
  charged: "Charged",
  closed_uncharged: "Closed, not charged",
};

/**
 * The money of calls (plans/178-admin-for-a-support-team.md, part 2): what waits for a decision, what is on hold,
 * what hosts have not collected, and every call payment, 50 a page. What each list means is in
 * docs/admin-handbook.md, not on the page.
 */
export default async function AdminPaymentsPage(props: PageProps<"/admin/payments">) {
  const admin = await requireAdmin();
  // What only a master may do is not drawn for a support person (plans/178-admin-for-a-support-team.md, part 3).
  const master = admin.role === "master";
  const query = await props.searchParams;
  const notice = readNotice("/admin/payments", query);
  const [{ total }] = await db.select({ total: count() }).from(schema.payments).innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId));
  const pages = Math.max(1, Math.ceil(total / PAYMENTS_PER_PAGE));
  // A number past the last page is the last page: never an empty table under a count.
  const page = Math.min(readPage(query.page), pages);
  const rows = await db
      .select({ payment: schema.payments, call: schema.calls })
      .from(schema.payments)
      .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
      .orderBy(desc(schema.calls.startsAt), desc(schema.payments.id))
      .limit(PAYMENTS_PER_PAGE)
      .offset((page - 1) * PAYMENTS_PER_PAGE);

  // Everything earned and not yet sent to a host, read on its own (not from the table below), so money that nobody
  // collects, or that belongs to a host who can no longer log in, stays in sight.
  //
  // Added up in each money by itself, never across two (plans/182, rule 4; part 12): "$300.00 + A$120.00", US dollars
  // first. A final collection sends one money for each press, so a closed account with two shows both amounts until
  // the second press.
  const unsent = await unsentEarnings(new Date());
  const amountsOf = (shares: readonly Earning[]) => sumByMoney(shares.map((one) => ({ cents: one.shareCents, currency: one.payment.currency })), "usd");
  const uncollected = new Map<string, { all: Earning[]; ready: Earning[]; oldestReady: Date | null }>();
  for (const earning of unsent) {
    // By whose money it is: the call's host or, for expired member time (which has no call), its membership's host.
    const row = uncollected.get(earning.hostId) ?? { all: [], ready: [], oldestReady: null };
    row.all.push(earning);
    const readyAt = earning.payment.transferDueAt;
    if (earning.heldBack === null && readyAt) {
      row.ready.push(earning);
      if (!row.oldestReady || readyAt < row.oldestReady) row.oldestReady = readyAt;
    }
    uncollected.set(earning.hostId, row);
  }
  const uncollectedTotal = moneysText(amountsOf(unsent));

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

  const [waiting, flagged, bank] = await Promise.all([waitingPayments(), flaggedPayments(), disputesForFounder()]);
  const memberParts = await memberPartPaymentIds(db, [...waiting, ...rows].map((row) => row.payment));

  // The names of the people on this page, and which of the hosts with money waiting have a closed account.
  const ids = new Set<string>([...uncollected.keys()]);
  for (const { call } of [...rows, ...waiting, ...flagged, ...onHold]) ids.add(call.hostId).add(call.customerId);
  for (const dispute of [...bank.open, ...bank.ended]) ids.add(dispute.hostId).add(dispute.customerId);
  const people = ids.size > 0 ? await db.select({ id: schema.user.id, name: schema.user.name, closedAt: schema.user.closedAt, deletedByOwnerAt: schema.user.deletedByOwnerAt }).from(schema.user).where(inArray(schema.user.id, [...ids])) : [];
  const nameOf = new Map(people.map((p) => [p.id, p.name]));
  const closed = new Set(people.filter((p) => p.closedAt).map((p) => p.id));
  // An account its owner deleted has no button: the helper sends what she left.
  const deletedByOwner = new Set(people.filter((p) => p.deletedByOwnerAt).map((p) => p.id));
  const field = "mt-1 block w-32 rounded border border-neutral-400 bg-transparent px-2 py-1";
  const link = "underline underline-offset-2";

  return (
    <AdminFrame>
      <h1 className="text-2xl font-semibold">Payments</h1>
      <p className="mt-2 flex flex-wrap gap-x-4 text-sm">
        <Link href="/admin/refund" className={`inline-flex min-h-11 items-center ${link}`}>
          Refund a call
        </Link>
        {master && (
          <Link href="/admin/waiting-earnings" className={`inline-flex min-h-11 items-center ${link}`}>
            Earnings that still wait
          </Link>
        )}
        <Link href="/admin/connection" className={`inline-flex min-h-11 items-center ${link}`}>
          Connection record
        </Link>
      </p>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      <h2 id="waiting" className="mt-8 scroll-mt-4 text-lg font-semibold">
        {/* A call with more time added has two payments, each with its own buttons: it is one call, as on "To do". */}
        Calls waiting for a decision ({new Set(waiting.map(({ call }) => call.id)).size})
      </h2>
      {waiting.length > 0 && (
        <ul className="mt-3 space-y-4" data-waiting-payments>
          {waiting.map(({ payment, call, decideBy }) => (
            <li key={payment.id} className="rounded border border-neutral-400 p-4 text-sm">
              <p className="font-medium">
                {nameOf.get(call.hostId)} (host) and {nameOf.get(call.customerId)} (customer), <LocalTime iso={call.startsAt.toISOString()} />
              </p>
              <p className="mt-1">
                {payment.kind === "member_call" ? "Set aside from the customer's membership" : "Held"}: {formatMoney(payment.bookedCents, payment.currency)}. Decide by{" "}
                <strong>
                  <LocalTime iso={decideBy.toISOString()} />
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
                <Link href={`/calls/${call.id}/results`} className={`inline-flex min-h-11 items-center ${link}`}>
                  See the call&apos;s record
                </Link>
              </p>
                <div className="mt-3 flex flex-wrap items-end gap-x-8 gap-y-4">
                  <form action={chargeReviewed} className="flex items-end gap-2">
                    <input type="hidden" name="paymentId" value={payment.id} />
                    <label>
                      {/* In the money of the payment (plans/182, part 10): "Charge (Australian dollars, up to A$140.00)". */}
                      Charge ({moneyNameOf(payment.currency)}, up to {formatMoney(payment.bookedCents, payment.currency)})
                      <input name="amount" type="number" min={minChargeOf(payment.currency) / 100} max={payment.bookedCents / 100} step="0.01" required className={field} />
                    </label>
                    <button type="submit" className="rounded bg-blue-600 px-3 py-1.5 font-medium text-white">
                      Charge
                    </button>
                  </form>
                  <form action={releaseReviewed} className="flex flex-wrap items-center gap-3" data-release>
                    <input type="hidden" name="paymentId" value={payment.id} />
                    <label className="inline-flex min-h-11 items-center gap-2">
                      <input type="checkbox" name="sure" /> I am sure
                    </label>
                    <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5">
                      Release the hold, charge nothing
                    </button>
                  </form>
                </div>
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
                <Link href={`/calls/${call.id}/results`} className={link}>
                  {nameOf.get(call.hostId)} and {nameOf.get(call.customerId)}
                </Link>
                : {payment.disputeOpen ? "the customer's bank is disputing the charge. " : ""}
                {payment.flaggedAfterCharge ? "the record changed after the charge." : ""}
              </li>
            ))}
          </ul>
        </>
      )}

      {master && bank.open.length + bank.ended.length > 0 && (
        <>
          <h2 id="bank-disputes" className="mt-10 scroll-mt-4 text-lg font-semibold">
            Bank disputes ({bank.open.length} open)
          </h2>
          <ul className="mt-2 list-disc pl-5 text-sm" data-bank-disputes>
            {[...bank.open, ...bank.ended].map((dispute) => {
              const standing = standingOf(dispute.status);
              const left = leftToStaff(dispute);
              const by = dispute.dueBy ? (
                <>
                  {" "}
                  by <LocalTime iso={dispute.dueBy.toISOString()} />
                </>
              ) : null;
              return (
                <li key={dispute.id} data-standing={standing}>
                  <Link href={`/disputes/${dispute.id}`} className={link}>
                    {nameOf.get(dispute.customerId)} (customer) and {nameOf.get(dispute.hostId)} (host), {formatMoney(dispute.amountCents, dispute.currency)}
                  </Link>
                  : {dispute.stage === "question" ? "a bank's question" : "a dispute"}, {reasonWords(dispute.reason)}.{" "}
                  {left === "appeal" && <strong data-appeal-waits>An appeal: the bank waits for an answer{by}. The app sends nothing in an appeal; an answer is given in Stripe. </strong>}
                  {left === "not_fought" && <strong data-left-to-staff>The app does not fight this one. It can be fought in Stripe{by}.</strong>}
                  {standing === "waiting" && !dispute.noAnswer && left === null && (
                    <>
                      The bank waits for an answer{by}; the app sends it.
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

      <h2 className="mt-10 text-lg font-semibold">On hold after a call ({onHold.length})</h2>
      {onHold.length > 0 && (
        <ul className="mt-2 list-disc pl-5 text-sm" data-on-hold>
          {onHold.map(({ call, plan, heldCents }) => (
            <li key={call.id}>
              <Link href={`/calls/${call.id}/results`} className={link}>
                {nameOf.get(call.hostId)} and {nameOf.get(call.customerId)}
              </Link>
              : {formatMoney(heldCents, call.currency)} held.{" "}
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

      <h2 className="mt-10 text-lg font-semibold">Earned and not yet collected ({uncollectedTotal})</h2>
      {uncollected.size > 0 && (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-sm" data-uncollected>
            <thead className="border-b border-neutral-400">
              <tr>
                <th className="py-2 pr-3 font-medium">Host</th>
                <th className="py-2 pr-3 text-right font-medium">Not collected</th>
                <th className="py-2 pr-3 text-right font-medium">Of that, ready now</th>
                <th className="py-2 pr-3 font-medium">Ready since</th>
                <th className="py-2 font-medium">Closed account</th>
              </tr>
            </thead>
            <tbody>
              {[...uncollected.entries()].map(([hostId, row]) => (
                <tr key={hostId} className="border-b border-neutral-300/40 align-top">
                  <td className="py-1.5 pr-3">
                    <Link href={`/admin/people/${hostId}`} className={link}>
                      {nameOf.get(hostId)}
                    </Link>
                  </td>
                  {/* (Nothing ready reads as nothing in the money that stands first in her total: "A$0.00".) */}
                  <td className="py-1.5 pr-3 text-right tabular-nums">{moneysText(amountsOf(row.all))}</td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">{moneysText(amountsOf(row.ready), amountsOf(row.all)[0]?.currency)}</td>
                  <td className="py-1.5 pr-3">{row.oldestReady ? <LocalTime iso={row.oldestReady.toISOString()} /> : "—"}</td>
                  <td className="py-1.5">
                    {deletedByOwner.has(hostId) && "Deleted by its owner: the helper sends it"}
                    {master && closed.has(hostId) && !deletedByOwner.has(hostId) && (
                      <form action={finalCollection} className="flex flex-wrap items-center gap-3" data-final-collection>
                        <input type="hidden" name="hostId" value={hostId} />
                        <input type="hidden" name="collectionId" value={randomUUID()} />
                        <label className="inline-flex items-center gap-2">
                          <input type="checkbox" name="sure" /> I am sure
                        </label>
                        <button type="submit" className={link}>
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

      <h2 id="call-payments" className="mt-10 scroll-mt-4 text-lg font-semibold">
        Call payments ({total})
      </h2>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left text-sm" data-call-payments>
          <thead className="border-b border-neutral-400">
            <tr>
              <th className="py-2 pr-3 font-medium">Call</th>
              <th className="py-2 pr-3 font-medium">Host / customer</th>
              <th className="py-2 pr-3 font-medium">Status</th>
              <th className="py-2 pr-3 text-right font-medium">Booked</th>
              <th className="py-2 pr-3 text-right font-medium">Charged</th>
              <th className="py-2 pr-3 text-right font-medium">Refunded</th>
              <th className="py-2 pr-3 text-right font-medium">Our fee</th>
              <th className="py-2 pr-3 text-right font-medium">Host share</th>
              <th className="py-2 pr-3 font-medium">Host paid</th>
              <th className="py-2 font-medium">Refund</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ payment, call }) => {
              const split = currentSplit(payment);
              const paid = (payment.chargedCents ?? 0) - payment.refundedCents;
              // Every amount of this row is in the payment's own money (plans/182, part 10).
              const money = (cents: number) => formatMoney(cents, payment.currency);
              return (
                <tr key={payment.id} className="border-b border-neutral-300/40 align-top" data-payment={payment.id}>
                  <td className="py-1.5 pr-3 whitespace-nowrap">
                    <Link href={`/calls/${call.id}/results`} className={link}>
                      <LocalTime iso={call.startsAt.toISOString()} />
                    </Link>
                  </td>
                  <td className="py-1.5 pr-3">
                    <Link href={`/admin/people/${call.hostId}`} className={link}>
                      {nameOf.get(call.hostId)}
                    </Link>{" "}
                    /{" "}
                    <Link href={`/admin/people/${call.customerId}`} className={link}>
                      {nameOf.get(call.customerId)}
                    </Link>
                  </td>
                  <td className="py-1.5 pr-3">
                    {STATUS_LABEL[payment.status] ?? payment.status}
                    {payment.needsReview ? " (needs review)" : ""}
                    {memberParts.has(payment.id) ? " · member time of a call partly by card" : payment.extensionId ? " · more time" : ""}
                  </td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">{money(payment.bookedCents)}</td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">
                    {payment.chargedCents === null ? "—" : money(payment.chargedCents)}
                    {/* A lowered charge shows what the record gave and who lowered it. */}
                    {payment.loweredBy && payment.recordCents !== null && (
                      <span className="block text-xs opacity-70">
                        record gave {money(payment.recordCents)}; lowered by {payment.loweredBy === "admin" ? APP_NAME : "the host"}
                      </span>
                    )}
                  </td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">{payment.refundedCents ? money(payment.refundedCents) : "—"}</td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">{payment.status === "charged" ? money(split.feeCents) : "—"}</td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">{payment.status === "charged" ? money(split.hostShareCents) : "—"}</td>
                  <td className="py-1.5 pr-3">
                    {payment.transferStatus === "sent"
                      ? money(payment.transferCents ?? 0)
                      : payment.transferStatus === "not_owed"
                        ? "nothing owed"
                        : payment.transferDueAt
                          ? `not collected (ready ${payment.transferDueAt.toISOString().slice(0, 10)})`
                          : "—"}
                  </td>
                  <td className="py-1.5">
                    {/* No refund in one press (plans/178, part 2): "Refund a call" asks for the ground and the sentence, and writes the history line. */}
                    {payment.status === "charged" && paid > 0 && !payment.disputeOpen && (
                      <Link href={`/admin/refund?call=${call.id}`} className={link} data-payment-refund>
                        Refund
                      </Link>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <p className="mt-3 flex gap-4 text-sm" data-payments-pages>
          {page > 1 && (
            <Link href={page === 2 ? "/admin/payments#call-payments" : `/admin/payments?page=${page - 1}#call-payments`} className={`inline-flex min-h-11 items-center ${link}`}>
              Newer
            </Link>
          )}
          {page < pages && (
            <Link href={`/admin/payments?page=${page + 1}#call-payments`} className={`inline-flex min-h-11 items-center ${link}`}>
              Older
            </Link>
          )}
        </p>
      )}
    </AdminFrame>
  );
}
