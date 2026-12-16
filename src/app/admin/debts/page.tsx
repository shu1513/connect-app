import type { Metadata } from "next";
import { inArray } from "drizzle-orm";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { SitePage } from "@/components/site-page";
import { db, schema } from "@/db";
import type { HostDebt } from "@/db/schema";
import { OWED_REASONS, owedByHandForFounder, stoppedPayBackOf, type OwedLine, type OwedReason } from "@/lib/disputes/owed-by-hand";
import { debtsForFounder } from "@/lib/disputes/takeback";
import { toGiveBackCents } from "@/lib/disputes/takeback-rules";
import { readNotice } from "@/lib/notice";
import { formatMoney } from "@/lib/payments/access";
import { requireAdmin } from "@/lib/session";
import { closeOwedAction } from "./actions";

export const metadata: Metadata = { title: "Money hosts owe back" };
export const dynamic = "force-dynamic";

const STATE: Record<string, string> = {
  told: "the host has their notice",
  waiting: "waits for you: the app does not take it by itself",
  objected: "the host objected: waits for your decision",
  answered: "the objection was answered",
  taking: "Stripe is being asked now",
  taken: "taken back",
  settled: "settled outside the app",
  cancelled: "called off",
};

/**
 * Every share a host owes back, whatever it comes from: a lost bank dispute (plans/47) or a refund given after the
 * host had collected (plans/46-part-3-money-owed.md). Each links to the page where the founder decides about it: the
 * dispute's page, or the take-back's own.
 *
 * Above them, "Owed by hand" (plans/45-phone-apps/19b-settling-money.md): what the app has told the founder to pay
 * somebody by hand, as a plain list of things to do. The app adds nothing up and moves no money for these. The
 * founder closes each line with a note, and until then that person's details are kept.
 */
