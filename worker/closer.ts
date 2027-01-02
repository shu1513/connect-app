/**
 * The always-on helper. It closes rooms. Beside that, in loops of their own, it
 * does the payment and booking work that has to happen on a schedule (see
 * src/lib/payments/jobs.ts), writes reminders, sends what is in the outbox,
 * has the pictures of diaries checked, decides the follows after calls, removes
 * the details of people who deleted their account, and keeps connected calendars right.
 *
 * Every few seconds it looks for calls past their closing time and makes sure
 * nobody is left in the room. It keeps watching each call for a while after
 * closing, so that an old entry pass cannot be used to slip back in.
 *
 * Run with: npm run worker
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

// Before any work: an error from the database is logged without the query and its values (src/lib/quiet-log.ts).
import { keepValuesOutOfLog } from "../src/lib/quiet-log";
keepValuesOutOfLog();

import { and, gt, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { CLOSE_LATE_SECONDS } from "../src/lib/calls";

const TICK_MS = 5_000;
/** Entry passes last 10 minutes, so watch a closed call a little longer than that. */
const WATCH_AFTER_CLOSE_SECONDS = 11 * 60;

async function main() {
  const { db, schema } = await import("../src/db");
  const { closeRoom, roomExists } = await import("../src/lib/video/livekit");
  const { closeCallIfDue } = await import("../src/lib/video/closing");
  const { stripeConfigured } = await import("../src/lib/payments/stripe");
  const { runPaymentJobs } = await import("../src/lib/payments/jobs");
  const { runStandInMoney } = await import("../src/lib/safety/stand-in-money");
  const { runMembershipJobs } = await import("../src/lib/membership/jobs");
  const { runContributionJobs } = await import("../src/lib/contributions/jobs");
  const { runBookingJobs, cancelUnpaidAtCutoff } = await import("../src/lib/booking/jobs");
  const { closeFinishedExtensions } = await import("../src/lib/extend/extend");
  const { refreshPendingIdentityChecks } = await import("../src/lib/safety/identity");
  const { finishPausesAndClosures } = await import("../src/lib/profiles/closing");
  const { closeLeftAccounts } = await import("../src/lib/profiles/country-change");
  const { lookAtMoves } = await import("../src/lib/profiles/move");
  const { writeCallReminders, writeRequestReminders } = await import("../src/lib/notifications/reminders");
  const { writeCheckInNotices } = await import("../src/lib/notifications/check-in-notices");
  const { writeMembershipReminders } = await import("../src/lib/notifications/membership-reminders");
  const { deliverEmails } = await import("../src/lib/notifications/delivery");
  const { deliverPhoneNotices, checkPhoneReceipts } = await import("../src/lib/notifications/phone-notices");
  const { recordBeat } = await import("../src/lib/health");
  const { removeOldNotes } = await import("../src/lib/quality/notes");
  const { removeOldMemberGrades } = await import("../src/lib/quality-member/save");
  const { removeOldSuggestions } = await import("../src/lib/suggestions/suggestions");
  const { forgetOldRequests, writeAnswerReminders } = await import("../src/lib/refunds/requests");
  const { endOldTests } = await import("../src/lib/connection/tests");
  const { runPictureRound } = await import("../src/lib/projects/queue");
  const { followAfterCalls } = await import("../src/lib/follows/follows");
  const { catchUpFromStripe, lookAtOpenDisputes } = await import("../src/lib/disputes/record");
  const { answerDisputes } = await import("../src/lib/disputes/answer");
  const { takeBackPass } = await import("../src/lib/disputes/takeback");
  const { announceAvailable, announcePosts } = await import("../src/lib/follows/emails");
  const { runRetention } = await import("../src/lib/retention");
  const { stillNeeded } = await import("../src/lib/still-needed");
  const { runAutoPauses } = await import("../src/lib/safety/auto-pause");
  const { runMissedCalls, runAwayPauses } = await import("../src/lib/missed-calls/missed-calls");
  const { runPostRound } = await import("../src/lib/posts/jobs");
  const { runPublicVideoRound } = await import("../src/lib/profiles/public-video");
  const { collectUncollected, collectWeekly, rerunUnfinishedTries, tellOfCollections } = await import("../src/lib/payments/uncollected");
  const { writeEarningsReminders } = await import("../src/lib/payments/earnings-reminders");
  const { fetchDayRates } = await import("../src/lib/rates/rates");
  const { writeQuietHostEmails } = await import("../src/lib/profiles/quiet-host-email");
  const { refreshWaitingPayouts } = await import("../src/lib/payments/payouts-ready-round");
  const { wipeDeletedAccounts } = await import("../src/lib/profiles/wiping");
  const { letGoKeptClaims } = await import("../src/lib/safety/id-claims");
  const { nextWipeRoundAfter } = await import("../src/lib/profiles/delete-words");
  const { runCalendarRound } = await import("../src/lib/calendar/round");
  const { runWaitRound, runNowRound } = await import("../src/lib/waits/waits");

  const closesAt = sql`${schema.calls.endsAt} + make_interval(secs => ${CLOSE_LATE_SECONDS})`;
  // Counted from when the room was actually closed, in case this helper was down at the scheduled time.
  const watchUntil = sql`${schema.calls.closedAt} + make_interval(secs => ${WATCH_AFTER_CLOSE_SECONDS})`;

  async function tick() {
    // The same clock the join check uses (this server's), written out for the database.
    const now = sql`${new Date().toISOString()}::timestamptz`;
    const due = await db
      .select()
      .from(schema.calls)
      .where(
        and(
          // Past its closing time, cancelled, or ended for safety (those rooms close at once).
          or(lte(closesAt, now), isNotNull(schema.calls.cancelledAt), isNotNull(schema.calls.safetyEndedAt)),
          // Not yet confirmed closed, or closed recently and still being watched.
          or(isNull(schema.calls.closedAt), gt(watchUntil, now)),
        ),
      );

    for (const found of due) {
      try {
        // Already closed and only being watched: one quick look is enough
        // unless someone has slipped back in.
        if (found.closedAt) {
          if (!(await roomExists(found.roomName))) continue;
          console.warn(`[closer] someone re-entered call ${found.id} after closing; removing them`);
          if (!(await closeRoom(found.roomName, [found.hostId, found.customerId]))) console.warn(`[closer] call ${found.id} still has people in the room; will retry`);
          continue;
        }
        const outcome = await closeCallIfDue(found.id);
        if (outcome === "closed") console.log(`[closer] closed call ${found.id}`);
        else if (outcome === "not empty") console.warn(`[closer] call ${found.id} still has people in the room; will retry`);
      } catch (err) {
        console.error(`[closer] could not close call ${found.id}; will retry`, err);
      }
    }
  }

  /**
   * The payment and booking work. Closing rooms (tick, above) runs in a loop of its own, so that
   * slow money work can never keep a room open past its end.
   */
  let passes = 0;
  /** The round of pauses by the app itself that is under way, if one is: waited for before the helper exits. */
  let autoPauseRound: Promise<void> | null = null;
  let postRound: Promise<void> | null = null;
  let publicVideoRound: Promise<void> | null = null;
  async function pass() {
    const now = new Date();
    // Payments first, so anything whose outcome was unknown is settled before bookings act on it.
    // If the payment work fails, the booking work waits for a pass in which it went through.
    try {
      if (stripeConfigured()) {
        // Before the payment work: a booked call whose money was not held by its time to pay by is cancelled as
        // unpaid, and both are told (plans/101-booking-on-short-notice.md; see `cancelUnpaidAtCutoff`). It asks
        // Stripe itself, and leaves alone anything whose outcome is not known yet.
        await cancelUnpaidAtCutoff(now).catch((error) => console.error("[bookings] cancelling unpaid calls before the payment work failed; will retry", error));
        await runPaymentJobs(now);
        // About once a minute: the money of a call a customer reported with "Someone else took my call" is decided
        // by the call's finished record, and the customer emailed it (plans/179-someone-else-took-my-call-without-staff.md, part 1).
        if (passes % 12 === 0) await runStandInMoney(now, undefined, passes % 720 !== 0).catch((error) => console.error("[safety] deciding the money of reported calls failed; will retry", error));
        // Memberships right after. A round in which the membership work failed is not a finished round
        // (so the health address notices), but it never holds up the booking work that follows.
        const membershipsDone = await runMembershipJobs(now).then(
          () => true,
          (error) => {
            console.error("[membership] the membership work of this round failed; will retry", error);
            return false;
          },
        );
        // Contributions after that, on the same terms: a failure here is not a finished round, and holds nothing else up.
        const contributionsDone = await runContributionJobs(now).then(
          () => true,
          (error) => {
            console.error("[contributions] the contribution work of this round failed; will retry", error);
            return false;
          },
        );
        // Only a round that ran and finished counts. The health address goes "not healthy" when this gets old,
        // also when Stripe's key has gone missing: then no payment work is being done at all.
        if (membershipsDone && contributionsDone) await recordBeat("payments", new Date());
      }
    } finally {
      // Requests for more time that nobody answered, and holds of requests that were not accepted.
      // This does not depend on the payment work, so it runs whether or not that went through:
      // a hold on a customer's card is never kept waiting behind an unrelated failure.
      await closeFinishedExtensions(now).catch((error) => console.error("[more time] closing requests failed; will retry", error));
    }
    // With a clock read now, not the one from the start of this pass: the payment work above can take seconds, and a
    // saved card must not be tried for a call whose time to pay by ran out meanwhile (plans/101, rule 3).
    await runBookingJobs(new Date());
    // Identity checks are read back on their own rhythm (about once a minute), so slow answers from
    // Stripe never hold up closing rooms or the money jobs.
    if (stripeConfigured() && passes % 12 === 0) await refreshPendingIdentityChecks().catch((error) => console.error("[identity] refresh failed; will retry", error));
    // About once a minute: each finished call is judged once, whether its host was there (plans/99-host-misses-calls.md).
    // Two booked calls in a row that she missed pause her hosting; the round also finishes what such a pause left to do.
    if (passes % 12 === 0) await runMissedCalls(now).catch((error) => console.error("[missed calls] the round failed; will retry", error));
    // About once an hour: a host who gave no sign of life for 14 days while three people's requests ran out is paused
    // (plans/155-away-pause-invitation-and-note.md). Her booked calls stay booked, and she lifts it herself.
    if (passes % 720 === 0) await runAwayPauses(now).catch((error) => console.error("[away] the round failed; will retry", error));
    // About once a minute: what a pause or a closure left behind when the server stopped in the middle of it.
    if (passes % 12 === 0) await finishPausesAndClosures(now).catch((error) => console.error("[accounts] finishing pauses and closures failed; will retry", error));
    // About once an hour: a payout account that a host's change of country left behind and that Stripe could not
    // close at that moment (plans/83-a-host-changes-her-country.md). It was never used.
    if (stripeConfigured() && passes % 720 === 0) await closeLeftAccounts().catch((error) => console.error("[profiles] closing accounts left behind failed; will retry", error));
    // And, as often: a host's move to another country whose new payout account Stripe has finished checking is
    // switched, and the unused account of a move she cancelled is closed (part 2 of the same plan).
    if (stripeConfigured() && passes % 720 === 0) await lookAtMoves().catch((error) => console.error("[profiles] looking at hosts' moves failed; will retry", error));
    // About every 10 minutes: accounts whose reports or ratings have reached the line for a pause by the app itself
    // (plans/52). Not waited for: it reads much and may pause accounts, and must never hold up the money work of the
    // next passes. One round at a time.
    // Switched on with plans/53: a pause no longer ends an account's memberships, it pauses them.
    if (passes % 120 === 0 && autoPauseRound === null) {
      autoPauseRound = runAutoPauses(now)
        .then(() => undefined)
        .catch((error) => console.error("[auto-pause] the round failed; will retry", error))
        .finally(() => {
          autoPauseRound = null;
        });
    }
    // About once a minute: hosts' new videos become posts, and kept ones are confirmed with their network again
    // (plans/103-new-videos-as-posts.md). Not waited for: it asks another service, and must never hold up the money
    // work of the next passes. One round at a time. While the founder has named no network, it asks nobody.
    if (passes % 12 === 0 && postRound === null) {
      postRound = runPostRound(now)
        .then(() => undefined)
        .catch((error) => console.error("[posts] the round failed; will retry", error))
        .finally(() => {
          postRound = null;
        });
    }
    // About once a minute: does each host's YouTube channel have a public video? Her YouTube name is shown to other
    // people only then (plans/136-host-intro-video.md, rule 12). Each channel about once a day. Not waited for, as above.
    if (passes % 12 === 0 && publicVideoRound === null) {
      publicVideoRound = runPublicVideoRound(now)
        .then(() => undefined)
        .catch((error) => console.error("[youtube name] the round failed; will retry", error))
        .finally(() => {
          publicVideoRound = null;
        });
    }
    // About once an hour: the notes about connection quality of calls that ended more than 60 days ago are removed.
    if (passes % 720 === 0) await removeOldNotes(now).catch((error) => console.error("[quality] removing old notes failed; will retry", error));
    // The same for the grades the hidden member was given (plans/77-bad-connection-refund.md), whatever its switch says today.
    if (passes % 720 === 0) await removeOldMemberGrades(now).catch((error) => console.error("[quality member] removing old grades failed; will retry", error));
    // The summary and the two short texts of a refund request are kept for one year, and longer while something
    // about the same call is still open (plans/81-do-not-delete-yet.md, rule 1).
    if (passes % 720 === 0)
      await stillNeeded()
        .then((needed) => forgetOldRequests(now, needed))
        .catch((error) => console.error("[refunds] forgetting old requests failed; will retry", error));
    // About once an hour: emails are emptied two years after they were sent, and login records deleted twelve months
    // after they ran out (plans/46, part 4). It catches its own failures.
    if (passes % 720 === 0) await runRetention(now);
    // What was suggested to whom is kept for 90 days (plans/37).
    if (passes % 720 === 0) await removeOldSuggestions(now).catch((error) => console.error("[suggestions] removing old suggestions failed; will retry", error));
    passes++;
  }

  /**
   * Reminders have their own loop: each may only be written inside its window, so a money job
   * that fails for a while, or a slow one, must not make a reminder miss its moment.
   */
  async function remindPass() {
    const now = new Date();
    await writeCallReminders(now).catch((error) => console.error("[reminders] failed; will retry", error));
    await writeRequestReminders(now).catch((error) => console.error("[reminders] failed; will retry", error));
    // To a host's phone, once: a reminder to check in with someone has come due (plans/158). No email.
    await writeCheckInNotices(now).catch((error) => console.error(`[reminders] check-in notices failed (${error instanceof Error ? error.name : "unknown error"}); will retry`));
    // To a host with a refund request waiting, once, halfway through their time to answer.
    await writeAnswerReminders(now).catch((error) => console.error("[reminders] failed; will retry", error));
    // To a member, once, three days before their paid month ends: what is left, and what comes then.
    await writeMembershipReminders(now).catch((error) => console.error("[reminders] membership reminders failed; will retry", error));
  }

  /**
   * Connection checks left open are ended in a loop of their own, so that nothing about them can
   * slow down closing a call's room or the money work.
   */
  async function testPass() {
    await endOldTests(new Date()).catch((error) => console.error("[connection test] ending old tests failed; will retry", error));
  }

  /**
   * After a call that really took place, the customer follows the host (plans/30). Decided once per call, in a
   * loop of its own: each decision waits for the follower's lock, and that wait must never hold up closing a
   * room or the money work.
   */
  let followPasses = 0;
  async function followPass() {
    await followAfterCalls(new Date()).catch((error) => console.error("[follows] deciding the follows after calls failed; will retry", error));
    // The emails to followers (plans/31), in this loop too: writing to many followers must never delay a room or the money work.
    // A host who is available now is told about a minute after switching on; a new diary post is looked for about once a minute.
    await announceAvailable(new Date()).catch((error) => console.error("[follows] telling followers who is available failed; will retry", error));
    if (followPasses % 12 === 0) await announcePosts(new Date()).catch((error) => console.error("[follows] telling followers about diary posts failed; will retry", error));
    followPasses++;
  }

  /**
   * Bank disputes (plans/47), in a loop of their own: Stripe's list of a shared account can be long, and reading it
   * must never delay closing a room or the money work. Every pass: the open ones not asked about for an hour are
   * asked about again (a few each time). About once an hour: Stripe's own list of the last 7 days, for any the app
   * does not have or has out of date. About once a day, and when the helper starts: the same for the last 130 days,
   * which is as long as a dispute can stay open.
   */
  let disputePasses = 0;
  async function disputePass() {
    if (!stripeConfigured()) return;
    const now = new Date();
    await lookAtOpenDisputes(now).catch((error) => console.error("[disputes] the look at open disputes failed; will retry", error));
    // The answer to the bank, for every dispute whose answer is due: the host chose, their time is up, or it is a bank's question.
    // (The clock is read again: the look above can take a while, and deadlines are judged from now.)
    await answerDisputes(new Date()).catch((error) => console.error("[disputes] answering the bank failed; will retry", error));
    // A share a host had collected before a dispute was lost: told, and taken back 14 days later.
    await takeBackPass(new Date()).catch((error) => console.error("[disputes] taking shares back failed; will retry", error));
    if (disputePasses % 720 === 0) await catchUpFromStripe(now, disputePasses % 17_280 === 0 ? 130 : 7).catch((error) => console.error("[disputes] catching up from Stripe failed; will retry", error));
    disputePasses++;
  }


  /**
   * What a host who deleted her account left is sent to her without being asked (plans/45, part 19b), in a loop of
   * its own: it asks Stripe about each such host's payout account, and that must never delay closing a room or the
   * money work. The same for a host with an open account who has given no sign of life for 90 days (plans/79); a
   * host who uses her account is never sent anything this way: her earnings wait until she collects (plans/59).
   * Three loops, so that none of them keeps another waiting. About once a day, and when the
   * helper starts: every such host gets a try. About once a minute: a try the helper stopped in the middle of is run
   * again (that asks Stripe too). About once a minute, on its own: a host whose transfers are all answered is told
   * what was sent (that asks only the database).
   */
  const UNCOLLECTED_ROUND_EVERY_MS = 24 * 3_600_000;
  /** A daily round that could not even start (the database did not answer, say) is tried again this soon, not a day later. */
  const UNCOLLECTED_ROUND_AGAIN_MS = 10 * 60_000;
  let nextUncollectedRoundAt = 0;
  async function uncollectedPass() {
    if (!stripeConfigured() || Date.now() < nextUncollectedRoundAt) return;
    try {
      await collectUncollected();
      nextUncollectedRoundAt = Date.now() + UNCOLLECTED_ROUND_EVERY_MS;
    } catch (error) {
      nextUncollectedRoundAt = Date.now() + UNCOLLECTED_ROUND_AGAIN_MS;
      console.error("[uncollected] the daily round failed; it is tried again in ten minutes", error);
    }
  }
  /**
   * Once a day: a host with earnings ready who has given no sign of life for 30 days is reminded, and once more
   * after 60 (plans/79-silent-host-is-sent-her-earnings.md). This asks only the database.
   */
  let nextEarningsRemindersAt = 0;
  async function earningsRemindersPass() {
    if (Date.now() < nextEarningsRemindersAt) return;
    try {
      await writeEarningsReminders(new Date());
      nextEarningsRemindersAt = Date.now() + UNCOLLECTED_ROUND_EVERY_MS;
    } catch (error) {
      nextEarningsRemindersAt = Date.now() + UNCOLLECTED_ROUND_AGAIN_MS;
      console.error("[earnings reminders] the daily round failed; it is tried again in ten minutes", error);
    }
  }
  /**
   * Once a day, in a loop of its own (it asks the European Central Bank, and that must never delay closing a room or
   * the money work): the day's rates are fetched for the rough "about" figure beside a price in another money
   * (plans/182-a-hosts-own-currency.md, part 13). When the bank could not be reached it is tried again in ten
   * minutes. The round says in one line of its own what it did.
   */
  let nextDayRatesAt = 0;
  async function dayRatesPass() {
    if (Date.now() < nextDayRatesAt) return;
    try {
      const did = await fetchDayRates(new Date());
      nextDayRatesAt = Date.now() + (did === "unreachable" ? UNCOLLECTED_ROUND_AGAIN_MS : UNCOLLECTED_ROUND_EVERY_MS);
    } catch (error) {
      nextDayRatesAt = Date.now() + UNCOLLECTED_ROUND_AGAIN_MS;
      console.error("[rates] the daily round failed; it is tried again in ten minutes", error);
    }
  }
  /**
   * About once a minute, in a loop of its own (it asks Stripe, and that must never delay closing a room or the money
   * work): Stripe is asked about each host whose payout account is not ready yet and whose turn it is, so that her
   * hours go live by themselves when Stripe approves her (plans/175-hours-live-when-stripe-approves.md).
   */
  const PAYOUTS_READY_EVERY_MS = 60_000;
  let nextPayoutsReadyAt = 0;
  async function payoutsReadyPass() {
    if (!stripeConfigured() || Date.now() < nextPayoutsReadyAt) return;
    nextPayoutsReadyAt = Date.now() + PAYOUTS_READY_EVERY_MS;
    await refreshWaitingPayouts(new Date());
  }
  /**
   * Once a day: a host in the United States who has given no sign of life for 45 days, with no money waiting and no
   * pause, gets one email (plans/170-quiet-host-email.md). This asks only the database, and writes nothing while
   * there is no postal address.
   */
  let nextQuietHostEmailsAt = 0;
  async function quietHostEmailsPass() {
    if (Date.now() < nextQuietHostEmailsAt) return;
    try {
      await writeQuietHostEmails(new Date());
      nextQuietHostEmailsAt = Date.now() + UNCOLLECTED_ROUND_EVERY_MS;
    } catch (error) {
      nextQuietHostEmailsAt = Date.now() + UNCOLLECTED_ROUND_AGAIN_MS;
      console.error("[quiet hosts] the daily round failed; it is tried again in ten minutes", error);
    }
  }
  /**
   * The weekly payment (plans/209-paid-automatically-every-week.md): every ten minutes, in a loop of its own, so it
   * never waits behind the daily round. A host whose Tuesday 4:00 AM has come gets her payment at the next look.
   * While no start day is set (src/lib/payments/weekly-moment.ts), a look does nothing.
   */
  const WEEKLY_LOOK_EVERY_MS = 10 * 60_000;
  let nextWeeklyLookAt = 0;
  async function weeklyPass() {
    if (!stripeConfigured() || Date.now() < nextWeeklyLookAt) return;
    nextWeeklyLookAt = Date.now() + WEEKLY_LOOK_EVERY_MS;
    await collectWeekly().catch((error) => console.error("[weekly payment] the look failed; the next one comes in ten minutes", error));
  }
  let uncollectedReruns = 0;
  async function uncollectedRerunPass() {
    if (!stripeConfigured()) return;
    if (uncollectedReruns++ % 12 !== 0) return;
    await rerunUnfinishedTries().catch((error) => console.error("[uncollected] running unfinished tries again failed; will retry", error));
  }
  let uncollectedTellings = 0;
  async function uncollectedTellPass() {
    if (uncollectedTellings++ % 12 !== 0) return;
    await tellOfCollections().catch((error) => console.error("[uncollected] telling hosts what was sent failed; will retry", error));
  }

  /**
   * The details of a person who deleted their own account are removed (plans/45-phone-apps/19c), in a loop of its
   * own: it asks Stripe to remove ID pictures and saved cards, and that must never delay closing a room or the money
   * work. Once a day at a fixed hour, and when the helper starts: every such account from 29 days after its deletion
   * gets a round, until nothing is kept for it any more. (A fixed hour, not a day after the last round ended: the
   * promise to the person is counted in days.) A round that could not even start is tried again in ten minutes.
   * (Without Stripe's key the round still runs: what Stripe has to confirm then simply stays open.)
   */
  let nextWipeRoundAt = 0;
  async function wipePass() {
    if (Date.now() < nextWipeRoundAt) return;
    try {
      await wipeDeletedAccounts(new Date());
      // In the same daily round: an ID that was kept when its account was deleted (the account was paused, or a
      // report from a paying customer was open) is let go once nothing holds it any more (plans/86, decision 11).
      await letGoKeptClaims(new Date());
      nextWipeRoundAt = nextWipeRoundAfter(new Date()).getTime();
    } catch (error) {
      nextWipeRoundAt = Date.now() + UNCOLLECTED_ROUND_AGAIN_MS;
      // Never the error itself: a database error can carry the statement's values.
      console.error(`[wiping] the daily round failed (${error instanceof Error ? error.name : "unknown error"}); it is tried again in ten minutes`);
    }
  }

  /** Sending emails runs beside the main pass, so a slow sending service never delays closing a room or the money work. */
  async function sendPass() {
    await deliverEmails(new Date()).catch((error) => console.error("[email] delivery failed; will retry", error));
  }

  /**
   * Connected calendars (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md), in a loop of their
   * own, about twice a minute: a call that was booked, moved or cancelled is written into, moved in or removed
   * from the calendar of each of its people who connected one. It asks Google, and a slow Google must never delay
   * closing a room, the money work or an email. With nobody connected it asks the database one question and
   * Google nothing.
   */
  let calendarPasses = 0;
  async function calendarPass() {
    if (calendarPasses++ % 6 !== 0) return;
    await runCalendarRound(new Date()).catch((error) => console.error(`[calendar] the round failed (${error instanceof Error ? error.name : "unknown error"}); will retry`));
  }

  /**
   * "Tell me when a time opens" (plans/149-tell-me-when-a-time-opens.md): every five minutes, a look at each host
   * somebody waits for. In a loop of its own: working out open times for many people must never hold up a room or
   * the money work.
   */
  let waitPasses = 0;
  async function waitPass() {
    if (waitPasses++ % 60 !== 0) return;
    await runWaitRound(new Date()).catch((error) => console.error(`[time waits] the round failed (${error instanceof Error ? error.name : "unknown error"}); will retry`));
  }

  /**
   * "She is available now" for the people who marked hours (plans/160-available-now-in-my-hours.md): every
   * minute, a look at the hosts who are available now and have somebody waiting. In a loop of its own, like
   * the look above.
   */
  let nowPasses = 0;
  async function nowPass() {
    if (nowPasses++ % 12 !== 0) return;
    await runNowRound(new Date()).catch((error) => console.error(`[available now] the round failed (${error instanceof Error ? error.name : "unknown error"}); will retry`));
  }

  /**
   * Notifications for phones are handed to the outside service in a loop of their own: an alert for someone who
   * asks for a call now lives two minutes, and a slow email service must never use that time up.
   */
  async function phonePass() {
    await deliverPhoneNotices(new Date()).catch((error) => console.error("[phone notices] sending failed; will retry", error));
    await checkPhoneReceipts(new Date()).catch((error) => console.error("[phone notices] asking for receipts failed; will retry", error));
  }

  /**
   * The pictures of diaries are checked in a loop of their own: a slow checking service never
   * delays closing a room or the money work. The heavy part of Connect's own checker runs in a
   * thread of its own on top of that (src/lib/projects/checks/own.ts).
   */
  async function picturePass() {
    await runPictureRound().catch((error) => console.error("[pictures] the checking round failed; will retry", error));
  }

  // "npm run worker -- --once" does a single pass and exits. Handy for testing.
  if (process.argv.includes("--once")) {
    await tick();
    await pass();
    await remindPass();
    await sendPass();
    await phonePass();
    await testPass();
    await picturePass();
    await followPass();
    await disputePass();
    await uncollectedPass();
    await weeklyPass();
    await earningsRemindersPass();
    await dayRatesPass();
    await quietHostEmailsPass();
    await payoutsReadyPass();
    await uncollectedRerunPass();
    await uncollectedTellPass();
    await wipePass();
    await calendarPass();
    await waitPass();
    await nowPass();
    await autoPauseRound;
    process.exit(0);
  }

  console.log("[closer] running");
  let stopping = false;
  process.on("SIGINT", () => (stopping = true));
  process.on("SIGTERM", () => (stopping = true));

  const sleep = () => new Promise((resolve) => setTimeout(resolve, TICK_MS));
  async function loop(name: string, work: () => Promise<void>) {
    while (!stopping) {
      try {
        await work();
      } catch (err) {
        console.error(`[${name}] pass failed; will retry`, err);
      }
      await sleep();
    }
  }
  await Promise.all([loop("closer", tick), loop("jobs", pass), loop("reminders", remindPass), loop("email", sendPass), loop("phone notices", phonePass), loop("connection tests", testPass), loop("pictures", picturePass), loop("follows", followPass), loop("disputes", disputePass), loop("uncollected", uncollectedPass), loop("weekly payment", weeklyPass), loop("earnings reminders", earningsRemindersPass), loop("rates", dayRatesPass), loop("quiet hosts", quietHostEmailsPass), loop("payouts ready", payoutsReadyPass),loop("uncollected tries", uncollectedRerunPass), loop("uncollected notices", uncollectedTellPass), loop("wiping", wipePass), loop("calendars", calendarPass), loop("time waits", waitPass), loop("available now", nowPass)]);
  // A round of pauses that is under way is finished before the helper exits.
  await autoPauseRound;
  process.exit(0);
}

main();
