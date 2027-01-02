import Link from "next/link";
import { Marked } from "@/components/marked";
import { OwedParts } from "@/components/owed-parts";
import { TimedSentence } from "@/components/timed-sentence";
import { formatMoney } from "@/lib/payments/access";
import { disputePagesOf } from "@/lib/disputes/pages";
import { owedSaidIn } from "@/lib/disputes/page-said";
import { debtsOfHost } from "@/lib/disputes/takeback";
import { amountCut } from "@/lib/home/ready-amount";
import type { SentencePart } from "@/lib/home/sentence-parts";
import { viewerLanguage } from "@/lib/language";
import { disputeMessageWaiting, firstPaymentStill, lastCollectionOf, type Earning } from "@/lib/payments/collect";
import { previewOfCollection } from "@/lib/payments/collect-preview";
import { moneysShown } from "@/lib/payments/earnings-lines";
import { earningsSaidIn } from "@/lib/payments/earnings-said";
import { EARNINGS_WEB_WORDS } from "@/lib/payments/earnings-web-words";
import { sharesText, shareText } from "@/lib/payments/own-money";
import { words } from "@/words/areas";
import { CollectForm } from "./collect-form";
import { EarningWhat } from "./earning-what";
import { readyFrom } from "./ready-from";

/** A sentence whose first words are stressed ("Ready to collect: $29.36 (from 2 calls)"), as the box has always drawn them. Nothing in it is a moment. */
function Stressed({ parts, green = null }: { parts: SentencePart[]; /** An amount in the stressed words to draw green and bold: what she can collect now (the founder, 1 January 2027). */ green?: string | null }) {
  return (
    <>
      {parts.map((part, index) => {
        if (typeof part === "string") return part;
        if (!("bold" in part)) return null;
        const cut = amountCut(part.bold, green);
        return (
          <span key={index} className="font-medium">
            {cut ? (
              <>
                {cut.before}
                <span className="font-bold text-[#166534]" data-ready-amount>
                  {cut.amount}
                </span>
                {cut.after}
              </>
            ) : (
              part.bold
            )}
          </span>
        );
      })}
    </>
  );
}

/**
 * What the host has earned and not collected yet, the button to collect it, and what their last collection really did.
 *
 * Said in the reader's language (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3i). What a tip and a
 * contribution to her project are called is the website's alone (the area "earnings-web"): the phone apps never name them.
 */
