import { hourOf } from "@/lib/home/hourly-price";
import { and, eq, gt, isNull, lt, or } from "drizzle-orm";
import { cache, Fragment, type ReactNode } from "react";
import { AboutCustomer } from "@/components/about-customer";
import { AcceptSetup } from "@/components/accept-setup";
import { HostIdNeeded } from "@/components/host-id-needed";
import { CustomerAccounts } from "@/components/customer-accounts";
import { DeclineSure } from "@/components/decline-sure";
import { HostPhoto } from "@/components/host-photo";
import { LocalTime } from "@/components/local-time";
import { ProposeBox } from "@/components/propose-box";
import { ProposeTimes } from "@/components/propose-times";
import { Rating } from "@/components/rating";
import { Sentence } from "@/components/sentence";
import { SlotStrip } from "@/components/slot-strip";
import { TimedSentence } from "@/components/timed-sentence";
import { db, schema } from "@/db";
import { openKeptTimesOf, requestsWithTimeTaken } from "@/lib/booking/bookings";
import { hostRequestsSaid } from "@/lib/booking/host-requests-said";
import { keepWeekFor } from "@/lib/booking/kept-times";
import { LIMITS } from "@/lib/booking/rules";
import { partPriceInside, partsOfBooking } from "@/lib/membership/part-words";
import { memberTimeSaid } from "@/lib/membership/time-said";
import { openHoursAhead } from "@/lib/booking/proposals";
import { proposalSaid } from "@/lib/booking/proposal-said";
import { SLOT_STRIP } from "@/lib/booking/slot-strip";
import { aboutWaiting, byTime, regularsFirst, type Waiting } from "@/lib/booking/waiting-list";
import { slotStripSaid } from "@/lib/home/home-calendar-words";
import { requestAmount } from "@/lib/app-door/requests";
import { amountCut, HOST_REQUESTS_WORDS, requestLineSaid, requestNoLengthSaid } from "@/lib/home/host-requests-words";
import { dayOf } from "@/lib/home/rules";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { viewerLanguage } from "@/lib/language";
import { formatMoney } from "@/lib/payments/access";
import { acceptNeedsOf } from "@/lib/profiles/accept-needs";
import { HOST_ID_WORDS } from "@/lib/safety/identity-words";
import { words } from "@/words/areas";
import { acceptAction, declineAction } from "../../bookings/[id]/actions";
import { CallsBefore, proposeFormWords } from "./said";

/** "Propose another time" drawn as Decline is: the outlined pill the site's style gives a plain button (`warm-secondary`). */
const answerButton = "warm-secondary inline-flex items-center";

/**
 * The numbers of the calendar of "Propose another time" (plans/102), asked for once while one page is drawn: the home
 * page draws the requests twice, in its list and in the boxes of its calendar.
 */
const pickWeekOf = cache((hostId: string) => keepWeekFor(hostId, new Date()));
/** Her open hours for the days ahead, which every proposal holds by itself (plans/131): green on that calendar. Asked for once, like the numbers above. */
const openAheadOf = cache((hostId: string) => openHoursAhead(hostId, new Date()));

/** How many different times a list of requests asks for: what `times` below counts. */
export { timesAskedFor } from "@/lib/booking/waiting-list";

