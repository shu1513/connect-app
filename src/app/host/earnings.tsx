import { randomUUID } from "node:crypto";
import Link from "next/link";
import { Marked } from "@/components/marked";
import { OwedParts } from "@/components/owed-parts";
import { LocalTime } from "@/components/local-time";
import { TimedSentence } from "@/components/timed-sentence";
import { formatMoney } from "@/lib/payments/access";
import { disputePagesOf } from "@/lib/disputes/pages";
import { owedSaidIn } from "@/lib/disputes/page-said";
import { debtsOfHost } from "@/lib/disputes/takeback";
import { say } from "@/lib/home/say";
import { sentenceParts, type SentencePart } from "@/lib/home/sentence-parts";
import { viewerLanguage } from "@/lib/language";
import { disputeMessageWaiting, lastCollectionOf, seenOf, type Earning } from "@/lib/payments/collect";
import { previewOfCollection } from "@/lib/payments/collect-preview";
import { moneysShown } from "@/lib/payments/earnings-lines";
import { earningsSaidIn } from "@/lib/payments/earnings-said";
import { EARNINGS_WEB_WORDS } from "@/lib/payments/earnings-web-words";
import { ownMoneyText, sharesText, shareText } from "@/lib/payments/own-money";
import { words } from "@/words/areas";
import { collectEarningsAction } from "./actions";

/** A sentence whose first words are stressed ("Ready to collect: $29.36 (from 2 calls)"), as the box has always drawn them. Nothing in it is a moment. */
function Stressed({ parts }: { parts: SentencePart[] }) {
  return (
    <>
      {parts.map((part, index) =>
        typeof part === "string" ? (
          part
        ) : "bold" in part ? (
          <span key={index} className="font-medium">
            {part.bold}
          </span>
        ) : null,
      )}
    </>
  );
}

/**
 * What the host has earned and not collected yet, the button to collect it, and what their last collection really did.
 *
 * Said in the reader's language (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3i). What a tip and a
 * contribution to her project are called is the website's alone (the area "earnings-web"): the phone apps never name them.
 */
