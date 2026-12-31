/**
 * The emails that report something that happened to a membership. Each is written in the same
 * database step as the thing it reports (see queueEmail), so none is lost or sent twice.
 *
 * Their links use the addresses fixed in the rulebook (plans/19-memberships.md, "How the parts
 * connect"). Those pages are built in part three; until then only the check scripts get these.
 *
 * Each email is written in the language of the person who RECEIVES it, whoever pressed the button and whatever
 * the helper is doing (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5d): the member's in
 * the member's, the host's in the host's. Their languages are read beside their time zones (`peopleOf`). What an
 * email says is in ./email-sentences.ts (the areas "membership-email" and "membership-email-terms"), picked and
 * filled in ./email-words.ts; here is who is written to, when, and under which key.
 *
 * An email's amounts are filled in here, when it is queued, in the money of what it is about
 * (plans/182-a-hosts-own-currency.md, part 7): a month's amount in the month's money, a member's own price in the
 * money it was agreed in, an invitation in the money of her offer. Whoever queues one hands that money over; without
 * it the amounts are US dollars, as they always were.
 */
import { membershipsFullyOnForApps, queueNotice } from "@/lib/notifications/phone-notices";
import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Membership, MembershipMonth } from "@/db/schema";
import { queueEmail } from "@/lib/email";
import { receiverLanguages } from "@/lib/receiver-language";
import { membershipEmailsIn } from "./email-said";
import type { MembershipEmails } from "./email-words";
import { agreedInOtherMoney } from "./locks";
import { ACCOUNT_PAUSE, ENDED_BY_DISPUTE, HOST_CALLS_PAUSE, percentOffOf } from "./rules";
import type { Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { words } from "@/words/areas";

type Writer = Pick<typeof db, "insert" | "select">;
type Person = { id: string; name: string; email: string; timeZone: string | null; language: string | null };

function appUrl(): string {
  return (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

const memberPage = (membership: Pick<Membership, "id">) => `${appUrl()}/memberships/${membership.id}`;
const payPage = (membership: Pick<Membership, "id">) => `${appUrl()}/memberships/${membership.id}/pay`;
/** Where a host's emails lead: her membership on her own page. */
const hostPage = () => `${appUrl()}/host#membership`;

/**
 * The host and the member of a membership, with the host's name as customers know it, and the emails as each of
 * the two reads them: `toMember()` in the member's language, `toHost()` in the host's. (Asked only for whom an
 * email is written to: the founder's list of open languages is read at most once, and only for someone who chose
 * another language than English.)
 */
async function peopleOf(tx: Writer, membership: Pick<Membership, "hostId" | "customerId">): Promise<{ host: Person; member: Person; hostName: string; toMember: () => Promise<MembershipEmails>; toHost: () => Promise<MembershipEmails>; /** The language the member is written to in. */ memberLanguage: () => Promise<Language> } | null> {
  const rows = await tx
    .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, timeZone: schema.user.timeZone, language: schema.user.language })
    .from(schema.user)
    .where(inArray(schema.user.id, [membership.hostId, membership.customerId]));
  const host = rows.find((row) => row.id === membership.hostId);
  const member = rows.find((row) => row.id === membership.customerId);
  if (!host || !member) return null;
  const [profile] = await tx.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, membership.hostId));
  const languages = receiverLanguages(tx);
  return { host, member, hostName: profile?.displayName ?? host.name, toMember: async () => membershipEmailsIn(await languages.of(member)), toHost: async () => membershipEmailsIn(await languages.of(host)), memberLanguage: () => languages.of(member) };
}

/** The monthly receipt: the amount is held now, when it will be taken, and that cancelling before then costs nothing. */
export async function queueReceiptEmail(tx: Writer, membership: Membership, month: MembershipMonth, offeredUntil: Date): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found || !month.endsAt) return;
  const { member, hostName } = found;
  const said = await found.toMember();
  await queueEmail(tx, { to: member.email, key: `month-receipt:${month.id}`, ...said.receipt(member, { host: hostName, totalCents: month.totalCents, currency: month.currency, minutes: month.includedMinutes, endsAt: month.endsAt, takenBy: offeredUntil, page: memberPage(membership) }) });
}