/**
 * The requests a host has to answer, with Accept and Decline: on the requests page, and on the
 * home page (plans/38), drawn by this one piece so the two can never differ. Requests for the same
 * time sit together, so the host can compare the people who asked for it: the person she has had the
 * most calls with first, and each such person with a line that says so, "3 calls before, the last on
 * Nov 16, 2026" (plans/100-regulars-first-on-requests.md). Someone she has never talked with has no such line.
 *
 * `waiting` is this host's own list (`waitingForHost`), asked for by the page with the logged-in
 * person's id. What is shown about each customer is asked for here, and only for the requests that
 * are drawn, from the one place that decides it for this list and for the phone app
 * (src/lib/booking/waiting-list.ts). The host's own note is folded: a list is on show longer than
 * the page of one request.
 *
 * Nothing about a customer whose account is closed, or while either has blocked the other
 * (plans/38, decision 7): closing an account or blocking ends the waiting requests, but that step
 * can fail, and a request that is still here is then shown with the name, its time, length and
 * price, and nothing else about the customer. The name stays, as it does for a call across a
 * block: the host has to know whose request she is declining.
 *
 * "Propose another time" (plans/69-home-page-in-order.md, decision 4) is on every waiting request but one for a call
 * right now: a third button beside Accept and Decline (the founder, 7 December 2026; a link under them before), which
 * unfolds a form under the three: a week of her calendar on which she presses the new time, and a typed day and time,
 * read in her calendar's time zone (plans/102-propose-on-a-calendar.md). Since plans/131-propose-all-free-times.md the form
 * offers every time that works, not one: her open hours by themselves, and the extra times she marks (`ProposeTimes`). The call stays as long as the
 * person asked for. The calendar shows what she is taken for, and as outlines the times of every request that still
 * waits for her: `everyone`, when `waiting` is only a part of them (the home page's first few, one time's people).
 *
 * Each request is one short row (the founder, 7 December 2026: the boxes were big): the person, their words and the
 * time to answer by on the left, the three answers on the right. Where the two do not fit side by side (a phone, the
 * narrower requests page) the answers stand under the person.
 *
 * On a wide screen each time asked for has a small picture of its week at its right (`SlotStrip`; the founder,
 * 7 December 2026): where the time falls, and the calls and kept times she already has that week. People who asked
 * for one time share one picture. Proposing ends that
 * person's request and keeps the new time for them. Where several people asked for one time, a line says to propose
 * first and accept last, because Accept ends the other requests at once.
 *
 * `from` names the page the buttons are on, so the answer comes back to it. `times` shows only the
 * first few times asked for; a time several people asked for counts as one.
 *
 * Every sentence is said in the language of the host who looks (plans/171, part 3, piece 3o). What stays English
 * says why at its place: a price with member time in it (part 4).
 */
export async function RequestList(props: { hostId: string; waiting: Waiting; everyone?: Waiting; from: "requests" | "home"; times?: number }) {
  const boxes = await requestBoxes(props);
  if (boxes.length === 0) return null;
  return (
    <ul className="space-y-3" data-request-list={props.from}>
      {boxes.map((one) => one.box)}
    </ul>
  );
}

/**
 * The same requests as one box for each time asked for, with the time each box is for. The list above is these boxes
 * one under the other; the calendar on the home page shows the box of one time when its block is pressed
 * (plans/93-calendar-pop-up.md), naming itself `calendar:<the day in view>` so the answer comes back to those days.
 */
