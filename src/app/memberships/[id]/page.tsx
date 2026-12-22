import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import { SitePage } from "@/components/site-page";
import type { MembershipMonth, MembershipRefund } from "@/db/schema";
import type { Part } from "@/lib/booking/book-words";
import { gatherMembership, pausingAfterMonth, type RunningFacts } from "@/lib/membership/member-page";
import { MEMBER_WORDS, payBackState } from "@/lib/membership/member-words";
import { isFrozen, monthTotalCents } from "@/lib/membership/rules";
import { readNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { acceptMoreAction, acceptOfferAction, cancelAction, cancelNowAction, cancelWithin14DaysAction, declineMoreAction, declineOfferAction, keepAction } from "./actions";

// The same title whoever asks: nothing is given away before it is known who may see the page.
export const metadata: Metadata = { title: "Your membership" };

export const dynamic = "force-dynamic";

const button = "rounded border border-neutral-500 px-3 py-1.5 text-sm";

/** A sentence given in parts, as the browser draws it: a moment is written in the viewer's own time zone. (The words are the ones the phone app is sent: src/lib/membership/member-words.ts.) */
/** `dateOnly`: a moment is written as its day alone ("Jan 16, 2027"), where the hour would only be in the way (an offer's start). */
function Parts({ parts, dateOnly = false }: { parts: Part[]; dateOnly?: boolean }) {
  return <>{parts.map((part, at) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={at} iso={part.time} dateOnly={dateOnly} /> : <strong key={at}>{part.bold}</strong>))}</>;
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
  // (`fourteen`: a new membership in its first 14 days can be cancelled at once by its member; plans/46, part 3c.)
  const { membership, months, host, hostName, handle, open, payBacks, current, started, nextCents, ownMinutes, ownPricePer15Cents, running, fourteen } = page;
  const query = await props.searchParams;
  const notice = readNotice(`/memberships/${membership.id}`, query) ?? readNotice(here, query);
  const askedOffer = typeof query.offer === "string" ? query.offer : "";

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

        {running && <Running membershipId={membership.id} facts={running} memberStopped={Boolean(membership.memberStoppedAt)} hostStopped={Boolean(membership.hostStoppedAt)} offerStopped={Boolean(membership.offerStoppedAt)} offerOpen={Boolean(membership.offerId)} hostName={hostName} hostHandle={host?.handle ?? null} hostCanBook={host?.canBook ?? false} hostNotTakingCalls={host?.notTakingCalls ?? false} open={open} offerOn={page.offerOn} nextCents={nextCents} fourteenUntil={fourteen?.lastDay ?? null} fourteenAsked={fourteen?.asked ?? null} fourteenBlockedBy={fourteen?.blockedBy ?? null} />}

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
              <Parts parts={MEMBER_WORDS.paused(membership.pausedReason, hostName, Boolean(host?.canBook))} />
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
            <Parts parts={MEMBER_WORDS.offer(membership.offeredMinutes, ownMinutes, monthTotalCents(ownPricePer15Cents, membership.offeredMinutes), nextCents)} />
          </p>
          <p className="mt-1">
            <Parts dateOnly parts={MEMBER_WORDS.offerPause(started.endsAt!)} />
          </p>
          <p className="mt-1 opacity-80">{MEMBER_WORDS.offerSmall(page.regularMinutes)}</p>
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

      {/* An offer of more time (plans/133): nothing changes unless it is accepted, and "Accept" asks once more with the amount and the day. */}
      {page.more && (
        <section className="mt-6 rounded border border-neutral-400 p-3 text-sm" data-more-time>
          <h2 className="font-semibold">{MEMBER_WORDS.moreTitle(hostName)}</h2>
          <p className="mt-1">
            <Parts dateOnly parts={MEMBER_WORDS.more(page.more.minutes, ownMinutes, page.more.monthlyCents, nextCents, page.more.from)} />
          </p>
          <div className="mt-3 flex flex-wrap items-start gap-2">
            <details>
              <summary className="inline-flex cursor-pointer list-none rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white [&::-webkit-details-marker]:hidden">{MEMBER_WORDS.moreAccept(page.more.minutes)}</summary>
              <form action={acceptMoreAction} className="mt-3">
                <input type="hidden" name="membership" value={membership.id} />
                <input type="hidden" name="offer" value={page.more.offerId} />
                {/* The monthly amount this box shows: the server agrees to no more than that. */}
                <input type="hidden" name="amount" value={page.more.monthlyCents} />
                <p>
                  <Parts dateOnly parts={MEMBER_WORDS.moreSure(hostName, page.more.minutes, page.more.monthlyCents, page.more.from)} />
                </p>
                <button type="submit" className="mt-2 rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white">
                  {MEMBER_WORDS.moreYes}
                </button>
              </form>
            </details>
            <form action={declineMoreAction}>
              <input type="hidden" name="membership" value={membership.id} />
              <input type="hidden" name="offer" value={page.more.offerId} />
              <button type="submit" className={button}>
                {MEMBER_WORDS.moreDecline}
              </button>
            </form>
          </div>
        </section>
      )}

      {/* Folded (the founder, 21 December 2026): the receipts repeat what the top of the page says about this month. */}
      <details className="mt-6" data-receipts-fold>
        <summary className="cursor-pointer underline underline-offset-2">{MEMBER_WORDS.receiptsTitle}</summary>
        {months.length === 0 ? (
          <p className="mt-2 text-sm opacity-70">{MEMBER_WORDS.noReceipts}</p>
        ) : (
          <ul className="mt-2 space-y-3 text-sm">
            {months.map((month) => (
              <Receipt key={month.id} month={month} payBacks={payBacks.filter((line) => line.monthId === month.id)} />
            ))}
          </ul>
        )}
      </details>
    </SitePage>
  );
}

