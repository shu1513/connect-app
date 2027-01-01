/**
 * The page after a call, for the phone app (plans/45-phone-apps/10-after-a-call.md): what the
 * website's page /calls/[id]/results shows one of the call's two people, from the very same
 * reading (src/lib/call-page/results.ts) and with the very same sentences
 * (src/lib/call-page/results-words.ts).
 *
 * The answer is built field by field. No account id travels. Connect's fee, the host's share and
 * its payout are in the host's answer only. Nothing about a host's project or a tip is read for
 * it, nothing about asking for a refund, and no message that went with a refund.
 * (A refund is its own answer, from its own address: refund.ts.)
 */
import "server-only";
import { bookedParts, byHandSaid, cancelledParts, ENGLISH_AFTER_CALL, emailWhenOnlineSaid, emailWhenOnlineSmallSaid, endedNowByOf, endedNowParts, endedOldParts, followingSaid, nextBookedCut, nextSentSaid, nextTitleSaid, ratedSaid, rateHintSaid, rateNotYetSaid, rateSureSaid, rateTitleSaid, recordForTwoSaid, starsSaid } from "@/lib/call-page/after-call";
import { endMoneyFor, endMoneySaid } from "@/lib/call-page/end-words";
import { afterCallSaid, endSaid } from "@/lib/call-page/ended-said";
import { hasEndedScreen } from "@/lib/call-page/ended";
import { gatherNextCall } from "@/lib/call-page/next-call";
import { receiptSaid } from "@/lib/call-page/receipt-said";
import { gatherResults } from "@/lib/call-page/results";
import { callNowRuns, moneyLine, receiptSaysTogether, receiptWords, RESULTS_WORDS } from "@/lib/call-page/results-words";
import { callTitle, youAreWords } from "@/lib/call-page/words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { forFutureCallsSaid } from "@/lib/home/notes-words";
import { notesWithSaid } from "@/lib/home/person-words";
import { words } from "@/words/areas";
import { messageToSaid } from "@/lib/home/home-host-words";
import { currentSplit } from "@/lib/payments/actions";
import { NOTE_MAX } from "@/lib/people/contacts";
import { hostSaidIn } from "@/lib/membership/host-said";
import { inviteAskFacts } from "@/lib/membership/after-call";
import { INVITE_MESSAGE_MAX } from "@/lib/membership/invite-message";
import { comingDatedNotes } from "@/lib/people/dated-notes";
import { owedPaymentOf } from "@/lib/payments/owing";
import { hasBlocked } from "@/lib/follows/follows";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { blockFactsBetween } from "@/lib/safety/block-facts";
import { idChoiceShownFor } from "@/lib/safety/id-offer";
import { isLowRating } from "@/lib/ratings/rules";
import { hostProfileSaidIn } from "@/lib/profiles/host-profile-said";
import { blockAgainSaid, blockAgainWhatSaid, blockLabelSaid, blockWhatSaid, byName, NOTHING_BETWEEN, reportOrBlockSaid } from "@/lib/safety/block-words";
import { reportPersonSaid } from "@/lib/safety/report-words";
import { blockSaidIn, reportSaidIn } from "@/lib/safety/said";
import { conversationsOn } from "@/lib/safety/switches";
import { detailsRemoved } from "./calls";
import { datedNotesPart } from "./dated-notes";
import { callNoteFor, named, namedInside } from "./people";
import { mayInApp } from "./rules";
import type { CallNote } from "@/lib/home/we-talked";
import type { AppReceipt, AppResults, AppSwitches } from "./types";

/** Of her notes about this customer: this call's own (null when it has none: missed or cancelled), and their calls before it. */
function callNotesOf(calls: CallNote[], callId: string) {
  const own = calls.find((one) => one.hosted && one.callId === callId) ?? null;
  return { own: own ? callNoteFor(own) : null, earlier: own ? calls.filter((one) => one.startsAt < own.startsAt).map(callNoteFor) : [] };
}

