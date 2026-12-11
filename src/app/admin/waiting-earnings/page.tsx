import type { Metadata } from "next";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { SitePage } from "@/components/site-page";
import { formatMoney } from "@/lib/payments/access";
import { payoutReturnsList } from "@/lib/payments/payout-came-back";
import { reasonInWords } from "@/lib/payments/payout-came-back-words";
import { waitingEarningsList } from "@/lib/payments/waiting-earnings";
import { ACCOUNT_WORDS } from "@/lib/payments/waiting-earnings-rules";
import { hostCountryName } from "@/lib/profiles/countries";
import { requireAdmin } from "@/lib/session";
import { APP_NAME } from "@/lib/home/app-name";

export const metadata: Metadata = { title: "Earnings that still wait" };
export const dynamic = "force-dynamic";

/**
 * The yearly list for the accountant (plans/79-silent-host-is-sent-her-earnings.md, decision 12): every host whose
 * earnings are still at Connect although her 90 days without a sign of life are over, and every closed or deleted
 * account with earnings still here. The oldest come first. The page only reads: the app pays nothing to any state.
 */
export default async function WaitingEarningsPage() {
  await requireAdmin();
  const lines = await waitingEarningsList(new Date());
  const cameBack = await payoutReturnsList(new Date());
  const total = lines.reduce((sum, line) => sum + line.waitingCents, 0);
  return (
    <SitePage className="mx-auto w-full max-w-5xl px-4 py-10">
      <p className="text-sm">
        <Link href="/admin" className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← Admin
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold">Earnings that still wait</h1>
      <p className="mt-2 text-sm opacity-80">
        A host who gives no sign of life for 90 days is sent her earnings by the app. This list shows the money that is still here all the same: hosts whose 90 days are over, and accounts that are closed or were deleted.
        The oldest come first. The app pays nothing to any state by itself. When this list is looked at, and what goes to which state, is for your accountant to say.
      </p>
      <p className="mt-2 text-sm opacity-80">
        Where a Stripe payout account exists, Stripe may hold an address for that host. You can read it in Stripe&apos;s dashboard if the accountant ever needs it. The app never asks a host for an address.
      </p>
      <p className="mt-6 text-sm" data-waiting-total>
        {lines.length === 0 ? "Nothing is waiting." : `${lines.length} ${lines.length === 1 ? "host" : "hosts"}, ${formatMoney(total)} in all.`}{" "}
        {/* A file, not a page: a plain link, so the browser downloads it. Also for an empty list, as a record of the day. */}
        <a href="/admin/waiting-earnings/csv" className="inline-flex min-h-11 items-center font-medium underline underline-offset-2" data-waiting-download>
          Download
        </a>
      </p>
      {lines.length > 0 && (
        <>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-neutral-400">
                  <th className="py-1.5 pr-3 font-medium">Host</th>
                  <th className="py-1.5 pr-3 font-medium">Account</th>
                  <th className="py-1.5 pr-3 font-medium">Waiting</th>
                  <th className="py-1.5 pr-3 font-medium">Why it is still here</th>
                  <th className="py-1.5 font-medium">Email and payout account</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line) => (
                  <tr key={line.hostId} className="border-b border-neutral-300/40 align-top" data-waiting-host={line.hostId}>
                    <td className="py-1.5 pr-3">
                      {line.name}
                      <span className="block opacity-70">{line.email}</span>
                      <span className="block opacity-70">{line.country ? hostCountryName(line.country) : "no host page"}</span>
                    </td>
                    <td className="py-1.5 pr-3">
                      {ACCOUNT_WORDS[line.account]}
                      <span className="block opacity-70">Last sign of life: {line.lastActiveAt ? <LocalTime iso={line.lastActiveAt.toISOString()} /> : "not recorded"}</span>
                    </td>
                    <td className="py-1.5 pr-3">
                      {formatMoney(line.waitingCents)}
                      <span className="block opacity-70">ready now: {formatMoney(line.readyCents)}</span>
                      {line.oldestAt && (
                        <span className="block opacity-70">
                          oldest charge <LocalTime iso={line.oldestAt.toISOString()} />
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 pr-3">{line.why}</td>
                    <td className="py-1.5">
                      {line.notice ? (
                        <>
                          &quot;We could not send it&quot;: {line.notice.sentAt ? <LocalTime iso={line.notice.sentAt.toISOString()} /> : "no send date on record"} ({line.notice.report})
                        </>
                      ) : (
                        "No such email."
                      )}
                      <span className="block opacity-70">Stripe payout account: {line.hasPayoutAccount ? "yes" : "no"}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* plans/79, part 4: money that left Connect, and that a host's bank sent back to her Stripe account. */}
      <h2 className="mt-10 text-lg font-semibold">Payments a bank sent back</h2>
      <p className="mt-1 text-sm opacity-80">
        Stripe told us about these payments in the last 12 months. None of this money is at {APP_NAME}: it was sent to the host&apos;s Stripe payout account, Stripe paid her bank, and the bank sent it back to her Stripe
        account. Stripe pays her bank again once the bank details there are right. Each host was told once, if she could still be reached. The newest first.
      </p>
      {cameBack.length === 0 ? (
        <p className="mt-3 text-sm opacity-70" data-came-back-none>
          No bank has sent a payment back.
        </p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-400">
                <th className="py-1.5 pr-3 font-medium">Host</th>
                <th className="py-1.5 pr-3 font-medium">Amount</th>
                <th className="py-1.5 pr-3 font-medium">The bank&apos;s reason, as Stripe gives it</th>
                <th className="py-1.5 font-medium">Seen</th>
              </tr>
            </thead>
            <tbody>
              {cameBack.map((line) => (
                <tr key={line.id} className="border-b border-neutral-300/40 align-top" data-came-back-host={line.hostId}>
                  <td className="py-1.5 pr-3">
                    {line.name}
                    <span className="block opacity-70">{line.email}</span>
                    {line.accountClosed && <span className="block opacity-70">account closed</span>}
                  </td>
                  <td className="py-1.5 pr-3">{line.amount}</td>
                  <td className="py-1.5 pr-3">{reasonInWords(line.failureCode) ?? (line.failureCode ? `Stripe's code: ${line.failureCode}` : "none given")}</td>
                  <td className="py-1.5">
                    <LocalTime iso={line.seenAt.toISOString()} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SitePage>
  );
}
