/**
 * The screen after "End call now" (plans/51-end-call-now.md, decision 19): who ended the call,
 * what that means for the money, and the three choices, "Report", "Block" and "Neither". One
 * reading for the website's page (/calls/[id]/ended) and for the phone app's screen. It only reads.
 */
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Call } from "@/db/schema";
import { roomClosesAt } from "@/lib/calls";
import { hasBlocked } from "@/lib/follows/follows";
import { callForParticipant } from "@/lib/payments/access";
import { ordinaryPayments } from "@/lib/payments/take";
import { myRating, ratingViewOf } from "@/lib/ratings/ratings";
import { blockFactsBetween, blockWebFactsBetween } from "@/lib/safety/block-facts";
import { blockWhatWebSaid } from "@/lib/safety/block-web";
import { blockAgainSaid, blockAgainWhatSaid, blockedSaid, blockLabelSaid, blockWhatSaid, byName } from "@/lib/safety/block-words";
import { noMoneyButSaid, noMoneySaid, reportPersonSaid, reportWhatSaid } from "@/lib/safety/report-words";
import { blockSaidIn, blockWebSaidIn, reportSaidIn } from "@/lib/safety/said";
import { mayReportStandIn } from "@/lib/safety/stand-in";
import { answeredByItself, autoAfterEnd } from "@/lib/quality-member/words";
import { endedBySaid, endMoneyFor, endMoneySaid, endRateSaid, reportIsNotMoneyFor } from "./end-words";
import { endSaid } from "./ended-said";
import { refundSaid } from "./refund-said";
import { APP_NAME } from "@/lib/home/app-name";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";

export type EndedScreen = {
  callId: string;
  role: "host" | "customer";
  /** The other person: who "Block" blocks. Never sent to the phone app, which names only the call. */
  otherId: string;
  otherName: string;
  /** The room is written down as closed (the video service has confirmed that both are out). */
  closed: boolean;
  title: string;
  /** Who ended the call, and what that means for the money. */
  lines: string[];
  what: string;
  /** `money`: for the customer of a call that is charged, that a report does not change the charge; with the one exception, where he may report that someone else took the call. Null for everyone else. */
  report: { label: string; what: string; money: string | null };
  /** `done`: the block stands; `doneWords` says so, and nothing more (whether every call still to come was cancelled is said when the block is made). */
  block: { label: string; what: string; done: boolean; doneWords: string };
  neither: { label: string; what: string };
  /** That the call can be rated on its page (decision 27). Null when it cannot, or this person has rated it. */
  rate: string | null;
  /**
   * The stars, on this screen itself (plans/125-stars-at-once.md; the founder, 14 December 2026: they come the
   * moment a call ends). "open": to be given now. "soon": they only wait for both to have disconnected, and the
   * screen asks again by itself. Null when this person has rated the call, or it cannot be rated (yet).
   */
  stars: "open" | "soon" | null;
};

/**
 * Whether a call has this screen at all: it was not cancelled, and it is over (ended with the call's button, or its
 * room has closed by itself). Asked here and by the phone app's results screen, which leads to the three choices
 * only for a call that has them (plans/45-phone-apps/10-after-a-call.md, decision 3).
 */
export function hasEndedScreen(call: Pick<Call, "cancelledAt" | "safetyEndedAt" | "startsAt" | "endsAt">, now: Date): boolean {
  return !call.cancelledAt && (call.safetyEndedAt !== null || now >= roomClosesAt(call));
}

/**
 * Null for anyone who is not one of the call's two people. "not_ended" for a call that is still
 * going on, has yet to start, or was cancelled: there is nothing to say after its end.
 *
 * `forApp`: the reading is for the phone app, whose sentence about blocking names no contribution, and a
 * membership only while memberships are on for the apps (`blockWhatSaid`, the area "block-terms"). Without it the
 * sentence is the website's own (`blockWhatWebSaid`, the area "block-web-terms").
 *
 * `language`: the reader's (plans/171, piece 2n). Who ended the call, what that means for the money, "Neither" and
 * the line about the stars are said in it; so are "Report" and "Block" with every sentence about them (part 4,
 * piece 4g: the areas "report", "report-terms", "block" and "block-terms").
 */
