import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import { SitePage } from "@/components/site-page";
import type { MembershipMonth, MembershipRefund } from "@/db/schema";
import type { Part } from "@/lib/booking/book-words";
import { gatherMembership, lastFreeMoment, pausingAfterMonth, type RunningFacts } from "@/lib/membership/member-page";
import { MEMBER_WORDS, payBackState } from "@/lib/membership/member-words";
import { isFrozen, monthTotalCents } from "@/lib/membership/rules";
import { readNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { ownFourteenDays } from "@/lib/membership/fourteen-days";
import { acceptOfferAction, cancelAction, cancelNowAction, cancelWithin14DaysAction, declineOfferAction, keepAction } from "./actions";

// The same title whoever asks: nothing is given away before it is known who may see the page.
export const metadata: Metadata = { title: "Your membership" };

export const dynamic = "force-dynamic";

const button = "rounded border border-neutral-500 px-3 py-1.5 text-sm";

/** A sentence given in parts, as the browser draws it: a moment is written in the viewer's own time zone. (The words are the ones the phone app is sent: src/lib/membership/member-words.ts.) */
function Parts({ parts }: { parts: Part[] }) {
  return <>{parts.map((part, at) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={at} iso={part.time} /> : <strong key={at}>{part.bold}</strong>))}</>;
}

/**
 * One membership, for its member and nobody else (the rulebook's "Cancelling the membership",
 * "Switching back on" and "A paused membership, and resuming"): where it stands, the time left,
 * the buttons the rulebook offers in that state and no others, an open offer of less time, and the
 * monthly receipts. Someone else's membership and one that does not exist are both "not found".
 */