/** A monthly payment did not go through. Sent once for each try that failed. */
export async function queuePaymentFailedEmail(tx: Writer, membership: Membership, month: MembershipMonth, input: { failedTry: number | "lost"; needsAction: boolean; giveUpAt: Date; noCard?: boolean; triedAgain?: boolean }): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found) return;
  const { member, hostName } = found;
  const said = await found.toMember();
  const told = await queueEmail(tx, {
    to: member.email,
    key: `month-failed:${month.id}:${input.failedTry}`,
    ...said.paymentFailed(member, {
      host: hostName,
      totalCents: month.totalCents,
      currency: month.currency,
      why: input.failedTry === "lost" ? "hold_lost" : input.noCard ? "no_card" : input.needsAction ? "approve" : "refused",
      triesAgain: input.triedAgain !== false,
      giveUpAt: input.giveUpAt,
      payPage: payPage(membership),
    }),
  });
  // A payment that waits for the member, on their phones too, as often as the email (plans/45-phone-apps/12-notifications.md).
  if (told) await needsYouNotice(tx, membership, { key: `month-failed:${month.id}:${input.failedTry}`, variant: "pay", expiresAt: input.giveUpAt });
}

// The reason a membership carries when it was paused because one of its two accounts was paused (plans/53).
export { ACCOUNT_PAUSE };

/**
 * "Your membership needs you", on the member's phones (plans/45-phone-apps/12-notifications.md): a payment
 * that did not go through, the way to resume after a pause with an account, an offer of less time to
 * answer. Only while memberships are fully on for the apps: in the other positions nothing in the app
 * may say where to start paying again. Looked at again before it is sent.
 */
async function needsYouNotice(tx: Writer, membership: Membership, notice: { key: string; variant: string; expiresAt: Date | null }): Promise<void> {
  if (!(await membershipsFullyOnForApps(tx))) return;
  await queueNotice(tx, { to: membership.customerId, kind: "membership_needs_you", key: notice.key, aboutId: membership.id, variant: notice.variant, expiresAt: notice.expiresAt });
}

/** The membership is paused: why, and that it can be resumed. To the member, and to the host. */
export async function queuePausedEmail(tx: Writer, membership: Membership, reason: string): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found) return;
  const { member, host, hostName } = found;
  const key = `membership-paused:${membership.id}:${membership.period}`;
  // Why, as one whole sentence for each reason, to each of the two in their own words ("you cancelled it", "they
  // cancelled it"): the email's own sentences, which a test holds against the sentence the member's page says.
  // (What resuming gives is said as it will be: a member from before the money of her price changed comes back only
  // as someone who joins, plans/182, part 11.)
  // What she wrote for the member she chose to give way (plans/191, rule 2): said with a pause for "no room" only.
  const language = await found.memberLanguage();
  const wrote = reason === "no_room" && membership.giveWayNote ? say(words(language, "membership").pausedNote, { host: hostName, text: membership.giveWayNote }, language) : null;
  await queueEmail(tx, { to: member.email, key: `${key}:member`, ...(await found.toMember()).pausedMember(member, { host: hostName, reason, page: memberPage(membership), anew: await agreedInOtherMoney(tx, membership), wrote }) });
  // The host is paused for missed calls (plans/99-host-misses-calls.md), and this member's month had ended or was
  // only held. Only the member is written to: the host has her own email about her pause. Never why she is paused.
  if (reason === HOST_CALLS_PAUSE) return;
  await queueEmail(tx, { to: host.email, key: `${key}:host`, ...(await found.toHost()).pausedHost(host, { member: member.name, reason, hostPage: hostPage() }) });
}

/**
 * The pause of an account is over (plans/53): a membership that was paused with it can be resumed.
 * To the member, who alone can resume. `at` is the moment the pause was lifted, so that a later
 * pause and lift of the same account writes again.
 */
export async function queueCanResumeEmail(tx: Writer, membership: Membership, at: Date): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found) return;
  const { member, hostName } = found;
  // (What resuming gives is said as it will be, as in the pause email: a member from before the money of her price
  // changed comes back only as someone who joins, plans/182, part 14.)
  const told = await queueEmail(tx, { to: member.email, key: `membership-can-resume:${membership.id}:${at.getTime()}`, ...(await found.toMember()).canResume(member, { host: hostName, after: "account", page: memberPage(membership), anew: await agreedInOtherMoney(tx, membership) }) });
  if (told) await needsYouNotice(tx, membership, { key: `membership-can-resume:${membership.id}:${at.getTime()}`, variant: "resume", expiresAt: null });
}

