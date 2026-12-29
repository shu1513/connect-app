import { randomUUID } from "node:crypto";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { askWords, choiceWords, hostStepWords, tipLineWords } from "@/lib/contributions/tip-box";
import { tipChoices, type TipSaid } from "@/lib/contributions/tip-rules";
import type { TipView } from "@/lib/contributions/tips";
import { stateOf } from "@/lib/contributions/views";
import { moneyNameIn } from "@/lib/home/money";
import { say } from "@/lib/home/say";
import type { SentencePart } from "@/lib/home/sentence-parts";
import { currentSplit } from "@/lib/payments/actions";
import { letTipGoAsHostAction, refundTipAsHostAction } from "@/app/tips/actions";

const smallButton = "rounded border border-neutral-500 px-3 py-1.5 text-sm";

/** A sentence in parts: a moment is written by the browser, in its own time zone. */
const drawn = (parts: SentencePart[]) => parts.map((part, at) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={at} iso={part.time} /> : <strong key={at}>{part.bold}</strong>));

/**
 * The box that asks the customer of a call for a tip (plans/44, decisions 1 and 4). It only
 * leads to the summary page: nothing is written, and nothing is charged, by anything here. The
 * customer pays the amount they pick (plans/117-tip-fee-out-of-the-tip.md). The box shows the amounts alone:
 * what the host receives of one, once the payment fee has come out, is said on the summary page, before anything
 * is paid, and not here beside each amount (the founder, 11 December 2026: it "confuses the customer").
 *
 * The three amounts follow what the call cost (`callCents`, plans/118-tip-amounts-by-percent.md): "10% ($12.00)",
 * or plain amounts after a call under $50.00. The largest tip (plans/118, decision 7) is named beside the field,
 * so that nobody has to find it out by trying. The second amount is the chosen one when the box opens (the first,
 * after a call so dear that only one is offered).
 *
 * The box invites with "thank-you", not "tip" (the founder, 23 December 2026: "people have a lot of negative
 * feeling with tip"): its heading, its button, the small link that opens it and the box before a large one. The
 * Payment Terms, the sentences before paying, the emails and a host's earnings still say "tip".
 *
 * `said`: the box's words in the reader's language (plans/171, piece 2p; the area "tip", which only the website
 * reads). The page it leads to is still English (part 4 of that plan).
 *
 * `currency`: the money of the call, which is the money of its tip (plans/182, part 8): the same numbers in it.
 * `byCard`: the fee of the tip follows the card that pays it (decision 12 of that plan): the words beside the
 * button then name the card step.
 */
export function TipAsk({ callId, hostName, callCents, currency, byCard, said }: { callId: string; hostName: string; callCents: number; currency: string; byCard: boolean; said: TipSaid }) {
  const choices = tipChoices(callCents, currency);
  const words = askWords(said, hostName, { currency, byCard });
  return (
    <section className="mt-4 rounded border border-neutral-400 p-4 text-sm" data-tip-ask>
      <h2 className="text-base font-semibold">{words.title}</h2>
      <p className="mt-1 opacity-80">{words.youPay}</p>
      <form action="/tips/new" method="get" className="mt-2">
        <input type="hidden" name="call" value={callId} />
        <ul className="space-y-1">
          {choices.map((choice, index) => (
            <li key={choice.cents}>
              <label className="inline-flex min-h-9 items-center gap-2">
                <input type="radio" name="amount" value={(choice.cents / 100).toFixed(2)} defaultChecked={index === Math.min(1, choices.length - 1)} />
                {choiceWords(said, choice, currency)}
              </label>
            </li>
          ))}
        </ul>
        <label className="mt-2 block">
          {words.other}
          <input dir="ltr" type="text" name="other" inputMode="decimal" maxLength={12} placeholder="7.00" className="mt-1 block w-32 rounded border border-neutral-400 bg-transparent px-3 py-2" />
        </label>
        <button type="submit" className="mt-3 rounded bg-blue-600 px-4 py-2 font-medium text-white">
          {words.goOn}
        </button>
        <span className="ms-2 opacity-70">{words.nextPage}</span>
      </form>
    </section>
  );
}