export async function requestBoxes({ hostId, waiting, from, times }: { hostId: string; waiting: Waiting; everyone?: Waiting; from: "requests" | "home" | `calendar:${string}`; times?: number }): Promise<Array<{ start: string; box: ReactNode }>> {
  const newest = byTime(waiting).slice(0, times);
  const drawn = newest.flatMap(([, rows]) => rows);
  if (drawn.length === 0) return [];
  // What may be shown about each customer: nothing but the name for a closed account or across a block.
  const now = new Date();
  const known = await aboutWaiting(hostId, drawn, now);
  // Inside a time: whoever has had the most calls with her first (plans/100).
  const groups = regularsFirst(newest, known);
  // What she already has in the weeks of the times asked for, for the small week beside each: her calls (as host
  // or as customer) and the times she keeps for one person. One look for the whole list.
  const starts = groups.map(([start]) => Date.parse(start));
  const around = SLOT_STRIP.daysAround * 24 * 60 * 60_000;
  // (Not asked for the calendar's box, which draws no small week: her week is right behind it.)
  const withWeek = !from.startsWith("calendar:");
  const [callsNear, keptNear] = !withWeek
    ? [[], []]
    : await Promise.all([
        db
          .select({ startsAt: schema.calls.startsAt, endsAt: schema.calls.endsAt })
          .from(schema.calls)
          .where(
            and(
              or(eq(schema.calls.hostId, hostId), eq(schema.calls.customerId, hostId)),
              isNull(schema.calls.cancelledAt),
              // A call that was ended before it began takes none of her time.
              or(isNull(schema.calls.safetyEndedAt), gt(schema.calls.safetyEndedAt, schema.calls.startsAt)),
              // Only around the times asked for, not everything between the first and the last of them.
              or(...starts.map((at) => and(lt(schema.calls.startsAt, new Date(at + around)), gt(schema.calls.endsAt, new Date(at - around))))),
            ),
          )
          // One more than is used, to know whether some are left out.
          .limit(SLOT_STRIP.most + 1),
        openKeptTimesOf(db, hostId, now),
      ]);
  // With calls left out a small week could show a taken time as free, so then none is drawn.
  const weekKnown = withWeek && callsNear.length <= SLOT_STRIP.most;
  const takenAll = [
    ...callsNear.map((call) => ({ startsAt: call.startsAt.getTime(), endsAt: call.endsAt.getTime(), kind: "call" as const })),
    ...keptNear.map((kept) => ({ startsAt: kept.startsAt.getTime(), endsAt: kept.startsAt.getTime() + kept.lengthMinutes * 60_000, kind: "kept" as const })),
  ];
  const takenNear = (start: string) => {
    const at = Date.parse(start);
    return takenAll.filter((one) => one.startsAt < at + around && one.endsAt > at - around).map((one) => ({ startsAt: new Date(one.startsAt).toISOString(), endsAt: new Date(one.endsAt).toISOString(), kind: one.kind }));
  };
  // The time zone her proposed day and time are read in: her calendar's.
  const [calendar] = await db.select({ timeZone: schema.hostCalendars.timeZone }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId));
  // A host who has not passed the identity check, or whose payout account Stripe has not approved, can be asked,
  // and can decline, but cannot accept or propose yet (plans/82-id-check-before-the-first-call.md;
  // plans/176-two-steps-to-start.md, part 2): the one button for what is left stands where Accept would be. The
  // server refuses the press anyway (`acceptInStep`, kept-times.ts, proposals.ts); this only says so before it.
  const needs = await acceptNeedsOf(hostId);
  const idStand = needs.idStand;
  /** A request she can accept as things stand: a paid one needs her payout account, every one her ID check. */
  const canAccept = (booking: Waiting[number]["booking"]) => idStand === "passed" && !(needs.payoutsOpen && booking.totalCents > 0);
  /** Keeping or proposing a time needs both, whatever the request cost. */
  const canPropose = idStand === "passed" && !needs.payoutsOpen;
  // The requests a call of hers has taken the time of (plans/135): they stay on the list, without Accept.
  const timeTaken = await requestsWithTimeTaken(drawn.map(({ booking }) => booking.id));
  // The calendar of "Propose another time" (plans/102): asked for once, and only when a request here can be given
  // another time. Its numbers are the list a proposal is itself checked against; a hint for her eye.
  const proposing = calendar !== undefined && canPropose && drawn.some(({ booking }) => booking.source !== "now");
  const pickWeek = proposing ? await pickWeekOf(hostId) : null;
  const openAhead = proposing ? await openAheadOf(hostId) : { open: [], latest: now.toISOString() };
  const today = calendar ? dayOf(now, calendar.timeZone) : "";
  const language = await viewerLanguage();
  const said = hostRequestsSaid(language);
  const proposal = proposalSaid(language);
  const small = words(language, "small");
  /** After the person's name: how long a call and its price. */
  const about = (booking: Waiting[number]["booking"]): string => {
    if (booking.payAfter) return requestNoLengthSaid(said.own, formatMoney(hourOf(booking.pricePer15Cents), booking.currency), language);
    const parts = partsOfBooking(booking);
    // (A price with member time in it, "10 min member time + $6.67": a sentence of the area "member-time", plans/171, part 4, piece 4c.)
    // It stands inside the line "{minutes}, {price}", and follows that sentence: English while the line still waits for its translation.
    if (parts) return requestLineSaid(said.own, booking.lengthMinutes, partPriceInside(parts, memberTimeSaid(language), said.own.line, HOST_REQUESTS_WORDS.line), language);
    return requestLineSaid(said.own, booking.lengthMinutes, booking.totalCents > 0 ? formatMoney(booking.totalCents, booking.currency) : null, language);
  };

  return groups.map(([start, rows]) => ({
    start,
    box: (
        <li key={start} className={`rounded border border-neutral-400 p-4 ${weekKnown ? "md:flex md:gap-5" : ""}`}>
          <div className="min-w-0 md:flex-1">
          <p className="font-medium">
            <LocalTime iso={start} />
            {/* Not where a call of hers has that time: then none of them can be chosen (plans/135). */}
            {rows.length > 1 && !rows.some(({ booking }) => timeTaken.has(booking.id)) && <span className="ms-2 text-sm font-normal opacity-70">{say(said.own.many, { people: rows.length }, language)}</span>}
          </p>
          <ul className="mt-2 divide-y divide-[#e7e5e4]">
            {rows.map(({ booking, customerName }) => {
              const them = known.get(booking.id)!;
              /** She cannot accept yet, and one button leads to what is missing: it stands in the place of Accept. */
              const setUpFirst = !timeTaken.has(booking.id) && !canAccept(booking) && needs.button !== null;
              return (
              // The row is told by the page's style that the fold of "Propose another time" is open (`group-has-`), so the form under it needs no script.
              <li key={booking.id} className="group flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3 text-sm first:pt-0 last:pb-0" data-request={booking.id}>
                <div className="flex min-w-0 flex-1 basis-80 items-center gap-3">
                  <HostPhoto photoId={them.photoId} name={customerName} small />
                  <div className="min-w-0 flex-1">
                  <p>
                    <Named parts={sentenceParts(said.own.named, { name: customerName, about: about(booking) }, {}, language)} amount={requestAmount(booking)} />
                    {them.known && (
                      <>
                        {" "}
                        · <Rating shown={them.rating} newText={said.own.ratingNew} words={small} language={language} />
                      </>
                    )}
                    {them.idConfirmed && <span className="text-green-700"> · {said.own.idConfirmed}</span>}
                  </p>
                  {/* Words without a link for a request to call right now, as in its own box. */}
                  <CustomerAccounts accounts={them.accounts} plain={booking.source === "now"} />
                  {them.callsBefore > 0 && (
                    <p className="opacity-70" data-calls-before={them.callsBefore}>
                      <CallsBefore said={said} calls={them.callsBefore} lastCallAt={them.lastCallAt} />
                    </p>
                  )}
                  {/* (What a person typed is ordered by its own first letter and stays on the row's side: plans/171, part 6, rule 7.) */}
                  {them.words && (
                    <p className="opacity-80">
                      <bdi>&ldquo;{them.words}&rdquo;</bdi>
                    </p>
                  )}
                  {/* Her folded notes ("My notes with …") say their heading in her language themselves (the area "person"). */}
                  {them.note !== null && <AboutCustomer key={booking.id} name={customerName} text={them.note} folded />}
                  {booking.respondBy && (
                    <p className="opacity-70">
                      <TimedSentence sentence={said.own.answerBy} at={booking.respondBy} language={language} />
                    </p>
                  )}
                  {/* An ID check that is under way, or has no tries left: its line. One not started yet has the button, where Accept would be. */}
                  {idStand !== "passed" && idStand !== "to_do" && (
                    <div className="mt-2">
                      <HostIdNeeded stand={idStand} line={HOST_ID_WORDS.toAccept} next="/host/requests" />
                    </div>
                  )}
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                {/* Over the button that stands in the place of Accept: what it is for (the founder, 29 December 2026). */}
                {setUpFirst && <p data-to-accept>{said.own.toAcceptCall}</p>}
                {/* The three answers side by side. The third only unfolds its form, which stands under the whole row. */}
                <div className="flex flex-wrap items-start gap-3" data-answers>
                  {/* A call of hers has taken this time: the request stays, without Accept (plans/135-a-clashing-request-stays.md). */}
                  {timeTaken.has(booking.id) ? (
                    <p className="flex min-h-11 items-center opacity-80" data-time-taken={booking.id}>
                      {said.own.taken}
                    </p>
                  ) : setUpFirst ? (
                    // In the place of Accept and of "Propose another time" (plans/176, part 3): "Confirm my ID and set up payouts", or the one that is left.
                    <AcceptSetup needs={needs} from="requests" owner={hostId} small />
                  ) : (
                    <form action={acceptAction}>
                      <input type="hidden" name="id" value={booking.id} />
                      <input type="hidden" name="from" value={from} />
                      <button type="submit" disabled={!canAccept(booking)} className="min-h-11 rounded bg-blue-600 px-4 py-1.5 font-medium text-white disabled:opacity-40">
                        {said.accept}
                      </button>
                    </form>
                  )}
                  {/* "Decline" opens a box that asks first, with the field for her own words in it (plans/155, rule 30; the founder, 21 December 2026). A call asked for right now is declined on the press, and has no note. */}
                  <form action={declineAction}>
                    <input type="hidden" name="id" value={booking.id} />
                    <input type="hidden" name="from" value={from} />
                    {booking.source === "now" ? (
                      <button type="submit" className="min-h-11 rounded border border-neutral-500 px-4 py-1.5">
                        {said.decline}
                      </button>
                    ) : (
                      <DeclineSure
                        label={said.decline}
                        className="min-h-11 rounded border border-neutral-500 px-4 py-1.5"
                        sure={{ title: say(said.own.declineSure, { name: customerName }, language), yes: said.decline, no: said.cancel }}
                        note={{ label: said.own.noteField, placeholder: said.own.noteBox, max: LIMITS.noteMax }}
                        detail={<LocalTime iso={start} />}
                      />
                    )}
                  </form>
                  {/* Greyed out only where no button stands for what she still needs (an ID check under way, or out of tries). */}
                  {calendar && booking.source !== "now" && !canPropose && (canAccept(booking) || needs.button === null) && (
                    <p className={`${answerButton} opacity-40`} aria-disabled="true" data-propose-locked={booking.id}>
                      {said.propose}
                    </p>
                  )}
                  {calendar && pickWeek && booking.source !== "now" && canPropose && (
                    // The form opens in a box over the page (plans/156-propose-in-its-own-box.md), as "Decline" does: the list
                    // behind it stays as it was. Her calendar's time zone is the key of the box and of the form: when the zone
                    // changes (the page is drawn again every so often), the box is shut and the form starts again, so a time
                    // chosen under one zone is never sent under another.
                    <ProposeBox
                      key={calendar.timeZone}
                      id={booking.id}
                      label={said.propose}
                      className={answerButton}
                      title={say(proposal.proposal.boxTitle, { name: customerName }, language)}
                      close={proposal.close}
                      detail={<TimedSentence sentence={said.invite.askedFor} at={start} language={language} />}
                    >
                      <ProposeTimes key={calendar.timeZone} bookingId={booking.id} from={from} timeZone={calendar.timeZone} today={today} minutes={booking.lengthMinutes} personName={customerName} askedFor={booking.startsAt.toISOString()} week={pickWeek} open={openAhead.open} latest={openAhead.latest} words={proposeFormWords(said, proposal, { name: customerName, zone: calendar.timeZone, minutes: booking.lengthMinutes })} />
                    </ProposeBox>
                  )}
                </div>
                </div>
              </li>
              );
            })}
          </ul>
          </div>
          {/* Only where there is room beside the requests: on a phone the box would only get taller. */}
          {weekKnown && (
            <div className="hidden w-56 shrink-0 border-s border-[#e7e5e4] ps-4 md:block">
              <SlotStrip start={start} ends={rows.map(({ booking }) => booking.endsAt.toISOString())} taken={takenNear(start)} said={slotStripSaid(language, words(language, "home-calendar"))} />
            </div>
          )}
        </li>
    ),
  }));
}

/** "Sam Rivera, 30 minutes, $40.00": the row's sentence, with the amount of money in green so that it stands out (the founder, 29 December 2026). */
function Named({ parts, amount }: { parts: Parameters<typeof Sentence>[0]["parts"]; amount: string | null }) {
  return (
    <>
      {parts.map((part, index) => {
        if (typeof part !== "string") return <Sentence key={index} parts={[part]} />;
        const cut = amountCut(part, amount);
        if (!cut) return part;
        return (
          <Fragment key={index}>
            {cut[0]}
            <span className="font-bold text-green-700" data-request-amount>
              {cut[1]}
            </span>
            {cut[2]}
          </Fragment>
        );
      })}
    </>
  );
}
