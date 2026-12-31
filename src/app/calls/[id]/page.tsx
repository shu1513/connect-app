import { ConnectionTest } from "@/components/connection-test";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddNote, LatestNote } from "@/components/latest-note";
import { LocalTime } from "@/components/local-time";
import { TimedSentence } from "@/components/timed-sentence";
import { RefreshEvery } from "@/components/refresh-every";
import { CustomerVideos } from "@/components/customer-videos";
import { WeTalked } from "@/components/we-talked";
import { moveFactsOf } from "@/lib/booking/move-call";
import { payAfterLive } from "@/lib/booking/pay-after";
import { proposalSaid } from "@/lib/booking/proposal-said";
import { calendarFilePage, googleCalendarLink, outlookCalendarLink } from "@/lib/calendar/button";
import { callSaid } from "@/lib/call-page/call-said";
import { moreTimeSaid } from "@/lib/extend/more-time-said";
import { gatherCallPage } from "@/lib/call-page/gather";
import { callTitle, cancelRuleSentence, cancelWords, heldSaid, hostCancelMemberWords, inCalendarSaid, owedForHostSaid, owedPoints, paidHowWords, payPoints, tooEarlyWords } from "@/lib/call-page/words";
import { roomOpensAt } from "@/lib/calls";
import { testBoxSaid } from "@/lib/connection/words";
import { say } from "@/lib/home/say";
import { sentenceParts, type SentencePart } from "@/lib/home/sentence-parts";
import { viewerLanguage } from "@/lib/language";
import { readNotice } from "@/lib/notice";
import { payOpensAt } from "@/lib/payments/rules";
import { mayStillAct } from "@/lib/safety/may-act";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { standIns } from "@/words/stand-ins";
import { cancelCallAction } from "./actions";
import { AddToCalendar } from "./add-to-calendar";
import { CancelCallButton } from "./cancel-button";
import { CallRoom } from "./call-room";
import { MovedWatch } from "./moved-watch";
import { PayPanel } from "./pay-panel";
import { RefreshWhenPaid } from "./refresh-when-paid";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "call").tab };
}
// During a call the picture reaches the edges of the screen, also beside the notch of a phone held sideways
// (plans/174-full-window-call.md). What is not the picture keeps clear of the notch by itself (`env(safe-area-inset-…)`).
export const viewport: Viewport = { viewportFit: "cover" };

/**
 * The connection check starts by itself only when the call is this close: a check a day ahead
 * says nothing about the connection at call time. Earlier, the person can start it with a click.
 */
const TEST_BY_ITSELF_WITHIN_MS = 30 * 60_000;

