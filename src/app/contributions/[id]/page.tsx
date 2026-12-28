import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Sentence } from "@/components/sentence";
import { SitePage } from "@/components/site-page";
import { db, schema } from "@/db";
import {
  cardFormSaid,
  cardStepParts,
  endedLine,
  headingWords,
  holdButton,
  leadParts,
  paymentCheckSaid,
  paymentLineWords,
  paymentTitle,
  payUntilParts,
  waitingTitle,
  type ContributionSaid,
} from "@/lib/contributions/contribution-page";
import { feeFollowsCard } from "@/lib/contributions/charge";
import { tipReachesHost } from "@/lib/contributions/tip-rules";
import { contributionSaid } from "@/lib/contributions/contribution-said";
import { contributionFor, secretToPay, tooLateForItsMonth } from "@/lib/contributions/start";
import { paymentRows, stateOf, type PaymentRow } from "@/lib/contributions/views";
import type { NameIn } from "@/lib/home/person-words";
import { viewerLanguage } from "@/lib/language";
import { readNotice } from "@/lib/notice";
import { stripePublishableKey } from "@/lib/payments/stripe";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { cancelPaymentAction, payNowAction, stopContributionAction } from "../actions";
import { Linked } from "../drawn";
import { ContributionCardForm, PaymentCheck } from "./card-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "contribution").pageTitle };
}

export const dynamic = "force-dynamic";

const smallButton = "rounded border border-neutral-500 px-3 py-1.5 text-sm";

/** How the words of a sentence that lead somewhere are drawn: underlined, to `href`. */
function underlined(href: string) {
  return function underlinedWords(text: string) {
    return (
      <Link href={href} className="underline underline-offset-2">
        {text}
      </Link>
    );
  };
}

/**
 * One contribution, for its contributor only (plans/25, "The pages"): the card step, and after
 * that each payment with where it stands and its real last moment, "Cancel, nothing is charged"
 * while it is held, "Pay now" when the bank wants a confirmation or a payment failed, and "Stop
 * contributing". Opening or reloading it starts nothing new: no contribution, no payment and no
 * PaymentIntent. The card form is shown for the payment that already exists at Stripe, once a
 * pressed button has made it ready. What the page does do when it is opened, through its small
 * "check" part, is ask what became of a payment that already exists, and record the answer.
 *
 * Nothing is claimed before it is known: "nothing was charged" is said only once the hold is
 * certainly gone. Until then: "We are cancelling this payment."
 *
 * A tip after a call (plans/44) lives on this page too, in a tip's words: it is a contribution of
 * kind "tip", with a call and no project, and its one payment moves as one made once does.
 *
 * Every sentence is said in the reader's language (plans/171, part 4, piece 4k). Which one is said, and with
 * what in its blanks, is decided in src/lib/contributions/contribution-page.ts; the sentences are areas only the
 * website reads ("contribution", "contribution-terms", "tip-page"), and what a membership's card step said first
 * is read from its areas (src/lib/contributions/contribution-said.ts).
 */