export default async function MembershipPage(props: PageProps<"/memberships/[id]">) {
  const { id } = await props.params;
  const here = `/memberships/${id}`;
  const user = await requireUser(here);
  const now = new Date();
  // Everything the page is made of, from the one reading the phone app's address uses too (src/lib/membership/member-page.ts).
  const page = await gatherMembership(user.id, id, now);
  if (!page) notFound();
  const { membership, months, host, hostName, handle, open, payBacks, current, started, nextCents, ownMinutes, ownPricePer15Cents, running } = page;
  const query = await props.searchParams;
  const notice = readNotice(`/memberships/${membership.id}`, query) ?? readNotice(here, query);
  const askedOffer = typeof query.offer === "string" ? query.offer : "";
  // A new membership in its first 14 days can be cancelled at once by its member (plans/46, part 3c).
  const fourteen = await ownFourteenDays(membership, now);

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <p className="text-sm">
        <Link href="/account#memberships" className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← Your account
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold">{MEMBER_WORDS.title(hostName)}</h1>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}
      {/* An offer can be answered strictly before the month ends: after that its link says so, also before the helper has tidied it away. */}
      {askedOffer && (membership.offerId?.toLowerCase() !== askedOffer.toLowerCase() || !started) && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {MEMBER_WORDS.offerLinkOver}
        </p>
      )}

      <section className="mt-6 text-sm">
        {membership.status === "invited" &&
          (membership.inviteExpiresAt && membership.inviteExpiresAt > now && handle ? (
            <p>
              <Parts parts={MEMBER_WORDS.invitedOpen(hostName, membership.inviteExpiresAt)} />{" "}
              <Link href={`/h/${handle}/membership?invite=${membership.inviteId}`} className="underline underline-offset-2">
                {MEMBER_WORDS.seeInvitation}
              </Link>
            </p>
          ) : (
            <p>{MEMBER_WORDS.invitationOver}</p>
          ))}

        {membership.status === "joining" && (
          <p>
            {MEMBER_WORDS.joining}{" "}
            {host && (
              <Link href={`/h/${host.handle}/membership`} className="underline underline-offset-2">
                {MEMBER_WORDS.goToCardStep}
              </Link>
            )}
          </p>
        )}

        {running && <Running membershipId={membership.id} facts={running} memberStopped={Boolean(membership.memberStoppedAt)} hostStopped={Boolean(membership.hostStoppedAt)} offerStopped={Boolean(membership.offerStoppedAt)} offerOpen={Boolean(membership.offerId)} hostName={hostName} hostHandle={host?.handle ?? null} hostCanBook={host?.canBook ?? false} open={open} offerOn={page.offerOn} nextCents={nextCents} fourteenUntil={fourteen?.lastDay ?? null} fourteenAsked={fourteen?.asked ?? null} fourteenBlockedBy={fourteen?.blockedBy ?? null} />}

        {membership.status === "active" && !started && (
          <>
            <p>
              <Parts parts={current?.status === "to_pay" ? MEMBER_WORDS.nextBeingStarted(current.totalCents) : pausingAfterMonth(membership, open) ? MEMBER_WORDS.monthEndedPausing : MEMBER_WORDS.monthEndedRenewing} />
            </p>
            {/* Cancelling stays possible in this in-between moment too: a member must always be able to stop a payment. */}
            {(current?.status === "to_pay" || !membership.memberStoppedAt) && (
              <form action={cancelAction} className="mt-4">
                <input type="hidden" name="membership" value={membership.id} />
                <button type="submit" className={button}>
                  {MEMBER_WORDS.cancelTitle}
                </button>
                <span className="ml-2 opacity-70">{current?.status === "to_pay" ? MEMBER_WORDS.cancelBetweenOpenPayment : MEMBER_WORDS.cancelBetweenNotStarted}</span>
              </form>
            )}
          </>
        )}

        {membership.status === "unpaid" && current && (
          <>
            <p>
              <Parts parts={MEMBER_WORDS.unpaid(current.needsAction)} />
            </p>
            <p className="mt-2">
              <Link href={`/memberships/${membership.id}/pay`} className="inline-flex min-h-11 items-center rounded bg-blue-600 px-4 py-2 font-medium text-white">
                {MEMBER_WORDS.payNow(current.totalCents)}
              </Link>
            </p>
            {current.giveUpAt && (
              <p className="mt-2 opacity-80">
                <Parts parts={MEMBER_WORDS.unpaidUntil(current.nextTryAt && current.nextTryAt > now ? current.nextTryAt : null, current.giveUpAt)} />
              </p>
            )}
            <form action={cancelAction} className="mt-4">
              <input type="hidden" name="membership" value={membership.id} />
              <button type="submit" className={button}>
                {MEMBER_WORDS.cancelTitle}
              </button>
              <span className="ml-2 opacity-70">{MEMBER_WORDS.cancelUnpaid}</span>
            </form>
          </>
        )}

        {membership.status === "paused" && (
          <>
            <p>
              <Parts parts={MEMBER_WORDS.paused(membership.pausedReason, hostName)} />
            </p>
            <p className="mt-2 opacity-80">{MEMBER_WORDS.pausedResuming(membership.pausedReason, hostName)}</p>
            {host ? (
              <p className="mt-2">
                <Link href={`/h/${host.handle}/membership`} className="inline-flex min-h-11 items-center rounded bg-blue-600 px-4 py-2 font-medium text-white">
                  {MEMBER_WORDS.resumeButton}
                </Link>
              </p>
            ) : (
              <p className="mt-2">{MEMBER_WORDS.cannotResume}</p>
            )}
          </>
        )}

        {membership.status === "ended" && (
          <p>
            <Parts parts={MEMBER_WORDS.ended(membership.endedReason, hostName)} />
          </p>
        )}
      </section>

      {membership.offerId && membership.offeredMinutes && started && (
        <section className="mt-6 rounded border border-neutral-400 p-3 text-sm">
          <h2 className="font-semibold">{MEMBER_WORDS.offerTitle(hostName)}</h2>
          <p className="mt-1">
            <Parts parts={MEMBER_WORDS.offer(hostName, membership.offeredMinutes, ownMinutes, monthTotalCents(ownPricePer15Cents, membership.offeredMinutes), nextCents, started.endsAt!)} />
          </p>
          <p className="mt-1 opacity-80">{MEMBER_WORDS.offerSmall(hostName)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <form action={acceptOfferAction}>
              <input type="hidden" name="membership" value={membership.id} />
              <input type="hidden" name="offer" value={membership.offerId} />
              <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white">
                {MEMBER_WORDS.offerAccept(membership.offeredMinutes)}
              </button>
            </form>
            <form action={declineOfferAction}>
              <input type="hidden" name="membership" value={membership.id} />
              <input type="hidden" name="offer" value={membership.offerId} />
              <button type="submit" className={button}>
                {MEMBER_WORDS.offerDecline}
              </button>
            </form>
          </div>
        </section>
      )}

      <section className="mt-8 text-sm">
        <h2 className="text-lg font-semibold">{MEMBER_WORDS.receiptsTitle}</h2>
        {months.length === 0 ? (
          <p className="mt-2 opacity-70">{MEMBER_WORDS.noReceipts}</p>
        ) : (
          <ul className="mt-2 space-y-3">
            {months.map((month) => (
              <Receipt key={month.id} month={month} payBacks={payBacks.filter((line) => line.monthId === month.id)} />
            ))}
          </ul>
        )}
      </section>
    </SitePage>
  );
}