export async function Earnings({ hostId, now, currency, earnings, ...linked }: { hostId: string; /** What she has not collected yet, as the page read it (`unsentEarnings`): the page says a sentence of its own by these too. */ earnings: Earning[]; /** Whether the account linked to her is ready. */ payoutsReady: boolean; abroad: boolean; /** Paid in the host's own name (plans/78): the money is in her own Stripe account. */ ownAccount?: boolean; /** The money of her price (plans/182): an empty total is written in it. Every amount is written in the money of its own payment. */ currency: string; now: Date }) {
  const language = await viewerLanguage();
  const said = earningsSaidIn(language, { said: words(language, "earnings-web"), english: EARNINGS_WEB_WORDS });
  const { box, terms, line } = said;
  const ready = earnings.filter((e) => e.heldBack === null);
  const waiting = earnings.filter((e) => e.heldBack !== null);
  const collection = await lastCollectionOf(hostId);
  // A press takes the ready earnings of one place (plan 83, part 3, piece 3b). For a host who never changed her
  // country that is all of them, and everything below is about the account linked to her, as it always was.
  const { would, shares: taken, payoutsReady, abroad, ownAccount, onePlace } = await previewOfCollection(hostId, ready, { payoutsReady: linked.payoutsReady, abroad: linked.abroad, ownAccount: linked.ownAccount ?? false }, language);
  const tooSoon = collection !== null && now < collection.againAt;
  // Only what a call earned counts as "a call". What has no call is said in words: tips, contributions to her project, expired member time.
  const calls = new Set(ready.flatMap((e) => (e.call ? [e.call.id] : []))).size;
  const tips = ready.filter((e) => e.tip).length;
  const contributions = ready.filter((e) => !e.call && !e.tip && e.payment.kind === "contribution").length;
  const expired = ready.filter((e) => !e.call && e.payment.kind !== "contribution" && e.payment.kind !== "member_month").length;
  const memberMonths = ready.filter((e) => e.payment.kind === "member_month").length;
  const from = [
    ...(calls > 0 ? [said.from.calls(calls)] : []),
    ...(tips > 0 ? [said.from.tips(tips)] : []),
    ...(contributions > 0 ? [said.from.contributions(contributions)] : []),
    ...(expired > 0 ? [said.from.expired] : []),
    ...(memberMonths > 0 ? [said.from.months] : []),
  ];
  // A press would be refused for this reason, so the button is not offered while it lasts (minutes).
  const waitForStripe = would !== null && payoutsReady && !tooSoon && (await disputeMessageWaiting());
  // Where the host can read about each disputed payment (plans/47). A dispute the app has no record of yet has no page.
  const disputePage = await disputePagesOf(waiting.filter((e) => e.heldBack === "dispute").map((e) => e.payment));
  // A share collected before a bank dispute was lost is taken back (plans/47, part 3): what is owed, from when, and what was taken.
  const takeBacks = await debtsOfHost(hostId);
  const owed = owedSaidIn(language);
  // How her bank is paid, under the box: said only above amounts it is true for (plans/182, part 14), as in the apps.
  const after = said.after(abroad, ownAccount, moneysShown(earnings, collection?.last));

  return (
    <div className="mt-5 rounded border border-neutral-400 p-4 text-sm" data-earnings>
      {/* The heading is the Hosting screen's row in the apps: a sentence stands once. */}
      <h3 className="text-base font-semibold">{words(language, "hosting").app.earnings}</h3>

      <p className="mt-2">
        <Stressed parts={said.ready(sharesText(ready, currency), from)} />
      </p>
      {ready.length > 0 && !would && <p className="mt-1 opacity-80">{said.tooLittle(taken[0]?.payment.currency ?? currency)}</p>}
      {would && !payoutsReady && <p className="mt-1 opacity-80">{terms.payoutNotReady}</p>}
      {would && payoutsReady && tooSoon && (
        <p className="mt-1 opacity-80">
          <TimedSentence sentence={terms.collectAgain} at={collection.againAt} language={language} />
        </p>
      )}
      {waitForStripe && <p className="mt-1 opacity-80">{words(language, "earnings-refusals").disputeWaiting}</p>}
      {would && payoutsReady && !tooSoon && !waitForStripe && (
        <form action={collectEarningsAction} className="mt-2">
          <input type="hidden" name="collectionId" value={randomUUID()} />
          {/* The figures she reads here go back with the press: for payments in her own money they are exact, and a press takes these or none (collect.ts, `seen`). */}
          <input type="hidden" name="seen" value={seenOf(would)} />
          <p>
            {/* Her payments in her own money (plans/182, decision 9): the exact charge and what her bank is paid, each written once. */}
            {would.own?.exact
              ? said.collectOwnMoney({ ready: sharesText(taken), charge: ownMoneyText(would.own.fee), paid: ownMoneyText(would.own.paid), kept: would.own.kept ? ownMoneyText(would.own.kept) : null })
              : would.own
                ? said.collectOwnAccount({ ready: sharesText(taken), charge: formatMoney(would.feeCents, would.currency), chargeOwn: ownMoneyText(would.own.fee), paidOwn: ownMoneyText(would.own.paid) })
                : said.collect({ charge: formatMoney(would.feeCents, would.currency), sent: formatMoney(would.sendCents, would.currency), abroad })}
          </p>
          {/* Only a host who changed her country and has earnings ready in two places reads this. */}
          {onePlace && (
            <p className="mt-1 opacity-80" data-one-place>
              {onePlace}
            </p>
          )}
          <button type="submit" className="mt-2 rounded bg-blue-600 px-4 py-2 font-medium text-white">
            {terms.collectButton}
          </button>
        </form>
      )}

      {waiting.length > 0 && (
        // A busy host can have dozens of these. The total is always in sight; the list opens on request once it is long.
        <details className="mt-4" open={waiting.length <= 6}>
          <summary className="cursor-pointer">
            <Stressed parts={said.waiting(sharesText(waiting, currency), waiting.length)} />
          </summary>
          <ul className="mt-1 space-y-1">
            {waiting.map(({ payment, call, month, project, tip, shareCents, heldBack, own, addedTime }) => {
              /** A name or a reason with one moment in it, in the language the whole line is written in. */
              const timed = (sentence: string, at: Date) => <TimedSentence sentence={sentence} at={at} language={line.written} />;
              // What the money is for. Each reading is its own whole sentence.
              const what = call ? (
                addedTime ? (
                  <CallAdded sentence={line.names.callAdded} at={call.startsAt} href={`/calls/${call.id}/results`} language={line.written} />
                ) : (
                  <Link href={`/calls/${call.id}/results`} className="underline underline-offset-2">
                    {timed(line.names.call, call.startsAt)}
                  </Link>
                )
              ) : tip ? (
                // A tip (plans/44): kept like a contribution, and named by the call it was given for.
                <Link href={`/calls/${tip.callId}/results`} className="underline underline-offset-2" data-tip>
                  {tip.callStartsAt ? timed(line.webNames!.tipOn, tip.callStartsAt) : line.webNames!.tip}
                </Link>
              ) : payment.kind === "contribution" ? (
                // A contribution to her project: it has no call to link to either.
                // (Her project's name goes into the sentence's blank as the letters it is.)
                <span data-contribution>
                  {payment.chargedAt ? (
                    <TimedSentence sentence={project ? line.webNames!.contributionToTaken : line.webNames!.contributionTaken} values={project ? { project } : {}} at={payment.chargedAt} language={line.written} />
                  ) : project ? (
                    say(line.webNames!.contributionTo, { project }, line.written)
                  ) : (
                    line.webNames!.contribution
                  )}
                </span>
              ) : (
                // A membership month's unused time that expired: it has no call to link to.
                <span data-expired-time>
                  {month?.endsAt ? timed(payment.kind === "member_month" ? line.names.monthTo : line.names.expiredTo, month.endsAt) : payment.kind === "member_month" ? line.names.month : line.names.expired}
                </span>
              );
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
          {/* Said once: beside the money that is ready when there is some, otherwise here. */}
          {tooSoon && !would && (
            <>
              {" "}
              <TimedSentence sentence={terms.collectAgain} at={collection.againAt} language={language} />
            </>
          )}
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

/**
 * "Call on Dec 21, 3:00 PM (added time)": the link is the call with its time, and what follows the time stands
 * after the link, as it always did. (A translation that puts the time first links the time alone.)
 */
function CallAdded({ sentence, at, href, language }: { sentence: string; at: Date; href: string; language: string }) {
  const parts = sentenceParts(sentence, {}, { when: at.toISOString() }, language);
  const cut = parts.findIndex((part) => typeof part !== "string" && "time" in part) + 1 || parts.length;
  const drawn = (part: SentencePart, index: number) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={index} iso={part.time} /> : part.bold);
  return (
    <>
      <Link href={href} className="underline underline-offset-2">
        {parts.slice(0, cut).map(drawn)}
      </Link>
      {parts.slice(cut).map(drawn)}
    </>
  );
}