/**
 * The host takes calls again (plans/99-host-misses-calls.md), to a member whose membership was paused meanwhile:
 * they can resume, which only they can do. `at` is the moment the pause was lifted.
 *
 * Nobody else is written to about her pause or its end (plans/155-away-pause-invitation-and-note.md, rule 6a; the
 * founder, 20 December 2026: "maybe Hanna was just on a flight with no wifi"). A member whose paid month runs
 * reads on her page and on his membership's page that she is not taking calls and that what he has not used
 * goes back to his card; the email that said so at the pause, and the one at its end, are gone.
 */
/**
 * A member paused because the host's hours had no room, and there is room again (plans/191, rule 3): one email for
 * each pause (the key carries the moment of the pause), to the member, who alone can resume. Whether it was
 * written: the caller marks the membership as told either way.
 */
export async function queueRoomBackEmail(tx: Writer, membership: Membership): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found) return;
  const { member, hostName } = found;
  const key = `membership-room-back:${membership.id}:${membership.pausedAt?.getTime() ?? 0}`;
  const told = await queueEmail(tx, { to: member.email, key, ...(await found.toMember()).roomBack(member, { host: hostName, page: memberPage(membership), anew: await agreedInOtherMoney(tx, membership) }) });
  if (told) await needsYouNotice(tx, membership, { key, variant: "resume", expiresAt: null });
}

export async function queueHostTakesCallsAgainEmail(tx: Writer, membership: Membership, at: Date): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found) return;
  const { member, hostName } = found;
  const key = `membership-host-takes-calls-again:${membership.id}:${at.getTime()}`;
  // (The same for a member whose price is in another money than her membership of today, plans/182, part 14.)
  const told = await queueEmail(tx, { to: member.email, key, ...(await found.toMember()).canResume(member, { host: hostName, after: "host_calls", page: memberPage(membership), anew: await agreedInOtherMoney(tx, membership) }) });
  if (told) await needsYouNotice(tx, membership, { key, variant: "resume", expiresAt: null });
}

/**
 * The membership has ended for good. To both. `memberNote` is more for the member alone (a cancellation within 14 days says what goes back and what stays paid for);
 * whoever hands it over has written it in the member's language (./fourteen-days.ts).
 *
 * `reason` is the text the database keeps, in English: each of the two reads it looked up in their own language.
 *
 * `hostMessage`: the few words the host sent with her own "End membership" (./end-message.ts); only the member reads them.
 *
 * A host is never told that a member has a bank dispute (plans/45-phone-apps/13b-a-hosts-memberships.md):
 * when that is the reason, her copy says neutral words in its place ("it could not go on"). The member's copy keeps the reason.
 */
export async function queueEndedEmail(tx: Writer, membership: Membership, reason: string, memberNote?: string, hostMessage: string | null = null): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found) return;
  const { member, host, hostName } = found;
  const key = `membership-ended:${membership.id}`;
  await queueEmail(tx, { to: member.email, key: `${key}:member`, ...(await found.toMember()).endedMember(member, { host: hostName, reason, note: memberNote, hostMessage, page: memberPage(membership) }) });
  await queueEmail(tx, { to: host.email, key: `${key}:host`, ...(await found.toHost()).endedHost(host, { member: member.name, reason: reason === ENDED_BY_DISPUTE ? null : reason, hostPage: hostPage() }) });
}

/** A pay-back has gone through at Stripe. `currency`: the money of the month it pays back. */
export async function queuePayBackEmail(tx: Writer, membership: Membership, refund: { id: string; amountCents: number; reason: string }, how: "card" | "by_hand" = "card", currency?: string): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found) return;
  const { member, hostName } = found;
  // Paid another way, because it could not go to the card (plans/127-paid-by-hand.md). Under a key of its own: a
  // pay-back that Stripe first confirmed and that then failed already has its "paid back to your card" email, and
  // this one must still be written. It is written once: a pay-back is closed by hand once.
  // (The pay-back's reason is a text the database keeps: the member reads it looked up, in their language.)
  await queueEmail(tx, {
    to: member.email,
    key: how === "by_hand" ? `month-payback-by-hand:${refund.id}` : `month-payback:${refund.id}`,
    ...(await found.toMember()).payBack(member, { host: hostName, amountCents: refund.amountCents, currency, reason: refund.reason, how, page: memberPage(membership) }),
  });
}

