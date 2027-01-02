/**
 * What a host is told when Connect sent her earnings without being asked. Plain functions, so
 * every sentence is tested.
 *
 * That happens for a host who deleted her account (plans/45-phone-apps/19b-settling-money.md), and
 * for a host with an open account who has given no sign of life for 90 days
 * (plans/79-silent-host-is-sent-her-earnings.md; the number is the founder's). While she uses her
 * account, an open account's earnings wait until she collects them
 * (plans/59-earnings-wait-for-the-host.md). The collection that was once started after 12 months
 * without one (plans/46-part-3-money-owed.md, decision 12) was switched off on 30 November 2026,
 * and its words are gone.
 *
 * The rule for these: only what is known, about this collection. What was sent is what Stripe
 * confirmed. A share that did not go is named as not sent in this collection, without a reason the
 * record may not hold (Stripe may have refused it, or the request may never have left). A share
 * with no clear answer yet is named as still being checked, and never as sent. Nothing is said
 * about what is hers afterwards: a refund or a bank dispute can change a share by the time she
 * reads this, and her Hosting page shows how it stands.
 *
 * A host who deleted her account has an opening of its own and no line that sends her to a page:
 * she can no longer sign in. It names a payout fee only when one was
 * really taken (25 cents or less is sent whole, with no charge).
 *
 * Each is written for the host who receives it, in her language
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5h): the sentences are the areas
 * "payout-email" and "payout-email-terms" (./payout-email-words.ts), and the last argument of each function is her
 * words of them (./payout-email-in.ts). Left out, it is English, to the letter what these emails always wrote.
 */

import { EARNINGS_IN_ENGLISH } from "./earnings-lines";
import { OWN_ACCOUNT_SEND_AFTER_DAYS } from "./pay-way";
import { PAYOUT_EMAIL_IN_ENGLISH, quotedIn, type PayoutEmailSaid } from "./payout-email-in";
import { PAYOUT_EMAIL, PAYOUT_EMAIL_TERMS } from "./payout-email-words";
import { APP_NAME } from "@/lib/home/app-name";
import { say } from "@/lib/home/say";

export type UncollectedFacts = {
  /** Confirmed as sent to her Stripe payout account, written out: "$79.75". Null when nothing was. */
  sent: string | null;
  /** The payout fee that was really taken. Null when none was. */
  charge: string | null;
  /** What was not sent. Null when nothing was. */
  notSent: string | null;
  /** What has no clear answer from Stripe yet. Null when nothing is. */
  checking: string | null;
  /** The payout fee carried by what has no clear answer yet: not known to be taken or not. Null when none is. */
  checkingCharge: string | null;
  /** Her host profile is in another country than the United States, so her bank is probably not paid in US dollars. */
  abroad: boolean;
  /** She deleted her account: the email opens with that, and sends her to no page. */
  deleted?: boolean;
  /**
   * Her customers are charged in her own name (plans/78): the money was in her own Stripe account and was paid
   * from there to her bank. `sent` is then in her own money ("A$84.93").
   */
  ownAccount?: boolean;
};

export function uncollectedWords(facts: UncollectedFacts, said: PayoutEmailSaid = PAYOUT_EMAIL_IN_ENGLISH): { subject: string; text: string } {
  const { email, terms, box, language } = said;
  const open = Boolean(facts.checking || facts.checkingCharge);
  const lines: string[] = [];
  // Why Connect sent them: she deleted her account; a share had waited 75 days in her own Stripe account; or she
  // has given no sign of life for 90 days.
  lines.push(
    facts.deleted
      ? say(email.deletedOpening, { app: APP_NAME }, language)
      : facts.ownAccount
        ? say(terms.waitedOpening, { days: OWN_ACCOUNT_SEND_AFTER_DAYS }, language)
        : say(terms.silentOpening, { app: APP_NAME }, language),
    "",
  );
  if (facts.sent) {
    lines.push(facts.ownAccount ? say(terms.paidOwn, { amount: facts.sent }, language) : say(terms.sent, { amount: facts.sent }, language));
    if (facts.charge) lines.push(say(terms.chargeTaken, { charge: facts.charge }, language));
  } else if (open) lines.push(say(box.nothingConfirmed, {}, language));
  else lines.push(facts.deleted ? say(terms.nothingSent, {}, language) : say(box.nothingSent, {}, language));
  if (facts.notSent) lines.push(say(terms.notSent, { amount: facts.notSent }, language));
  if (facts.checking) {
    // One whole sentence for each reading: with or without the charge it carries, and where the money is if it went through.
    lines.push(
      facts.checkingCharge
        ? say(facts.ownAccount ? terms.checkingOwnWithCharge : terms.checkingWithCharge, { amount: facts.checking, charge: facts.checkingCharge }, language)
        : say(facts.ownAccount ? terms.checkingOwn : terms.checking, { amount: facts.checking }, language),
    );
  } else if (facts.checkingCharge) {
    lines.push(say(terms.chargeChecking, { charge: facts.checkingCharge }, language));
  }
  if (facts.deleted) {
    if (facts.notSent) lines.push(say(terms.tryAgainDeleted, {}, language));
  } else {
    if (facts.notSent) lines.push(say(facts.ownAccount ? terms.tryAgainDaily : terms.tryAgainSilent, {}, language));
    if (facts.notSent || open) lines.push(say(email.lookAtEarnings, { earnings: quotedIn(said, said.names.earnings, email.lookAtEarnings, PAYOUT_EMAIL.lookAtEarnings) }, language));
  }
  if ((facts.sent || facts.checking) && !facts.ownAccount) {
    lines.push("", say(facts.abroad ? terms.stripePaysAbroad : terms.stripePays, {}, language));
  }
  if (!facts.deleted) lines.push("", say(terms.collectYourself, { button: quotedIn(said, said.names.collect, terms.collectYourself, PAYOUT_EMAIL_TERMS.collectYourself) }, language));
  return {
    subject: facts.sent ? say(email.sentSubject, { amount: facts.sent }, language) : say(open ? email.sendingSubject : email.triedSubject, {}, language),
    text: lines.join("\n"),
  };
}