/**
 * The results of one call, for one of its two people; null for anyone else, whether or not the
 * call exists. It only reads. `switches`: what is on for the apps, for the one sentence that
 * names a membership only while memberships are (what blocking ends). `language`: the asker's, for the receipts,
 * the line about the money and the call's title (plans/171, piece 2o); an address that hands none gets English.
 * The stars, "Next call with …", the follow box and how the call ended are said in it too (piece 2n), and so is
 * what only a host reads of her money (part 3, piece 3k), and her notes, and "Report" and "Block" (part 4, piece
 * 4g). English still: her invitation to her membership (part 4).
 */
export async function resultsFor(person: { id: string; paused?: boolean }, callId: string, now: Date, switches: AppSwitches, options: { /** The app comes from the call screen and asks whether "Next call with …" is first (plans/157). */ next?: boolean } = {}, language: Language = ENGLISH): Promise<AppResults | null> {
  // Never as the founder: the founder's view of a call that is not her own stays on the website.
  const results = await gatherResults(person.id, callId, now, { founder: false });
  if (!results || results.role === "admin") return null;
  const { call, role, otherName, rating, follow, hostProfile } = results;
  const { result } = results.attendance;
  const said = afterCallSaid(language);
  const W = said.after;
  const blocking = blockSaidIn(language);
  // A call ended with "End call now": the rule its charge follows, in the asker's language. (Null where the reading
  // says nothing of it: a refund request the app answered by itself says in its own notice that nothing is charged.)
  const ends = endSaid(language);
  const endedMoney = results.endMoney === null ? null : endMoneySaid(ends, role, endMoneyFor(call), { host: results.nameOf.get(call.hostId) ?? ends.names.theHost, customer: results.nameOf.get(call.customerId) ?? ends.names.theCustomer });
  // "My next call with Maya is on [the day and time]": the app writes the moment itself, between the two halves.
  const coming = nextBookedCut(said, otherName);
  // "Next call with …" (plans/157): asked for once, by an app that comes from the call screen. The same reading
  // as the website's screen; memberships only where they are on for the apps.
  const found = options.next ? await gatherNextCall(person, results, {}, now, { membership: switches.memberships !== "off" }) : null;
  // What "Invite Sam to my membership" asks first, in place (plans/195-invite-with-a-message.md): what her members pay and get.
  const inviteFacts = results.invite?.kind === "invite" && !person.paused && mayInApp(switches.memberships, "host_sell") ? await inviteAskFacts(person.id) : null;
  const next: AppResults["next"] =
    found === null
      ? undefined
      : found.stand === "show"
        ? { handle: found.profile.handle, title: nextTitleSaid(said, found.profile.displayName), skip: W.nextSkip, sent: nextSentSaid(said, found.profile.displayName), ...(found.ordinary ? { length: found.ordinary.chosen } : {}), ...(found.member ? { mlength: found.member.chosen } : {}) }
        : found.stand === "wait"
          ? { wait: true }
          : null;

  // The receipt's sentences in the asker's language.
  const receiptSentences = receiptSaid(language);
  const forTwo = recordForTwoSaid(said, result, results.receipts.some((receipt) => receiptSaysTogether(receipt.payment)), true);
  const receipts: AppReceipt[] = results.receipts.map((receipt) => {
    // Connect's fee and the host's share are worked out for the host alone: a customer's receipt is written without them.
    const written = receiptWords({ ...receipt, role, memberCall: results.payment?.kind === "member_call", billing: call.billing, split: role === "host" ? currentSplit(receipt.payment) : { feeCents: 0, hostShareCents: 0 } }, receiptSentences);
    return {
      title: written.title,
      headline: written.headline,
      // One sentence in parts: the amount stressed, the moment for the phone to write.
      toBe: written.toBe,
      small: [written.amountLater, written.closedNote].flatMap((line) => (line ? [line] : [])),
      rows: written.rows,
      warnings: written.warnings,
      givenBack: written.refunds.map((line) => line.words),
    };
  });
  // "Report" and "Block" are the screen of three choices for a call that has it. A cancelled call has none (nor has
  // one that is not over yet): for it the report form and the block step are offered here, as on the website's page.
  const choices = hasEndedScreen(call, now);
  const otherId = role === "host" ? call.customerId : call.hostId;
  // Someone whose details have been removed can be neither reported nor blocked nor written to; and nobody writes
  // across a block, whoever made it (a report blocks too). So those are not offered (plans/61-walk-findings.md).
  const [gone, blocked] = await Promise.all([detailsRemoved(otherId), isBlockedEitherWay(person.id, otherId)]);
  // The one page after a call (plans/153): the line about the money, from the website's own function, over the
  // call's real charges only; and "Report" and "Block" for every call, with what the website's page asks before a block.
  const money = moneyLine({
    role,
    payments: results.receipts
      .filter((receipt) => receipt.ordinary)
      .map((receipt) => ({ payment: receipt.payment, hostShareCents: role === "host" ? currentSplit(receipt.payment).hostShareCents : 0, monthFrozen: receipt.monthFrozen, toCard: receipt.toCard.length > 0 })),
  }, receiptSentences);
  const other = role === "host" ? "customer" : "host";
  // A block that stands can be made again: that tries once more to cancel the calls still to come, and is safe.
  const blockedByMe = gone ? false : await hasBlocked(person.id, otherId);
  // What stands between the two right now: the question before a block says only that (plans/203, part D).
  const blockFacts = gone ? NOTHING_BETWEEN : await blockFactsBetween(person.id, otherId, now, role === "host" ? "customer" : "host", switches.memberships !== "off");
  // A host's ID choice, on the screen of the call with the second person she blocked or reported (plans/203, part B).
  // (Not for a paused host: the Hosting address that saves it is for an account that is not paused.)
  const idChoice = role === "host" && !person.paused && (await idChoiceShownFor(person.id, otherId)) ? hostProfileSaidIn(language) : null;
  // After a booked call that one of the two ended with "End call now", "Report" and "Block" stand in front, as on the website.
  const front = call.billing === "host" && call.endedNowBy !== null;

  return {
    id: call.id,
    role,
    title: W.title,
    // ("Call with Maya" stands in the area "call", as the title of the call's page: read from there.)
    who: callTitle(words(language, "call"), otherName, language),
    // (No screen of the apps draws this one after a call; they only ask that it is there. So it is no sentence of an area.)
    roleWords: youAreWords(role),
    booked: bookedParts(said, call, results.addedMinutes, now),
    // The way to the step that pays what is owed for a call that was paid for afterwards (plans/85, decision 8), as on the website's page.
    ...(role === "customer" && call.payAfter && (await owedPaymentOf(call.id))?.status === "awaiting_payment" ? { payOwed: { label: W.payOwed } } : {}),
    rating:
      !rating
        ? null
        : rating.mine !== null
          ? {
              state: "given",
              words: ratedSaid(said, otherName, rating.mine),
              // The stars as shapes, and until when another can be pressed (plans/157).
              stars: rating.mine,
              // Over the stars, in the question's place: what was given. (An app draws whatever title it is sent.)
              title: ratedSaid(said, otherName, rating.mine),
              labels: [1, 2, 3, 4, 5].map((stars) => starsSaid(said, stars)),
              changeUntil: rating.canChange && rating.changeUntil ? rating.changeUntil.toISOString() : null,
            }
          : rating.state === "open"
            ? {
                state: "open",
                title: rateTitleSaid(said, otherName),
                hint: rateHintSaid(said, otherName),
                // (`sure`, `send` and `no` are for an app from before plans/157, which asks once more before it sends.)
                choices: [1, 2, 3, 4, 5].map((stars) => ({ stars, label: starsSaid(said, stars), sure: rateSureSaid(said, otherName, stars) })),
                send: W.rateSend,
                no: W.rateNo,
              }
            : rating.state === "not_yet"
              ? // (`soon`: the app shows nothing for that second or two and asks again; the words are for a copy of the app from before that.)
                { state: "not_yet", words: rateNotYetSaid(said, rating.why === "running" ? "running" : "record"), ...(rating.soon ? { soon: true } : {}) }
              : // Not for a cancelled call or one ended with the earlier button: nothing was ever promised there.
                call.cancelledAt || results.oldStop
                ? null
                : rating.state === "too_late"
                  ? { state: "too_late", words: W.rateTooLate }
                  : rating.state === "never" && result.status !== "in_progress"
                    ? { state: "never", words: W.rateNever }
                    : null,
    // Her notepad about the customer, each word from the area that wrote it first: "My notes on Sam" ("person"), the hint and "Nothing was saved…" ("host-requests"), "Save" ("account").
    note: results.note?.allowed ? { title: notesWithSaid(words(language, "person"), otherName, language), hint: words(language, "host-requests").noteHint, text: results.note.text, max: NOTE_MAX, save: words(language, "account").save, notSaved: words(language, "host-requests").noteNotSaved } : null,
    // The call's start, with her notes: a touch on them writes this day as a line to type under (plans/139, rule 7).
    ...(results.note?.allowed ? { callAt: call.startsAt.toISOString() } : {}),
    // For an app that knows a note for each call (plans/164, rule 12): this call's own, and their calls before it.
    ...(results.notes ? { callNotes: callNotesOf(results.notes.calls, call.id), ownNoteHint: forFutureCallsSaid(words(language, "notes"), otherName, language) } : {}),
    // Her notes with a date about this customer: an app from before plans/139 still has the small form for them, under the notepad and only with it (plans/69, part 6).
    datedNotes: results.note?.allowed ? datedNotesPart(otherName, (await comingDatedNotes(person.id, [call.customerId], now)).get(call.customerId) ?? [], language) : null,
    // Inviting this customer right after the call (plans/124): only where a host may sell her membership in the apps,
    // and never offered to a paused host (the step would be refused).
    // In the asker's language (plans/171, part 4, piece 4d: the area "host-membership"). A customer without a name
    // is called by the stand-in of the language the button's sentence is said in.
    invite:
      results.invite && results.invite.kind !== "create" && mayInApp(switches.memberships, "host_sell")
        ? results.invite.kind === "invited"
          ? { kind: "invited", words: hostSaidIn(language).invitedOpen(results.invite.expiresAt) }
          : person.paused
            ? null
            : { kind: "invite", button: hostSaidIn(language).invite((inside) => named(otherName, "customer", inside).inWords), hours: results.invite.week === null ? null : { week: results.invite.week, name: named(otherName, "customer", language).inWords }, ask: inviteFacts ? { ...hostSaidIn(language, inviteFacts.currency).inviteAsk((inside) => named(otherName, "customer", inside).inWords, inviteFacts.monthlyCents, inviteFacts.minutes), max: INVITE_MESSAGE_MAX } : null }
        : null,
    // For a host who has no membership yet, after a good call: the button that opens the form of her first one in
    // place (plans/199-first-membership-after-a-call.md). A part of its own, sent only where there is such a box: an
    // app from before it reads nothing of it. Where she may sell in the apps, and never to a paused host.
    ...(results.invite?.kind === "create" && !person.paused && mayInApp(switches.memberships, "host_sell")
      ? { createMembership: { button: hostSaidIn(language).offerAfterCall((inside) => named(otherName, "customer", inside).inWords), title: hostSaidIn(language).myMembership, notNow: words(language, "app").notNow, ...(results.invite.above ? { above: true } : {}) } }
      : {}),
    // (Nothing while the follow that comes by itself is still to come: "Unfollow" on her page is the way out. The founder, 21 December 2026.)
    follow:
      follow && follow.box !== "to-come" && hostProfile
        ? {
            handle: hostProfile.handle,
            box: follow.box,
            words: follow.box === "following" ? followingSaid(said, otherName) : null,
            standing: follow.box === "following" ? said.follow.following : null,
            button: follow.box === "following" ? said.follow.unfollow : said.follow.follow,
            online: follow.askEmail ? { label: emailWhenOnlineSaid(said, otherName), small: emailWhenOnlineSmallSaid(said) } : null,
          }
        : null,
    // By role: a host's sentence never says that she was reported (`endMoneySaid`).
    ended: call.safetyEndedAt && results.endedBy ? endedNowParts(said, endedNowByOf(call, person.id, results.nameOf), call.safetyEndedAt, endedMoney) : results.oldStop && call.safetyEndedAt ? endedOldParts(said, call.safetyEndedAt) : null,
    // (Who cancelled is written on the call in English; a call that names nobody the sentences know keeps its old words.)
    cancelled: call.cancelledAt
      ? (cancelledParts(said, { cancelledAt: call.cancelledAt, cancelledBy: call.cancelledBy, cancelledLate: call.cancelledLate }) ?? RESULTS_WORDS.cancelled({ cancelledAt: call.cancelledAt, cancelledBy: call.cancelledBy, cancelledLate: call.cancelledLate }))
      : null,
    // Never offered any more: "Next call with …" comes before this screen (the founder, 21 December 2026). The part stays, for apps from before it.
    bookAgain: null,
    ...(next === undefined ? {} : { next }),
    // `words` is what an app from before plans/171 draws, followed by a space and the moment: the sentence's beginning
    // in the asker's language where the moment ends the sentence, in English where it does not (so that such an app
    // never shows half a sentence, and never nothing). `parts` is the whole sentence for an app that knows it.
    coming: results.nextBooked
      ? { words: coming.after.trim() === "" && coming.before.trim() !== "" ? coming.before.trimEnd() : nextBookedCut(ENGLISH_AFTER_CALL, otherName).before.trimEnd(), parts: coming, at: results.nextBooked.startsAt.toISOString(), call: results.nextBooked.id }
      : null,
    // "Write to …", on the website's own condition (not after an old "End call and report", not for a cancelled
    // call, and only while messages are on), and only while messages are on for the apps
    // (plans/45-phone-apps/17b-messages-between-two-people.md, decision 10).
    // (Only for the host since plans/157, part 3: a customer has "Message" on her page.)
    // ("Message Sam", in the asker's language: plans/171, part 4, piece 4e. The words of the box "Follow up", the area "home-host".)
    write: role === "host" && !gone && !blocked && !results.oldStop && !call.cancelledAt && switches.messages && (await conversationsOn()) ? messageToSaid(words(language, "home-host"), namedInside(otherName, role === "host" ? "customer" : "host"), language) : null,
    // ("Report" and "Block" in the asker's language: plans/171, part 4, piece 4g. The areas "report", "block" and "block-terms".)
    afterEnd: choices && !gone ? { label: reportOrBlockSaid(blocking, otherName) } : null,
    report: choices || gone ? null : { label: reportPersonSaid(reportSaidIn(language), otherName) },
    // The question before blocking is the app's own sentence about what blocking ends (plans/45-phone-apps/09a, decision 2).
    block: choices || gone ? null : { label: blockLabelSaid(blocking, otherName), sure: blockWhatSaid(blocking, byName(otherName), role === "host" ? "customer" : "host", blockFacts), yes: blocking.own.yes, no: blocking.shared.notNow },
    receipts,
    free: receipts.length === 0 ? W.free : null,
    // The record, as the two people need it (the founder, 21 December 2026): nothing while it is complete, but the
    // time together where no receipt says it. Each one's own time and when each was connected stay on the website,
    // for the founder.
    record: {
      label: forTwo.label,
      note: forTwo.note,
      // Why a record needs review is the founder's to read; the two people are told that somebody looks at it.
      byHand: result.reasons.length > 0 ? byHandSaid(said) : null,
      totals: forTwo.together ? [{ label: receiptSentences.receipt.timeTogether, value: forTwo.together }] : [],
      small: null,
    },
    periods: null,
    summary: {
      when: { at: call.startsAt.toISOString(), minutes: Math.max(1 / 60, (call.endsAt.getTime() - call.startsAt.getTime()) / 60_000), ...(callNowRuns(call, now) ? { noLength: said.small.noLength } : {}) },
      // (Not what the call cost a customer: the founder, 21 December 2026. It is under "Details".)
      money: money && !money.quiet ? money.words : null,
      details: said.call.rowDetails,
      open: Boolean(money?.open),
      more: W.more,
      actions: gone
        ? null
        : {
            front,
            // After 1 or 2 stars the two also stand right under the stars (plans/203, part A); "Block" not for someone who has blocked.
            under: !front && isLowRating(rating?.mine ?? null) ? { block: !blockedByMe } : null,
            report: reportPersonSaid(reportSaidIn(language), otherName),
            block: {
              label: blockedByMe ? blockAgainSaid(blocking, otherName) : blockLabelSaid(blocking, otherName),
              sure: blockedByMe ? blockAgainWhatSaid(blocking, byName(otherName), other) : blockWhatSaid(blocking, byName(otherName), other, blockFacts),
              yes: blocking.own.yes,
              no: blocking.shared.notNow,
            },
          },
    },
    idChoice: idChoice ? { title: idChoice.said.verifiedTitle, label: idChoice.said.verifiedLabel, save: idChoice.smallSave } : null,
  };
}
