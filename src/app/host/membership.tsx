import Link from "next/link";
import { FoldPart } from "@/components/fold-part";
import { HostIdNeeded } from "@/components/host-id-needed";
import { MonthTotal } from "@/components/month-total";
import { LocalTime } from "@/components/local-time";
import type { Part } from "@/lib/booking/book-words";
import { gatherHostMembership, MEMBERSHIP_TIMES, type HostMember } from "@/lib/membership/host-page";
import { viewerLanguage } from "@/lib/language";
import { hostSaidIn } from "@/lib/membership/host-said";
import type { HostSaid } from "@/lib/membership/host-words";
import { MEMBERSHIP } from "@/lib/membership/rules";
import { words } from "@/words/areas";
import { EndMemberButton } from "./end-member-button";
import { endMemberAction, pauseMemberAction, takeBackOfferAction, undoPauseAction, offerLessAction, offerMoreAction, takeBackMoreAction } from "./membership-actions";
import { worthIn } from "@/lib/payments/pricing";

const field = "mt-1 rounded border border-neutral-400 bg-transparent px-3 py-2";
const smallButton = "rounded border border-neutral-500 px-3 py-1.5 text-sm";

/** A sentence given in parts, as the browser draws it: a moment is written in the viewer's own time zone. (The words are the ones the phone app is sent: src/lib/membership/host-words.ts.) */
/** `dateOnly`: a moment is written as its day alone ("Dec 16, 2026"), where the hour would only be in the way ("Member since"; the founder, 16 December 2026). */
function Parts({ parts, dateOnly = false }: { parts: Part[]; dateOnly?: boolean }) {
  return <>{parts.map((part, at) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={at} iso={part.time} dateOnly={dateOnly} /> : <strong key={at}>{part.bold}</strong>))}</>;
}

/**
 * The "Membership" part of Hosting (the rulebook's "How it works for a host"): the host's one
 * membership, the room her weekly hours have for members, and her member list. It reads only;
 * every button posts to an action that asks the library, which decides again. What it shows is
 * worked out by the one reading the phone app is to use too (src/lib/membership/host-page.ts).
 *
 * Two different states are kept apart when the founder's switch does not cover this host:
 * memberships have never been opened for her (nothing is offered), or selling was stopped while
 * she has members (she still sees and looks after them; only what starts something new is gone).
 *
 * Every sentence is said in the reader's language (plans/171, part 4, piece 4d): `hostSaidIn`.
 */