// ---------------------------------------------------------------------------
// Part 1b: how a membership comes to exist and what people do with it
// ---------------------------------------------------------------------------

async function handleOf(tx: Writer, hostId: string): Promise<string> {
  const [profile] = await tx.select({ handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  return profile?.handle ?? "";
}

/** The host invites someone. To the invited person, with the link that carries this invitation. */
export async function queueInvitedEmail(tx: Writer, membership: Membership, input: { inviteId: string; pricePer15Cents: number; /** The money of her offer. */ currency?: string; minutes: number; expiresAt: Date; /** The few words she sent with it, tidied already. */ message?: string | null }): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found) return;
  const { member, hostName } = found;
  const monthly = (input.pricePer15Cents * input.minutes) / 15;
  const link = `${appUrl()}/@${await handleOf(tx, membership.hostId)}/membership?invite=${input.inviteId}`;
  // "That is 70% off the regular price.": only against a regular price in the same money as her offer.
  const [regular] = await tx.select({ pricePer15Cents: schema.hostProfiles.pricePer15Cents, priceCurrency: schema.hostProfiles.priceCurrency }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, membership.hostId));
  const percentOff = regular && regular.priceCurrency === (input.currency ?? "usd") ? percentOffOf(input.pricePer15Cents, regular.pricePer15Cents) : null;
  await queueEmail(tx, {
    to: member.email,
    key: `membership-invited:${input.inviteId}`,
    // Never delivered after the invitation itself has run out.
    expiresAt: input.expiresAt,
    ...(await found.toMember()).invited(member, { host: hostName, minutes: input.minutes, monthlyCents: monthly, pricePer15Cents: input.pricePer15Cents, currency: input.currency, until: input.expiresAt, link, message: input.message ?? null, percentOff }),
  });
}

/** An invitation is over without a joining: taken back by the host (the person is told), or run out (both are told). */
export async function queueInvitationOverEmail(tx: Writer, membership: Membership, inviteId: string, how: "taken_back" | "ran_out"): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found) return;
  const { member, host, hostName } = found;
  await queueEmail(tx, { to: member.email, key: `membership-invite-over:${inviteId}:member`, ...(await found.toMember()).invitationOverMember(member, { host: hostName, how }) });
  if (how === "ran_out") await queueEmail(tx, { to: host.email, key: `membership-invite-over:${inviteId}:host`, ...(await found.toHost()).invitationOverHost(host, { member: member.name, hostPage: hostPage() }) });
}

/**
 * Someone joined, or came back after a pause. To the host (the member has the receipt). How she is paid for the
 * month is said in one of two ways: for a host whose customers' cards are charged in the host's own name
 * (plans/78, part 5) the month is one earning.
 */
export async function queueJoinedEmail(tx: Writer, membership: Membership, month: MembershipMonth, resumed: boolean): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found) return;
  const { member, host } = found;
  await queueEmail(tx, {
    to: host.email,
    key: `membership-joined:${month.id}`,
    ...(await found.toHost()).joined(host, { member: member.name, resumed, minutes: month.includedMinutes, totalCents: month.totalCents, currency: month.currency, ownAccount: Boolean(month.sellerCountry), hostPage: hostPage() }),
  });
}

/** The renewal is stopped, by the member or by the host. The member keeps the month they paid for. */
export async function queueRenewalStoppedEmail(tx: Writer, membership: Membership, by: "member" | "host", endsAt: Date, at: Date): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found) return;
  const { member, host, hostName } = found;
  const key = `membership-stopped:${membership.id}:${by}:${at.getTime()}`;
  await queueEmail(tx, { to: member.email, key: `${key}:member`, ...(await found.toMember()).renewalStoppedMember(member, { host: hostName, by, endsAt, page: memberPage(membership) }) });
  if (by === "member") await queueEmail(tx, { to: host.email, key: `${key}:host`, ...(await found.toHost()).renewalStoppedHost(host, { member: member.name, endsAt, hostPage: hostPage() }) });
}