/** A membership with a month that has started: the time, the hold, whether and when it renews, and the buttons. What is offered is worked out in src/lib/membership/member-page.ts (runningFacts). */
function Running(props: { membershipId: string; facts: RunningFacts; memberStopped: boolean; hostStopped: boolean; offerStopped: boolean; /** An offer of less time is open. */ offerOpen: boolean; hostName: string; hostHandle: string | null; hostCanBook: boolean; open: boolean; offerOn: boolean; nextCents: number; /** The last day (UTC) "Cancel within 14 days" is open for this new membership, or null when it is not. */ fourteenUntil: string | null; /** A request to cancel within 14 days that is on record and not finished: the button stays, also after the last day. */ fourteenAsked: { day: string; inWriting: boolean } | null; /** A rule that stops such a request for now: said on the page, with no button. */ fourteenBlockedBy: string | null }) {
  const { facts, hostName, fourteenUntil, fourteenAsked, fourteenBlockedBy } = props;
  const { month, troubled, held, endsAt, cancelNowUntil, canCancelNow, saidNo, stopped, ownStop, price, time } = facts;

  return (
    <>
      {troubled ? (
        <p role="alert" className="rounded border border-red-600 p-3">
          <Parts parts={MEMBER_WORDS.troubled(endsAt)} />
        </p>
      ) : (
        <p>
          <Parts parts={MEMBER_WORDS.timeLeft(facts.minutesLeft, endsAt, month.pricePer15Cents)} />
        </p>
      )}
      {facts.frozen && (
        <p role="alert" className="mt-2 rounded border border-red-600 p-3">
          {MEMBER_WORDS.frozen}
        </p>
      )}
      {held && !troubled && (
        <p className="mt-2">
          <Parts parts={MEMBER_WORDS.held(month.totalCents, cancelNowUntil)} />
        </p>
      )}
      {!props.hostCanBook ? (
        <p className="mt-2">{MEMBER_WORDS.cannotBook(hostName)}</p>
      ) : facts.canBook ? (
        <p className="mt-2">
          <Link href={`/h/${props.hostHandle}#member`} className="inline-flex min-h-11 items-center underline underline-offset-2">
            {MEMBER_WORDS.book}
          </Link>
        </p>
      ) : null}

      <h2 className="mt-6 text-lg font-semibold">{MEMBER_WORDS.nextTitle(stopped)}</h2>
      {!stopped && <p className="mt-1">{!props.open ? MEMBER_WORDS.notRenewing : props.offerOpen ? MEMBER_WORDS.renewsIfAccepted(hostName) : MEMBER_WORDS.nextPayment(props.nextCents, time, price)}</p>}
      {props.memberStopped && (
        <p className="mt-1">
          {MEMBER_WORDS.youCancelled.before}
          <strong>
            {MEMBER_WORDS.youCancelled.stress}
            <LocalTime iso={endsAt.toISOString()} />
          </strong>
          {MEMBER_WORDS.youCancelled.after}
        </p>
      )}
      {props.offerStopped && <p className="mt-1">{MEMBER_WORDS.offerSwitchedOff(hostName)}</p>}
      {saidNo && <p className="mt-1">{MEMBER_WORDS.saidNo(hostName)}</p>}
      {props.hostStopped && !saidNo && <p className="mt-1">{MEMBER_WORDS.hostPaused(hostName)}</p>}

      {ownStop && !facts.keepOpen && <p className="mt-3">{MEMBER_WORDS.keepClosed(hostName, props.offerOn)}</p>}
      {facts.keepOpen && (
        <form action={keepAction} className="mt-3">
          <input type="hidden" name="membership" value={props.membershipId} />
          <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white">
            {MEMBER_WORDS.keepButton}
          </button>
          <p className="mt-2 opacity-80">
            {MEMBER_WORDS.keepNothingCharged} {props.hostStopped ? MEMBER_WORDS.keepOwnOnly : <Parts parts={MEMBER_WORDS.keepNext(props.nextCents, time, endsAt, hostName)} />}
          </p>
        </form>
      )}

      {fourteenAsked && fourteenBlockedBy && (
        <p className="mt-6 rounded border border-neutral-400 p-3" data-fourteen-on-record>
          {fourteenAsked.inWriting ? `Your request to cancel within 14 days reached us on ${fourteenAsked.day} (UTC), in time, ` : `You pressed "Cancel within 14 days" on ${fourteenAsked.day} (UTC), in time, `}
          and it could not be finished yet. It is on record, so the 14 days cannot run out on it. {fourteenBlockedBy}
        </p>
      )}

      {(!props.memberStopped || canCancelNow || fourteenUntil) && (
        <details className="mt-6">
          <summary className="cursor-pointer underline underline-offset-2">{MEMBER_WORDS.cancelTitle}</summary>
          <p className="mt-2">{MEMBER_WORDS.cancelIntro(price, time, hostName)}</p>
          <div className="mt-3 flex flex-wrap items-start gap-3">
            {!props.memberStopped && (
              <form action={cancelAction}>
                <input type="hidden" name="membership" value={props.membershipId} />
                <button type="submit" className={button}>
                  {MEMBER_WORDS.cancelAtEnd}
                </button>
              </form>
            )}
            {canCancelNow && (
              <form action={cancelNowAction}>
                <input type="hidden" name="membership" value={props.membershipId} />
                {/* The month whose hold this button is about. */}
                <input type="hidden" name="month" value={month.id} />
                <button type="submit" className={button}>
                  {MEMBER_WORDS.cancelNow}
                </button>
              </form>
            )}
            {fourteenUntil && (
              <form action={cancelWithin14DaysAction} data-fourteen-days>
                <input type="hidden" name="membership" value={props.membershipId} />
                {/* The month this button is about: the first month of a new membership. */}
                <input type="hidden" name="month" value={month.id} />
                <button type="submit" className={button}>
                  Cancel within 14 days
                </button>
              </form>
            )}
          </div>
          <ul className="mt-3 list-disc space-y-1 pl-5 opacity-80">
            {fourteenUntil && (
              <li>
                {fourteenAsked ? (
                  <span data-fourteen-on-record>
                    {fourteenAsked.inWriting ? `Your request to cancel within 14 days reached us on ${fourteenAsked.day} (UTC), in time, ` : `You pressed "Cancel within 14 days" on ${fourteenAsked.day} (UTC), in time, `}
                    and it could not be finished yet. It is on record, so the 14 days cannot run out on it: we keep trying to finish it by ourselves, and you can press the button again here.{" "}
                  </span>
                ) : (
                  <>&quot;Cancel within 14 days&quot; is for a new membership, until the end of {fourteenUntil} (UTC). </>
                )}
                It <strong>ends your membership at once, for good</strong>: to come back you would need a new invitation from{" "}
                {hostName}. {held ? "If this month's amount is still only held on your card at that moment, it is let go and nothing is charged; if it has been taken by then, what you have not used goes back to your card." : "What you paid for this month goes back to your card, except for time you have used and for a call you cancelled late or missed that was already charged; those stay paid for at the member price."}{" "}
                Calls you have booked from your membership that are still to come are cancelled; one that has already begun is worked out as usual.
              </li>
            )}
            {!props.memberStopped && (
              <li>
                <Parts parts={MEMBER_WORDS.cancelAtEndWhat(endsAt, held)} />
              </li>
            )}
            {canCancelNow && cancelNowUntil && (
              <li>
                <Parts parts={MEMBER_WORDS.cancelNowWhat(cancelNowUntil)} />
              </li>
            )}
          </ul>
        </details>
      )}
    </>
  );
}

/** One month's receipt: what was held or paid and when, what became of the money, and anything paid back, each line with where it stands. */
function Receipt({ month, payBacks }: { month: MembershipMonth; payBacks: MembershipRefund[] }) {
  const paid = month.takenCents ?? 0;
  return (
    <li className="rounded border border-neutral-400 p-3">
      <p className="font-medium">
        <Parts parts={MEMBER_WORDS.receiptHead(month)} />
      </p>
      <p className="mt-1">
        <Parts parts={MEMBER_WORDS.receipt(month, lastFreeMoment(month))} />
      </p>
      {paid > 0 && <p className="mt-1 opacity-80">{MEMBER_WORDS.receiptPlaces(month)}</p>}
      {isFrozen(month) && <p className="mt-1">{MEMBER_WORDS.receiptFrozen}</p>}
      {payBacks.length > 0 && (
        <ul className="mt-1 list-disc space-y-1 pl-5 opacity-80">
          {payBacks.map((line) => (
            <li key={line.id}>
              <Parts parts={MEMBER_WORDS.payBack(line, payBackState(line, month))} />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