export async function MembershipPart(props: { hostId: string; regularPricePer15Cents: number | null; payoutsReady: boolean; now: Date; /** Drawn open: a step was just done in it (plans/183). */ open?: boolean; /** What that step has to say, at the top of the open part. */ notice?: string | null }) {
  const page = await gatherHostMembership(props);
  const language = await viewerLanguage();
  // (Each amount below is handed its own money, the money of her price or of one member's price: plans/182, part 7.)
  const said = hostSaidIn(language);
  // A row of the Hosting page that opens in place, like its other parts (plans/183-hosting-rows-open-in-place.md).
  if (page.closed) {
    return (
      <FoldPart id="membership" title={said.title} open={props.open} said={props.notice}>
        <p className="text-sm opacity-70">{said.notOpenYet}</p>
      </FoldPart>
    );
  }

  const { open, offer, room, form, members } = page;
  const regular = props.regularPricePer15Cents;
  // On the closed row, how her membership stands: nothing on the page looks offered that is not (the founder, 30 December 2026).
  const stands = offer?.on ? said.rowOn : offer ? said.rowOff : said.rowNotOffered;

  return (
    <FoldPart id="membership" title={said.title} value={stands} open={props.open} said={props.notice}>
      {!open && <p className="mt-3 rounded border border-neutral-400 p-3 text-sm">{said.notOpenNow}</p>}

      {offer?.on ? (
        <p className="mt-3 text-sm">
          <Parts parts={said.offerOn(page.monthlyCents ?? 0, offer.includedMinutes, offer.pricePer15Cents, page.regularMonthCents, offer.currency)} />{" "}
          {/* Switching off is a step of its own, not a tick in the form: the page it leads to says what it does, and saves nothing before "Save this change". It keeps her price and her time. */}
          <Link href={`/host/membership?price=${form?.price ?? (offer.pricePer15Cents / 100).toFixed(2)}&minutes=${offer.includedMinutes}`} className="text-xs underline underline-offset-2 opacity-70" data-membership-switch-off>
            {said.switchOff}
          </Link>
        </p>
      ) : offer ? (
        <p className="mt-3 text-sm">{said.offerOff}</p>
      ) : null}

      {room && <p className="mt-2 text-sm">{said.room(room.hoursMinutes, room.promisedMinutes, room.placesLeft)}</p>}

      {page.cannotOffer ? (
        <p className="mt-3 text-sm opacity-70">{said.cannotOffer[page.cannotOffer]}</p>
      ) : (
        form && (
          <>
          {page.idNeeded && (
            <div className="mt-3">
              <HostIdNeeded stand={page.idNeeded} line="toUse" next="/host#membership" />
            </div>
          )}
          <form method="get" action="/host/membership" className={`mt-4 flex flex-wrap items-end gap-3 text-sm${page.idNeeded ? " opacity-40" : ""}`} data-membership-locked={page.idNeeded ?? undefined}>
            <fieldset disabled={Boolean(page.idNeeded)} className="contents">
            {/* No tick "Offer a membership" (the founder, 30 December 2026: a ticked box reads as "already offered"): this form always asks for a membership that is on. */}
            <input type="hidden" name="on" value="1" />
            <label>
              {said.formPrice(regular, page.currency)}
              <input dir="ltr" name="price" type="number" min={worthIn(MEMBERSHIP.minPricePer15Cents, page.currency) / 100} max={regular ? regular / 100 : undefined} step="0.01" required defaultValue={form.price} className={`${field} block w-32`} />
            </label>
            <label>
              {said.formTime}
              <select name="minutes" defaultValue={form.minutes} className={`${field} block`}>
                {MEMBERSHIP_TIMES.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {said.formTimeChoice(minutes)}
                  </option>
                ))}
              </select>
            </label>
            {/* What a month costs a member, as she types (plans/123). */}
            <MonthTotal price={form.price} minutes={form.minutes} times={MEMBERSHIP_TIMES.map((minutes) => ({ minutes, words: said.formTimeChoice(minutes) }))} regularPricePer15Cents={regular} said={{ words: words(language, "membership-total"), language }} currency={page.currency} />
            {/* The way to hours for members only: her calendar, with the box for new hours open and "Members only" chosen. */}
            {page.memberHours && !page.idNeeded && (
              <p className="flex basis-full flex-wrap items-center gap-x-3 gap-y-1" data-membership-hours>
                <Link href="/host/calendar?members=1" className={`${smallButton} inline-flex min-h-11 items-center`}>
                  {said.memberHoursAdd}
                </Link>
                {page.memberHours.weeklyMinutes > 0 && <span>{said.memberHoursNow(page.memberHours.weeklyMinutes)}</span>}
              </p>
            )}
            <button type="submit" className={smallButton}>
              {said.formButton}
            </button>
            </fieldset>
          </form>
          </>
        )
      )}

      {page.invitations > 0 && (
        <p className="mt-4 text-sm">
          {said.invitations(page.invitations)}{" "}
          <Link href="/contacts" className="underline underline-offset-2">
            {said.seeInvitations}
          </Link>
        </p>
      )}
      {offer?.on && open && (
        <p className="mt-2 text-sm">
          <Link href="/contacts" className="inline-flex min-h-11 items-center underline underline-offset-2">
            {words(language, "host-membership-web").inviteSomeone}
          </Link>
        </p>
      )}

      {/* The member list is for a host who has, or has had, a membership: with memberships on for every host, someone who has not set one up yet is not shown an empty list. */}
      {members && (
        <>
          <h3 className="mt-6 font-semibold">{said.membersTitle}</h3>
          {members.length === 0 ? (
            <p className="mt-2 text-sm opacity-70">{said.noMembers}</p>
          ) : (
            <ul className="mt-2 space-y-3">
              {members.map((member) => (
                <Member key={member.membership.id} member={member} said={said} />
              ))}
            </ul>
          )}
        </>
      )}
    </FoldPart>
  );
}

/** One member in the list: their name, and the row itself. */
function Member({ member, said }: { member: HostMember; said: HostSaid }) {
  return (
    <li className="rounded border border-neutral-400 p-3 text-sm">
      <p className="font-medium">
        {member.name ?? said.aMember}
        {member.paused && <span className="ms-2 rounded border border-neutral-400 px-1.5 py-0.5 text-xs font-normal">{said.pausedMark}</span>}
      </p>
      <MemberDetails member={member} said={said} />
    </li>
  );
}

/**
 * One member's row without the name: where they stand, and the buttons the rulebook gives the host for them. It is
 * drawn in "My members" here, and on the page about one person (src/app/contacts/[id]/page.tsx)
 * (plans/138-manage-membership-on-the-people-list.md): the same piece, so the two can never show different buttons.
 * `person`: on that page, whom the row stands beside. Every form then carries their id, and its action sends
 * the browser back to that person's page (membership-actions.ts, `backTo`) and not to Hosting. The question before
 * "End membership" names them as the box does: someone who was her host too is listed there by their host name.
 * `said`: a host's membership sentences in the reader's language (`hostSaidIn`), from the page that draws this.
 */
