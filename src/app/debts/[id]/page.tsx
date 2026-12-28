import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Marked } from "@/components/marked";
import { OwedParts } from "@/components/owed-parts";
import { SitePage } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import type { Refund } from "@/db/schema";
import { whenFor, zoneFor } from "@/lib/booking/emails";
import { owedSaidIn } from "@/lib/disputes/page-said";
import { debtForPage, handReversalsOpen, isGiftDebt, pageOfDebt } from "@/lib/disputes/takeback";
import { canHold, paidBackCents, takenAtOnce, toGiveBackCents } from "@/lib/disputes/takeback-rules";
import { typedMoneyName } from "@/lib/disputes/takeback-words";
import { ENGLISH } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { readNotice } from "@/lib/notice";
import { formatMoney } from "@/lib/payments/access";
import { adminRoleNow, getSignedIn, requireUser } from "@/lib/session";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { answerDebtAction, cancelDebtAction, countReversalAction, holdDebtAction, objectDebtAction, sendAgainDebtAction, settleDebtAction } from "./actions";
import { APP_NAME } from "@/lib/home/app-name";
import { words } from "@/words/areas";

// The same title whoever asks: nothing is given away before it is known who may see the page. In the reader's language
// (plans/171, piece 4h), and in English for the founder's view, as the page itself is. Only a founder's login can have
// that view, so nobody else's title depends on the take-back.
export async function generateMetadata(props: PageProps<"/debts/[id]">): Promise<Metadata> {
  const { id } = await props.params;
  const signed = await getSignedIn();
  let asFounder = false;
  if (signed && (await adminRoleNow()) === "master") {
    // A founder who is also this take-back's host has the host's view, unless she asked for the founder's.
    const asked = (await props.searchParams).as === "founder";
    asFounder = asked || !DEBT_ID.test(id) || (await debtForPage(id, "host", signed))?.debt.hostId !== signed.id;
  }
  return { title: words(asFounder ? ENGLISH : await viewerLanguage(), "dispute-titles").owed };
}

export const dynamic = "force-dynamic";

const DEBT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * One take-back (plans/46-part-3-money-owed.md): for the host who owes it, and for the founder. For one that comes
 * from a refund Connect gave after the host had collected: what was refunded and why, how the amount is worked out,
 * where it stands, and what each of the two can do. One that comes from a bank dispute is shown to its host on the
 * dispute's page; here the founder settles it outside the app, or says what a reversal made by hand at Stripe was
 * for. Someone else's and one that does not exist are both "not found".
 */