/**
 * On her Hosting page, beside a collection the helper started for her open account. The sentence itself is the
 * area "earnings-terms"'s, where her earnings box reads it in her language (plans/171, piece 3i): this is its
 * English, for the checks that ask for it.
 */
export const STARTED_BY_CONNECT = EARNINGS_IN_ENGLISH.startedByApp(false);
/** The same, for a host who is paid in her own name (plans/78, piece 2e). */
export const STARTED_BY_CONNECT_OWN_ACCOUNT = EARNINGS_IN_ENGLISH.startedByApp(true);

/**
 * What a host is told, once, when her earnings could not be sent after 90 days without a sign of life, because
 * her payout account is not ready (plans/79, decision 11). Only what the app knows: `reason` says whether she has no
 * payout account at all or has one that is not ready. It asks for no address.
 */
export function couldNotSendWords(facts: { amount: string; reason: "no_account" | "not_ready" }, said: PayoutEmailSaid = PAYOUT_EMAIL_IN_ENGLISH): { subject: string; text: string } {
  const { email, terms, language } = said;
  return {
    subject: say(email.couldNotSendSubject, {}, language),
    text: [say(terms.couldNotSend, { amount: facts.amount, app: APP_NAME }, language), "", say(facts.reason === "no_account" ? email.noAccount : email.accountNotReady, {}, language), "", say(terms.staysYours, {}, language)].join("\n"),
  };
}

/**
 * What a host is told, once, when her weekly payment could not be sent because her payout account is not ready
 * (plans/209-paid-automatically-every-week.md, decision 5; the sentence is the founder's). Not again until a
 * payment of hers has gone through. `amount`: what was to be sent, in the money it is counted in.
 */
export function weeklyCouldNotSendWords(facts: { amount: string }, said: PayoutEmailSaid = PAYOUT_EMAIL_IN_ENGLISH): { subject: string; text: string } {
  const { email, terms, language } = said;
  return {
    subject: say(email.weeklyCouldNotSendSubject, {}, language),
    text: say(terms.weeklyCouldNotSend, { amount: facts.amount, earnings: quotedIn(said, said.names.earnings, terms.weeklyCouldNotSend, PAYOUT_EMAIL_TERMS.weeklyCouldNotSend) }, language),
  };
}

/**
 * The reminder to a host who has earnings ready and has given no sign of life for 30 days, and once more after 60
 * (plans/79-silent-host-is-sent-her-earnings.md, decision 5). It asks for nothing but a sign-in, and never for an
 * address. The same words both times. It says what happens after 90 days, as the Host Agreement does (section 7.7).
 */
export function earningsReminderWords(facts: { name: string; amount: string; link: string }, said: PayoutEmailSaid = PAYOUT_EMAIL_IN_ENGLISH): { subject: string; text: string } {
  const { email, terms, language } = said;
  return {
    subject: say(email.waitingSubject, { amount: facts.amount, app: APP_NAME }, language),
    text: [said.frame.hi(facts.name), "", say(email.waiting, { amount: facts.amount, app: APP_NAME }, language), facts.link, "", say(terms.afterNinetyDays, {}, language)].join("\n"),
  };
}