/** A membership with a month that has started: the time, the hold, whether and when it renews, and the buttons. What is offered is worked out in src/lib/membership/member-page.ts (runningFacts). */
function Running(props: { membershipId: string; facts: RunningFacts; memberStopped: boolean; hostStopped: boolean; offerStopped: boolean; /** An offer of less time is open. */ offerOpen: boolean; hostName: string; hostHandle: string | null; hostCanBook: boolean; /** The host is paused for missed calls (plans/99). */ hostNotTakingCalls: boolean; open: boolean; offerOn: boolean; nextCents: number; /** The last day (UTC) "Cancel within 14 days" is open for this new membership, or null when it is not. */ fourteenUntil: string | null; /** A request to cancel within 14 days that is on record and not finished: the button stays, also after the last day. */ fourteenAsked: { day: string; inWriting: boolean } | null; /** A rule that stops such a request for now: said on the page, with no button. */ fourteenBlockedBy: string | null }) {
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
      {props.hostNotTakingCalls ? (
        <p className="mt-2" data-host-not-taking-calls>
          <Parts parts={MEMBER_WORDS.hostNotTakingCalls(hostName, endsAt)} />
        </p>
      ) : !props.hostCanBook ? (
        <p className="mt-2">{MEMBER_WORDS.cannotBook(hostName)}</p>
      ) : facts.canBook ? (
        <p className="mt-2">
          <Link href={`/h/${props.hostHandle}#member`} className="inline-flex min-h-11 items-center underline underline-offset-2">
            {MEMBER_WORDS.book}
          </Link>
        </p>
      ) : null}
      {month.hostCallsPausedAt && !props.hostNotTakingCalls && (
        <p className="mt-2" data-unused-goes-back>
          <Parts parts={MEMBER_WORDS.unusedGoesBack(hostName, endsAt)} />
        </p>
      )}

      <h2 className="mt-6 text-lg font-semibold">{MEMBER_WORDS.nextTitle(stopped)}</h2>
      {!stopped && <p className="mt-1">{props.hostNotTakingCalls ? MEMBER_WORDS.noNextWhileNotTaking(hostName) : !props.open ? MEMBER_WORDS.notRenewing : props.offerOpen ? MEMBER_WORDS.renewsIfAccepted(hostName) : MEMBER_WORDS.nextPayment(props.nextCents, time, price)}</p>}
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

      {/* Not beside "is not taking calls": that line, above, is the reason, and the sentence here would name another. */}
      {ownStop && !facts.keepOpen && !props.hostNotTakingCalls && <p className="mt-3">{MEMBER_WORDS.keepClosed(hostName, props.offerOn)}</p>}
      {facts.keepOpen && (
        <form action={keepAction} className="mt-3">
          <input type="hidden" name="membership" value={props.membershipId} />
          {/* The amount of the next month, as the sentence below says it: no more than that is agreed to (plans/133). */}
          <input type="hidden" name="amount" value={props.nextCents} />
          <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white">
            {MEMBER_WORDS.keepButton}
          </button>
          <p className="mt-2 opacity-80">
            {MEMBER_WORDS.keepNothingCharged} {props.hostStopped ? `${MEMBER_WORDS.keepOwnOnly}${props.nextCents > month.totalCents ? ` ${MEMBER_WORDS.keepWouldCost(props.nextCents, time)}` : ""}` : <Parts parts={MEMBER_WORDS.keepNext(props.nextCents, time, endsAt, hostName)} />}
          </p>
        </form>
      )}

      {fourteenAsked && fourteenBlockedBy && (
        <p className="mt-6 rounded border border-neutral-400 p-3" data-fourteen-on-record>
          {MEMBER_WORDS.fourteenBlocked(fourteenAsked, fourteenBlockedBy)}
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
                  {MEMBER_WORDS.fourteenButton}
                </button>
              </form>
            )}
          </div>
          <ul className="mt-3 list-disc space-y-1 pl-5 opacity-80">
            {fourteenUntil && (
              <li>
                {/* The words are the ones the phone app is sent. A request on record keeps its mark around how the explanation begins. */}
                {fourteenAsked ? <span data-fourteen-on-record>{MEMBER_WORDS.fourteenFor(fourteenUntil, fourteenAsked)} </span> : <>{MEMBER_WORDS.fourteenFor(fourteenUntil, null)} </>}
                <Parts parts={MEMBER_WORDS.fourteenWhat(hostName, held)} />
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
        <Parts parts={MEMBER_WORDS.receipt(month)} />
      </p>
      {paid > 0 && <p className="mt-1 opacity-80">{MEMBER_WORDS.receiptPlaces(month, payBacks)}</p>}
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