export default async function DebtsPage(props: PageProps<"/admin/debts">) {
  await requireAdmin();
  const notice = readNotice("/admin/debts", await props.searchParams);
  const byHand = await owedByHandForFounder();
  const owedLine = (item: OwedLine) => (
    <>
      <span className="font-medium">{formatMoney(item.amountCents)}</span> {item.reason === "objection_in_time" ? "from" : "to"} {item.personName}: {OWED_REASONS[item.reason as OwedReason] ?? item.reason}. On the list since{" "}
      <LocalTime iso={item.createdAt.toISOString()} />.
      {/* Which refund: two failed refunds of the same amount to the same person are told apart by this. */}
      {item.refundId && <span data-owed-refund> Refund {item.refundRef ?? item.refundId}.</span>}
      {/* Which membership and month: closing such a line settles that very month (plans/127-paid-by-hand.md). */}
      {item.about && <span data-owed-about> {item.about}</span>}
      {item.debtId && (
        <>
          {" "}
          <Link href={`/debts/${item.debtId}?as=founder`} className="underline underline-offset-2">
            The take-back
          </Link>
        </>
      )}
    </>
  );
  const { open, ended } = await debtsForFounder();
  const hostIds = [...new Set([...open, ...ended].map((debt) => debt.hostId))];
  const hosts = hostIds.length > 0 ? await db.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, hostIds)) : [];
  const nameOf = (id: string) => hosts.find((host) => host.id === id)?.name ?? "a host";
  const row = (debt: HostDebt & { path: string }) => (
    <li key={debt.id} data-debt={debt.id} data-debt-status={debt.status}>
      <Link href={debt.refundId ? `${debt.path}?as=founder` : debt.path} className="underline underline-offset-2">
        {formatMoney(["told", "waiting", "objected", "answered", "taking"].includes(debt.status) ? debt.amountCents : debt.amountCents + debt.byHandCents)} from {nameOf(debt.hostId)}
      </Link>
      , after {debt.refundId ? "a refund" : "a lost bank dispute"}: {STATE[debt.status] ?? debt.status}
      {debt.leftoverToldAt && toGiveBackCents(debt) > 0 ? `; it has since turned out not to be owed: ${formatMoney(toGiveBackCents(debt))} to give back to the host${debt.excessToldCents > 0 ? ` (besides the ${formatMoney(debt.excessToldCents)} you were told about earlier)` : ""}` : ""}
      {/* History only: whether it is still to give back is a line under "Owed by hand" (a taking from before that list existed has no line there). */}
      {debt.overpaidCents > 0 ? `; ${formatMoney(debt.overpaidCents)} was taken on top of it by hand at some time (what is still to give back is under "Owed by hand" above)` : ""}
      {(debt.status === "told" || debt.status === "answered") &&
        (debt.dueAt ? (
          <>
            , due from <LocalTime iso={debt.dueAt.toISOString()} />
          </>
        ) : debt.noticeProblemToldAt ? (
          ", and its email is not confirmed as delivered: nothing is taken until it is sent again"
        ) : (
          ", no day yet: its email has not arrived"
        ))}
      .
    </li>
  );

  return (
    <SitePage className="mx-auto w-full max-w-3xl px-4 py-10">
      <p className="text-sm">
        <Link href="/admin" className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← Admin
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold">Money hosts owe back</h1>
      <p className="mt-2 text-sm opacity-80">
        A host owes a share back when they had collected it and the payment was then taken back by the customer&apos;s bank, or refunded by you.{" "}
        <Link href="/admin/refund" className="underline underline-offset-2">
          Refund a call
        </Link>
      </p>
      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}
      <h2 className="mt-6 text-lg font-semibold">Owed by hand</h2>
      <p className="mt-2 text-sm opacity-80">
        What the app has told you to pay somebody by hand. The app moves no money for these and works nothing out: each line is the amount as you were told it. Close a line when you have paid it (or, for an objection, when you have decided that
        nothing is owed), with a note. While a line is open, that person&apos;s details are kept. One kind of line is more than a note: a member&apos;s time that could not be paid back to the card. Closing that one also settles it in the
        membership, either way you choose.
      </p>
      {byHand.open.length === 0 ? (
        <p className="mt-2 text-sm opacity-70">Nothing is owed by hand at the moment.</p>
      ) : (
        <ul className="mt-2 space-y-3 text-sm">
          {byHand.open.map((item) => (
            <li key={item.id} data-owed-by-hand={item.reason}>
              <p>{owedLine(item)}</p>
              {/* Opened again after the bank decided a lost dispute the other way: what it was closed with before, so that nobody is paid twice. */}
              {item.closedNote && (
                <p className="mt-1 font-medium" data-owed-closed-before>
                  This line was closed once before, while the bank had taken the month back, with this note: &ldquo;{item.closedNote}&rdquo; The bank has since decided the other way, so it is open again. If the member was already paid then,
                  choose &ldquo;I paid it by hand&rdquo; and do not pay again.
                </p>
              )}
              <form action={closeOwedAction} className="mt-1 flex flex-wrap items-end gap-2">
                <input type="hidden" name="item" value={item.id} />
                {/* A member's pay-back that could not go to the card: closing it also closes it in the membership's own books (plans/127-paid-by-hand.md). */}
                {stoppedPayBackOf(item) && (
                  <fieldset className="w-full" data-pay-back-choice>
                    <legend className="sr-only">How this line is closed</legend>
                    <label className="flex min-h-11 items-center gap-2">
                      <input type="radio" name="how" value="paid" required />
                      <span>
                        <span className="font-medium">I paid it by hand.</span> The membership then shows it as paid back, and the member gets an email.
                      </span>
                    </label>
                    <label className="flex min-h-11 items-center gap-2">
                      <input type="radio" name="how" value="not_owed" required />
                      <span>
                        <span className="font-medium">Nothing is owed.</span> The membership then shows it as closed, with nothing paid.
                      </span>
                    </label>
                  </fieldset>
                )}
                <label className="block grow">
                  Your note: how it was paid, or why nothing is owed
                  <input type="text" name="note" required minLength={3} maxLength={2000} className="mt-1 block w-full rounded border border-neutral-400 bg-transparent p-2" />
                </label>
                <button type="submit" className="rounded border border-neutral-500 px-4 py-2 text-sm font-medium">
                  Close this line
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      {byHand.closed.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer underline underline-offset-2">Closed (the latest)</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {byHand.closed.map((item) => (
              <li key={item.id} data-owed-by-hand-closed={item.reason}>
                {owedLine(item)} Closed by hand on <LocalTime iso={(item.closedAt ?? item.createdAt).toISOString()} />: {item.closedNote}
              </li>
            ))}
          </ul>
        </details>
      )}
      <h2 className="mt-6 text-lg font-semibold">Open</h2>
      {open.length === 0 ? <p className="mt-2 text-sm opacity-70">Nothing is owed at the moment.</p> : <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{open.map(row)}</ul>}
      <h2 className="mt-6 text-lg font-semibold">Ended (the latest)</h2>
      {ended.length === 0 ? <p className="mt-2 text-sm opacity-70">None yet.</p> : <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{ended.map(row)}</ul>}
    </SitePage>
  );
}
