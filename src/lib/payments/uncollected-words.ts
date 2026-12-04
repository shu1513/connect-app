/**
 * What a host is told when Connect sent her earnings without being asked. Plain functions, so
 * every sentence is tested.
 *
 * Today that happens only for a host who deleted her account
 * (plans/45-phone-apps/19b-settling-money.md). Until 30 November 2026 it also happened for a host
 * with an open account who had not collected for 12 months (plans/46-part-3-money-owed.md,
 * decision 12); the founder switched that off, and an open account's earnings now wait until she
 * collects them (plans/59-earnings-wait-for-the-host.md). The words for it stay for a collection
 * that was started before: they say what happened, and that it does not happen any more.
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
 * really taken (a collection begun before she deleted can carry one; one begun after it never does).
 */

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
};

export function uncollectedWords(facts: UncollectedFacts): { subject: string; text: string } {
  const open = Boolean(facts.checking || facts.checkingCharge);
  const lines: string[] = [];
  lines.push(
    facts.deleted
      ? "You deleted your Connect account. This is about earnings you had not collected."
      : "You had not collected your earnings on Connect for more than 12 months, so Connect started a collection for you. It was the same collection your own button makes, under the same rules. Connect no longer does this: your earnings now wait until you collect them.",
    "",
  );
  if (facts.sent) {
    lines.push(`Sent to your Stripe payout account: ${facts.sent}, in US dollars.`);
    if (facts.charge) lines.push(`The collection charge that was taken: ${facts.charge}. The amount above is what was sent after it.`);
  } else if (open) lines.push("Nothing is confirmed as sent yet.");
  else lines.push(facts.deleted ? "Nothing was sent." : "Nothing was sent, and no collection charge was taken.");
  if (facts.notSent) lines.push(`Not sent in this collection: ${facts.notSent}.`);
  if (facts.checking) {
    lines.push(
      `Still being checked: ${facts.checking}${facts.checkingCharge ? `, with a collection charge of ${facts.checkingCharge}` : ""}. We have no clear answer from Stripe for it yet. If it went through, it is in your Stripe payout account.`,
    );
  } else if (facts.checkingCharge) {
    lines.push(`Still being checked: a collection charge of ${facts.checkingCharge}. We do not know yet whether it is taken.`);
  }
  if (facts.deleted) {
    if (facts.notSent) lines.push("We try again by ourselves. You do not need to do anything.");
  } else if (facts.notSent || open) lines.push('"Your earnings" on your Hosting page shows what is yours to collect now.');
  if (facts.sent || facts.checking) {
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

/** On her Hosting page, beside a collection the helper started (only one from before 30 November 2026 can be shown there). */
export const STARTED_BY_CONNECT = "Connect started this one for you, because you had not collected for more than 12 months. Connect no longer does this: your earnings now wait until you collect them.";

/**
 * The reminder to a host who has earnings ready and has given no sign of life for 30 days, and once more after 60
 * (plans/79-silent-host-is-sent-her-earnings.md, decision 5). It asks for nothing but a sign-in, and never for an
 * address. The same words both times.
 */
export function earningsReminderWords(facts: { name: string; amount: string; link: string }): { subject: string; text: string } {
  return {
    subject: `You have ${facts.amount} waiting at Connect`,
    text: [`Hi ${facts.name},`, "", `You have ${facts.amount} waiting at Connect. Sign in to collect it:`, facts.link].join("\n"),
  };
}