export async function Earnings({ hostId, currency, earnings, ...linked }: { hostId: string; /** What she has not collected yet, as the page read it (`unsentEarnings`): the page says a sentence of its own by these too. */ earnings: Earning[]; /** The payout account linked to her. */ accountId: string; /** Whether the account linked to her is ready. */ payoutsReady: boolean; abroad: boolean; /** Paid in the host's own name (plans/78): the money is in her own Stripe account. */ ownAccount?: boolean; /** The money of her price (plans/182): an empty total is written in it. Every amount is written in the money of its own payment. */ currency: string }) {
  const language = await viewerLanguage();
  const said = earningsSaidIn(language, { said: words(language, "earnings-web"), english: EARNINGS_WEB_WORDS });
  const { box, terms, line } = said;
  const ready = earnings.filter((e) => e.heldBack === null);
  const waiting = earnings.filter((e) => e.heldBack !== null);
  const collection = await lastCollectionOf(hostId);
  // A press takes the ready earnings of one place (plan 83, part 3, piece 3b). For a host who never changed her
  // country that is all of them, and everything below is about the account linked to her, as it always was.
  const { would, shares: taken, payoutsReady, abroad, ownAccount, onePlace, accountId, place } = await previewOfCollection(hostId, ready, { payoutsReady: linked.payoutsReady, abroad: linked.abroad, ownAccount: linked.ownAccount ?? false }, language);
  const from = readyFrom(said, ready);
  // A press would be refused for this reason, so the button is not offered while it lasts (minutes).
  const waitForStripe = would !== null && payoutsReady && (await disputeMessageWaiting());
  // Where the host can read about each disputed payment (plans/47). A dispute the app has no record of yet has no page.
  const disputePage = await disputePagesOf(waiting.filter((e) => e.heldBack === "dispute").map((e) => e.payment));
  // A share collected before a bank dispute was lost is taken back (plans/47, part 3): what is owed, from when, and what was taken.
  const takeBacks = await debtsOfHost(hostId);
  const owed = owedSaidIn(language);
  // How her bank is paid, under the box: said only above amounts it is true for (plans/182, part 14), as in the apps.
  // (Until the first payment to that payout account is 14 days old, it names the 7 to 14 days of a very first payment: plans/209, part A.)
  const after = said.after(abroad, ownAccount, moneysShown(earnings, collection?.last), await firstPaymentStill(hostId, accountId ?? linked.accountId, new Date()));

  return (
    // No heading to read: the row this box stands in is named "Earnings" (the founder, 1 January 2027). A screen
    // reader still hears the box's name.
    <div className="mt-5 rounded border border-neutral-400 p-4 text-sm" role="group" aria-label={words(language, "hosting").app.earnings} data-earnings>
      <p>
        {/* Green only while something is ready: "$0.00" stays as the words around it. */}
        <Stressed parts={said.ready(sharesText(ready, currency), from)} green={ready.length > 0 ? sharesText(ready, currency) : null} />
      </p>
      {ready.length > 0 && !would && <p className="mt-1 opacity-80">{said.tooLittle(taken[0]?.payment.currency ?? currency)}</p>}
      {would && !payoutsReady && <p className="mt-1 opacity-80">{terms.payoutNotReady}</p>}
      {waitForStripe && <p className="mt-1 opacity-80">{words(language, "earnings-refusals").disputeWaiting}</p>}
      {would && payoutsReady && !waitForStripe && (
        <CollectForm hostId={hostId} would={would} place={place} taken={taken} abroad={abroad} onePlace={onePlace} said={said} language={language} />
      )}

      {waiting.length > 0 && (
        // A busy host can have dozens of these. The total is always in sight; the list opens on request once it is long.
        <details className="mt-4" open={waiting.length <= 6}>
          <summary className="cursor-pointer">
            <Stressed parts={said.waiting(sharesText(waiting, currency), waiting.length)} />
          </summary>
          <ul className="mt-1 space-y-1">
            {waiting.map((earning) => {
              const { payment, shareCents, heldBack, own } = earning;
              /** A name or a reason with one moment in it, in the language the whole line is written in. */
              const timed = (sentence: string, at: Date) => <TimedSentence sentence={sentence} at={at} language={line.written} />;
              // What the money is for. Each reading is its own whole sentence.
              const what = <EarningWhat earning={earning} line={line} web={line.webNames!} />;
              // Why it is not ready.
              const why =
                heldBack === "dispute" ? (
                  disputePage.has(payment.id) ? (
                    <Link href={disputePage.get(payment.id)!.path} className="underline underline-offset-2" data-dispute-link>
                      {disputePage.get(payment.id)!.lost ? line.reasons.disputeLost : line.reasons.disputeOpen}
                    </Link>
                  ) : (
                    line.reasons.disputeOpen
                  )
                ) : heldBack === "refund" ? (
                  line.reasons.refundOnItsWay
                ) : heldBack === "founder" ? (
                  line.reasons.heldByApp
                ) : heldBack === "request" ? (
                  line.reasons.request
                ) : heldBack === "answer_applying" ? (
                  line.reasons.answerApplying
                ) : heldBack === "being_sent" ? (
                  line.reasons.beingSent
                ) : heldBack === "at_stripe" ? (
                  // Paid in the host's own name (plans/78): Connect's own wait is over, or ends sooner than Stripe's.
                  payment.hostAvailableAt ? (
                    timed(line.reasons.atStripeFrom, payment.hostAvailableAt)
                  ) : (
                    line.reasons.atStripe
                  )
                ) : payment.transferDueAt ? (
                  timed(line.reasons.readyOn, payment.transferDueAt)
                ) : (
                  line.reasons.notYet
                );
              return (
                <li key={payment.id}>
                  {/* One whole sentence, "Call on …, $12.38: ready on …", with its two places drawn here. */}
                  <Marked sentence={line.frame(shareText(shareCents, payment.currency, own))} marks={{ what: () => what, why: () => why }} />
                </li>
              );
            })}
          </ul>
        </details>
      )}

      {collection && (
        <p className="mt-4" data-last-collection>
          <span className="font-medium">
            <TimedSentence sentence={box.lastHead} at={collection.last.acceptedAt} language={language} />
          </span>{" "}
          {/* What was sent, what is being checked and what was not sent: every case is in the shared words. */}
          {/* (In the money the collection's shares were counted in: one collection, one money.) */}
          {said.last(collection.last, (cents) => formatMoney(cents, collection.last.currency))}
          {/* A collection the helper started for her: she had given no sign of life for 90 days (plans/79), or money had waited 75 days in her own Stripe account (plans/78). */}
          {collection.last.startedAs === "helper" && <span data-started-by-connect> {said.startedByApp(collection.last.ownAccount)}</span>}
        </p>
      )}

      {/* The list of what she owes back, in her language (plans/171, piece 4h): the areas "owed" and "owed-terms". */}
      {takeBacks.length > 0 && (
        <div className="mt-4" data-take-backs>
          <p className="font-medium">{owed.listTitle}</p>
          <ul className="mt-1 space-y-1">
            {takeBacks.map((debt) => (
              <li key={debt.id} data-take-back={debt.status}>
                {/* The amount and where it stands: every case is in the shared words. */}
                <OwedParts parts={owed.listEntry(debt, (cents) => formatMoney(cents, debt.currency))} />{" "}
                <Link href={debt.path} className="underline underline-offset-2">
                  {debt.refundId ? owed.read : owed.readDispute}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {after === null ? null : ownAccount ? (
        <p className="mt-4 opacity-70" data-earnings-own-account>
          {after}
        </p>
      ) : (
        // No number of days is promised to a host abroad: it was only ever measured for hosts in the United States.
        <p className="mt-4 opacity-70" data-earnings-abroad>
          {after}
        </p>
      )}
    </div>
  );
}
