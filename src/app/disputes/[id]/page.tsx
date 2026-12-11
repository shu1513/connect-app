import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OwedParts } from "@/components/owed-parts";
import { SitePage } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import { db, schema } from "@/db";
import type { Dispute } from "@/db/schema";
import { whenFor, zoneFor } from "@/lib/booking/emails";
import { disputeEntryWords, disputeOverpaidWords, leftoverWords, OWED_WORDS } from "@/lib/disputes/owed-words";
import { answerWords, chooseByWords, chosenWords, DISPUTE_WORDS, giveBackWords, meansWords, openingWords, titleWords, whereWords } from "@/lib/disputes/page-words";
import { disputeForViewer } from "@/lib/disputes/pages";
import { aboutOwner, ownerOf } from "@/lib/disputes/record";
import { canChoose, planFor, stopsPaying } from "@/lib/disputes/rules";
import { debtsOfDispute, isGiftDebt } from "@/lib/disputes/takeback";
import { canHold, takenAtOnce, toGiveBackCents } from "@/lib/disputes/takeback-rules";
import { isAppeal, reasonWords, standingOf } from "@/lib/disputes/status";
import { readNotice } from "@/lib/notice";
import { formatMoney } from "@/lib/payments/access";
import { getSignedIn, isAdminSession, requireUser } from "@/lib/session";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { allowPayingAction, answerObjectionAction, cancelDebtAction, chooseAction, holdDebtAction, objectAction, sendAgainAction } from "./actions";
import { APP_NAME } from "@/lib/home/app-name";

// The same title whoever asks: nothing is given away before it is known who may see the page.
export const metadata: Metadata = { title: "A bank dispute" };

export const dynamic = "force-dynamic";

/**
 * What became of the answer to the bank, in a sentence. Null while nothing has been sent or decided.
 * The host's sentences are in the shared words (page-words.ts); the founder's are written here.
 */
function AnswerLine({ dispute, asHost, reader }: { dispute: Dispute; asHost: boolean; reader: { timeZone: string | null } }) {
  if (asHost) {
    const words = answerWords(dispute);
    return words ? (
      <p data-answer={dispute.answer}>
        <OwedParts parts={words} reader={reader} />
      </p>
    ) : null;
  }
  const when = dispute.answeredAt ? ` on ${whenFor(reader, dispute.answeredAt)}` : null;
  if (dispute.answer === "proof") return <p data-answer="proof">The app sent the bank its record of this payment{when}.</p>;
  if (dispute.answer === "given_in") return <p data-answer="given_in">The app told the bank that it does not contest this dispute{when}.</p>;
  if (dispute.answer === "sending") return <p data-answer="sending">The app is sending its answer to the bank now.</p>;
  if (dispute.answer === "not_ours") return <p data-answer="not_ours">The app sent nothing: the dispute stopped waiting for an answer before one was due (it was answered in Stripe, or the bank&apos;s time ran out).</p>;
  if (dispute.answer === "unknown") return <p data-answer="unknown">A request of the app was written down and never confirmed, and the dispute stopped waiting: it is not known who answered.</p>;
  return null;
}

/**
 * One bank dispute, for the host whose money it is about and for the founder (plans/47): what is
 * disputed, why, where it stands, the host's choice, and what the app sent to the bank. Someone
 * else's dispute and one that does not exist are both "not found". The customer has no page here:
 * they are told in their messages, and read about the payment on the page of what they paid for.
 */