export async function endedScreenFor(userId: string, callId: string, now: Date, forApp?: { memberships: boolean }, language: Language = ENGLISH): Promise<EndedScreen | "not_ended" | null> {
  const access = await callForParticipant(callId, userId);
  if (!access) return null;
  const { call, role } = access;
  if (!hasEndedScreen(call, now)) return "not_ended";
  const said = endSaid(language);
  const { ended } = said;
  const report = reportSaidIn(language);
  const blocking = blockSaidIn(language);

  const otherId = role === "host" ? call.customerId : call.hostId;
  const [customer] = await db.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, call.customerId));
  // A customer knows the host by the name on her page, and by nothing else: never by her account name.
  const [hostPage] = await db.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, call.hostId));
  const names = { host: hostPage?.displayName ?? said.names.theHost, customer: customer?.name ?? said.names.theCustomer };
  const otherName = role === "host" ? names.customer : names.host;

  const lines: string[] = [];
  let reportMoney: string | null = null;
  if (!call.safetyEndedAt) {
    // The room had closed by itself when the button was pressed: the call is charged as any call that ran to its end.
    lines.push(ended.alreadyOver);
  } else {
    lines.push(endedBySaid(said, call.safetyEndedBy === userId ? null : otherName, call.closedAt !== null));
    if (call.endedNowBy === null) {
      // Ended with the earlier button: its money waits for the founder, as it always did.
      if (call.pricePer15Cents > 0) lines.push(say(ended.decidedByPerson, { app: APP_NAME }, language));
    } else {
      // (A refund request the app answered by itself, plans/77: the call is not charged, whoever ended it.)
      const [request] = await db.select({ status: schema.refundRequests.status, decidedAs: schema.refundRequests.decidedAs, decidedBy: schema.refundRequests.decidedBy }).from(schema.refundRequests).where(eq(schema.refundRequests.callId, call.id));
      const byItself = answeredByItself(request);
      // (In the reader's language, as the rest of this screen: the area "refund-terms", plans/171, part 4, piece 4f.)
      const money = byItself ? autoAfterEnd(refundSaid(language)) : endMoneySaid(said, role, endMoneyFor(call), names);
      // While the call's own money is still to be taken, when that happens; once it is settled, where to read it.
      // (Every charge of the call counts: its own, and each stretch of added time the host accepted.)
      const settled = !(await ordinaryPayments(db, call.id)).some((payment) => payment.status === "held" || payment.status === "awaiting_payment");
      const kind = endMoneyFor(call);
      // (Where nothing is charged there is nothing to wait for.)
      if (money) lines.push(...(kind === "free_early" || byItself ? [money] : [money, settled ? ended.moneyDone : ended.moneyWhen]));
      // For the customer of a call that is charged: a report does not change the charge (plans/57-a-report-is-not-about-money.md).
      if (reportIsNotMoneyFor(role, call) && !byItself) reportMoney = noMoneySaid(report, "no");
    }
  }
  // The one exception (plans/62-stand-in-hosts.md, part 1, decision 10; plans/179, decision 4): the customer of a
  // call with a price, who may report that someone else took it, is told the rule itself: together for 3 minutes or
  // less, and he is not charged. However the call ended, and whether its money is still on hold or already taken
  // (it is then given back).
  if (role === "customer" && call.pricePer15Cents > 0 && (await mayReportStandIn(userId, call.id, now))) {
    reportMoney = noMoneyButSaid(report);
  }
  // Who is blocked, and the question before it, which says only what stands between these two (plans/203, part D):
  // the phone app's own, or the website's, which alone names a contribution.
  const blocked = role === "host" ? "customer" : "host";
  const who = byName(otherName);
  const blockWhat = forApp ? blockWhatSaid(blocking, who, blocked, await blockFactsBetween(userId, otherId, now, blocked, forApp.memberships)) : blockWhatWebSaid(blockWebSaidIn(language), blocking, who, blocked, await blockWebFactsBetween(userId, otherId, now, blocked));
  const blockDone = await hasBlocked(userId, otherId);
  const view = await ratingViewOf(call, now);
  const rating = view.state;
  const unrated = (await myRating(call.id, userId)) === null;
  const rate = (rating === "open" || rating === "not_yet") && unrated ? endRateSaid(said, otherName, rating === "open") : null;
  const stars = !unrated ? null : rating === "open" ? ("open" as const) : view.soon ? ("soon" as const) : null;

  return {
    callId: call.id,
    role,
    otherId,
    otherName,
    closed: call.closedAt !== null,
    title: ended.title,
    lines,
    what: ended.what,
    report: { label: reportPersonSaid(report, otherName), what: reportWhatSaid(report, otherName), money: reportMoney },
    // A block that stands can be made again: that tries once more to cancel the calls still to come, and is safe.
    block: { label: blockDone ? blockAgainSaid(blocking, otherName) : blockLabelSaid(blocking, otherName), what: blockDone ? blockAgainWhatSaid(blocking, who, blocked) : blockWhat, done: blockDone, doneWords: blockedSaid(blocking, otherName) },
    neither: { label: ended.neither, what: say(ended.neitherWhat, { name: otherName }, language) },
    rate,
    stars,
  };
}
