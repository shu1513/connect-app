import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import type { Interval } from "@/lib/attendance/calc";
import type { Part } from "@/lib/booking/book-words";
import { currentSplit } from "@/lib/payments/actions";
import { blockAction } from "@/app/report/actions";
import { IdChoiceBox } from "@/components/id-choice-box";
import { hostProfileSaid } from "@/lib/profiles/host-profile-said";
import { isLowRating } from "@/lib/ratings/rules";
import { idChoiceShownFor } from "@/lib/safety/id-offer";
import { BlockSure } from "@/components/block-sure";
import { CallNotes, LastingNote, NotePage } from "@/components/note-page";
import { FollowButton } from "@/components/follow-button";
import { askOnlineAction } from "@/app/following/actions";
import { readNotice } from "@/lib/notice";
import { NOTE_MAX } from "@/lib/people/contacts";
import { forFutureCallsSaid } from "@/lib/home/notes-words";
import { notesWithSaid } from "@/lib/home/person-words";
import { getSignedIn, isAdminSession } from "@/lib/session";
import { keptFor } from "@/lib/kept-for-case";
import { requireUser } from "@/lib/session";
import { owedPaymentOf } from "@/lib/payments/owing";
import { askAfterCall } from "@/lib/projects/ask";
import { tipAfterCall } from "@/lib/contributions/tips";
import { cardPaidCents } from "@/lib/contributions/tip-rules";
import { tipSaid } from "@/lib/contributions/tip-said";
import { directionOf } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";
import { firstLines } from "@/lib/projects/rules";
import { say } from "@/lib/home/say";
import { conversationsOn } from "@/lib/safety/switches";
import { WriteTo } from "@/components/write-to";
import { gatherRefund } from "@/lib/call-page/refund";
import { refundSaid } from "@/lib/call-page/refund-said";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { refundLineWords, type GiveBackWords } from "@/lib/call-page/refund-words";
import type { RefundSaid } from "@/lib/refunds/said";
import { gatherResults, type ResultsReceipt } from "@/lib/call-page/results";
import { byHandSaid, cancelledParts, emailWhenOnlineSaid, emailWhenOnlineSmallSaid, endedNowByOf, endedNowParts, endedOldParts, followingSaid, nextBookedParts, recordForTwoSaid } from "@/lib/call-page/after-call";
import { endMoneyFor, endMoneySaid } from "@/lib/call-page/end-words";
import { afterCallSaid, endSaid } from "@/lib/call-page/ended-said";
import { callSaid } from "@/lib/call-page/call-said";
import { receiptSaid } from "@/lib/call-page/receipt-said";
import { callNowRuns, moneyLine, receiptSaysTogether, receiptWords, RESULTS_WORDS, type ReceiptSaid } from "@/lib/call-page/results-words";
import { callTitle } from "@/lib/call-page/words";
import { FRAME_WORDS } from "@/lib/home/frame-words";
import { hasBlocked } from "@/lib/follows/follows";
import { blockWebFactsBetween } from "@/lib/safety/block-facts";
import { blockWhatWebSaid } from "@/lib/safety/block-web";
import { blockAgainSaid, blockAgainWhatSaid, blockLabelSaid, blockTitleSaid, byName } from "@/lib/safety/block-words";
import { reportPersonSaid } from "@/lib/safety/report-words";
import { blockSaidIn, blockWebSaidIn, reportSaidIn } from "@/lib/safety/said";
import { RateBox } from "@/components/rate-box";
import { InviteHours } from "@/components/invite-hours";
import { hostSaidIn } from "@/lib/membership/host-said";
import { createMembershipAfterCallAction, inviteAfterCallAction, openMemberHoursAfterCallAction, refundAction } from "../actions";
import { FirstMembershipBox, FirstMembershipHours, firstMembershipShown } from "@/components/first-membership-box";
import { firstMembershipForm } from "@/lib/membership/first-membership";
import { InviteAsk } from "@/components/invite-ask";
import { inviteAskFacts } from "@/lib/membership/after-call";
import { INVITE_MESSAGE_MAX } from "@/lib/membership/invite-message";
import { SitePage } from "@/components/site-page";
import { RefundRequest } from "./refund-request";
import { TipAsk, TipLine } from "./tip";

/** The name of the page on the browser's tab, in the reader's language (plans/171, piece 2n). */
export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "after-call").title };
}

const EVENT_LABEL: Record<string, string> = {
  participant_joined: "Connected",
  participant_left: "Disconnected",
  participant_connection_aborted: "Connection attempt failed",
  room_started: "Room started",
  room_finished: "Room finished",
};

/**
 * A sentence given in parts, as the browser draws it: a moment is written in the viewer's own time zone.
 * `medium`: its stressed words are drawn a little heavier, not bold (the amount still to be charged, as it always was).
 */
function Parts({ parts, seconds = false, medium = false }: { parts: Part[]; seconds?: boolean; medium?: boolean }) {
  return (
    <>
      {parts.map((part, at) =>
        typeof part === "string" ? (
          part
        ) : "time" in part ? (
          <LocalTime key={at} iso={part.time} seconds={seconds} />
        ) : medium ? (
          <span key={at} className="font-medium">
            {part.bold}
          </span>
        ) : (
          <strong key={at}>{part.bold}</strong>
        ),
      )}
    </>
  );
}