export default async function DisputePage(props: PageProps<"/disputes/[id]">) {
  const { id } = await props.params;
  const user = await requireUser(`/disputes/${id}`);
  const founder = await isAdminSession(await getSignedIn());
  const dispute = await disputeForViewer(id, user, founder);
  if (!dispute) notFound();
  const asHost = dispute.hostId === user.id;
  const notice = readNotice(`/disputes/${dispute.id}`, await props.searchParams);
  const now = new Date();
  // Every time on this page is written for the time zone saved on the reader's account, like the call's time in the
  // opening sentence and like the emails: one zone on the page (plans/58-one-time-zone-on-a-screen.md).
  const when = (moment: Date) => whenFor(user, moment);

  const about = await aboutOwner(db, ownerOf(dispute));
  const [customer] = await db.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, dispute.customerId));
  const [host] = await db.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, dispute.hostId));
  const [profile] = await db.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, dispute.hostId));
  const names = { host: profile?.displayName ?? host?.name ?? "the host", customer: customer?.name ?? "the customer" };
  const what = about ? about.what(asHost ? "host" : "founder", user, names) : "a payment";
  const question = dispute.stage === "question";
  const standing = standingOf(dispute.status);
  const plan = planFor(dispute);
  const mayChoose = asHost && canChoose(dispute, now);
  // What is taken back from the host after a loss, if they had collected their share (plans/47, part 3).
  const takeBacks = await debtsOfDispute(dispute.id);
  // A dispute over a tip or a contribution: its take-backs are never cancelled, because Connect does not carry those.
  const gift = founder && takeBacks.length > 0 && (await isGiftDebt(takeBacks[0]));
  const button = "rounded border border-neutral-500 px-4 py-2 text-sm font-medium";
  // What only the founder sees and can do. Shown beside the host's own view when the founder is this dispute's host.
  const founderTools = (
    <>
      {stopsPaying(dispute) === "lost" && (
        <form action={allowPayingAction} className="mt-4 rounded border border-neutral-400 p-4" data-allow-paying>
          <input type="hidden" name="dispute" value={dispute.id} />
          <p>
            {names.customer} cannot start new bookings or payments: the bank decided for them after the app had sent its record of this payment. That stays so until you allow
            it again.
          </p>
          <button type="submit" className={`${button} mt-3`}>
            Allow paying again
          </button>
        </form>
      )}
      {stopsPaying(dispute) === "open" && <p className="mt-2">While this dispute is open, {names.customer} cannot start new bookings or payments. That ends by itself when the dispute does, unless it is lost after the app&apos;s own proof.</p>}
      {dispute.answer === "proof" && dispute.proof && (
        <details className="mt-4" data-proof>
          {/* Shown as it was sent, word for word: its times are in UTC and say so (proof.ts), the one exception to "one zone on this page". */}
          <summary className="cursor-pointer font-medium">What was sent to the bank (as sent: its times are in UTC)</summary>
          <dl className="mt-2 space-y-2">
            {Object.entries(JSON.parse(dispute.proof) as Record<string, unknown>)
              .filter(([, value]) => typeof value === "string" && value.length > 0)
              .map(([field, value]) => (
                <div key={field}>
                  <dt className="opacity-70">{field.replace(/_/g, " ")}</dt>
                  <dd className="whitespace-pre-line">{String(value)}</dd>
                </div>
              ))}
          </dl>
        </details>
      )}
      <p className="mt-3 opacity-70" data-stripe-id>
        At Stripe: {dispute.id}
        {dispute.compliance ? ". This is a compliance dispute: fighting it costs 500 dollars." : ""}
      </p>
    </>
  );

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-12">
      <p className="text-sm">
        <Link href={asHost ? "/host" : "/admin"} className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← {asHost ? "Hosting" : "Admin"}
        </Link>
      </p>
      <h1 className={warm.title}>{titleWords(question)}</h1>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      <div className="mt-6 rounded border border-neutral-400 p-4 text-sm" data-dispute={dispute.id} data-stage={dispute.stage} data-standing={standing}>
        <p>{openingWords(question, names.customer, what)}</p>
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="opacity-70">{DISPUTE_WORDS.amount}</dt>
          <dd data-amount>{formatMoney(dispute.amountCents)}</dd>
          <dt className="opacity-70">{DISPUTE_WORDS.reason}</dt>
          <dd>{reasonWords(dispute.reason)}</dd>
          <dt className="opacity-70">{DISPUTE_WORDS.opened}</dt>
          <dd data-opened>{when(dispute.openedAt)}</dd>
          <dt className="opacity-70">{DISPUTE_WORDS.where}</dt>
          <dd data-where>{whereWords(dispute)}</dd>
          {founder && standing === "waiting" && (
            <>
              <dt className="opacity-70">The bank&apos;s deadline</dt>
              <dd data-due>{dispute.noAnswer ? "The bank takes no answer to this one." : dispute.dueBy ? when(dispute.dueBy) : "Stripe gives no date."}</dd>
            </>
          )}
        </dl>
      </div>

      {mayChoose && (
        <div className="mt-6 rounded border border-neutral-400 p-4 text-sm" data-choose>
          <h2 className="text-base font-semibold">{DISPUTE_WORDS.chooseHead}</h2>
          <p className="mt-2">
            <OwedParts parts={chooseByWords(dispute.askUntil!)} reader={user} />
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <form action={chooseAction}>
              <input type="hidden" name="dispute" value={dispute.id} />
              <input type="hidden" name="choice" value="fight" />
              <p className="font-medium">{DISPUTE_WORDS.fight}</p>
              <p className="mt-1 opacity-80">{DISPUTE_WORDS.fightWords}</p>
              <button type="submit" className={`${button} mt-3`}>
                {DISPUTE_WORDS.fight}
              </button>
            </form>
            <form action={chooseAction}>
              <input type="hidden" name="dispute" value={dispute.id} />
              <input type="hidden" name="choice" value="give_back" />
              <p className="font-medium">{DISPUTE_WORDS.giveBack}</p>
              <p className="mt-1 opacity-80">{giveBackWords(formatMoney(dispute.amountCents))}</p>
              <button type="submit" className={`${button} mt-3`}>
                {DISPUTE_WORDS.giveBack}
              </button>
            </form>
          </div>
        </div>
      )}

      {dispute.stage === "chargeback" && (dispute.choice || dispute.answer !== "none") && (
        <div className="mt-6 space-y-2 text-sm" data-answered>
          {dispute.choice && (
            <p data-choice={dispute.choice} data-chosen-as={dispute.chosenAs ?? ""}>
              {asHost
                ? // The host's sentence is in the shared words; the founder's stays here.
                  chosenWords(dispute)
                : dispute.chosenAs === "host"
                  ? dispute.choice === "fight"
                    ? "The host chose: fight it."
                    : "The host chose: give the money back."
                  : "No choice was made by the host in time (or nobody was asked), which counts as \"fight\"."}
            </p>
          )}
          <AnswerLine dispute={dispute} asHost={asHost} reader={user} />
        </div>
      )}
      {dispute.stage === "question" && dispute.answer !== "none" && (
        <div className="mt-6 space-y-2 text-sm" data-answered>
          <AnswerLine dispute={dispute} asHost={asHost} reader={user} />
        </div>
      )}

      <div className="mt-6 text-sm" data-what-it-means>
        {asHost ? (
          <>
            {/* What it means for her money, by state: every paragraph is in the shared words. */}
            {meansWords(dispute, plan, formatMoney(dispute.amountCents)).map((line) =>
              line.kind === "free" ? (
                <p key={line.kind}>
                  {line.before}
                  <Link href="/host" className="underline underline-offset-2">
                    {line.earnings}
                  </Link>
                  {line.after}
                </p>
              ) : (
                <p key={line.kind} className={line.kind === "open" ? "mt-2" : undefined}>
                  {line.words}
                </p>
              ),
            )}
            <p className="mt-3 opacity-70">
              {DISPUTE_WORDS.writeTo}{" "}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="underline underline-offset-2">
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
            {founder && (
              <div className="mt-6 border-t border-neutral-300 pt-4" data-founder-tools>
                <p className="font-medium">For you as the founder</p>
                {founderTools}
              </div>
            )}
          </>
        ) : (
          <>
            {standing === "waiting" && dispute.noAnswer && <p>The bank takes no answer to this one, so there is nothing to send. It decides by itself.</p>}
            {standing === "waiting" && !dispute.noAnswer && plan === "leave" && (
              <p data-plan="leave">
                This is a compliance dispute: fighting it costs 500 dollars, returned only on a win. It is under the amount from which the app fights these, so the app sends nothing.
                If you want to fight this one, do it in Stripe before the bank&apos;s deadline; otherwise it is lost when that date passes.
              </p>
            )}
            {standing === "waiting" && !dispute.noAnswer && plan === "answer" && dispute.answer === "none" && <p data-plan="answer">The app answers the bank&apos;s question by itself, with its record of this payment. Nothing is needed from you.</p>}
            {standing === "waiting" && !dispute.noAnswer && plan === "ask" && dispute.answer === "none" && (
              <p data-plan="ask">
                {dispute.choice ? (
                  "The app sends the answer to the bank now."
                ) : dispute.askUntil ? (
                  <>
                    The host can choose until {when(dispute.askUntil)}. Then the app answers the bank; with no choice it fights.
                  </>
                ) : (
                  "Nobody is asked: the app sends its record of this payment to the bank."
                )}{" "}
                Nothing is needed from you.
              </p>
            )}
            {dispute.answerError && standing === "waiting" && <p className="mt-2 text-amber-700" data-answer-error>The last try to answer did not go through: {dispute.answerError}</p>}
            {standing === "with_bank" && !isAppeal(dispute.status) && <p>Nothing can be sent to the bank now. The money for this payment stays where it is until the bank has decided.</p>}
            {standing === "with_bank" && isAppeal(dispute.status) && (
              <p>
                The app sends nothing to the bank in an appeal. If something has to be sent, that is done by hand in Stripe. The money for this payment stays where it is until the
                bank has decided.
              </p>
            )}
            {(standing === "won" || standing === "closed") && <p>This dispute no longer holds the money for this payment back.</p>}
            {standing === "lost" && (
              <p>
                The host&apos;s share of this payment stays held back. If the host had already collected it, the app tells them the amount and, 14 days later, asks Stripe to take it
                back out of the transfer. A take-back is listed below once there is one.
              </p>
            )}
            {founderTools}
          </>
        )}
      </div>

      {takeBacks.length > 0 && (
        <div className="mt-6 rounded border border-neutral-400 p-4 text-sm" data-take-backs>
          <h2 className="text-base font-semibold">{asHost ? DISPUTE_WORDS.takeBacksHead : "Taken back from the host"}</h2>
          <p className="mt-2 opacity-80">
            {takeBacks.every(takenAtOnce)
              ? asHost
                ? DISPUTE_WORDS.takeBacksWordsAtOnce
                : "The host had not collected their share of this payment when the dispute was lost. It was still in the host's own Stripe account, and the app took it back out of it at once."
              : asHost
                ? DISPUTE_WORDS.takeBacksWords
                : "The host had collected their share of this payment before the dispute was lost."}
          </p>
          <ul className="mt-3 space-y-3">
            {takeBacks.map((debt) => (
              <li key={debt.id} data-take-back={debt.status}>
                <p>
                  {asHost ? (
                    // The host's side (what was first owed, what was already taken by hand, where it stands) is in the shared words; the founder's stays here.
                    <OwedParts parts={disputeEntryWords(debt, formatMoney)} reader={user} />
                  ) : (
                    <>
                      {/* What was first owed. Where a reversal made by hand has paid part of it, what is left is said after it. */}
                      <span className="font-medium">{formatMoney(debt.amountCents + debt.byHandCents)}</span>
                      {debt.byHandCents > 0 &&
                        (["told", "objected", "answered"].includes(debt.status)
                          ? ` (of which ${formatMoney(debt.byHandCents)} was already taken by a person at ${APP_NAME}, and ${formatMoney(debt.amountCents)} is still owed)`
                          : ` (of which ${formatMoney(debt.byHandCents)} was taken by a reversal a person at ${APP_NAME} made at Stripe)`)}
                      {(debt.status === "told" || debt.status === "answered") &&
                        (debt.dueAt ? (
                          <>
                            {debt.status === "answered" ? ": the objection was answered. From " : ": the host was told. From "}
                            {when(debt.dueAt)}
                            {" the app asks Stripe to take it back."}
                          </>
                        ) : debt.status === "answered" ? (
                          ": the objection was answered. It gets its day once the answer's email has arrived (3 days after that, and not before the first day)."
                        ) : (
                          ": the host was told. It gets its day once the notice's email has arrived (14 days after that)."
                        ))}
                      {debt.status === "objected" && ": the host objected. Nothing is taken until you have decided."}
                      {debt.status === "taking" && ": Stripe is being asked to take it back now."}
                      {/* A day only for what the app itself took: what a person at Connect took by hand has its own day at Stripe. */}
                      {debt.status === "taken" && debt.takenAt && debt.amountCents > 0 && (
                        <>
                          : taken back{debt.byHandCents > 0 ? `, the last ${formatMoney(debt.amountCents)}` : ""} on {when(debt.takenAt)}.
                        </>
                      )}
                      {debt.status === "taken" && (!debt.takenAt || debt.amountCents === 0) && ": taken back."}
                      {debt.status === "cancelled" && ": called off. Nothing is taken."}
                      {/* What Connect carries is what the books hold for it now: nothing, once the bank has decided the other way. */}
                      {debt.status === "settled" &&
                        (debt.leftoverToldAt
                          ? `: it had been settled outside the app. ${formatMoney(debt.repaidCents ?? 0)} was paid back, and the rest was let go.`
                          : `: settled outside the app. ${formatMoney(debt.repaidCents ?? 0)} was paid back${debt.costBookedCents > 0 ? `, and ${APP_NAME} carries the remaining ${formatMoney(debt.costBookedCents)}` : ""}. Nothing more is owed for it.`)}
                    </>
                  )}
                </p>
                {debt.overpaidCents > 0 && (
                  <p className="mt-1 opacity-80" data-overpaid>
                    {asHost
                      ? disputeOverpaidWords(formatMoney(debt.overpaidCents))
                      : `${formatMoney(debt.overpaidCents)} was taken on top of this by a reversal made by hand at Stripe: send it back to the host.`}
                  </p>
                )}
                {debt.objection && (debt.status === "objected" || debt.status === "answered") && (
                  <p className="mt-1 whitespace-pre-wrap opacity-80" data-objection>
                    {asHost ? "What you wrote: " : "What the host wrote: "}
                    {debt.objection}
                  </p>
                )}
                {debt.answer && debt.status === "answered" && (
                  <p className="mt-1 whitespace-pre-wrap opacity-80" data-answer-to-objection>
                    {asHost ? OWED_WORDS.ourAnswer : "Your answer: "}
                    {debt.answer}
                  </p>
                )}
                {(debt.status === "told" || debt.status === "answered") && !debt.dueAt && debt.noticeProblemToldAt && (
                  <p className="mt-1 opacity-80" data-not-delivered>
                    {asHost
                      ? OWED_WORDS.notDelivered
                      : "The email about this did not reach the host, or its delivery was never confirmed, so nothing is taken. Send it again (once the host's address works), or cancel the take-back."}
                  </p>
                )}
                {founder && (debt.status === "told" || debt.status === "answered") && !debt.dueAt && debt.noticeProblemToldAt && (
                  <form action={sendAgainAction} className="mt-2" data-send-again>
                    <input type="hidden" name="dispute" value={dispute.id} />
                    <input type="hidden" name="debt" value={debt.id} />
                    <button type="submit" className={button}>
                      Send it again
                    </button>
                  </form>
                )}
                {(debt.status === "told" || debt.status === "answered") && debt.dueAt && debt.dueAt <= now && debt.refusedAt && (
                  <p className="mt-1 opacity-80" data-refused>
                    {asHost ? OWED_WORDS.refused : `Stripe refused the last try${debt.refusal ? `: ${debt.refusal}` : "."} The app tries again once a day.`}
                  </p>
                )}
                {debt.leftoverToldAt && toGiveBackCents(debt) > 0 && (
                  <p className="mt-1 opacity-80" data-leftover>
                    {/* The amount she really paid back, whichever way: never the row's own number, which can be nothing. */}
                    {asHost
                      ? leftoverWords(formatMoney(toGiveBackCents(debt)))
                      : `The bank has since decided the other way. The app does not give anything back by itself: send ${formatMoney(toGiveBackCents(debt))} to the host by hand.`}
                  </p>
                )}
                {asHost && debt.status === "told" && (
                  <form action={objectAction} className="mt-2 max-w-md space-y-2" data-object>
                    <input type="hidden" name="dispute" value={dispute.id} />
                    <input type="hidden" name="debt" value={debt.id} />
                    <label className="block">
                      {OWED_WORDS.objectLabel}
                      <textarea name="objection" required minLength={10} maxLength={2000} rows={3} className="mt-1 block w-full rounded border border-neutral-400 p-2" />
                    </label>
                    <button type="submit" className={button}>
                      {OWED_WORDS.objectButton}
                    </button>
                  </form>
                )}
                {founder && debt.status === "objected" && (
                  <form action={answerObjectionAction} className="mt-2 max-w-md space-y-2" data-answer-objection>
                    <input type="hidden" name="dispute" value={dispute.id} />
                    <input type="hidden" name="debt" value={debt.id} />
                    <label className="block">
                      Your answer to the host, if it is taken after all. The host reads it as written. It is then taken no earlier than the first day, and no earlier than 3 days after this answer has gone out.
                      <textarea name="answer" required minLength={10} maxLength={2000} rows={3} className="mt-1 block w-full rounded border border-neutral-400 p-2" />
                    </label>
                    <button type="submit" className={button}>
                      Answer, and take it after all
                    </button>
                  </form>
                )}
                {founder && debt.objection && debt.objectedAt && (debt.status === "taking" || debt.status === "taken") && !debt.answeredAt && (
                  <p className="mt-2 whitespace-pre-wrap opacity-80" data-objection-entered>
                    The host objected by email, which arrived {when(debt.objectedAt)}: {debt.objection}
                  </p>
                )}
                {founder && canHold(debt) && (
                  <form action={holdDebtAction} className="mt-2 max-w-md space-y-2" data-hold-take-back>
                    <input type="hidden" name="dispute" value={dispute.id} />
                    <input type="hidden" name="debt" value={debt.id} />
                    <label className="block">
                      {debt.status === "told"
                        ? "The host objected by email? Note what they said. Nothing is taken until you have decided."
                        : debt.status === "taking"
                          ? "The host objected by email? Note what they said. Stripe is being asked for this money right now: nothing is sent to Stripe again, and what happens next depends on Stripe's answer."
                          : 'The host objected by email? Note what they said. If the email arrived before the money was taken, this goes onto the list "Owed by hand" for you to look at.'}
                      <input type="text" name="note" maxLength={2000} className="mt-1 block w-full rounded border border-neutral-400 p-2" />
                    </label>
                    <label className="block">
                      When the host&apos;s email arrived ({zoneFor(user)} time, like every time on this page). This is what counts, not when you read it.
                      <input name="arrivedAt" type="datetime-local" step="1" required className="mt-1 block w-full rounded border border-neutral-400 p-2" />
                    </label>
                    <button type="submit" className={button}>
                      {debt.status === "told" ? "Hold it: the host objected" : "Enter the objection"}
                    </button>
                  </form>
                )}
                {founder && !gift && (debt.status === "told" || debt.status === "objected" || debt.status === "answered") && (
                  <form action={cancelDebtAction} className="mt-2" data-cancel-take-back>
                    <input type="hidden" name="dispute" value={dispute.id} />
                    <input type="hidden" name="debt" value={debt.id} />
                    <button type="submit" className={button}>
                      {`Cancel this take-back (${APP_NAME} carries `}{formatMoney(debt.amountCents)})
                    </button>
                  </form>
                )}
                {founder && (
                  <p className="mt-2 text-sm">
                    <Link href={`/debts/${debt.id}?as=founder`} className="underline underline-offset-2">
                      {debt.status === "told" || debt.status === "objected" || debt.status === "answered"
                        ? "The host paid it back outside the app, or you reversed it by hand at Stripe: record that"
                        : debt.status === "taking"
                          ? "This take-back's own page"
                          : "A reversal made by hand at Stripe was for this one: account for it"}
                    </Link>
                  </p>
                )}
              </li>
            ))}
          </ul>
          {asHost && takeBacks.some((debt) => debt.status === "answered") && (
            <p className="mt-3 opacity-70">
              {OWED_WORDS.writeToStill}{" "}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="underline underline-offset-2">
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          )}
        </div>
      )}
    </SitePage>
  );
}
