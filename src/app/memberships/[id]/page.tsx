import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { InvitationMessage } from "@/components/invitation-message";
import { LocalTime } from "@/components/local-time";
import { SitePage } from "@/components/site-page";
import type { MembershipMonth, MembershipRefund } from "@/db/schema";
import type { Part } from "@/lib/booking/book-words";
import { viewerLanguage } from "@/lib/language";
import { gatherMembership, pausingAfterMonth, type RunningFacts } from "@/lib/membership/member-page";
import { memberSaidIn } from "@/lib/membership/member-said";
import { payBackState, type MemberSaid } from "@/lib/membership/member-words";
import { ENDED_BY_HOST, isFrozen, monthTotalCents } from "@/lib/membership/rules";
import { readNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { acceptMoreAction, acceptOfferAction, cancelAction, cancelNowAction, cancelWithin14DaysAction, declineMoreAction, declineOfferAction, keepAction } from "./actions";

/** The name of the browser's tab, in the reader's language. The same title whoever asks: nothing is given away before it is known who may see the page. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "membership-web").tabTitle };
}

export const dynamic = "force-dynamic";

const button = "rounded border border-neutral-500 px-3 py-1.5 text-sm";

/** A sentence given in parts, as the browser draws it: a moment is written in the viewer's own time zone. (The words are the ones the phone app is sent: src/lib/membership/member-words.ts.) */
/** `dateOnly`: a moment is written as its day alone ("Jan 16, 2027"), where the hour would only be in the way (an offer's start). */
/** `strongMoments`: a moment is stressed like the words before it ("**ends on Jan 16, 2:00 PM**"), where the two belong together. */
function Parts({ parts, dateOnly = false, dayOnly = false, strongMoments = false }: { parts: Part[]; dateOnly?: boolean; /** The day alone, "Jan 30": the next payment's line. */ dayOnly?: boolean; strongMoments?: boolean }) {
  return (
    <>
      {parts.map((part, at) =>
        typeof part === "string" ? (
          part
        ) : "time" in part ? (
          strongMoments ? (
            <strong key={at}>
              <LocalTime iso={part.time} dateOnly={dateOnly} />
            </strong>
          ) : (
            <LocalTime key={at} iso={part.time} dateOnly={dateOnly} dayOnly={dayOnly} />
          )
        ) : (
          <strong key={at}>{part.bold}</strong>
        ),
      )}
    </>
  );
}

/**
 * One membership, for its member and nobody else (the rulebook's "Cancelling the membership",
 * "Switching back on" and "A paused membership, and resuming"): where it stands, the time left,
 * the buttons the rulebook offers in that state and no others, an open offer of less time, and the
 * monthly receipts. Someone else's membership and one that does not exist are both "not found".
 *
 * Every sentence is said in the reader's language (plans/171, part 4, piece 4b): `memberSaidIn` picks and fills
 * them (the areas "membership" and "member-terms"). A notice arrives already said (./actions.ts). What stops a
 * request to cancel within 14 days is the rule's own sentence (the area "fourteen-days-terms"), and a reason the
 * database keeps is looked up (`reasonShown`, the area "membership-reasons"): one it does not know is shown as kept.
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
  const { membership, months, host, handle, open, payBacks, current, started, nextCents, ownMinutes, ownPricePer15Cents, running, fourteen } = page;
  const language = await viewerLanguage();
  // (Every amount of this membership in its own money: plans/182, part 7. A receipt is in its month's.)
  const said = memberSaidIn(language, page.currency);
  // Her name, or "your host" in the reader's language where she can no longer be named.
  const hostName = page.hostNamed ? page.hostName : said.yourHost;
  const query = await props.searchParams;
  const notice = readNotice(`/memberships/${membership.id}`, query) ?? readNotice(here, query);
  const askedOffer = typeof query.offer === "string" ? query.offer : "";

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <p className="text-sm">
        <Link href="/account#memberships" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {words(language, "cards").backToAccount}
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold">{said.title(hostName)}</h1>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}
      {/* An offer can be answered strictly before the month ends: after that its link says so, also before the helper has tidied it away. */}
      {askedOffer && (membership.offerId?.toLowerCase() !== askedOffer.toLowerCase() || !started) && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {said.offerLinkOver}
        </p>
      )}

      <section className="mt-6 text-sm">
        {membership.status === "invited" &&
          (membership.inviteExpiresAt && membership.inviteExpiresAt > now && handle ? (
            <p>
              <Parts parts={said.invitedOpen(hostName, membership.inviteExpiresAt)} />{" "}
              <Link href={`/@${handle}/membership?invite=${membership.inviteId}`} className="underline underline-offset-2">
                {said.seeInvitation}
              </Link>
            </p>
          ) : (
            <p>{said.invitationOver}</p>
          ))}

        {membership.status === "joining" && (
          <p>
            {said.joining}{" "}
            {host && (
              <Link href={`/@${host.handle}/membership`} className="underline underline-offset-2">
                {/* The same button as beside a thank-you that waits for its card: its sentence stands there (the area "tip"). */}
                {words(language, "tip").toCardStep}
              </Link>
            )}
          </p>
        )}

        {running && <Running said={said} membershipId={membership.id} facts={running} memberStopped={Boolean(membership.memberStoppedAt)} hostStopped={Boolean(membership.hostStoppedAt)} offerStopped={Boolean(membership.offerStoppedAt)} offerOpen={Boolean(membership.offerId)} hostName={hostName} hostHandle={host?.handle ?? null} hostCanBook={host?.canBook ?? false} hostNotTakingCalls={host?.notTakingCalls ?? false} open={open} offerOn={page.offerOn} otherMoney={page.otherMoney} nextCents={nextCents} fourteenUntil={fourteen?.lastDay ?? null} fourteenAsked={fourteen?.asked ?? null} fourteenBlockedBy={fourteen ? said.fourteenStops(fourteen) : null} />}

        {membership.status === "active" && !started && (
          <>
            <p>
              <Parts parts={current?.status === "to_pay" ? said.nextBeingStarted(current.totalCents) : pausingAfterMonth(membership, open) ? said.monthEndedPausing : said.monthEndedRenewing} />
            </p>
            {/* Cancelling stays possible in this in-between moment too: a member must always be able to stop a payment. */}
            {(current?.status === "to_pay" || !membership.memberStoppedAt) && (
              <form action={cancelAction} className="mt-4">
                <input type="hidden" name="membership" value={membership.id} />
                <button type="submit" className={button}>
                  {said.cancelTitle}
                </button>
                <span className="ms-2 opacity-70">{current?.status === "to_pay" ? said.cancelBetweenOpenPayment : said.cancelBetweenNotStarted}</span>
              </form>
            )}
          </>
        )}

        {membership.status === "unpaid" && current && (
          <>
            <p>
              <Parts parts={said.unpaid(current.needsAction)} />
            </p>
            <p className="mt-2">
              <Link href={`/memberships/${membership.id}/pay`} className="inline-flex min-h-11 items-center rounded bg-blue-600 px-4 py-2 font-medium text-white">
                {said.payNow(current.totalCents)}
              </Link>
            </p>
            {current.giveUpAt && (
              <p className="mt-2 opacity-80">
                <Parts parts={said.unpaidUntil(current.nextTryAt && current.nextTryAt > now ? current.nextTryAt : null, current.giveUpAt)} />
              </p>
            )}
            <form action={cancelAction} className="mt-4">
              <input type="hidden" name="membership" value={membership.id} />
              <button type="submit" className={button}>
                {said.cancelTitle}
              </button>
              <span className="ms-2 opacity-70">{said.cancelUnpaid}</span>
            </form>
          </>
        )}

        {membership.status === "paused" && (
          <>
            <p>
              <Parts parts={said.paused(membership.pausedReason, hostName, Boolean(host?.canBook))} />
            </p>
            {/* What she wrote for a member she chose to give way when her hours were short (plans/191, rule 2). */}
            {membership.pausedReason === "no_room" && membership.giveWayNote && <p className="mt-2" data-pause-note>{said.pausedNote(hostName, membership.giveWayNote)}</p>}
            <p className="mt-2 opacity-80">{said.pausedResuming(membership.pausedReason, hostName, page.otherMoney)}</p>
            {host ? (
              <p className="mt-2">
                <Link href={`/@${host.handle}/membership`} className="inline-flex min-h-11 items-center rounded bg-blue-600 px-4 py-2 font-medium text-white">
                  {said.resumeButton}
                </Link>
              </p>
            ) : (
              <p className="mt-2">{said.cannotResume}</p>
            )}
          </>
        )}

        {membership.status === "ended" && (
          <p>
            <Parts parts={said.ended(membership.endedReason, hostName)} />
          </p>
        )}
        {/* What the host wrote when she ended it herself (plans/196-a-message-when-she-ends-a-membership.md), signed with her name as the words of an invitation are. */}
        {membership.status === "ended" && membership.endedReason === ENDED_BY_HOST && membership.endedNote && <InvitationMessage message={membership.endedNote} from={hostName} />}
      </section>

      {membership.offerId && membership.offeredMinutes && started && (
        <section className="mt-6 rounded border border-neutral-400 p-3 text-sm">
          <h2 className="font-semibold">{said.offerTitle(hostName)}</h2>
          <p className="mt-1">
            <Parts parts={said.offer(membership.offeredMinutes, ownMinutes, monthTotalCents(ownPricePer15Cents, membership.offeredMinutes), nextCents)} />
          </p>
          <p className="mt-1">
            <Parts dateOnly parts={said.offerPause(started.endsAt!)} />
          </p>
          <p className="mt-1 opacity-80">{said.offerSmall(page.regularMinutes)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <form action={acceptOfferAction}>
              <input type="hidden" name="membership" value={membership.id} />
              <input type="hidden" name="offer" value={membership.offerId} />
              <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white">
                {said.offerAccept(membership.offeredMinutes)}
              </button>
            </form>
            <form action={declineOfferAction}>
              <input type="hidden" name="membership" value={membership.id} />
              <input type="hidden" name="offer" value={membership.offerId} />
              <button type="submit" className={button}>
                {said.offerDecline}
              </button>
            </form>
          </div>
        </section>
      )}

      {/* An offer of more time (plans/133): nothing changes unless it is accepted, and "Accept" asks once more with the amount and the day. */}
      {page.more && (
        <section className="mt-6 rounded border border-neutral-400 p-3 text-sm" data-more-time>
          <h2 className="font-semibold">{said.moreTitle(hostName)}</h2>
          <p className="mt-1">
            <Parts dateOnly parts={said.more(page.more.minutes, ownMinutes, page.more.monthlyCents, nextCents, page.more.from)} />
          </p>
          <div className="mt-3 flex flex-wrap items-start gap-2">
            <details>
              <summary className="inline-flex cursor-pointer list-none rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white [&::-webkit-details-marker]:hidden">{said.moreAccept(page.more.minutes)}</summary>
              <form action={acceptMoreAction} className="mt-3">
                <input type="hidden" name="membership" value={membership.id} />
                <input type="hidden" name="offer" value={page.more.offerId} />
                {/* The monthly amount this box shows: the server agrees to no more than that. */}
                <input type="hidden" name="amount" value={page.more.monthlyCents} />
                <p>
                  <Parts dateOnly parts={said.moreSure(hostName, page.more.minutes, page.more.monthlyCents, page.more.from)} />
                </p>
                <button type="submit" className="mt-2 rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white">
                  {said.moreYes}
                </button>
              </form>
            </details>
            <form action={declineMoreAction}>
              <input type="hidden" name="membership" value={membership.id} />
              <input type="hidden" name="offer" value={page.more.offerId} />
              <button type="submit" className={button}>
                {said.moreDecline}
              </button>
            </form>
          </div>
        </section>
      )}

      {/* Folded (the founder, 21 December 2026): the receipts repeat what the top of the page says about this month. */}
      <details className="mt-6" data-receipts-fold>
        <summary className="cursor-pointer underline underline-offset-2">{said.receiptsTitle}</summary>
        {months.length === 0 ? (
          <p className="mt-2 text-sm opacity-70">{said.noReceipts}</p>
        ) : (
          <ul className="mt-2 space-y-3 text-sm">
            {months.map((month) => (
              <Receipt key={month.id} said={said} month={month} hostName={hostName} payBacks={payBacks.filter((line) => line.monthId === month.id)} />
            ))}
          </ul>
        )}
      </details>
    </SitePage>
  );
}