export default async function ContributionPage(props: PageProps<"/contributions/[id]">) {
  const { id } = await props.params;
  const user = await requireUser(`/contributions/${id}`);
  const found = await contributionFor(user.id, id);
  if (!found) notFound();
  const { contribution, project } = found;
  const here = `/contributions/${contribution.id}`;
  const notice = readNotice(here, await props.searchParams);
  const now = new Date();
  const rows = await paymentRows(contribution.id);
  const [profile] = await db.select({ displayName: schema.hostProfiles.displayName, handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, contribution.hostId));
  const said = contributionSaid(await viewerLanguage());
  const { own, terms } = said;
  // A host or a project that cannot be named: "the host" and "the project", each in the language of the sentence it goes into.
  const hostName: NameIn = profile?.displayName ?? ((inside) => contributionSaid(inside).shared.theHost);
  const monthly = contribution.kind === "monthly";
  const tip = contribution.kind === "tip";
  // What of a tip reaches the host. Not known while a tip whose fee follows the card still waits for its first
  // card (plans/182, decision 12): the card step says it, and it is written down when the hold is placed.
  const first = rows[0]?.payment;
  // (Read from the payment alone: the tip's own line was read a moment earlier, and a hold accepted in between must not be paired with its old amount.)
  const tipCents = tip && first ? tipReachesHost(contribution, first) : (contribution.tipCents ?? contribution.amountCents);
  const projectName: NameIn = project?.name ?? ((inside) => contributionSaid(inside).own.theProject);

  // The one payment that waits for this person's card, if any: at the card step, after a failure, or for the bank's confirmation.
  const waiting = rows.map((row) => row.payment).find((payment) => payment.status === "to_pay" && !payment.endedHow && !payment.problem) ?? null;
  // (A month nobody has tried to pay is missed 7 days after its day: it can no longer be paid then. The same question the payment functions ask.)
  const missed = waiting ? await tooLateForItsMonth({ payment: waiting, kind: contribution.kind, firstHoldAt: contribution.firstHoldAt }, now) : false;
  const inTime = waiting && !(waiting.cardStepExpiresAt && waiting.cardStepExpiresAt <= now) && !(waiting.giveUpAt && waiting.giveUpAt <= now) && !missed ? waiting : null;
  // Read only: the secret of the payment this payment already has at Stripe. If Stripe cannot be reached the page still opens and says so.
  const read = inTime ? await secretToPay({ paymentId: inTime.id, contributorId: user.id, now }).then((secret) => ({ secret, reached: true }), () => ({ secret: null, reached: false })) : { secret: null, reached: true };

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <p className="text-sm">
        <Link href="/account" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {said.shared.backToAccount}
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold">{headingWords({ tip, hostName, projectName }, said)}</h1>
      {/* A tip: also how it is divided, whatever became of it. What was taken, cancelled or paid back is said below. */}
      <p className="mt-1 text-sm" data-tip-lead={tip ? true : undefined}>
        <Linked
          parts={leadParts({ kind: contribution.kind, amountCents: contribution.amountCents, tipCents, hostName, currency: contribution.currency }, said)}
          links={{
            call: contribution.callId ? underlined(`/calls/${contribution.callId}/results`) : null,
            project: profile ? underlined(`/h/${profile.handle}/project`) : null,
          }}
        />
      </p>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {contribution.status === "running" && contribution.accountPausedAt && (
        <p className="mt-4 rounded border border-neutral-400 p-3 text-sm" data-account-paused>
          {terms.accountPaused}
        </p>
      )}

      {contribution.status === "ended" && (
        <p className="mt-4 rounded border border-neutral-400 p-3 text-sm" data-ended>
          {endedLine({ kind: contribution.kind, endedHow: contribution.endedHow }, said)}
        </p>
      )}

      {waiting && (
        <section className="mt-6 text-sm" data-pay>
          <h2 className="text-lg font-semibold">{waitingTitle(waiting, said)}</h2>
          {!inTime ? (
            <>
              {/* A hold placed in time, whose way back arrived late, still counts: nothing is claimed before the bank was asked. */}
              <p className="mt-2">{own.payOver}</p>
              <PaymentCheck contributionId={contribution.id} paymentId={waiting.id} said={paymentCheckSaid(said)} />
            </>
          ) : (
            <>
              <p className="mt-2">
                <Sentence parts={cardStepParts({ amountCents: waiting.amountCents, monthly, currency: waiting.currency }, said)} />
              </p>
              {waiting.cardStepExpiresAt && (
                <p className="mt-2 opacity-80">
                  <Sentence parts={payUntilParts({ after: "undone", tip, until: waiting.cardStepExpiresAt.toISOString() }, said)} />
                </p>
              )}
              {waiting.giveUpAt && (
                <p className="mt-2 opacity-80">
                  <Sentence parts={payUntilParts({ after: "stopped", tip, until: waiting.giveUpAt.toISOString() }, said)} />
                </p>
              )}
              {read.secret ? (
                <ContributionCardForm contributionId={contribution.id} paymentId={waiting.id} clientSecret={read.secret.clientSecret} publishableKey={stripePublishableKey()} button={holdButton(waiting.amountCents, said, waiting.currency)} said={cardFormSaid(said)} byCard={tip && feeFollowsCard(waiting) ? { amountCents: waiting.amountCents, currency: waiting.currency, seller: read.secret.seller } : undefined} />
              ) : !read.reached ? (
                <p role="alert" className="mt-4 rounded border border-red-600 p-3">
                  {own.notReached}
                </p>
              ) : (
                <>
                  <form action={payNowAction} className="mt-4">
                    <input type="hidden" name="contribution" value={contribution.id} />
                    {/* The payment this page shows: only that one is made ready. */}
                    <input type="hidden" name="payment" value={waiting.id} />
                    <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
                      {waiting.number === 1 ? said.shared.toCardStep : said.shared.payNow}
                    </button>
                    <span className="ms-2 opacity-70">{said.shared.nextStepCard}</span>
                  </form>
                  <PaymentCheck contributionId={contribution.id} paymentId={waiting.id} said={paymentCheckSaid(said)} />
                </>
              )}
              <form action={cancelPaymentAction} className="mt-4">
                <input type="hidden" name="contribution" value={contribution.id} />
                <input type="hidden" name="payment" value={waiting.id} />
                <button type="submit" className={smallButton}>
                  {waiting.number === 1 ? own.cancelNothing : own.skipMonth}
                </button>
              </form>
            </>
          )}
        </section>
      )}

      <section className="mt-8 text-sm" data-payments>
        <h2 className="text-lg font-semibold">{monthly ? own.payments : own.payment}</h2>
        <ul className="mt-3 space-y-3">
          {[...rows].reverse().map((row) => (
            <PaymentLine key={row.payment.id} row={row} contributionId={contribution.id} monthly={monthly} hostName={hostName} said={said} />
          ))}
        </ul>
      </section>

      {monthly && contribution.status !== "ended" && (
        <section className="mt-8 text-sm" data-stop>
          <h2 className="text-lg font-semibold">{own.stop}</h2>
          <p className="mt-2">{terms.stopping}</p>
          <form action={stopContributionAction} className="mt-3">
            <input type="hidden" name="contribution" value={contribution.id} />
            <label className="flex items-start gap-2">
              <input type="checkbox" name="sure" className="mt-1" />
              <span>{terms.stopTick}</span>
            </label>
            <button type="submit" className={`${smallButton} mt-3`}>
              {own.stop}
            </button>
          </form>
        </section>
      )}
    </SitePage>
  );
}