export default async function ResultsPage(props: PageProps<"/calls/[id]/results">) {
  const { id } = await props.params;
  const user = await requireUser(`/calls/${id}/results`);
  const query = await props.searchParams;
  const notice = readNotice(`/calls/${id}/results`, query);
  // The reader's language (plans/171, piece 2o): for the receipts and the line about the money, and for the three
  // things this page reads from the call's own page ("My calls", "Call with …") and the follow button.
  const language = await viewerLanguage();
  const receiptSentences = receiptSaid(language);
  const callWords = callSaid(language).call;
  // The founder's login. Kept apart from the role below: a founder who was in the call is "host" or
  // "customer" there (for the rating and the receipt), and still sees the raw record.
  const founder = await isAdminSession(await getSignedIn());
  // Everything the page shows that the phone app's screen shows too is read in one place (src/lib/call-page/results.ts).
  const now = new Date();
  const results = await gatherResults(user.id, id, now, { founder });
  if (!results) notFound();
  const { call, payment, role, receipts, attendance, addedMinutes, request, nameOf, otherName, hostProfile, openPage, follow, rating, notes, invite, oldStop, endedBy, endMoney } = results;
  // The stars, "My next call with …", the follow box and how the call ended are said in the reader's language
  // (plans/171, piece 2n). The founder's own view of someone else's call stays English, and so does what is named
  // where it stands: her invitation to her membership (part 4),
  // the thank-you box (piece 2p), and the top of the page, the money line, the receipts and the record (piece 2o).
  const said = afterCallSaid(language);
  const W = said.after;
  // A call ended with "End call now": who ended it, and the rule its charge follows, to one of its two people.
  // (Who it was is asked of the call itself: the reading's own sentence, `endedBy`, is English.)
  const endSentences = endSaid(language);
  const endedNowBy = endedNowByOf(call, user.id, nameOf);
  const endedMoney = role === "admin" || endMoney === null ? null : endMoneySaid(endSentences, role, endMoneyFor(call), { host: nameOf.get(call.hostId) ?? endSentences.names.theHost, customer: nameOf.get(call.customerId) ?? endSentences.names.theCustomer });
  const cancelled = call.cancelledAt && role !== "admin" ? cancelledParts(said, { cancelledAt: call.cancelledAt, cancelledBy: call.cancelledBy, cancelledLate: call.cancelledLate }) : null;
  // The refund box, and what the host can still give back of each payment: one reading for this page and for the
  // phone app (src/lib/call-page/refund.ts).
  // This call's own note, when it has one: she hosted it, both were in it, and it has ended (plans/164, rule 12).
  const ownNote = notes?.calls.find((one) => one.hosted && one.callId === call.id) ?? null;
  // In the reader's language (plans/171, part 4, piece 4f). The founder's view of someone else's call stays English, as her own lines in the box do.
  const refundWords = refundSaid(role === "admin" ? "en" : language);
  const refund = await gatherRefund(results, now, { founder, asking: typeof query.ask === "string" ? query.ask : null, language: refundWords.language });
  const { result, events } = attendance;
  // A call that was paid for afterwards, whose card payment did not go through: the customer pays it on the call's page (plans/85, decision 8).
  const owes = role === "customer" && call.payAfter ? (await owedPaymentOf(call.id))?.status === "awaiting_payment" : false;
  // The host's project, for a customer after a call that took place (plans/23, "After a call"). Asked of its own
  // function, which asks more than "Book another call" does. Only read: showing the box writes nothing.
  const ask = await askAfterCall({ role, call, attendance, hostPage: openPage });
  // A tip (plans/44): the box that asks the customer, when the rule says so, and the tip of this call for whoever may
  // see it. Asked of its own function, which reads everything itself. Only read: showing the box writes nothing.
  const tips = await tipAfterCall({ viewerId: user.id, role, call, now });
  // The tip's words in the reader's language (plans/171, piece 2p): an area only the website reads.
  const tipWords = tipSaid(language);
  const who = (identity: string | null) =>
    identity === call.hostId
      ? `${nameOf.get(identity) ?? "Host"} (host)`
      : identity === call.customerId
        ? `${nameOf.get(identity) ?? "Customer"} (customer)`
        : identity
          ? `Unknown (${identity})`
          : "—";

  const forTwo = recordForTwoSaid(said, result, receipts.some((receipt) => receiptSaysTogether(receipt.payment)));
  const status = { ...RESULTS_WORDS.record(result), tone: { complete: "text-green-700", in_progress: "text-amber-700", needs_review: "text-red-700" }[result.status] };

  // The one page after a call (plans/153-after-a-call-less-to-read.md; the founder, 20 December 2026: "too much
  // unnecessary text"). From the top: who the call was with and when, the stars, what there is to do, "Report" and
  // "Block" behind "More", one line about the money. Everything else is under "Details", unchanged.
  const otherId = role === "host" ? call.customerId : call.hostId;
  const back = `/calls/${call.id}/results`;
  // A booked call that one of them ended with "End call now", its safety button: "Report" and "Block" stand in
  // front, for both. After every other call they are behind "More" (a call now is ended with the red button every time).
  const inFront = role !== "admin" && call.billing === "host" && call.endedNowBy !== null;
  // After 1 or 2 stars they stand right under the stars too, for both (plans/203-after-a-bad-call.md, part A): that
  // is when a person may want them. (`LOW_STARS`; not a second time where they already stand in front.)
  const underStars = role !== "admin" && !inFront && isLowRating(rating?.mine ?? null);
  // A block that stands can be made again: that tries once more to cancel the calls still to come, and is safe.
  const blockedByMe = role !== "admin" && (await hasBlocked(user.id, otherId));
  // Her choice "Only people who have confirmed their ID.", drawn here once: for a host who has blocked or reported
  // this customer, as the second person within her last calls (plans/203, part B; `offerIdChoice` wrote it down).
  const idChoice = role === "host" && (await idChoiceShownFor(user.id, otherId)) ? await hostProfileSaid() : null;
  // "Report Sam" and "Block Sam", with the box that asks first, in the reader's language (plans/171, part 4, piece 4g:
  // the areas "report", "block" and "block-terms"; what a block ends is the website's own "block-web-terms").
  const blocking = blockSaidIn(language);
  const reportLabel = reportPersonSaid(reportSaidIn(language), otherName);
  const blocked = role === "host" ? "customer" : "host";
  const blockLabel = blockedByMe ? blockAgainSaid(blocking, otherName) : blockLabelSaid(blocking, otherName);
  const blockSure = {
    title: blockedByMe ? blockAgainSaid(blocking, otherName, true) : blockTitleSaid(blocking, otherName),
    words: blockedByMe ? blockAgainWhatSaid(blocking, byName(otherName), blocked) : blockWhatWebSaid(blockWebSaidIn(language), blocking, byName(otherName), blocked, await blockWebFactsBetween(user.id, otherId, now, blocked)),
    yes: blocking.own.yes,
    no: blocking.shared.notNow,
  };
  // Not across a block, whoever made it (a report blocks too): nobody writes across one (plans/61-walk-findings.md).
  const canWrite = role !== "admin" && !oldStop && !call.cancelledAt && (await conversationsOn()) && !(await isBlockedEitherWay(call.hostId, call.customerId));
  // (Only the call's real charges are added up: a request for more time that was not accepted is under "Details".)
  const money =
    role === "admin"
      ? null
      : moneyLine({
          role,
          payments: receipts
            .filter((receipt) => receipt.ordinary)
            .map((receipt) => ({ payment: receipt.payment, hostShareCents: role === "host" ? currentSplit(receipt.payment).hostShareCents : 0, monthFrozen: receipt.monthFrozen, toCard: receipt.toCard.length > 0 })),
        }, receiptSentences);
  // "Details" stands open where something is not as usual (a bank dispute, a review, a record that changed after the
  // charge), while a refund request stands (its words point to "the payment below"), and in the founder's own view.
  const detailsOpen = founder || role === "admin" || Boolean(money?.open) || refund.request !== null;
  // Her offer, for the question the button asks before an invitation (plans/195-invite-with-a-message.md).
  const inviteFacts = invite?.kind === "invite" ? await inviteAskFacts(user.id) : null;
  // A host who has no membership yet, after a good call: the form of her first one, opened in place by "Offer Sam a
  // membership" (plans/199-first-membership-after-a-call.md). Her Hosting row's own reading, asked again here.
  const firstMembership = invite?.kind === "create" && !user.paused ? await firstMembershipForm(user.id, now) : null;
  // What the address says of that box: open, or open with her calendar over it; and what she typed, as on her Hosting row.
  const memberShown = firstMembership ? firstMembershipShown(firstMembership, query) : null;
  const memberStep = memberShown?.step ?? null;
  // For a host who has no membership yet: one button, which opens the form of her first membership where it stands
  // (plans/199-first-membership-after-a-call.md; the founder, 31 December 2026). The fields are her Hosting row's own.
  // "Create membership" saves it, and the question before an invitation takes this box's place. Under the stars
  // after 4 or 5 of them; above the stars for a host who leaves her calls unrated.
  const firstAbove = invite?.kind === "create" && invite.above;
  const firstBox =
    firstMembership && memberShown ? (
      <section className="mt-4 rounded border border-neutral-400 p-4 text-sm" data-invite-after-call="create" data-first-above={firstAbove ? "yes" : undefined}>
        <FirstMembershipBox
          language={language}
          first={firstMembership}
          shown={memberShown}
          page={`/calls/${call.id}/results`}
          action={createMembershipAfterCallAction}
          hoursAction={openMemberHoursAfterCallAction}
          hidden={{ callId: call.id, owner: user.id }}
          button={hostSaidIn(language).offerAfterCall(() => otherName)}
          buttonClass="inline-flex min-h-11 items-center rounded bg-blue-600 px-4 py-2 font-medium text-white"
          problem={notice}
        />
      </section>
    ) : null;
  // (Not rounded: a call now ends at the second it was ended, and a rounded length can put the end a minute late.)
  const minutes = Math.max(1 / 60, (call.endsAt.getTime() - call.startsAt.getTime()) / 60_000);

  // An arrow follows the reading: "back" points to the right in a language written from the right (plans/171-the-app-in-your-language/06-arabic-from-the-right.md, rule 3).
  const backArrow = directionOf(language) === "rtl" ? "→" : "←";
  // Only for the two people of the call: the founder's look at somebody's call leads home.
  const fromList = role !== "admin" && query.from === "calls";
  // The founder's view of somebody else's call is English, so it says so and stays laid out from the left whatever language
  // his account has (plans/171-the-app-in-your-language/06-arabic-from-the-right.md, rule 2). The wrapper draws no box of its own.
  // What only the founder reads on a call of his own is marked the same way, piece by piece (their classes are not turned).
  const english = role === "admin" ? ({ dir: "ltr", lang: "en" } as const) : {};

  return (
    <SitePage className="mx-auto w-full max-w-4xl px-4 py-10">
      <div className="contents" {...english}>
      <p className="text-sm">
        {/* The way back leads to where she came from (plans/177-automatic-refund-row-and-my-calls.md, rule 11): "My calls" when the
            list's own link opened this page, the home page from everywhere else (Home, an email, a notification). */}
        <Link href={fromList ? "/calls" : "/"} className="inline-flex min-h-11 items-center underline underline-offset-2" data-way-back={fromList ? "calls" : "home"}>
          {role === "admin" ? "←" : backArrow} {role === "admin" ? FRAME_WORDS.home : fromList ? callWords.myCalls : words(language, "frame").home}
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold">{role === "admin" ? RESULTS_WORDS.title : callTitle(callWords, otherName, language)}</h1>
      {/* When the call was, and beside it the one line about the money (the founder, 30 December 2026: "You earned $47.25"
          belongs "right below" the heading "and next to the time"; it stood at the foot of the page, over "Details"). */}
      <p className="mt-1 text-sm" data-call-when>
        <span className="opacity-70">
        {role === "admin" ? (
          <>
            {who(call.hostId)} and {who(call.customerId)}. <Parts parts={RESULTS_WORDS.booked(call, addedMinutes, now)} />
          </>
        ) : (
          // A call now that is still running has no end to show yet (plans/152, part 3): its start, and that it has no length.
          callNowRuns(call, now) ? (
            <>
              <LocalTime iso={call.startsAt.toISOString()} /> · {said.small.noLength}
            </>
          ) : (
            <LocalTime iso={call.startsAt.toISOString()} minutes={minutes} />
          )
        )}
        </span>
        {money && !money.quiet && (
          <>
            {" "}
            <span aria-hidden className="opacity-70">·</span>{" "}
            <span className="font-medium" data-money-line>
              {money.words}
            </span>
          </>
        )}
      </p>

      {/* (What is said about the form of a first membership is said in its box, where she typed: plans/199.) */}
      {notice && !memberStep && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {owes && (
        <p className="mt-4 rounded border border-red-600 p-3 text-sm" data-owed="results">
          <Link href={`/calls/${call.id}`} className="underline underline-offset-2">
            {W.payOwed}
          </Link>
        </p>
      )}

      {inFront && (
        <div className="mt-4 flex flex-wrap gap-3 text-sm" data-report-block="front">
          <Link href={`/report?call=${call.id}`} className="inline-flex min-h-11 items-center rounded border border-neutral-500 px-4 py-2 font-medium">
            {reportLabel}
          </Link>
          <form action={blockAction}>
            <input type="hidden" name="userId" value={otherId} />
            <input type="hidden" name="back" value={back} />
            <BlockSure label={blockLabel} className="inline-flex min-h-11 items-center rounded border border-red-600 px-4 py-2 font-medium text-red-600" sure={blockSure} />
          </form>
        </div>
      )}

      {/* The stars, when the call can be rated: nothing is said while it cannot (the founder, 20 December 2026). */}
      {/* (The second or two in which the stars only wait for both to have left: no box and no words, they simply appear.) */}
      {/* The call he already has with her: said over the stars, in place of her calendar before them (the founder, 21 December 2026). */}
      {results.nextBooked && (
        // One sentence; the day and time stand where the reader's language puts them, as a link to that call.
        <p className="mt-4 font-medium" data-next-booked>
          {nextBookedParts(said, otherName, results.nextBooked.startsAt).map((part, at) =>
            typeof part === "string" ? (
              part
            ) : "time" in part ? (
              <Link key={at} href={`/calls/${results.nextBooked!.id}`} className="underline underline-offset-2">
                <LocalTime iso={part.time} />
              </Link>
            ) : (
              part.bold
            ),
          )}
        </p>
      )}
      {/* (Her first membership's box, for a host who leaves her calls unrated: above the stars. The founder, 31 December 2026.) */}
      {firstAbove && firstBox}
      {rating && rating.mine === null && rating.state === "not_yet" && rating.soon && <RateBox callId={call.id} otherName={otherName} said={said} soon />}
      {/* Five stars to press; a press saves (plans/157-next-call-first.md). For a few minutes another star can be
          pressed (`canChange`); after that the stars given are only drawn. */}
      {rating && (rating.mine !== null || rating.state === "open") && (
        <section className="mt-4 rounded border border-blue-600 p-4 text-sm" data-stars-box>
          <RateBox callId={call.id} otherName={otherName} said={said} given={rating.mine} canPress={rating.mine === null || rating.canChange} changeUntil={rating.canChange ? rating.changeUntil : null} />
        </section>
      )}

      {underStars && (
        <div className="mt-3 flex flex-wrap gap-3 text-sm" data-report-block="under-stars">
          <Link href={`/report?call=${call.id}`} className="inline-flex min-h-11 items-center rounded border border-neutral-500 px-4 py-2 font-medium">
            {reportLabel}
          </Link>
          {!blockedByMe && (
            <form action={blockAction}>
              <input type="hidden" name="userId" value={otherId} />
              <input type="hidden" name="back" value={back} />
              <BlockSure label={blockLabel} className="inline-flex min-h-11 items-center rounded border border-red-600 px-4 py-2 font-medium text-red-600" sure={blockSure} />
            </form>
          )}
        </div>
      )}
      {idChoice && <IdChoiceBox back={back} said={{ title: idChoice.said.verifiedTitle, label: idChoice.said.verifiedLabel, save: idChoice.smallSave }} />}
      {/* The tip, right under the stars, as after an Uber ride (the founder, 14 December 2026; plans/126-tip-at-once.md),
          once the customer has given 4 or 5 stars (the founder, 21 December 2026: "After you tap a star, the tip
          amounts appear right below if it is 4 stars or abov[e]"; the rule itself refuses a tip after 3 stars or
          fewer, `whyNoTip`). Somebody who has not rated gets a small link in its place, which opens the same box.
          Never beside the project's box (plans/44, decision 3): asked of the box this page really drew, should the
          project end between the two reads. */}
      {tips.ask && !ask && (rating?.mine != null || query.tip === "1") && <TipAsk callId={call.id} hostName={otherName} callCents={cardPaidCents(receipts)} currency={call.currency} byCard={tips.byCard} said={tipWords} />}
      {tips.ask && !ask && rating?.mine == null && query.tip !== "1" && (
        <p className="mt-2 text-sm" data-tip-link>
          <Link href={`/calls/${call.id}/results?tip=1`} scroll={false} className="inline-flex min-h-11 items-center underline underline-offset-2 opacity-70">
            {tipWords.tip.link}
          </Link>
        </p>
      )}

      {/* For the host, right after a call: inviting this customer to her membership while the call is fresh (plans/124). */}
      {/* In her language (plans/171, part 4, piece 4d: the area "host-membership"). */}
      {invite && invite.kind !== "create" && (
        <section className="mt-4 rounded border border-neutral-400 p-4 text-sm" data-invite-after-call={invite.kind}>
          {invite.kind === "invite" ? (
            invite.week === null || user.paused ? (
              // The button first asks, in place: what her members pay and get, with room for a few words (plans/195).
              inviteFacts ? (
                <InviteAsk
                  action={inviteAfterCallAction}
                  fields={{ callId: call.id }}
                  max={INVITE_MESSAGE_MAX}
                  buttonClass="inline-flex min-h-11 items-center rounded bg-blue-600 px-4 py-2 font-medium text-white"
                  // She has just made her first membership in this box, for this very person: the question is open at once (plans/199).
                  startOpen={query.invite === "1"}
                  said={{ button: hostSaidIn(language).invite(() => otherName), ...hostSaidIn(language, inviteFacts.currency).inviteAsk(() => otherName, inviteFacts.monthlyCents, inviteFacts.minutes) }}
                />
              ) : (
                <form action={inviteAfterCallAction}>
                  <input type="hidden" name="callId" value={call.id} />
                  <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
                    {hostSaidIn(language).invite(() => otherName)}
                  </button>
                </form>
              )
            ) : (
              // Her hours have no room for one more member: the same button opens the calendar of her hours first (plans/163).
              <Link href={`/calls/${call.id}/results?hours=1`} scroll={false} className="inline-flex min-h-11 items-center rounded bg-blue-600 px-4 py-2 font-medium text-white" data-invite-hours-open>
                {hostSaidIn(language).invite(() => otherName)}
              </Link>
            )
          ) : (
            <p>
              <Parts parts={hostSaidIn(language).invitedOpen(invite.expiresAt)} />
            </p>
          )}
        </section>
      )}
      {/* (Her first membership's box, for a host who gives stars: under them.) */}
      {!firstAbove && firstBox}
      {firstMembership && memberShown && <FirstMembershipHours user={user} now={now} first={firstMembership} shown={memberShown} page={`/calls/${call.id}/results`} />}
      {invite?.kind === "invite" && invite.week !== null && !user.paused && query.hours === "1" && <InviteHours user={user} name={otherName} week={invite.week} target={{ callId: call.id }} closeTo={`/calls/${call.id}/results`} />}

      {notes && (
        // Her notes about this customer, open: this call's own note first (plans/164, rule 12), under "My notes on this
        // call" and, while it is empty, saying in grey what to write there (anything that helps her future calls with them); then her lasting note about them, only where she has written one (two empty boxes, one under a date
        // and one under "Notes", were "confusing": the founder, 24 December 2026; an empty one is on the page about
        // the person); and the calls before this one folded shut. A missed or cancelled call has no note: the lasting note alone.
        <section className="mt-4" data-host-note>
          {ownNote && <NotePage key={`${user.id} ${ownNote.callId}`} hostId={user.id} customerId={call.customerId} name={otherName} text={ownNote.text} max={NOTE_MAX} call={ownNote} heading={words(language, "notes").thisCall} prompt={forFutureCallsSaid(words(language, "notes"), otherName, language)} />}
          <LastingNote key={user.id} always={!ownNote} hostId={user.id} customerId={call.customerId} name={otherName} text={notes.lasting} max={NOTE_MAX} heading={notesWithSaid(words(language, "person"), otherName, language)} />
          {ownNote && <CallNotes key={`${user.id} earlier`} hostId={user.id} customerId={call.customerId} name={otherName} max={NOTE_MAX} calls={notes.calls.filter((one) => one.startsAt < ownNote.startsAt)} open={0} />}
        </section>
      )}

      {follow && follow.box !== "to-come" && hostProfile && (
        // (Before the follow that comes by itself nothing is drawn: "Unfollow" on her page is the way out of it.
        // The founder, 21 December 2026: "Don't follow" does not make sense here.)
        <section className="mt-4 rounded border border-neutral-400 p-4 text-sm" data-follow-box={follow.box}>
          {follow.box === "following" ? (
            <>
              <p>{followingSaid(said, otherName)}</p>
              {follow.askEmail && (
                <form action={askOnlineAction} className="mt-2" data-ask-email>
                  <input type="hidden" name="hostId" value={call.hostId} />
                  <input type="hidden" name="back" value={`/calls/${call.id}/results`} />
                  <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5">
                    {emailWhenOnlineSaid(said, otherName)}
                  </button>
                  <span className="ms-2 opacity-70">{emailWhenOnlineSmallSaid(said)}</span>
                </form>
              )}
              <div className="mt-1">
                <FollowButton state="following" hostId={call.hostId} handle={hostProfile.handle} name={otherName} back={`/calls/${call.id}/results`} language={language} />
              </div>
            </>
          ) : (
            <FollowButton state={follow.state} hostId={call.hostId} handle={hostProfile.handle} name={otherName} back={`/calls/${call.id}/results`} language={language} />
          )}
        </section>
      )}

      {ask && (
        <section className="mt-4 rounded border border-neutral-400 p-4 text-sm" data-project-ask>
          <h2 className="text-base font-semibold">
            {say(words(language, "project-diary").hostWorkingOn, { host: ask.hostName, project: ask.project.name }, language)}
          </h2>
          {ask.project.description && <p dir="auto" className="mt-1 opacity-80">{firstLines(ask.project.description, 200)}</p>}
          <p className="mt-2">
            <Link href={ask.href} className="inline-flex min-h-11 items-center underline underline-offset-2">
              {words(language, "project-diary").see}
            </Link>
          </p>
        </section>
      )}

      {tips.tip && <TipLine view={tips.tip} role={role} otherName={otherName} said={tipWords} />}

      {/* (No "Book another call with …" here any more: her calendar came before this page, as "Next call with …". The founder, 21 December 2026.) */}

      {/* "Write to", and beside it the three dots: one row. */}
      <div className="mt-4 flex flex-wrap items-center gap-3">
      {/* (Only for the host: a customer has "Message" on her page. The founder, 21 December 2026.) */}
      {canWrite && role === "host" && <WriteTo callId={call.id} name={otherName} back={`/calls/${call.id}/results`} />}

      {role !== "admin" && !inFront && (
        // "Report" and "Block", behind three dots (the founder: "hidden in the '...'"). No description: the block's
        // own box says what a block ends before anything is ended, and the report form says what a report does.
        <details className="relative text-sm" data-report-block="more">
          <summary
            aria-label={W.more}
            title={W.more}
            className="inline-flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center rounded-full border border-neutral-400 text-xl leading-none [&::-webkit-details-marker]:hidden"
          >
            <span aria-hidden>⋯</span>
          </summary>
          <div className="absolute start-0 z-10 mt-1 flex w-max max-w-[calc(100vw-2rem)] flex-col rounded border border-neutral-400 bg-white p-2 text-stone-900 shadow-lg">
            {/* "Ask for a refund" is here too (the founder, 21 December 2026: "should be tucked away somewhere"): it opens the box under the page. */}
            {refund.ask && (
              // (A plain link, so the page is read afresh and this menu is closed again over the box it opens: Astra's read.)
              <a href={`/calls/${call.id}/results?refund=1#refund`} className="inline-flex min-h-11 items-center px-3" data-refund-link>
                {refund.ask.words.title}
              </a>
            )}
            <Link href={`/report?call=${call.id}`} className="inline-flex min-h-11 items-center px-3">
              {reportLabel}
            </Link>
            <form action={blockAction}>
              <input type="hidden" name="userId" value={otherId} />
              <input type="hidden" name="back" value={back} />
              <BlockSure label={blockLabel} className="inline-flex min-h-11 items-center px-3 text-red-600" sure={blockSure} />
            </form>
          </div>
        </details>
      )}
      </div>

      {call.cancelledAt && (
        <p className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          <Parts parts={cancelled ?? RESULTS_WORDS.cancelled({ cancelledAt: call.cancelledAt, cancelledBy: call.cancelledBy, cancelledLate: call.cancelledLate })} />
        </p>
      )}

      {/* Asking for a refund, or the request and its answer. The way to ask is behind the three dots, and the box is
          drawn once it was pressed there (`?refund=1`); where the dots are not drawn, it is one closed line here. */}
      <RefundRequest call={call} role={role} founder={founder} refund={refund} view={request} asking={typeof query.ask === "string" ? query.ask : null} tucked={role !== "admin" && !inFront} opened={query.refund === "1"} kept={founder && request ? await keptFor("request", request.request.id) : null} said={{ back: words(refundWords.language, "app").back, close: words(refundWords.language, "home-calendar").close }} />
      {/* (The one line about the money stands beside the call's time, at the top of the page.) */}
      {/* Everything that line is worked out from, closed until it is asked for (`detailsOpen`). */}
      <details className="mt-6" open={detailsOpen} data-call-details>
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm underline underline-offset-2">{role === "admin" ? RESULTS_WORDS.details : said.call.rowDetails}</summary>
        {call.safetyEndedAt && endedBy && (
          <p className="mt-4 rounded border border-red-600 p-3 text-sm" data-ended-now={call.endedNowBy === "host" ? "host" : "customer"}>
            <Parts parts={role === "admin" ? RESULTS_WORDS.endedNow(endedBy, call.safetyEndedAt, endMoney) : endedNowParts(said, endedNowBy, call.safetyEndedAt, endedMoney)} />
          </p>
        )}
        {oldStop && call.safetyEndedAt && (
          <p className="mt-4 rounded border border-red-600 p-3 text-sm">
            <Parts parts={role === "admin" ? RESULTS_WORDS.endedOld(call.safetyEndedAt) : endedOldParts(said, call.safetyEndedAt)} />
          </p>
        )}

        {receipts.map((receipt) => (
          <Receipt key={receipt.payment.id} {...receipt} role={role} said={receiptSentences} refundSaid={refundWords} callId={call.id} billing={call.billing} memberCall={payment?.kind === "member_call"} giveBack={refund.request?.words.after?.charges.some((charge) => charge.paymentId === receipt.payment.id) ? null : (refund.giveBack.get(receipt.payment.id)?.form ?? null)} />
        ))}

      {/* For the two people, only what they need (the founder, 21 December 2026): a record that is not final or needs
          review says so, and the time together stands here where no receipt says it. Mostly that is nothing. */}
      {!founder && (forTwo.label || forTwo.together || result.reasons.length > 0) && (
        <section className="mt-6 rounded border border-neutral-400 p-4" data-record-for-two>
          {forTwo.label && <p className={`text-lg font-semibold ${status.tone}`}>{forTwo.label}</p>}
          {forTwo.note && <p className="text-sm opacity-80">{forTwo.note}</p>}
          {result.reasons.length > 0 && <p className="mt-2 text-sm">{byHandSaid(said)}</p>}
          {forTwo.together && (
            <p className="text-sm">
              <span className="opacity-70">{receiptSentences.receipt.timeTogether}</span> <span className="font-medium">{forTwo.together}</span>
            </p>
          )}
        </section>
      )}

      {/* The whole record, for the founder: each one's time, and when each was connected. */}
      {founder && (
      <>
      <section dir="ltr" lang="en" className="mt-6 rounded border border-neutral-400 p-4">
        <p className={`text-lg font-semibold ${status.tone}`}>{status.label}</p>
        <p className="text-sm opacity-80">{status.note}</p>
        {result.reasons.length > 0 && founder && (
          <ul className="mt-2 list-disc pl-5 text-sm">
            {result.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        )}
        <dl className="mt-4 grid grid-cols-3 gap-4 text-center">
          <Total label={RESULTS_WORDS.hostTime} seconds={result.totals?.hostSeconds} />
          <Total label={RESULTS_WORDS.customerTime} seconds={result.totals?.customerSeconds} />
          <Total label={RESULTS_WORDS.timeTogether} seconds={result.totals?.togetherSeconds} />
        </dl>
        <p className="mt-3 text-xs opacity-70">
          {RESULTS_WORDS.counted(call.billing)}
          {founder ? (call.closedAt ? " Room confirmed closed." : " Room not confirmed closed yet.") : ""}
        </p>
      </section>

      <h2 dir="ltr" lang="en" className="mt-8 text-lg font-semibold">{RESULTS_WORDS.periodsTitle}</h2>
      <div dir="ltr" lang="en" className="mt-2 grid gap-4 sm:grid-cols-3">
        <Periods title={RESULTS_WORDS.periodsHost} intervals={result.hostIntervals} />
        <Periods title={RESULTS_WORDS.periodsCustomer} intervals={result.customerIntervals} />
        <Periods title={RESULTS_WORDS.periodsTogether} intervals={result.togetherIntervals} />
      </div>
      </>
      )}
      </details>

      {/* The raw record, with connection codes: for the founder only. The two people see the totals and the periods above. */}
      {founder && <h2 dir="ltr" lang="en" className="mt-8 text-lg font-semibold">Messages received from the video service</h2>}
      {!founder ? null : events.length === 0 ? (
        <p dir="ltr" lang="en" className="mt-2 text-sm opacity-70">None yet.</p>
      ) : (
        <div dir="ltr" lang="en" className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-400">
              <tr>
                <th className="py-2 pr-4 font-medium">Time</th>
                <th className="py-2 pr-4 font-medium">What</th>
                <th className="py-2 pr-4 font-medium">Who</th>
                <th className="py-2 font-medium">Connection</th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id} className="border-b border-neutral-300/40">
                  <td className="py-1.5 pr-4 whitespace-nowrap">
                    <LocalTime iso={e.providerTime.toISOString()} seconds />
                  </td>
                  <td className="py-1.5 pr-4">{EVENT_LABEL[e.type] ?? e.type}</td>
                  <td className="py-1.5 pr-4">{who(e.participantIdentity)}</td>
                  <td className="py-1.5 font-mono text-xs">{e.participantSessionId ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      </div>
    </SitePage>
  );
}

/**
 * What was paid and why, for one payment: the call's own, or the one for more time added during
 * the call. The customer sees the charge; the host also sees the split and their payout. Its
 * sentences and figures are the ones the phone app is sent (src/lib/call-page/results-words.ts),
 * and so are the words of the form that gives money back (`giveBack`, src/lib/call-page/refund-words.ts).
 */
function Receipt(
  props: ResultsReceipt & { role: "host" | "customer" | "admin"; /** The receipt's sentences in the reader's language. */ said: ReceiptSaid; /** A refund's words in it: for the message beside a refund's line. */ refundSaid: RefundSaid; callId: string; /** The call was booked with a membership. */ memberCall: boolean; billing: string; /** For the call's host, while she can still give back of this payment. */ giveBack: GiveBackWords["form"] },
) {
  const { payment, giveBack } = props;
  const words = receiptWords({ ...props, split: currentSplit(payment) }, props.said);

  return (
    <section className="mt-6 rounded border border-neutral-400 p-4">
      <h2 className="text-lg font-semibold">{words.title}</h2>
      <p className="mt-1">{words.headline}</p>
      {words.toBe && (
        <p className="mt-1" data-to-be-charged>
          <Parts parts={words.toBe} medium />
        </p>
      )}
      {words.amountLater && <p className="mt-1 text-sm opacity-70">{words.amountLater}</p>}
      {words.closedNote && <p className="mt-1 text-sm opacity-70">{words.closedNote}</p>}

      {payment.status === "charged" && (
        // One column, read from the top down (the founder, 24 December 2026: two columns side by side read zig-zag).
        <dl className="mt-3 max-w-md text-sm">
          {words.rows.map((row) => (
            <Row key={row.label} label={row.label} value={<Parts parts={row.value} />} />
          ))}
        </dl>
      )}

      {words.warnings.map((warning) => (
        <p key={warning} className="mt-3 text-sm text-amber-700">
          {warning}
        </p>
      ))}

      {words.refunds.length > 0 && (
        <ul className="mt-3 text-sm">
          {words.refunds.map((line) => {
            // With the message that went with it (the host's, or Connect's).
            const refund = props.refunds.find((one) => one.id === line.id);
            return <li key={line.id}>{refund ? refundLineWords(line.words, refund, false, props.refundSaid) : line.words}</li>;
          })}
        </ul>
      )}

      {giveBack && (
        <details className="mt-4 border-t border-neutral-400/40 pt-2 text-sm" data-give-back>
          <summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-2">{giveBack.open}</summary>
        <form action={refundAction} className="mt-1 flex flex-wrap items-end gap-3">
          <input type="hidden" name="callId" value={props.callId} />
          <input type="hidden" name="paymentId" value={payment.id} />
          <input type="hidden" name="requestId" value={randomUUID()} />
          <label>
            {giveBack.label}
            <input
              dir="ltr"
              name="amount"
              type="number"
              min={0.01}
              max={giveBack.maxCents / 100}
              step="0.01"
              required
              className="mt-1 block w-40 rounded border border-neutral-400 bg-transparent px-3 py-1.5"
            />
          </label>
          <label>
            {giveBack.messageLabel}
            <input dir="auto" name="reason" type="text" maxLength={300} className="mt-1 block w-64 rounded border border-neutral-400 bg-transparent px-3 py-1.5" />
          </label>
          <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5">
            {giveBack.button}
          </button>
          <p className="basis-full opacity-70">{giveBack.hint}</p>
        </form>
        </details>
      )}
    </section>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-neutral-300/30 py-1">
      <dt className="min-w-24 opacity-70">{label}</dt>
      <dd className="text-end tabular-nums">{value}</dd>
    </div>
  );
}

function Total({ label, seconds }: { label: string; seconds: number | undefined }) {
  return (
    <div>
      <dt className="text-sm opacity-70">{label}</dt>
      <dd className="text-2xl font-semibold tabular-nums">{RESULTS_WORDS.total(seconds)}</dd>
    </div>
  );
}

function Periods({ title, intervals }: { title: string; intervals: Interval[] }) {
  return (
    <div>
      <h3 className="text-sm font-medium">{title}</h3>
      {intervals.length === 0 ? (
        <p className="text-sm opacity-70">{RESULTS_WORDS.noPeriods}</p>
      ) : (
        <ul className="text-sm tabular-nums">
          {intervals.map((i) => (
            <li key={i.start}>
              <Parts parts={RESULTS_WORDS.period(i)} seconds />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