export function MemberDetails({ member, person = null, said }: { member: HostMember; person?: { id: string; name: string } | null; said: HostSaid }) {
  const { membership, paused, started } = member;
  const from = person === null ? null : <input type="hidden" name="person" value={person.id} />;

  return (
    <>
      <p className="mt-1 opacity-80">
        {membership.since ? (
          <>
            <Parts dateOnly parts={said.memberSince(membership.since)} />{" "}
          </>
        ) : null}
        {membership.ownMinutes && membership.ownPricePer15Cents ? said.ownTerms(membership.ownMinutes, membership.ownPricePer15Cents, member.currency) : ""}
      </p>

      {paused && <p className="mt-1">{said.memberPaused(member.pausedWithAccount)}</p>}
      {membership.status === "joining" && <p className="mt-1">{said.atCardStep}</p>}
      {membership.status === "unpaid" && <p className="mt-1">{said.unpaid}</p>}
      {membership.status === "active" && member.openPayment && <p className="mt-1">{said.beingTaken}</p>}
      {started && (
        <p className="mt-1">
          <Parts parts={said.timeLeft(member.minutesLeft, started.endsAt!, member.renewal)} />
        </p>
      )}
      {started && membership.memberStoppedAt && <p className="mt-1">{said.theyCancelled}</p>}
      {started && membership.offerStoppedAt && <p className="mt-1">{said.offerSwitchedOff}</p>}
      {started && member.saidNo && <p className="mt-1">{said.saidNo}</p>}
      {member.undo && (
        <form action={undoPauseAction} className="mt-2 flex flex-wrap items-center gap-2">
          <input type="hidden" name="membershipId" value={membership.id} />
          {from}
          <span>{said.youPaused}</span>
          <button type="submit" className={smallButton}>
            {said.undo}
          </button>
          {member.undo.otherStop ? <span className="opacity-70">{said.undoOtherStop}</span> : null}
        </form>
      )}
      {member.offer && (
        <div className="mt-2">
          <p>{said.offered(member.offer.minutes)}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <form action={takeBackOfferAction}>
              <input type="hidden" name="membershipId" value={membership.id} />
              {from}
              <input type="hidden" name="offerId" value={member.offer.id} />
              <input type="hidden" name="keep" value="1" />
              <button type="submit" className={smallButton}>
                {said.takeBackKeep}
              </button>
            </form>
            <form action={takeBackOfferAction}>
              <input type="hidden" name="membershipId" value={membership.id} />
              {from}
              <input type="hidden" name="offerId" value={member.offer.id} />
              <button type="submit" className={smallButton}>
                {said.takeBackPause}
              </button>
            </form>
          </div>
        </div>
      )}

      {member.moreOffer && (
        <form action={takeBackMoreAction} className="mt-2" data-more-offered>
          <input type="hidden" name="membershipId" value={membership.id} />
          {from}
          <input type="hidden" name="offerId" value={member.moreOffer.id} />
          <p>{said.moreOffered(member.moreOffer.minutes, member.moreOffer.minutesNow)}</p>
          <button type="submit" className={`mt-2 ${smallButton}`}>
            {said.moreTakeBack}
          </button>
        </form>
      )}
      {member.lessTimes && (
        <details className="mt-2" data-offer-less>
          <summary className="cursor-pointer underline underline-offset-2">{said.lessButton}</summary>
          <form action={offerLessAction} className="mt-2 flex flex-wrap items-center gap-2">
            <input type="hidden" name="membershipId" value={membership.id} />
            {from}
            <select name="minutes" aria-label={said.lessButton} defaultValue={member.lessTimes[0].minutes} className="min-h-11 rounded border border-neutral-500 bg-transparent px-2 py-1.5">
              {member.lessTimes.map((choice) => (
                <option key={choice.minutes} value={choice.minutes}>
                  {said.moreChoice(choice.minutes, choice.monthlyCents, member.currency)}
                </option>
              ))}
            </select>
            <button type="submit" className={smallButton}>
              {said.lessSend}
            </button>
            <span className="opacity-70">{said.lessWhat}</span>
          </form>
        </details>
      )}
      {member.moreTimes && (
        <details className="mt-2" data-offer-more>
          <summary className="cursor-pointer underline underline-offset-2">{said.moreButton}</summary>
          {member.moreTimes.length === 0 ? (
            <p className="mt-2">{said.moreNoRoom}</p>
          ) : (
            <form action={offerMoreAction} className="mt-2 flex flex-wrap items-center gap-2">
              <input type="hidden" name="membershipId" value={membership.id} />
              {from}
              <select name="minutes" aria-label={said.moreLabel} defaultValue={member.moreTimes[0].minutes} className="min-h-11 rounded border border-neutral-500 bg-transparent px-2 py-1.5">
                {member.moreTimes.map((choice) => (
                  <option key={choice.minutes} value={choice.minutes}>
                    {said.moreChoice(choice.minutes, choice.monthlyCents, member.currency)}
                  </option>
                ))}
              </select>
              <button type="submit" className={smallButton}>
                {said.moreSend}
              </button>
              <span className="opacity-70">{said.moreWhat}</span>
            </form>
          )}
        </details>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-neutral-400/40 pt-3">
        {member.pause && (
          <form action={pauseMemberAction}>
            <input type="hidden" name="membershipId" value={membership.id} />
            {from}
            <button type="submit" className={smallButton}>
              {member.pause === "now" ? said.pauseNow : said.pauseAfterMonth}
            </button>
          </form>
        )}
        <form action={endMemberAction} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="membershipId" value={membership.id} />
          {from}
          <EndMemberButton label={said.end} sure={{ title: said.endAskTitle(person?.name ?? member.name), words: said.endAsk, yes: said.end, no: said.endAskNo }} />
        </form>
      </div>
    </>
  );
}