export default async function DebtPage(props: PageProps<"/debts/[id]">) {
  const { id } = await props.params;
  const user = await requireUser(`/debts/${id}`);
  if (!DEBT_ID.test(id)) notFound();
  // The founder's view is a master's (plans/178-admin-for-a-support-team.md, part 3): a support person has none here.
  const founder = (await adminRoleNow()) === "master";
  const found = await debtForPage(id, "host", user);
  if (!found || (found.debt.hostId !== user.id && !founder)) notFound();
  const isHost = found.debt.hostId === user.id;
  const query = await props.searchParams;
  // A founder who is also this take-back's host sees the host's view, and can ask for the founder's (the founder's
  // list links to it): otherwise nobody could settle or call off that one.
  const asFounder = founder && (!isHost || query.as === "founder");
  const asHost = !asFounder;
  const { debt, cause } = found;
  const refund = debt.refundId ? (cause as Refund) : null;
  // A dispute's take-back is its host's to read, and to object to, on the dispute's page.
  if (!refund && asHost) redirect(pageOfDebt(debt));
  // (Read again in the founder's words for the founder's view.)
  const what = asHost ? found.what : ((await debtForPage(id, "founder", user))?.what ?? found.what);
  // The host's own page is said in her language (plans/171, piece 4h). The founder's view stays English, and so do the
  // few lines the two share (the title, "This refund did not go through after all.", what was taken by hand).
  const language = asHost ? await viewerLanguage() : ENGLISH;
  const owed = owedSaidIn(language, true);
  const notice = readNotice(`/debts/${debt.id}`, query);
  // Keeps the founder's view through a form, for a founder who is also the host.
  const view = asFounder && isHost ? <input type="hidden" name="as" value="founder" /> : null;
  const reserved = ["told", "waiting", "objected", "answered"].includes(debt.status);
  // Reversals somebody made by hand at Stripe on this transfer that nobody has accounted for. Asked of Stripe as the
  // page is made; null when Stripe could not be asked.
  // Also for a take-back that has ended: a reversal meant for it then means the host paid twice.
  const ended = ["taken", "settled", "cancelled"].includes(debt.status);
  const byHand = asFounder && (reserved || ended) ? await handReversalsOpen(debt).catch(() => null) : [];
  // The refund this take-back came from failed at Stripe after all: the customer got nothing.
  const fellAway = refund?.failedLateAt != null;
  // What she paid for it, and what of that is still to give back (what the founder was already told to give back is not asked again).
  const paid = paidBackCents(debt);
  const giveBack = toGiveBackCents(debt);
  const now = new Date();
  // Every time on this page is written for the time zone saved on the reader's account, like the call's time in the
  // sentence about what was refunded and like the emails: one zone on the page (plans/58-one-time-zone-on-a-screen.md).
  const when = (moment: Date) => whenFor(user, moment);
  // A take-back for a tip or a contribution is never called off: Connect does not carry those.
  const gift = asFounder && (await isGiftDebt(debt));
  const button = "rounded border border-neutral-500 px-4 py-2 text-sm font-medium";
  const box = "mt-1 block w-full rounded border border-neutral-400 p-2";
  const waitingForDay = (debt.status === "told" || debt.status === "answered") && !debt.dueAt;
  const cutShort = refund !== null && debt.amountCents + debt.byHandCents < refund.hostOwesCents;

  // The founder's view is English, so it says so and stays laid out from the left whatever language his account has
  // (plans/171-the-app-in-your-language/06-arabic-from-the-right.md, rule 2). The wrapper draws no box of its own.
  const english = asFounder ? ({ dir: "ltr", lang: "en" } as const) : {};

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="contents" {...english}>
      <p className="text-sm">
        <Link href={asHost ? "/host" : "/admin/debts"} className="inline-flex min-h-11 items-center underline underline-offset-2">
          {/* "← Hosting" stands once, in the area that had it first (the yearly statement's). */}
          {asHost ? words(language, "statement").back : "← Money hosts owe back"}
        </Link>
      </p>
      <h1 className={warm.title}>{owed.title(refund !== null)}</h1>
      {isHost && founder && asHost && (
        <p dir="ltr" lang="en" className="mt-2 text-sm">
          You are also the founder.{" "}
          <Link href={`/debts/${debt.id}?as=founder`} className="underline underline-offset-2">
            See the founder&apos;s view of this take-back
          </Link>
        </p>
      )}

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {fellAway && (
        <p className="mt-4 rounded border border-neutral-400 p-3 text-sm" data-fell-away>
          <strong>{owed.fellAwayHead}</strong>{" "}
          {asHost ? (
            // The host's side is in the shared words; the founder's stays here.
            owed.fellAway(paid > 0 ? formatMoney(paid, debt.currency) : null)
          ) : (
            <>
              Stripe first confirmed it and then reported that it failed{refund?.failure ? ` (${refund.failure})` : ""}: the customer&apos;s bank sent the money back. So nothing is owed for it.{" "}
              {paid > 0
                ? giveBack < paid
                  ? `The host had already paid ${formatMoney(paid, debt.currency)} back for it. You were told earlier to send ${formatMoney(paid - giveBack, debt.currency)} of that back; ${giveBack > 0 ? `send the remaining ${formatMoney(giveBack, debt.currency)} to the host in Stripe` : "nothing more is to send"}. The app does not give it back by itself.`
                  : `The host had already paid ${formatMoney(paid, debt.currency)} back for it. The app does not give it back by itself: send it to the host in Stripe.`
                : ""}
              {" The customer did not get the money: if they should still have it, ask them how they want it and pay it by hand (after a refund has failed, Stripe says to pay the customer another way)."}
            </>
          )}
        </p>
      )}

      <div className="mt-6 rounded border border-neutral-400 p-4 text-sm" data-debt={debt.id} data-debt-status={debt.status}>
        {refund ? (
          <>
            <p>
              {asHost ? (
                <OwedParts parts={owed.refunded({ fellAway, customer: found.customer, refunded: formatMoney(refund.amountCents, debt.currency), what: found.thing })} reader={user} />
              ) : (
                <>
                  {fellAway ? `You had wanted to give ${found.customerName} ` : `You gave ${found.customerName} `}
                  <span className="font-medium">{formatMoney(refund.amountCents, debt.currency)}</span> back for {what}. {`${found.hostName} had already collected their share, so the money came from ${APP_NAME}.`}
                </>
              )}
            </p>
            <p className="mt-2 whitespace-pre-wrap" data-debt-reason>
              {/* The reason stands in the blank of the sentence, as a person at the app typed it. One that was cleared with an account leaves the label alone, for the founder too. */}
              {asHost ? owed.whyRefunded(refund.reason) : `The reason I gave: ${refund.reason ?? ""}`}
            </p>
            <p className="mt-2" data-debt-how>
              {asHost ? (
                <OwedParts parts={owed.refundSum(debt, refund, fellAway, (cents) => formatMoney(cents, debt.currency))} reader={user} />
              ) : (
                <>
                  The host&apos;s share of that payment was {formatMoney(refund.shareBeforeCents ?? 0, debt.currency)} before this refund and is {formatMoney(refund.shareAfterCents ?? 0, debt.currency)} after it.{" "}
                  {/* One label for each state: what is owed now, what was written before the refund fell away, what was paid. */}
                  {fellAway
                    ? "What had been written as owed back: "
                    : debt.status === "taken" || debt.status === "settled"
                      ? "What the host owed back: "
                      : debt.status === "cancelled"
                        ? "What had been written as owed back: "
                        : debt.byHandCents > 0
                          ? "What the host still owes back: "
                          : "What the host owes back: "}
                  <span className="font-medium">{formatMoney(fellAway || debt.status === "taken" ? debt.amountCents + debt.byHandCents : debt.amountCents, debt.currency)}</span>.
                  {cutShort && " (It is less than the difference: no more than that is left of what was really sent for this payment.)"}
                </>
              )}
            </p>
          </>
        ) : (
          <p data-debt-how>
            {takenAtOnce(debt)
              ? `The bank dispute over ${what} was lost before ${found.hostName} had collected their share. It was still in the host's own Stripe account, and the app took it back out of it at once.`
              : `The bank dispute over ${what} was lost, and ${found.hostName} had already collected their share.`}{" "}
            {debt.status === "taken" || debt.status === "settled" ? "What the host owed back: " : debt.status === "cancelled" ? "What had been written as owed back: " : debt.byHandCents > 0 ? "What the host still owes back: " : "What the host owes back: "}
            <span className="font-medium">{formatMoney(debt.status === "taken" ? debt.amountCents + debt.byHandCents : debt.amountCents, debt.currency)}</span>.{" "}
            <Link href={pageOfDebt(debt)} className="underline underline-offset-2">
              The dispute&apos;s page
            </Link>{" "}
            shows how it was worked out, and has the host&apos;s objection and your answer.
          </p>
        )}
        {debt.byHandCents > 0 && (
          <p className="mt-2" data-by-hand>
            {owed.byHand(debt, fellAway, (cents) => formatMoney(cents, debt.currency))}
          </p>
        )}
        {debt.overpaidCents > 0 && (
          <p className="mt-2" data-overpaid>
            {asHost
              ? owed.overpaid(formatMoney(debt.overpaidCents, debt.currency))
              : `${formatMoney(debt.overpaidCents, debt.currency)} was taken on top of it by a reversal made by hand at Stripe. The app does not give it back by itself: send it to the host in Stripe.`}
          </p>
        )}

        <p className="mt-3 font-medium" data-debt-state>
          {asHost ? (
            // The host's side, in every state, is in the shared words; the founder's stays here.
            <OwedParts parts={owed.standing(debt, fellAway, (cents) => formatMoney(cents, debt.currency))} reader={user} />
          ) : (
            <>
              {debt.status === "waiting" && "The app does not take this one by itself: the host had not accepted a published Host Agreement before the customer's payment was held. Settle it with the host, then record that here, or call it off."}
              {(debt.status === "told" || debt.status === "answered") &&
                (debt.dueAt ? (
                  <>
                    From {when(debt.dueAt)}, the app asks Stripe to take it back.
                  </>
                ) : debt.noticeProblemToldAt ? (
                  `The email about this is not confirmed as delivered to the host, so nothing is taken. Send it again (once the host's address works)${gift ? "." : ", or call it off."}`
                ) : debt.status === "answered" ? (
                  "The objection was answered. It gets its day once the answer's email has arrived."
                ) : (
                  "The host was told. It gets its day once the notice's email has arrived (14 days after that)."
                ))}
              {debt.status === "objected" && "The host objected. Nothing is taken until you have decided."}
              {debt.status === "taking" && "Stripe is being asked to take it back now."}
              {/* A day only for what the app itself took: what a person at Connect took by hand has its own day at Stripe. */}
              {debt.status === "taken" && debt.takenAt && debt.amountCents > 0 && !fellAway && (
                <>
                  Taken back from the host&apos;s Stripe balance{debt.byHandCents > 0 ? `, the last ${formatMoney(debt.amountCents, debt.currency)}` : ""} on {when(debt.takenAt)}. Nothing more is owed for it.
                </>
              )}
              {debt.status === "cancelled" && !fellAway && "Called off. Nothing is taken, and nothing is owed for it."}
              {/* What Connect carries is what the books hold for it now: nothing, once the cause has fallen away. */}
              {debt.status === "settled" &&
                !fellAway &&
                `Settled outside the app: ${formatMoney(debt.repaidCents ?? 0, debt.currency)} was paid back${debt.costBookedCents > 0 ? `, and ${APP_NAME} carries the remaining ${formatMoney(debt.costBookedCents, debt.currency)}` : ""}. Nothing more is owed for it.`}
              {debt.status === "settled" && fellAway && `It had been settled outside the app: ${formatMoney(debt.repaidCents ?? 0, debt.currency)} was paid back, and the rest was let go.`}
              {debt.status === "taken" && (!debt.takenAt || debt.amountCents === 0) && !fellAway && "Paid in full. Nothing more is owed for it."}
            </>
          )}
        </p>
        {debt.objection && (debt.status === "objected" || debt.status === "answered") && (
          <p className="mt-2 whitespace-pre-wrap opacity-80" data-objection>
            {asHost ? owed.whatIWrote(debt.objection) : `What the host wrote: ${debt.objection}`}
          </p>
        )}
        {/* An objection that came by email and was entered while it was being taken, or after: the founder's own note, with when the email arrived. */}
        {asFounder && debt.objection && debt.objectedAt && (debt.status === "taking" || debt.status === "taken") && !debt.answeredAt && (
          <p className="mt-2 whitespace-pre-wrap opacity-80" data-objection-entered>
            The host objected by email, which arrived {when(debt.objectedAt)}: {debt.objection}
          </p>
        )}
        {debt.answer && debt.status === "answered" && (
          <p className="mt-2 whitespace-pre-wrap opacity-80" data-answer-to-objection>
            {asHost ? owed.ourAnswer(debt.answer) : `My answer: ${debt.answer}`}
          </p>
        )}
        {(debt.status === "told" || debt.status === "answered") && debt.dueAt && debt.dueAt <= now && debt.refusedAt && (
          <p className="mt-2 opacity-80" data-refused>
            {asHost ? owed.refused : `Stripe refused the last try${debt.refusal ? `: ${debt.refusal}` : "."} The app tries again once a day.`}
          </p>
        )}
        {asFounder && debt.settledNote && debt.status === "settled" && (
          <p className="mt-2 whitespace-pre-wrap opacity-80" data-settled-note>
            Your note: {debt.settledNote}
          </p>
        )}

        {asHost && debt.status === "told" && (
          <form action={objectDebtAction} className="mt-4 max-w-md space-y-2" data-object>
            <input type="hidden" name="debt" value={debt.id} />
            <label className="block">
              {owed.objectLabel}
              <textarea dir="auto" name="objection" required minLength={10} maxLength={2000} rows={3} className={box} />
            </label>
            <button type="submit" className={button}>
              {owed.objectButton}
            </button>
          </form>
        )}
        {asHost && (debt.status === "waiting" || debt.status === "answered") && (
          <p className="mt-3 opacity-70">
            <Marked
              sentence={owed.writeTo(SUPPORT_EMAIL)}
              marks={{
                mail: (address) => (
                  <a href={`mailto:${SUPPORT_EMAIL}`} className="underline underline-offset-2">
                    {address}
                  </a>
                ),
              }}
            />
          </p>
        )}

        {asHost && debt.handToldAt && (debt.status === "told" || debt.status === "answered") && (
          <p className="mt-2 opacity-80" data-hand-hold>
            {owed.handHold}
          </p>
        )}

        {asFounder && reserved && debt.handToldAt && (
          <p className="mt-3 rounded border border-neutral-400 p-2" data-hand-hold>
            <strong>On hold.</strong> A reversal was made by hand at Stripe on this transfer, and the app does not know what it was for. It takes nothing more from this transfer until each such reversal is accounted for below.
          </p>
        )}
        {asFounder && byHand === null && <p className="mt-3 opacity-80">Stripe could not be asked just now whether a reversal was made by hand on this transfer. Reload the page to ask again.</p>}
        {asFounder && byHand !== null && byHand.length > 0 && (
          <div className="mt-4" data-hand-reversals>
            <p className="font-medium">Reversals made by hand at Stripe on this transfer</p>
            <p className="mt-1 opacity-80">
              {reserved
                ? "Say for each what it was for. One that paid this take-back is counted for it, up to what is still owed, and only the rest stays owed. A part of a reversal that is left over stays here until you have said what that part was for; the app takes nothing from this transfer meanwhile."
                : "This take-back has ended. If a reversal below, or a part of it, was taken for it all the same, that money is owed back to the host: say so, and the host is told."}
            </p>
            <ul className="mt-2 space-y-3">
              {byHand.map((one) => (
                <li key={one.id} data-hand-reversal={one.id}>
                  {formatMoney(one.openCents, debt.currency)}
                  {one.openCents < one.amountCents ? ` (what is left of a reversal of ${formatMoney(one.amountCents, debt.currency)})` : ""}, made {when(one.at)}
                  <form action={countReversalAction} className="flex flex-wrap items-end gap-2 pt-1">
                    <input type="hidden" name="debt" value={debt.id} />
                    <input type="hidden" name="reversal" value={one.id} />
                    {/* What was open of it when this form was shown: a form sent twice is counted once. */}
                    <input type="hidden" name="open" value={one.openCents} />
                    {view}
                    <label className="block">
                      {`The part of it, in ${typedMoneyName(debt.currency)}`}
                      {/* What fits: all that is open of the reversal; for a take-back that is still open, no more than it still owes. */}
                      <input dir="ltr" type="text" name="part" inputMode="decimal" required pattern="\d{1,7}(\.\d{1,2})?" defaultValue={((reserved ? Math.min(one.openCents, debt.amountCents) : one.openCents) / 100).toFixed(2)} className="mt-1 block w-28 rounded border border-neutral-400 p-2" />
                    </label>
                    <button type="submit" name="for" value={reserved ? "paid" : "twice"} className={button}>
                      {reserved ? "It paid this take-back" : debt.status === "cancelled" ? "It was taken for this take-back, after it was called off" : "It was meant for this take-back: the host has paid twice"}
                    </button>
                    <button type="submit" name="for" value="other" className={button}>
                      It had nothing to do with a take-back
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </div>
        )}

        {asFounder && refund && debt.status === "objected" && (
          <form action={answerDebtAction} className="mt-4 max-w-md space-y-2" data-answer-objection>
            <input type="hidden" name="debt" value={debt.id} />
            {view}
            <label className="block">
              Your answer to the host, if it is taken after all. The host reads it as written. It is then taken no earlier than the first day, and no earlier than 3 days after this answer has arrived.
              <textarea dir="auto" name="answer" required minLength={10} maxLength={2000} rows={3} className={box} />
            </label>
            <button type="submit" className={button}>
              Answer, and take it after all
            </button>
          </form>
        )}
        {asFounder && refund && canHold(debt) && (
          <form action={holdDebtAction} className="mt-4 max-w-md space-y-2" data-hold-take-back>
            <input type="hidden" name="debt" value={debt.id} />
            {view}
            <label className="block">
              {debt.status === "told"
                ? "The host objected by email? Note what they said. Nothing is taken until you have decided. (Also hold it here BEFORE you reverse anything by hand at Stripe for this take-back: otherwise the app and you can take the same money in the same minute.)"
                : debt.status === "taking"
                  ? "The host objected by email? Note what they said. Stripe is being asked for this money right now: nothing is sent to Stripe again, and what happens next depends on Stripe's answer."
                  : 'The host objected by email? Note what they said. If the email arrived before the money was taken, this goes onto the list "Owed by hand" for you to look at.'}
              <input dir="auto" type="text" name="note" maxLength={2000} className={box} />
            </label>
            <label className="block">
              When the host&apos;s email arrived ({zoneFor(user)} time, like every time on this page). This is what counts, not when you read it.
              {/* To the second: a taking half a minute after her email must not count as before it. */}
              <input name="arrivedAt" type="datetime-local" step="1" required className={box} />
            </label>
            <button type="submit" className={button}>
              {debt.status === "told" ? "Hold it: the host objected" : "Enter the objection"}
            </button>
          </form>
        )}
        {asFounder && refund && waitingForDay && debt.noticeProblemToldAt && (
          <form action={sendAgainDebtAction} className="mt-4" data-send-again>
            <input type="hidden" name="debt" value={debt.id} />
            {view}
            <button type="submit" className={button}>
              Send it again
            </button>
          </form>
        )}
        {asFounder && reserved && (
          <>
            <form action={settleDebtAction} className="mt-4 max-w-md space-y-2" data-settle>
              <input type="hidden" name="debt" value={debt.id} />
            {view}
              <p className="font-medium">Settled outside the app</p>
              <label className="block">
                {`What the host paid back to ${APP_NAME} outside Stripe, in ${typedMoneyName(debt.currency)} (0 if nothing). The rest is carried by ${APP_NAME}. Do not enter a reversal you made by hand in Stripe here: it is listed above on this page, to be counted on its own.`}
                <input dir="ltr" type="text" name="repaid" inputMode="decimal" required pattern="\d{1,7}(\.\d{1,2})?" className={box} />
              </label>
              <label className="block">
                How it was settled (when, and how the host paid)
                <input dir="auto" type="text" name="note" required minLength={5} maxLength={2000} className={box} />
              </label>
              <button type="submit" className={button}>
                Record as settled
              </button>
            </form>
            {gift ? (
              <p className="mt-4 opacity-80" data-not-called-off>
                {`This one is for a tip or a contribution, so it cannot be called off, and it can only be recorded as settled once the host has paid all of it back: ${APP_NAME} does not carry those.`}
              </p>
            ) : (
              <form action={cancelDebtAction} className="mt-4" data-cancel-take-back>
                <input type="hidden" name="debt" value={debt.id} />
                {view}
                <button type="submit" className={button}>
                  {`Call it off (${APP_NAME} carries `}{formatMoney(debt.amountCents, debt.currency)})
                </button>
              </form>
            )}
          </>
        )}
      </div>
      </div>
    </SitePage>
  );
}