export default async function CallPage(props: PageProps<"/calls/[id]">) {
  const { id } = await props.params;
  // Reminders link here: someone who has to log in first comes back to this call.
  const user = await requireUser(`/calls/${id}`);
  const now = new Date();
  // What this page shows is gathered in one place, for this page and for the phone app (src/lib/call-page/gather.ts).
  // Coming back from the bank's approval step, or reloading: Stripe is asked for the real state of a waiting hold.
  const page = await gatherCallPage(user.id, id, now, { sync: true });
  // A stranger sees the same "not found" whether or not the call exists.
  if (!page) notFound();
  const { call, role, payment, bookedPrice, upTo, cancel, state } = page;
  // More than 2 days ahead the page promises that the card is held by itself (plans/194, part 6). The helper holds
  // nothing while the call's two people may no longer act (an account paused or closed, or a block between them):
  // such a call is being cancelled. The page then says so, in the sentence the phone apps say there.
  const cannotGoAhead = state === "too_early" && !(await mayStillAct(call.hostId, call.customerId));
  const other = page.otherName ? { name: page.otherName } : undefined;
  // The page's own sentences in the reader's language (plans/171, piece 2k), for its customer and its host alike
  // (part 3, piece 3k). A proposal to move the call, and member time, are still English, each marked at its place.
  const language = await viewerLanguage();
  const moveSaid = proposalSaid(language).move;
  const said = callSaid(language);
  const W = said.call;
  // The way to the results of a call that is over: said once, with the calendar (the area "home-calendar", piece 2d).
  const seeDetails = words(language, "home-calendar").seeDetails;
  // The waiting room and the call room say their own sentences in the reader's language too (the area "room", piece 2l).
  const room = words(language, "room");
  // ("One moment…" and "Try again" stand once, among the small pieces every screen has: the area "app".)
  const everyScreen = words(language, "app");
  /** A sentence with a moment in it: the moment is written by the browser, in its own time zone. `minutes`: with the call's end and length. */
  const withMoment = (parts: SentencePart[], minutes?: number) => parts.map((part, at) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={at} iso={part.time} minutes={minutes} /> : <strong key={at}>{part.bold}</strong>));
  // Only a message this site made for this page is shown (what cancelling means changed while the page was open).
  const notice = readNotice(`/calls/${id}`, await props.searchParams);
  // The way back at the top leads to where she came from (plans/177-automatic-refund-row-and-my-calls.md, rule 11):
  // "My calls" when the list's own link opened this page, the home page from everywhere else.
  const fromList = (await props.searchParams).from === "calls";
  // "Propose another time" for a booked call (plans/131, part 2): whether this person can send one now, and the ones that wait.
  const move = await moveFactsOf(call, user.id, payment, now);
  const beforeStart = !call.cancelledAt && !call.safetyEndedAt && now < call.startsAt;

  // For the host while she waits (plans/164, rule 6a): "We talked 7 times", and her latest note, open as in the call's
  // box on her calendar; with no note yet, the way to write one; and the customer's newest videos, when he said yes to
  // that. Nothing of it is made for the customer.
  // A customer whose name cannot be said is "this customer", in her language. The three pieces themselves (the
  // lines, the note with its heading and "Show more", the videos' title) say her language too (piece 3t): her note
  // is only shown here, so the date lines in it are written her way by the piece that draws it.
  const thisCustomer = other?.name ?? standIns(language).customer.this;
  const aboutThem =
    page.together || page.latestNote || role === "host" ? (
      <>
        {page.together && <WeTalked {...page.together} name={thisCustomer} />}
        {page.latestNote ? <LatestNote name={thisCustomer} note={page.latestNote} /> : page.together?.personId ? <AddNote personId={page.together.personId} newTab /> : null}
        {/* "Sam's newest videos", when he said yes to it (plans/166): also before their first call. The server decides, when the row asks. */}
        {role === "host" && <CustomerVideos call={call.id} name={thisCustomer} />}
      </>
    ) : null;

  // (The two side paddings keep "right" and "left": each is the room for the notch on that side of the screen, which does not turn
  // with the language. Plans/171-the-app-in-your-language/06-arabic-from-the-right.md, rule 2.)
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col py-6 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]">
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        {/* No "(you are the customer)" beside it (the founder, 21 December 2026: less to read). */}
        <h1 className="text-xl font-semibold">{callTitle(W, other?.name ?? said.small.unknown, language)}</h1>
        <p className="text-sm">
          <Link href={fromList ? "/calls" : "/"} className="me-4 underline underline-offset-2" data-way-back={fromList ? "calls" : "home"}>
            {fromList ? W.myCalls : words(language, "frame").home}
          </Link>
          {/* Before the start there are no results yet, and the rules are in the page's foot: only the way back. */}
          {beforeStart ? null : (
            <>
              <Link href={`/calls/${call.id}/results`} className="me-4 underline underline-offset-2">
                {W.results}
              </Link>
              <Link href="/rules" target="_blank" className="underline underline-offset-2 opacity-70">
                {W.rules}
              </Link>
            </>
          )}
        </p>
      </header>
      <p className="mt-1 text-sm opacity-70">
        {/* "Dec 25, 11:00 AM – 11:30 AM EST (30 minutes)", as everywhere else, and how the call is paid for. A call now that is paid for afterwards has no booked end (plans/85-call-now-pay-after.md): only its start. */}
        {withMoment(
          sentenceParts(page.payAfter ? W.callNowWhen : W.when, { how: paidHowWords(said, { kind: payment?.kind ?? null, role, pricePer15: page.pricePer15, upTo, perMinute: page.payAfter?.perMinute, perHour: page.payAfter?.perHour, memberMinutes: page.memberMinutes }) }, { when: call.startsAt.toISOString() }, language),
          page.payAfter ? undefined : Math.round((call.endsAt.getTime() - call.startsAt.getTime()) / 60_000),
        )}
      </p>
      {/* The fallback for a person whose calendar the emails did not reach (plans/145, part 2a): on a booked call that has not started. */}
      {page.calendar && <AddToCalendar google={googleCalendarLink(page.calendar)} outlook={outlookCalendarLink(page.calendar)} file={calendarFilePage(call.id)} said={W} />}
      {/* In the button's place, for a person whose connected calendar holds this call (plans/145, part 3). */}
      {page.inCalendar && (
        <p className="mt-2 text-sm opacity-70" data-in-calendar>
          {inCalendarSaid(W, page.inCalendar)}
        </p>
      )}
      {notice && (
        <p role="alert" className="mt-4 rounded border border-red-600 p-3 text-sm">
          {notice}
        </p>
      )}

      {/* A page left open notices when the call was moved to another time, or cancelled. */}
      {beforeStart && !page.payAfter && <MovedWatch callId={call.id} startsAt={call.startsAt.toISOString()} />}
      {/* A proposal to move this call, either way: the words of "Propose another time" (the area "move-call", piece 3p). */}
      {beforeStart && move.theirs && (
        <p className="mt-4 rounded border border-neutral-400 p-3 text-sm" data-move="theirs">
          {say(moveSaid.theirs, { other: other?.name ?? standIns(language).other.theFirst }, language)}{" "}
          <Link href={`/proposals/${move.theirs.id}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
            {moveSaid.theirsChoose}
          </Link>
        </p>
      )}
      {beforeStart && move.mine && (
        <p className="mt-4 rounded border border-neutral-400 p-3 text-sm" data-move="mine">
          <TimedSentence sentence={moveSaid.mine} values={{ other: other?.name ?? standIns(language).other.theFirst }} at={move.mine.expiresAt} language={language} />{" "}
          <Link href={`/proposals/${move.mine.id}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
            {moveSaid.mineSee}
          </Link>
        </p>
      )}

      {/* What is owed for a call that was paid for afterwards (plans/85, decision 8): both are told, and the customer pays it here. */}
      {role === "host" && page.owed && !page.owed.paid && (
        <p className="mt-4 rounded border border-neutral-400 p-3 text-sm" data-owed="host">
          {owedForHostSaid(said, page.owed.amount, other?.name ?? W.customerFirst)}
        </p>
      )}
      {role === "customer" && page.owed?.paid && (
        <p className="mt-4 rounded border border-green-700 p-3 text-sm" data-owed="paid">
          {say(W.owedPaid, { amount: page.owed.amount }, language)}
        </p>
      )}
      {/* An ended call now whose last part his bank has not answered yet: a no turns this page into the step to pay. */}
      {page.settling && !page.owedSoon && now >= call.endsAt && <RefreshEvery seconds={15} />}
      {page.owedSoon && (
        <p className="mt-4 rounded border border-red-600 p-3 text-sm" data-owed="soon">
          {W.owedSoon}
          {/* What he owes is written down within minutes: the page then shows the step to pay it, without a reload by hand. */}
          <RefreshEvery seconds={15} />
        </p>
      )}

      {state === "owes" && page.owed ? (
        <>
          <PayPanel
            callId={call.id}
            title={say(W.owedTitle, { amount: page.owed.amount }, language)}
            points={owedPoints(said, { amount: page.owed.amount, pricePer15: page.pricePer15 ?? "", hostName: other?.name ?? W.theHost })}
            button={say(W.owedButton, { amount: page.owed.amount }, language)}
            busyWords={W.owedBusy}
            notHeld={W.owedNotPaid}
            notConfirmed={W.owedNotConfirmedWeb}
            notStarted={W.payNotStarted}
            loading={W.loadingCard}
            unreachable={W.unreachable}
          />
          <p className="mt-4 text-sm">
            <Link href={`/calls/${call.id}/results`} className="underline underline-offset-2">
              {seeDetails}
            </Link>
          </p>
        </>
      ) : state === "cancelled" || state === "ended" ? (
        <section className="mt-10">
          <p className="text-lg">{state === "cancelled" ? W.cancelled : W.ended}</p>
          <p className="mt-2">
            <Link href={`/calls/${call.id}/results`} className="underline underline-offset-2">
              {seeDetails}
            </Link>
          </p>
        </section>
      ) : payment && (state === "too_early" || state === "pay" || state === "host_waits") ? (
        <>
          {/* The hold may land any second (a booked call about to start): follow it. */}
          {page.follows && <RefreshWhenPaid callId={call.id} paymentStatus={payment.status} until={call.endsAt.toISOString()} />}
          {state === "too_early" ? (
            <section className="mt-10">
              {cannotGoAhead ? (
                <p className="text-lg">{W.cannotGoAhead}</p>
              ) : (
                <>
                  <p className="text-lg">{withMoment(tooEarlyWords(said, { opensAt: payOpensAt(call.startsAt), bookedPrice, cardOnFile: page.cardOnFile }).words)}</p>
                  {!(page.cardOnFile && bookedPrice) && <p className="mt-2 text-sm opacity-70">{W.tooEarlySmall}</p>}
                </>
              )}
            </section>
          ) : state === "pay" && page.payOver ? (
            <section className="mt-10">
              <p className="text-lg" role="alert">
                {W.payOver}
              </p>
            </section>
          ) : state === "pay" ? (
            <PayPanel
              callId={call.id}
              title={W.payTitle}
              points={payPoints(said, { minutes: page.callMinutes, bookedPrice: bookedPrice!, cancelRule: cancelRuleSentence(said, call.freeCancelMinutes, bookedPrice!), wholeBookingSaid: page.wholeBookingSaid, cardKept: page.cardKept, payBy: page.payBy, memberMinutes: page.memberMinutes })}
              button={say(W.payButton, { price: bookedPrice! }, language)}
              busyWords={W.payBusy}
              notHeld={W.payNotHeld}
              notConfirmed={W.payNotConfirmedWeb}
              notStarted={W.payNotStarted}
              loading={W.loadingCard}
              unreachable={W.unreachable}
            />
          ) : (
            <section className="mt-10">
              <p className="text-lg">{say(W.hostWaits, { name: other?.name ?? W.theCustomer }, language)}</p>
              <p className="mt-2 text-sm opacity-70">
                {say(W.hostWaitsSmall, { price: bookedPrice! }, language)}
              </p>
              {aboutThem}
            </section>
          )}
        </>
      ) : state === "blocked" ? (
        <section className="mt-10">
          <p className="text-lg">{W.blocked}</p>
          <p className="mt-2">
            <Link href={`/calls/${call.id}/results`} className="underline underline-offset-2">
              {seeDetails}
            </Link>
          </p>
        </section>
      ) : (
        <>
        {/* Kept outside the call screen, which redraws every second and changes from the countdown to the camera
            check: here the test is never restarted by that. It starts by itself only close to the call. Its sentences
            are the reader's (the area "connection", plans/171, part 4, piece 4j; its name is the Hosting page's word). */}
        <ConnectionTest said={testBoxSaid(words(language, "connection"), words(language, "hosting").testConnection)} callId={call.id} autoInMs={call.startsAt.getTime() - TEST_BY_ITSELF_WITHIN_MS - now.getTime()} />
        <CallRoom
          callId={call.id}
          userName={user.name}
          startsAt={call.startsAt.toISOString()}
          endsAt={call.endsAt.toISOString()}
          opensAt={roomOpensAt(call).toISOString()}
          serverNow={new Date().toISOString()}
          role={role}
          otherName={other?.name ?? (role === "host" ? W.customerFirst : room.theHost)}
          before={{ loading: W.loading, opens: W.opens, opensIn: W.opensIn }}
          // The bar of "more time" during the call, in the reader's language (plans/171, piece 2m).
          moreTime={moreTimeSaid(language)}
          // The room's own sentences, for the customer and the host alike (the area "room"; plans/171, piece 2l).
          // ("Do the face check" is the face check's own button: the area "safety-app", part 4, piece 4g.)
          said={{ room, ended: W.ended, oneMoment: everyScreen.oneMoment, tryAgain: everyScreen.tryAgain, faceCheck: words(language, "safety-app").faceCheck }}
          pricePer15Cents={call.pricePer15Cents}
          billing={call.billing}
          wholeBookingSaid={page.wholeBookingSaid}
          whileWaiting={aboutThem}
          // The customer, once the hold is in place: what is held, under the countdown, until the booked start (plans/63-three-small-decisions.md).
          heldWords={page.heldNow && bookedPrice ? heldSaid(said, bookedPrice) : null}
          // With how the call stands at this moment, so that the line under the clock is right from the first look, before the screen has asked.
          payAfter={page.payAfter && page.pricePer15 ? { perHour: page.payAfter.perHour, perMinute: page.payAfter.perMinute, first: now < call.endsAt ? await payAfterLive(call, now) : null } : null}
        />
        </>
      )}

      {!call.cancelledAt && !call.safetyEndedAt && cancel !== "not_allowed" && (
        <form action={cancelCallAction} className="mt-10 border-t border-neutral-400/40 pt-4 text-sm">
          <input type="hidden" name="callId" value={call.id} />
          {/* What this page says cancelling means. If it has turned from free to charged by the time the button is pressed, nothing is cancelled. */}
          <input type="hidden" name="shown" value={cancel} />
          {/* The other way out of a time that no longer suits: the call stays until the other person chooses a new time. */}
          {move.canPropose && (
            <p className="mb-5">
              <Link href={`/calls/${call.id}/move`} className="inline-flex min-h-11 items-center rounded border border-neutral-500 px-3 py-1.5" data-move-propose>
                {moveSaid.button}
              </Link>
            </p>
          )}
          {/* A host cancelling a member's call is told what it means for her pay in a box that asks first (plans/130); everyone else reads what cancelling means here, and one press cancels. */}
          {page.hostMemberCancel ? (
            // What she is told about her pay is what she agrees to by the box's button: the area "host-cancel-terms".
            <CancelCallButton label={W.cancelButton} sure={{ title: W.cancelButton, words: hostCancelMemberWords(words(language, "host-cancel-terms"), { name: page.otherName, ...page.hostMemberCancel }, language), yes: W.cancelYes, no: W.cancelNo, propose: move.canPropose ? { href: `/calls/${call.id}/move`, label: moveSaid.button } : null }} />
          ) : (
            <>
              <p className="opacity-80">{cancelWords(said, { member: payment?.kind === "member_call", outcome: cancel, bookedPrice, frozen: page.memberFrozen, memberMinutes: page.memberMinutes })}</p>
              <CancelCallButton label={W.cancelButton} sure={null} />
            </>
          )}
        </form>
      )}
    </main>
  );
}