/**
 * One side takes its stop back. To both, and saying how things really stand: if another stop is
 * still there (`left` names whose), the membership is still paused at the month's end.
 */
export async function queueRenewalBackEmail(tx: Writer, membership: Membership, by: "member" | "host", at: Date, left: "member" | "host" | "declined" | "offer_off" | null): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found) return;
  const { member, host, hostName } = found;
  const key = `membership-back:${membership.id}:${by}:${at.getTime()}`;
  await queueEmail(tx, { to: member.email, key: `${key}:member`, ...(await found.toMember()).renewalBackMember(member, { host: hostName, by, left, page: memberPage(membership) }) });
  await queueEmail(tx, { to: host.email, key: `${key}:host`, ...(await found.toHost()).renewalBackHost(host, { member: member.name, by, left, hostPage: hostPage() }) });
}

/** The host lowered the member price: this member pays less from their next month, for the same time. */
export async function queueLowerPriceEmail(tx: Writer, membership: Membership, input: { fromPricePer15Cents: number; toPricePer15Cents: number; /** The money of the two prices. */ currency?: string; minutes: number; offerVersion: number; openMonthCents: number | null }): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found) return;
  const { member, hostName } = found;
  const monthly = (price: number, minutes = input.minutes) => (price * minutes) / 15;
  // With an offer of less time still open there is no "next month for the same time" to promise: the next month is
  // the smaller time if they accept, and none if they do not. And "do nothing" would pause them (plans/134).
  const openOffer = membership.offerId && membership.offeredMinutes ? membership.offeredMinutes : null;
  await queueEmail(tx, {
    to: member.email,
    key: `membership-price:${membership.id}:${input.offerVersion}`,
    ...(await found.toMember()).lowerPrice(member, {
      host: hostName,
      pricePer15Cents: input.toPricePer15Cents,
      monthlyCents: monthly(input.toPricePer15Cents),
      beforeCents: monthly(input.fromPricePer15Cents),
      currency: input.currency,
      minutes: input.minutes,
      openMonthCents: input.openMonthCents,
      openOffer: openOffer ? { minutes: openOffer, monthlyCents: monthly(input.toPricePer15Cents, openOffer) } : null,
      page: memberPage(membership),
    }),
  });
}

/**
 * The key of the emails about one offer of less time. The membership's own number comes first: the offer's number is
 * cleared from the membership once the offer is answered or taken back, and an email that names the other person must
 * still be found when one of the two has their details removed (profiles/wiping.ts looks for the membership's number).
 */
const offerKey = (membership: Pick<Membership, "id">, offerId: string): string => `${membership.id}:${offerId}`;

/** The host offers this member less time instead of a pause: in the step of a cut in hours, or with her own button (plans/134). */
export async function queueLessTimeOfferEmail(tx: Writer, membership: Membership, input: { offerId: string; offeredMinutes: number; minutesNow: number; pricePer15Cents: number; /** The money of the member's price. */ currency?: string; answerBy: Date }): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found) return;
  const { member, hostName } = found;
  const monthly = (minutes: number) => (input.pricePer15Cents * minutes) / 15;
  const told = await queueEmail(tx, {
    to: member.email,
    key: `membership-offer:${offerKey(membership, input.offerId)}`,
    ...(await found.toMember()).lessOffer(member, { host: hostName, offeredMinutes: input.offeredMinutes, minutesNow: input.minutesNow, offeredCents: monthly(input.offeredMinutes), nowCents: monthly(input.minutesNow), currency: input.currency, answerBy: input.answerBy, link: `${memberPage(membership)}?offer=${input.offerId}` }),
  });
  // Without an answer the membership pauses when the month ends: once for each offer, until its time to answer is over.
  if (told) await needsYouNotice(tx, membership, { key: `membership-offer:${offerKey(membership, input.offerId)}`, variant: `offer:${input.offerId}`, expiresAt: input.answerBy });
}

