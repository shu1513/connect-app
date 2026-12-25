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
 * she can no longer sign in. It names a collection charge only when one was
 * really taken (25 cents or less is sent whole, with no charge).
 */

import { EARNINGS_IN_ENGLISH } from "./earnings-lines";
import { OWN_ACCOUNT_SEND_AFTER_DAYS } from "./pay-way";
import { APP_NAME } from "@/lib/home/app-name";

export type UncollectedFacts = {
  /** Confirmed as sent to her Stripe payout account, written out: "$79.75". Null when nothing was. */
  sent: string | null;
  /** The collection charge that was really taken. Null when none was. */
  charge: string | null;
  /** What was not sent. Null when nothing was. */
  notSent: string | null;
  /** What has no clear answer from Stripe yet. Null when nothing is. */
  checking: string | null;
  /** The collection charge carried by what has no clear answer yet: not known to be taken or not. Null when none is. */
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

/** Why Connect had the earnings in a host's own Stripe account paid to her bank: a share had waited there for 75 days. */
const WAITED_OPENING = `Some of your earnings had waited in your Stripe account for ${OWN_ACCOUNT_SEND_AFTER_DAYS} days. Stripe does not keep money there for more than 90 days. When that happens, we have the earnings that are ready paid to your bank ourselves, less the usual collection charge.`;

/** Why Connect sent the earnings of an open account: its owner has given no sign of life for 90 days. */
const SILENT_OPENING =
  `You have not used your ${APP_NAME} account for 90 days. When that happens, we send the earnings that are ready to your payout account ourselves, less the usual collection charge of 25 cents (the Host Agreement, section 7.7).`;

export function uncollectedWords(facts: UncollectedFacts): { subject: string; text: string } {
  const open = Boolean(facts.checking || facts.checkingCharge);
  const lines: string[] = [];
  lines.push(
    facts.deleted
      ? `You deleted your ${APP_NAME} account. This is about earnings you had not collected.`
      : facts.ownAccount
        ? WAITED_OPENING
        : SILENT_OPENING,
    "",
  );
  if (facts.sent) {
    lines.push(facts.ownAccount ? `Paid to your bank from your own Stripe account: ${facts.sent}.` : `Sent to your Stripe payout account: ${facts.sent}, in US dollars.`);
    if (facts.charge) lines.push(`The collection charge that was taken: ${facts.charge}. The amount above is what was sent after it.`);
  } else if (open) lines.push("Nothing is confirmed as sent yet.");
  else lines.push(facts.deleted ? "Nothing was sent." : "Nothing was sent, and no collection charge was taken.");
  if (facts.notSent) lines.push(`Not sent in this collection: ${facts.notSent}.`);
  if (facts.checking) {
    lines.push(
      `Still being checked: ${facts.checking}${facts.checkingCharge ? `, with a collection charge of ${facts.checkingCharge}` : ""}. We have no clear answer from Stripe for it yet. If it went through, it is ${facts.ownAccount ? "on its way to your bank" : "in your Stripe payout account"}.`,
    );
  } else if (facts.checkingCharge) {
    lines.push(`Still being checked: a collection charge of ${facts.checkingCharge}. We do not know yet whether it is taken.`);
  }
  if (facts.deleted) {
    if (facts.notSent) lines.push("We try again by ourselves. You do not need to do anything.");
  } else {
    if (facts.notSent) lines.push(facts.ownAccount ? "We try again by ourselves, about once a day." : "If you have not used your account by then, we try again in about 30 days.");
    if (facts.notSent || open) lines.push('"My earnings" on your Hosting page shows what is yours to collect now.');
  }
  if ((facts.sent || facts.checking) && !facts.ownAccount) {
    lines.push(
      "",
      facts.abroad
        ? "Stripe pays what it received to your bank account. If your bank account is not in US dollars, Stripe turns the dollars into your own money when it pays your bank, at its exchange rate of that moment."
        : "Stripe pays what it received to your bank account.",
    );
  }
  if (!facts.deleted) lines.push("", 'You can collect your earnings yourself, once in 24 hours, with "Collect earnings" on your Hosting page.');
  return {
    subject: facts.sent ? `We sent you your earnings: ${facts.sent}` : open ? "We are sending you your earnings" : "We tried to send you your earnings",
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
export function couldNotSendWords(facts: { amount: string; reason: "no_account" | "not_ready" }): { subject: string; text: string } {
  return {
    subject: "We could not send you your earnings",
    text: [
      `You have ${facts.amount} waiting at ${APP_NAME}. You have not used your account for 90 days, so we tried to send it to your payout account ourselves, less the usual collection charge of 25 cents. It could not be sent, and nothing was taken.`,
      "",
      facts.reason === "no_account" ? "You have not set up a payout account yet." : "Your payout account at Stripe, the company that pays your bank, is not ready.",
      "",
      "The money stays yours. Sign in and look at your payout details on your Hosting page. While you do not use your account, we try again about once a month. We do not write to you about this again while nothing changes.",
    ].join("\n"),
  };
}

/**
 * The reminder to a host who has earnings ready and has given no sign of life for 30 days, and once more after 60
 * (plans/79-silent-host-is-sent-her-earnings.md, decision 5). It asks for nothing but a sign-in, and never for an
 * address. The same words both times. It says what happens after 90 days, as the Host Agreement does (section 7.7).
 */
export function earningsReminderWords(facts: { name: string; amount: string; link: string }): { subject: string; text: string } {
  return {
    subject: `You have ${facts.amount} waiting at ${APP_NAME}`,
    text: [`Hi ${facts.name},`, "", `You have ${facts.amount} waiting at ${APP_NAME}. Sign in to collect it:`, facts.link, "", "If you do not use your account for 90 days, we send what is ready to your payout account ourselves, less the usual collection charge of 25 cents."].join("\n"),
  };
}