/**
 * The tip of a call, as its customer, its host or the founder reads it. The customer's own tip
 * lives on its own page (the card step, cancelling); the host lets a held tip go and refunds a
 * taken one here; the founder only reads, and acts on the founder's page.
 *
 * `said`: the line's words in the reader's language (plans/171, piece 2p). Which sentence is said, and with
 * what in its blanks, is decided in src/lib/contributions/tip-box.ts; the founder reads English there.
 */
export function TipLine({ view, role, otherName, said }: { view: TipView; role: "host" | "customer" | "admin"; otherName: string; said: TipSaid }) {
  const { tip, tipCents, row } = view;
  const { payment, share } = row;
  const state = stateOf(payment);
  const sent = share?.transferStatus === "sent";
  const disputed = payment.dispute === "open" || payment.dispute === "lost";
  // The tip is what the customer pays; `tipCents` is what of it reaches the host (plans/117-tip-fee-out-of-the-tip.md).
  const line = tipLineWords(said, {
    role,
    otherName,
    state,
    paidCents: payment.amountCents,
    tipCents,
    currency: tip.currency,
    takeAt: payment.takeAt ? payment.takeAt.toISOString() : null,
    takenAt: payment.takenAt ? payment.takenAt.toISOString() : null,
    takenCents: payment.takenCents,
    everHeld: Boolean(payment.authorisedAt),
    problem: Boolean(payment.problem),
    refundedCents: payment.refundedCents,
    refundUnderWayCents: row.refundUnderWayCents,
    disputed,
    share: share
      ? { cents: currentSplit(share).hostShareCents, sent, transferCents: share.transferCents ?? 0, ownAccount: Boolean(share.sellerCountry), payoutFeeCents: share.payoutFeeCents ?? 0, dueAt: share.transferDueAt ? share.transferDueAt.toISOString() : null }
      : null,
  });
  const steps = hostStepWords(said, { takenCents: payment.takenCents, paidCents: payment.amountCents, currency: tip.currency });
  return (
    <section className="mt-4 rounded border border-neutral-400 p-4 text-sm" data-tip={state}>
      <h2 className="text-base font-semibold">{line.title}</h2>

      {line.paragraphs.map((parts, at) => (
        <p key={at} className="mt-1">
          {drawn(parts)}
        </p>
      ))}
      {line.link && (
        <p className="mt-1">
          <Link href={`/contributions/${tip.id}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
            {line.link}
          </Link>
        </p>
      )}

      {role === "host" && state === "held" && (
        <form action={letTipGoAsHostAction} className="mt-2">
          <input type="hidden" name="payment" value={payment.id} />
          <button type="submit" className={smallButton}>
            {steps.letGo}
          </button>
          <span className="ms-2 opacity-70">{steps.letGoNote}</span>
        </form>
      )}
      {role === "host" && state === "taken" && share && !sent && row.refundableCents > 0 && !disputed && (
        <form action={refundTipAsHostAction} className="mt-2 flex flex-wrap items-end gap-2">
          <input type="hidden" name="payment" value={payment.id} />
          {/* Made when this page was drawn: the same press, sent twice, is one refund. */}
          <input type="hidden" name="request" value={randomUUID()} />
          <label>
            {/* The gap stands on the words: the field is from the left in every language, so its own "start" is always its left. */}
            {/* The label names the money of the tip (plans/182, part 10; plans/188): US dollars as the words always were, and every other money by its name. */}
            <span className="me-2">{tip.currency === "aud" ? said.tip.giveBackAud : tip.currency === "usd" ? steps.giveBack : say(said.tip.giveBackOwn, { money: moneyNameIn(tip.currency, said.language) }, said.language)}</span>
            <input dir="ltr" name="amount" type="text" inputMode="decimal" maxLength={12} defaultValue={(row.refundableCents / 100).toFixed(2)} className="w-28 rounded border border-neutral-400 bg-transparent px-2 py-1" />
          </label>
          <button type="submit" className={smallButton}>
            {steps.refund}
          </button>
          <span className="basis-full opacity-70">{steps.refundNote}</span>
        </form>
      )}
      {role === "host" && state === "taken" && sent && <p className="mt-1 opacity-70">{steps.collectedOnly}</p>}
    </section>
  );
}
