import { randomUUID } from "node:crypto";
import { supportRefundLeftCents, supportRefundLimitCents } from "@/lib/admin/levels";
import type { Metadata } from "next";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { AdminFrame } from "../admin-frame";
import { db } from "@/db";
import { memberPartPaymentIds } from "@/lib/membership/part-call";
import { moneyNameOf } from "@/lib/home/money";
import { readNotice } from "@/lib/notice";
import { formatMoney } from "@/lib/payments/access";
import { paymentsForRefund, REFUND_GROUNDS, REFUND_SEARCH_PAGE, refundEstimate } from "@/lib/payments/founder-refund";
import { requireAdmin } from "@/lib/session";
import { findForRefundAction, refundAsFounderAction } from "./actions";
import { APP_NAME } from "@/lib/home/app-name";

export const metadata: Metadata = { title: "Refund a call" };
export const dynamic = "force-dynamic";

/**
 * The founder's refund of a call's payment, also after the host has collected (plans/46-part-3-money-owed.md,
 * decisions 9 to 11). A payment is found by its call or by the customer's email address; the amount can be a part;
 * the founder names a ground and adds a sentence. After collection the customer is paid from Connect's money and the
 * host owes what her share shrinks by: the page says so, with an estimate, before the button is pressed.
 */
export default async function FounderRefundPage(props: PageProps<"/admin/refund">) {
  const admin = await requireAdmin();
  // What only a master may do is not drawn for a support person (plans/178-admin-for-a-support-team.md, part 3).
  const master = admin.role === "master";
  const query = await props.searchParams;
  // The result is addressed by the call's id or by the customer's account number, never by an email address.
  const call = typeof query.call === "string" ? query.call : "";
  const customer = typeof query.customer === "string" ? query.customer : "";
  const where = call ? `call=${encodeURIComponent(call)}` : customer ? `customer=${encodeURIComponent(customer)}` : "";
  const notice = readNotice("/admin/refund", query);
  // "Older": what comes after the last payment shown, by the list's own order (the call's start, then the payment's number).
  const [beforeTime, beforeId] = typeof query.before === "string" ? query.before.split("~") : [];
  const cursor = beforeTime && beforeId && !Number.isNaN(Date.parse(beforeTime)) && /^[0-9a-f-]{36}$/i.test(beforeId) ? { startsAt: new Date(beforeTime), paymentId: beforeId } : undefined;
  const found = call ? await paymentsForRefund({ callId: call }, cursor) : customer ? await paymentsForRefund({ customerId: customer }, cursor) : [];
  const memberParts = await memberPartPaymentIds(db, found.map((one) => one.payment));
  const box = "mt-1 block w-full rounded border border-neutral-400 p-2";

  return (
    <AdminFrame>
      <h1 className="text-2xl font-semibold">Refund a call</h1>
      <p className="mt-2 text-sm">
        {master && (
          <Link href="/admin/debts" className="inline-flex min-h-11 items-center underline underline-offset-2">
            Money hosts owe back
          </Link>
        )}
      </p>
      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      <form action={findForRefundAction} className="mt-6 max-w-md text-sm">
        <label className="block">
          Find the payment: the call&apos;s id (from its page&apos;s address), or the customer&apos;s email address
          <input type="text" name="q" defaultValue={call} required className={box} />
        </label>
        <button type="submit" className="mt-2 rounded border border-neutral-500 px-4 py-2 font-medium">
          Find
        </button>
      </form>

      {where && found.length === 0 && <p className="mt-6 text-sm">No charged payment of a call was found for that.</p>}

      <ul className="mt-6 space-y-6">
        {found.map((one) => {
          const estimate = refundEstimate(one.payment, undefined, one.reductionsCents, one.monthShare);
          // The most this member of staff gives back of it: all that is left for a master, up to $100 of the payment for support.
          const mine = master ? estimate.leftCents : Math.min(estimate.leftCents, supportRefundLeftCents(one.payment.refundedCents, one.payment.currency));
          // Every amount of this payment is in its own money (plans/182, part 10), and so is the limit for support: 100.00 of it.
          const { currency } = one.payment;
          const money = (cents: number) => formatMoney(cents, currency);
          return (
            <li key={one.payment.id} className="rounded border border-neutral-400 p-4 text-sm" data-refund-payment={one.payment.id} data-collected={one.collected ? "yes" : "no"}>
              <p className="font-medium">
                {one.customerName} with {one.hostName}, <LocalTime iso={one.startsAt.toISOString()} />
                {memberParts.has(one.payment.id) ? " (the member time of a call partly paid by card)" : one.payment.extensionId ? " (time added during the call)" : ""}
              </p>
              <p className="mt-1">
                Charged {money(one.payment.chargedCents ?? 0)}, refunded so far {money(one.payment.refundedCents)}, left to refund {money(estimate.leftCents)}.{" "}
                <Link href={`/calls/${one.callId}/results`} className="underline underline-offset-2">
                  The call
                </Link>
              </p>
              {one.memberCall && (
                <p className="mt-1 opacity-80" data-member-call>
                  Paid from a membership
                </p>
              )}
              {one.frozen ? (
                <p className="mt-2">The customer&apos;s bank has a question or a dispute on this payment, so it cannot be refunded as well.</p>
              ) : one.refundUnderWay === "accepted" ? (
                <p className="mt-2">A refund of this payment is on its way: Stripe has accepted it and has not confirmed it yet.</p>
              ) : one.refundUnderWay === "unanswered" ? (
                <p className="mt-2">A refund of this payment was recorded, and what came of it at Stripe is not confirmed yet.</p>
              ) : estimate.leftCents === 0 ? (
                <p className="mt-2">All of it has been refunded.</p>
              ) : !master && one.collected ? (
                <p className="mt-2" data-master-refund="collected">
                  The host has collected this share: a master refunds it.
                </p>
              ) : mine === 0 ? (
                <p className="mt-2" data-master-refund="limit">
                  {money(supportRefundLimitCents(one.payment.currency))} of this payment has been given back: a master refunds more.
                </p>
              ) : (
                <form action={refundAsFounderAction} className="mt-3 max-w-md space-y-3">
                  <input type="hidden" name="where" value={where} />
                  <input type="hidden" name="payment" value={one.payment.id} />
                  {/* One number for this form as it is shown: pressing twice cannot refund twice. */}
                  <input type="hidden" name="request" value={randomUUID()} />
                  {/* What this form says below depends on it: if that has changed by the time of the press, nothing is given back. */}
                  <input type="hidden" name="collected" value={one.collected ? "yes" : "no"} />
                  {one.collected ? (
                    <p className="rounded border border-neutral-400 p-2" data-refund-estimate>
                      <strong>The host has collected this share.</strong>{` The customer is paid back from ${APP_NAME}'s money.`}{" "}
                      {estimate.hostOwesCents > 0
                        ? `If you refund all that is left, the host will owe about ${money(estimate.hostOwesCents)}.`
                        : estimate.sentCents <= 0
                          ? `Nothing was sent to the host for this share (the payout fee used it up), so the host will owe nothing: ${APP_NAME} carries this refund.`
                          : one.reductionsCents >= estimate.sentCents
                            ? `Earlier refunds have already used up the ${money(estimate.sentCents)} that was sent to the host for this share, so the host will owe nothing more: ${APP_NAME} carries this refund.`
                            : "This refund takes nothing off the host's share, so the host will owe nothing for it."}
                    </p>
                  ) : (
                    <p className="opacity-80">The host has not collected this share.</p>
                  )}
                  <label className="block">
                    {`Amount to give back, in ${currency === "usd" ? "dollars" : moneyNameOf(currency)}`}
                    <input type="text" name="amount" inputMode="decimal" required pattern="\d{1,7}(\.\d{1,2})?" defaultValue={(mine / 100).toFixed(2)} className={box} />
                  </label>
                  <label className="block">
                    {`Why ${APP_NAME} decides this refund (the customer and the host both read it)`}
                    <select name="ground" required defaultValue="" className={box}>
                      <option value="" disabled>
                        Choose one
                      </option>
                      {Object.entries(REFUND_GROUNDS).map(([key, words]) => (
                        <option key={key} value={key}>
                          {words}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    A sentence of your own about what happened. The customer reads it in the email about the refund, and the host too if they had collected: write nothing that only one of them should know.
                    <textarea name="sentence" required minLength={10} maxLength={1000} rows={2} className={box} />
                  </label>
                  <button type="submit" className="rounded border border-neutral-500 px-4 py-2 font-medium">
                    Refund
                  </button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
      {where && found.length === REFUND_SEARCH_PAGE && (
        <p className="mt-6 text-sm">
          <Link href={`/admin/refund?${where}&before=${encodeURIComponent(`${found[found.length - 1].startsAt.toISOString()}~${found[found.length - 1].payment.id}`)}`} className="underline underline-offset-2">
            Older payments
          </Link>
        </p>
      )}
    </AdminFrame>
  );
}