/** A membership with a month that has started: the time, the hold, whether and when it renews, and the buttons. What is offered is worked out in src/lib/membership/member-page.ts (runningFacts). */
function Running(props: { /** The page's sentences, as said to the reader. */ said: MemberSaid; membershipId: string; facts: RunningFacts; memberStopped: boolean; hostStopped: boolean; offerStopped: boolean; /** An offer of less time is open. */ offerOpen: boolean; hostName: string; hostHandle: string | null; hostCanBook: boolean; /** The host is paused for missed calls (plans/99). */ hostNotTakingCalls: boolean; open: boolean; offerOn: boolean; /** What the member agreed to is in another money than her membership of today (plans/182): "Keep my membership" never opens for them. */ otherMoney: boolean; nextCents: number; /** The last day (UTC) "Cancel within 14 days" is open for this new membership, or null when it is not. */ fourteenUntil: string | null; /** A request to cancel within 14 days that is on record and not finished: the button stays, also after the last day. */ fourteenAsked: { day: string; inWriting: boolean } | null; /** A rule that stops such a request for now: said on the page, with no button. */ fourteenBlockedBy: string | null }) {
  const { said, facts, hostName, fourteenUntil, fourteenAsked, fourteenBlockedBy } = props;
  const { month, troubled, held, endsAt, cancelNowUntil, canCancelNow, saidNo, stopped, ownStop, minutes } = facts;

  return (
    <>
      {troubled ? (
        <p role="alert" className="rounded border border-red-600 p-3">
          <Parts parts={said.troubled(endsAt)} />
        </p>
      ) : (
        <p>
          <Parts parts={said.timeLeft(facts.minutesLeft, endsAt)} />
        </p>
      )}
      {facts.frozen && (
        <p role="alert" className="mt-2 rounded border border-red-600 p-3">
          {said.frozen}
        </p>
      )}
      {held && !troubled && (
        <p className="mt-2">
          <Parts parts={said.held(month.totalCents, cancelNowUntil)} />
        </p>
      )}
      {props.hostNotTakingCalls ? (
        <p className="mt-2" data-host-not-taking-calls>
          <Parts parts={said.hostNotTakingCalls(hostName, endsAt)} />
        </p>
      ) : !props.hostCanBook ? (
        <p className="mt-2">{said.cannotBook(hostName)}</p>
      ) : facts.canBook ? (
        <p className="mt-2">
          <Link href={`/@${props.hostHandle}#member`} className="inline-flex min-h-11 items-center underline underline-offset-2">
            {said.book}
          </Link>
        </p>
      ) : null}
      {month.hostCallsPausedAt && !props.hostNotTakingCalls && (
        <p className="mt-2" data-unused-goes-back>
          <Parts parts={said.unusedGoesBack(hostName, endsAt)} />
        </p>
      )}

      <h2 className="mt-6 text-lg font-semibold">{said.nextTitle(stopped)}</h2>
      {!stopped && <p className="mt-1">{props.hostNotTakingCalls ? said.noNextWhileNotTaking(hostName) : !props.open ? said.notRenewing : props.offerOpen ? said.renewsIfAccepted(hostName) : <Parts parts={said.nextPayment(props.nextCents, endsAt)} dayOnly />}</p>}
      {props.memberStopped && (
        <p className="mt-1">
          {/* "ends on" and the day are stressed together, as before. */}
          <Parts strongMoments parts={said.youCancelled(endsAt)} />
        </p>
      )}
      {/* (To a member whose price is in another money than her membership of today, without the half about "Keep my membership": plans/182, part 14.) */}
      {props.offerStopped && <p className="mt-1">{said.offerSwitchedOff(hostName, props.otherMoney)}</p>}
      {saidNo && <p className="mt-1">{said.saidNo(hostName)}</p>}
      {props.hostStopped && !saidNo && <p className="mt-1">{said.hostPaused(hostName)}</p>}

      {/* Not beside "is not taking calls": that line, above, is the reason, and the sentence here would name another. */}
      {/* Nor to a member whose price is in another money than her membership of today (plans/182, part 14): the button is never here again for them. */}
      {ownStop && !facts.keepOpen && !props.hostNotTakingCalls && !props.otherMoney && <p className="mt-3">{said.keepClosed(hostName, props.offerOn)}</p>}
      {facts.keepOpen && (
        <form action={keepAction} className="mt-3">
          <input type="hidden" name="membership" value={props.membershipId} />
          {/* The amount of the next month, as the sentence below says it: no more than that is agreed to (plans/133). */}
          <input type="hidden" name="amount" value={props.nextCents} />
          <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white">
            {said.keepButton}
          </button>
          <p className="mt-2 opacity-80">
            {said.keepNothingCharged} {props.hostStopped ? `${said.keepOwnOnly}${props.nextCents > month.totalCents ? ` ${said.keepWouldCost(props.nextCents, minutes)}` : ""}` : <Parts parts={said.keepNext(props.nextCents, minutes, endsAt, hostName)} />}
          </p>
        </form>
      )}

      {fourteenAsked && fourteenBlockedBy && (
        <p className="mt-6 rounded border border-neutral-400 p-3" data-fourteen-on-record>
          {said.fourteenBlocked(fourteenAsked, fourteenBlockedBy)}
        </p>
      )}

      {(!props.memberStopped || canCancelNow || fourteenUntil) && (
        <details className="mt-6">
          <summary className="cursor-pointer underline underline-offset-2">{said.cancelTitle}</summary>
          <p className="mt-2">{said.cancelIntro(hostName)}</p>
          <div className="mt-3 flex flex-wrap items-start gap-3">
            {!props.memberStopped && (
              <form action={cancelAction}>
                <input type="hidden" name="membership" value={props.membershipId} />
                <button type="submit" className={button}>
                  {said.cancelAtEnd}
                </button>
              </form>
            )}
            {canCancelNow && (
              <form action={cancelNowAction}>
                <input type="hidden" name="membership" value={props.membershipId} />
                {/* The month whose hold this button is about. */}
                <input type="hidden" name="month" value={month.id} />
                <button type="submit" className={button}>
                  {said.cancelNow}
                </button>
              </form>
            )}
            {fourteenUntil && (
              <form action={cancelWithin14DaysAction} data-fourteen-days>
                <input type="hidden" name="membership" value={props.membershipId} />
                {/* The month this button is about: the first month of a new membership. */}
                <input type="hidden" name="month" value={month.id} />
                <button type="submit" className={button}>
                  {said.fourteenButton}
                </button>
              </form>
            )}
          </div>
          <ul className="mt-3 list-disc space-y-1 ps-5 opacity-80">
            {fourteenUntil && (
              <li>
                {/* The words are the ones the phone app is sent. A request on record keeps its mark around how the explanation begins. */}
                {fourteenAsked ? <span data-fourteen-on-record>{said.fourteenFor(fourteenUntil, fourteenAsked)} </span> : <>{said.fourteenFor(fourteenUntil, null)} </>}
                <Parts parts={said.fourteenWhat(hostName, held)} />
              </li>
            )}
            {!props.memberStopped && (
              <li>
                <Parts parts={said.cancelAtEndWhat(endsAt, held)} />
              </li>
            )}
            {canCancelNow && cancelNowUntil && (
              <li>
                <Parts parts={said.cancelNowWhat(cancelNowUntil)} />
              </li>
            )}
          </ul>
        </details>
      )}
    </>
  );
}

/** One month's receipt: what was held or paid and when, what became of the money, and anything paid back, each line with where it stands. */
function Receipt({ said, month, hostName, payBacks }: { said: MemberSaid; month: MembershipMonth; /** The host as the reader may see her: a pay-back because she cancelled a booking names her. */ hostName: string; payBacks: MembershipRefund[] }) {
  const paid = month.takenCents ?? 0;
  return (
    <li className="rounded border border-neutral-400 p-3">
      <p className="font-medium">
        <Parts parts={said.receiptHead(month)} />
      </p>
      <p className="mt-1">
        <Parts parts={said.receipt(month)} />
      </p>
      {paid > 0 && <p className="mt-1 opacity-80">{said.receiptPlaces(month, payBacks)}</p>}
      {isFrozen(month) && <p className="mt-1">{said.receiptFrozen}</p>}
      {payBacks.length > 0 && (
        <ul className="mt-1 list-disc space-y-1 ps-5 opacity-80">
          {payBacks.map((line) => (
            <li key={line.id}>
              <Parts parts={said.payBack(line, payBackState(line, month), hostName, month.currency)} />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