/** What became of an offer of less time. To both. */
export async function queueLessTimeOutcomeEmail(tx: Writer, membership: Membership, input: { offerId: string; outcome: "accepted" | "declined" | "taken_back_kept" | "taken_back_paused"; offeredMinutes: number }): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found) return;
  const { member, host, hostName } = found;
  const key = `membership-offer-outcome:${offerKey(membership, input.offerId)}`;
  await queueEmail(tx, { to: member.email, key: `${key}:member`, ...(await found.toMember()).lessOutcomeMember(member, { host: hostName, outcome: input.outcome, minutes: input.offeredMinutes, page: memberPage(membership) }) });
  await queueEmail(tx, { to: host.email, key: `${key}:host`, ...(await found.toHost()).lessOutcomeHost(host, { member: member.name, outcome: input.outcome, minutes: input.offeredMinutes, hostPage: hostPage() }) });
}

// ---- An offer of more time (plans/133-offer-more-time-to-one-member.md).

/** The host offers this member more time a month. To the member: what it would cost, from when, and that nothing changes without a yes. */
export async function queueMoreTimeOfferEmail(tx: Writer, membership: Membership, input: { offerId: string; offeredMinutes: number; minutesNow: number; pricePer15Cents: number; /** The money of the member's price. */ currency?: string; answerBy: Date }): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found) return;
  const { member, hostName } = found;
  const monthly = (minutes: number) => (input.pricePer15Cents * minutes) / 15;
  await queueEmail(tx, {
    to: member.email,
    key: `membership-more:${offerKey(membership, input.offerId)}`,
    ...(await found.toMember()).moreOffer(member, { host: hostName, offeredMinutes: input.offeredMinutes, minutesNow: input.minutesNow, offeredCents: monthly(input.offeredMinutes), nowCents: monthly(input.minutesNow), currency: input.currency, answerBy: input.answerBy, page: memberPage(membership) }),
  });
}

/** The member accepted more time. To the member: the new amount, the day it is first held, and how to stop it. To the host: that they accepted. */
export async function queueMoreTimeAcceptedEmail(tx: Writer, membership: Membership, input: { offerId: string; minutes: number; monthlyCents: number; /** The money of that amount. */ currency?: string; from: Date }): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found) return;
  const { member, host, hostName } = found;
  const key = `membership-more-outcome:${offerKey(membership, input.offerId)}`;
  await queueEmail(tx, { to: member.email, key: `${key}:member`, ...(await found.toMember()).moreAcceptedMember(member, { host: hostName, minutes: input.minutes, monthlyCents: input.monthlyCents, currency: input.currency, from: input.from, page: memberPage(membership) }) });
  await queueEmail(tx, { to: host.email, key: `${key}:host`, ...(await found.toHost()).moreAcceptedHost(host, { member: member.name, minutes: input.minutes, hostPage: hostPage() }) });
}

/** An offer of more time that came to nothing: "No thanks" is told to the host, a taking back to the member. Nothing about the membership changed. */
export async function queueMoreTimeOutcomeEmail(tx: Writer, membership: Membership, input: { offerId: string; outcome: "declined" | "taken_back"; offeredMinutes: number }): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found) return;
  const { member, host, hostName } = found;
  const key = `membership-more-outcome:${offerKey(membership, input.offerId)}`;
  if (input.outcome === "declined") await queueEmail(tx, { to: host.email, key: `${key}:host`, ...(await found.toHost()).moreDeclinedHost(host, { member: member.name, minutes: input.offeredMinutes, hostPage: hostPage() }) });
  else await queueEmail(tx, { to: member.email, key: `${key}:member`, ...(await found.toMember()).moreTakenBackMember(member, { host: hostName, minutes: input.offeredMinutes, page: memberPage(membership) }) });
}

/** The host switched her membership off: this member keeps the month they paid for, and is paused when it ends unless it is on again and they keep it. */
/** `noKeep`: switched off with a move that changed the money of her price (plans/182, part 11), so the sentence about keeping it is left out. */
export async function queueOfferOffEmail(tx: Writer, membership: Membership, endsAt: Date, at: Date, noKeep = false): Promise<void> {
  const found = await peopleOf(tx, membership);
  if (!found) return;
  const { member, hostName } = found;
  await queueEmail(tx, { to: member.email, key: `membership-offer-off:${membership.id}:${at.getTime()}`, ...(await found.toMember()).offerOff(member, { host: hostName, endsAt, page: memberPage(membership), noKeep }) });
}