/** One payment in the list. What it says is decided in `paymentLineWords`; here are its buttons. */
function PaymentLine({ row, contributionId, monthly, hostName, said }: { row: PaymentRow; contributionId: string; monthly: boolean; hostName: NameIn; said: ContributionSaid }) {
  const { payment } = row;
  const state = stateOf(payment);
  const line = paymentLineWords(
    {
      state,
      amountCents: payment.amountCents,
      takeAt: payment.takeAt ? payment.takeAt.toISOString() : null,
      takenAt: payment.takenAt ? payment.takenAt.toISOString() : null,
      takenCents: payment.takenCents,
      everHeld: Boolean(payment.authorisedAt),
      refundedCents: payment.refundedCents,
      refundUnderWayCents: row.refundUnderWayCents,
      disputed: payment.dispute === "open" || payment.dispute === "lost",
      hostName,
      currency: payment.currency,
    },
    said,
  );
  return (
    <li className="rounded border border-neutral-300 p-3" data-payment={state}>
      <p className="font-medium">{paymentTitle({ amountCents: payment.amountCents, number: payment.number, monthly, currency: payment.currency }, said)}</p>
      {line.paragraphs.map((parts, place) => (
        <p key={place} className="mt-1">
          <Sentence parts={parts} />
        </p>
      ))}
      {state === "held" && payment.takeAt && (
        <form action={cancelPaymentAction} className="mt-2">
          <input type="hidden" name="contribution" value={contributionId} />
          <input type="hidden" name="payment" value={payment.id} />
          <button type="submit" className={smallButton}>
            {said.own.cancelNothing}
          </button>
          {monthly && <span className="ms-2 opacity-70">{said.terms.skipsOnly}</span>}
        </form>
      )}
      {state === "cancelling" && <PaymentCheck contributionId={contributionId} paymentId={payment.id} said={paymentCheckSaid(said)} />}
      {/* (Not while its charge is disputed at the bank: nothing can be given back from it then.) */}
      {line.decision && <p className="mt-1 opacity-70">{line.decision}</p>}
    </li>
  );
}
