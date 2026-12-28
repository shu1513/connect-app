/**
 * The emails about a contribution (plans/23, "How it works for a contributor"; plans/25,
 * "emails.ts" and choices 8 and 9). Each is written in the same database step as the thing it
 * reports (see queueEmail), so none is lost or sent twice.
 *
 * Contributions have their own emails: a call's speak of a call, and a membership's of held money
 * and talk time, and both would be wrong here. Nothing here says "donation": a contribution
 * supports a host's project and is not a gift to a charity.
 *
 * A tip after a call (plans/44) is kept as a contribution of kind "tip", with a call and no
 * project. It gets the same emails in a tip's own words: the hold (the receipt), "nothing was
 * charged", a refund, and the host's "you got a tip".
 *
 * Each email is written in the language of the person who RECEIVES it
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5i): the giver's for what the giver is
 * written, the host's for what the host is written, never the language of whoever pressed (most of these are
 * written by the always-on helper, which has no reader at all). A person's language is read beside their time
 * zone, and counts while the founder has it open (src/lib/receiver-language.ts); otherwise the email is English,
 * to the letter what it was before there were languages. The sentences are in ./contribution-email-words.ts, and
 * ./contribution-email-texts.ts puts each email together. An email is written once and kept as written.
 *
 * What the founder is written stays English, here in the code (`tellFounderOfLargeTotal`).
 *
 * For the website's server and the helper only: the phone apps show nothing of a contribution or a tip, and no
 * file of their door reads this one.
 */
import { desc, eq, inArray } from "drizzle-orm";
import { schema } from "@/db";
import type { Contribution, ContributionPayment } from "@/db/schema";
import { queueEmail } from "@/lib/email";
import { emailFrame } from "@/lib/email-frame";
import { moneyText } from "@/lib/format";
import type { Language } from "@/lib/home/languages";
import type { Tx } from "@/lib/payments/operations";
import { tellFounders } from "@/lib/projects/picture-steps";
import { receiverLanguages } from "@/lib/receiver-language";
import { words } from "@/words/areas";
import {
  accountPausedEmail,
  agreedEmail,
  carriesOnEmail,
  endedEmail,
  endedHostEmail,
  holdEmail,
  newContributorEmail,
  newTipEmail,
  nothingChargedEmail,
  paymentFailedEmail,
  projectEndedEmail,
  refundEmail,
  type ContributionEmailSaid,
} from "./contribution-email-texts";

/** One of the two people of a contribution, with what an email to them is written by: their time zone and their language. */
type Person = { id: string; name: string; email: string; timeZone: string | null; language: string | null };

const money = moneyText;

function appUrl(): string {
  return (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

const contributionPage = (contribution: Pick<Contribution, "id">) => `${appUrl()}/contributions/${contribution.id}`;

/**
 * The words of these emails in one receiver's language: the two areas of their own ("contribution-email",
 * "contribution-email-terms"), the frame every email shares (the area "email-frame"), and the sentences that stand
 * once, in another area: how two sentences follow one another (the area "call-now"), "My account" (the area
 * "frame"), "Projects I support" (the area "account-web"), "Stop contributing", "No further month is held or
 * taken." and seven reasons (the area "contribution"), the sentence about a tip's payment fee (the area
 * "tip-terms"), "Nothing was charged." (the area "member-terms"), and today's box of a monthly contribution (the
 * area "contribution-terms").
 */
export function contributionEmailSaid(language: Language): ContributionEmailSaid {
  const page = words(language, "contribution");
  return {
    own: words(language, "contribution-email"),
    terms: words(language, "contribution-email-terms"),
    frame: emailFrame(language),
    shared: {
      row: words(language, "call-now").row,
      account: words(language, "frame").account,
      projects: words(language, "account-web").projectsTitle,
      stop: page.stop,
      noFurtherMonth: page.noFurtherMonth,
      why: page.why,
      feeOut: words(language, "tip-terms").feeOut,
      nothingCharged: words(language, "member-terms").nothingCharged,
    },
    box: { terms: words(language, "contribution-terms"), language },
    language,
  };
}

/**
 * The two people of a contribution, the host's name as others know her, the project's name (a tip has no project;
 * null where none can be read: the email then says "their project"), and the look-up of a receiver's language
 * for this step.
 */
async function partsOf(
  tx: Tx,
  contribution: Pick<Contribution, "hostId" | "contributorId" | "projectId">,
): Promise<{ host: Person; giver: Person; hostName: string; projectName: string | null; said: (receiver: Person) => Promise<ContributionEmailSaid> } | null> {
  const rows = await tx
    // The receiver's language is read in the same read as their time zone.
    .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, timeZone: schema.user.timeZone, language: schema.user.language })
    .from(schema.user)
    .where(inArray(schema.user.id, [contribution.hostId, contribution.contributorId]));
  const host = rows.find((row) => row.id === contribution.hostId);
  const giver = rows.find((row) => row.id === contribution.contributorId);
  if (!host || !giver) return null;
  const [profile] = await tx.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, contribution.hostId));
  const [project] = contribution.projectId ? await tx.select({ name: schema.projects.name }).from(schema.projects).where(eq(schema.projects.id, contribution.projectId)) : [];
  // One look-up for this step, handed the step itself: the founder's list of open languages is read at most once, and not at all for English.
  const languages = receiverLanguages(tx);
  return { host, giver, hostName: profile?.displayName ?? host.name, projectName: project?.name ?? null, said: async (receiver) => contributionEmailSaid(await languages.of(receiver)) };
}

/**
 * A monthly contribution has begun (its first hold is in place): what was agreed to, and how to
 * stop. Sent once.
 */
export async function queueAgreementEmail(tx: Tx, contribution: Contribution): Promise<void> {
  const parts = await partsOf(tx, contribution);
  if (!parts || contribution.kind !== "monthly") return;
  const { giver, hostName, projectName } = parts;
  // The box they ticked, word for word, in the wording they saw: that can be an older one than today's
  // (the form sent before a change of the wording, the card step finished after it).
  const [agreed] = await tx
    .select({ version: schema.contributionAgreements.version, amountCents: schema.contributionAgreements.amountCents })
    .from(schema.contributionAgreements)
    .where(eq(schema.contributionAgreements.contributionId, contribution.id))
    .orderBy(desc(schema.contributionAgreements.agreedAt))
    .limit(1);
  await queueEmail(tx, {
    to: giver.email,
    key: `contribution-agreed:${contribution.id}`,
    ...agreedEmail(await parts.said(giver), {
      giver,
      hostName,
      projectName,
      amountCents: contribution.amountCents,
      box: { amountCents: agreed?.amountCents ?? contribution.amountCents, version: agreed?.version },
      url: contributionPage(contribution),
    }),
  });
}

/**
 * A hold is in place, for a contribution made once and for every monthly payment: the amount, the
 * moment the money is taken, and the link to cancel before then. It is the receipt as well; no
 * second email is sent when the money is taken.
 */
export async function queueHoldEmail(tx: Tx, contribution: Contribution, payment: Pick<ContributionPayment, "id" | "amountCents" | "takeAt">): Promise<void> {
  const parts = await partsOf(tx, contribution);
  if (!parts || !payment.takeAt) return;
  const { giver, hostName, projectName } = parts;
  await queueEmail(tx, {
    to: giver.email,
    key: `contribution-hold:${payment.id}`,
    ...holdEmail(await parts.said(giver), {
      kind: contribution.kind,
      giver,
      hostName,
      projectName,
      amountCents: payment.amountCents,
      // The tip is what the giver pays; the payment fee comes out of it (plans/117-tip-fee-out-of-the-tip.md).
      tipCents: contribution.tipCents ?? payment.amountCents,
      // A tip is written in its own money, the money of its call (plans/182, part 8).
      currency: contribution.currency,
      takeAt: payment.takeAt,
      url: contributionPage(contribution),
    }),
  });
}

/** A monthly payment did not go through, or the bank wants the contributor to confirm it. Sent once for each try. */
export async function queuePaymentFailedEmail(tx: Tx, contribution: Contribution, payment: Pick<ContributionPayment, "id" | "amountCents">, input: { failedTry: number; needsAction: boolean; giveUpAt: Date }): Promise<void> {
  const parts = await partsOf(tx, contribution);
  if (!parts) return;
  const { giver, hostName } = parts;
  await queueEmail(tx, {
    to: giver.email,
    key: `contribution-failed:${payment.id}:${input.failedTry}`,
    ...paymentFailedEmail(await parts.said(giver), { giver, hostName, amountCents: payment.amountCents, needsAction: input.needsAction, giveUpAt: input.giveUpAt, url: contributionPage(contribution) }),
  });
}

/**
 * A hold that was in place is gone, and Stripe has confirmed it: only now is "nothing was charged"
 * said. Not sent for a payment that never had a hold: there was nothing to let go.
 */
export async function queueNothingChargedEmail(tx: Tx, contribution: Contribution, payment: Pick<ContributionPayment, "id" | "amountCents" | "authorisedAt" | "endedHow">): Promise<void> {
  if (!payment.authorisedAt) return;
  const parts = await partsOf(tx, contribution);
  if (!parts) return;
  const { giver, hostName } = parts;
  const goesOn = contribution.kind === "monthly" && contribution.status === "running";
  await queueEmail(tx, {
    to: giver.email,
    key: `contribution-let-go:${payment.id}`,
    ...nothingChargedEmail(await parts.said(giver), {
      tip: contribution.kind === "tip",
      giver,
      hostName,
      amountCents: payment.amountCents,
      currency: contribution.currency,
      // The word the database keeps for how the payment ended stays as it is kept: its sentence is looked up when the email is written.
      endedHow: payment.endedHow,
      goesOn: goesOn ? (contribution.accountPausedAt ? "paused" : "usual") : null,
      url: contributionPage(contribution),
    }),
  });
}

/** Money was given back to the contributor's card. */
export async function queueRefundEmail(tx: Tx, contribution: Contribution, refund: { id: string; amountCents: number }): Promise<void> {
  const parts = await partsOf(tx, contribution);
  if (!parts) return;
  const { giver, hostName } = parts;
  await queueEmail(tx, {
    to: giver.email,
    key: `contribution-refund:${refund.id}`,
    ...refundEmail(await parts.said(giver), { tip: contribution.kind === "tip", giver, hostName, amountCents: refund.amountCents, currency: contribution.currency, url: contributionPage(contribution) }),
  });
}

/**
 * A monthly contribution waits because one of its two accounts was paused (plans/54). To the
 * contributor only, and never which of the two accounts it was, or why.
 */
export async function queueAccountPausedEmail(tx: Tx, contribution: Contribution, at: Date): Promise<void> {
  const parts = await partsOf(tx, contribution);
  if (!parts) return;
  const { giver, hostName, projectName } = parts;
  await queueEmail(tx, {
    to: giver.email,
    key: `contribution-account-paused:${contribution.id}:${at.getTime()}`,
    ...accountPausedEmail(await parts.said(giver), { giver, hostName, projectName, amountCents: contribution.amountCents, url: contributionPage(contribution) }),
  });
}

/**
 * The pause is over: the contribution carries on by itself (plans/54). `next`: the day of the next
 * payment; "now" when a month is due already and can be held at once; "waits" when the founder's
 * switch does not cover the host at the moment, so nothing is held until that is over too.
 */
export async function queueCarriesOnEmail(tx: Tx, contribution: Contribution, next: Date | "now" | "waits", at: Date): Promise<void> {
  const parts = await partsOf(tx, contribution);
  if (!parts) return;
  const { giver, hostName, projectName } = parts;
  await queueEmail(tx, {
    to: giver.email,
    key: `contribution-carries-on:${contribution.id}:${at.getTime()}`,
    ...carriesOnEmail(await parts.said(giver), { giver, hostName, projectName, amountCents: contribution.amountCents, next, url: contributionPage(contribution) }),
  });
}

/**
 * A monthly contribution that had begun has ended: the contributor is told, with the reason; and
 * the host is told that one of her monthly contributors is gone, unless she ended the project
 * herself or the reason is one nobody is told about (a block, an account that was paused or closed).
 * Each of the two is written in their own language.
 */
export async function queueEndedEmails(tx: Tx, contribution: Contribution, how: string): Promise<void> {
  if (contribution.kind !== "monthly" || !contribution.firstHoldAt) return;
  const parts = await partsOf(tx, contribution);
  if (!parts) return;
  const { giver, host, hostName, projectName } = parts;
  await queueEmail(tx, {
    to: giver.email,
    key: `contribution-ended:${contribution.id}`,
    // `how` is the word the database keeps for why it ended: its sentence is looked up when the email is written.
    ...endedEmail(await parts.said(giver), { giver, hostName, projectName, amountCents: contribution.amountCents, how }),
  });
  if (["stopped", "given_up", "never_again", "card_gone", "dispute"].includes(how)) {
    await queueEmail(tx, {
      to: host.email,
      key: `contribution-ended-host:${contribution.id}`,
      ...endedHostEmail(await parts.said(host), { host, giverName: giver.name, projectName, amountCents: contribution.amountCents, how, url: `${appUrl()}/host/project` }),
    });
  }
}

/**
 * A project has ended: everyone whose money it has taken is told, once (plans/23, "Ending"). A
 * monthly contributor whose contribution ends with it gets the email about that instead, which
 * says the same.
 */
export async function queueProjectEndedEmail(tx: Tx, input: { projectId: string; hostId: string; contributorId: string }): Promise<void> {
  const parts = await partsOf(tx, input);
  if (!parts) return;
  const { giver, hostName, projectName } = parts;
  await queueEmail(tx, {
    to: giver.email,
    key: `project-ended:${input.projectId}:${input.contributorId}`,
    ...projectEndedEmail(await parts.said(giver), { giver, hostName, projectName, url: `${appUrl()}/account` }),
  });
}

/** The host is told that someone started contributing: once for a monthly contribution, not every month. */
export async function queueNewContributorEmail(tx: Tx, contribution: Contribution): Promise<void> {
  const parts = await partsOf(tx, contribution);
  if (!parts) return;
  const { giver, host, projectName } = parts;
  if (contribution.kind === "tip") {
    const [call] = contribution.callId ? await tx.select({ startsAt: schema.calls.startsAt }).from(schema.calls).where(eq(schema.calls.id, contribution.callId)) : [];
    await queueEmail(tx, {
      to: host.email,
      // Named by the call: one email for a call, however often a tip for it is cancelled and given again (plans/44, decision 9).
      key: `tip-new:${contribution.callId ?? contribution.id}`,
      ...newTipEmail(await parts.said(host), {
        host,
        giverName: giver.name,
        // The tip as the customer gave it; what is hers is that less the payment fee (plans/117-tip-fee-out-of-the-tip.md).
        amountCents: contribution.amountCents,
        tipCents: contribution.tipCents ?? contribution.amountCents,
        currency: contribution.currency,
        callAt: call?.startsAt ?? null,
        callUrl: contribution.callId ? `${appUrl()}/calls/${contribution.callId}/results` : null,
      }),
    });
    return;
  }
  await queueEmail(tx, {
    to: host.email,
    key: `contribution-new:${contribution.id}`,
    ...newContributorEmail(await parts.said(host), { host, giverName: giver.name, projectName, amountCents: contribution.amountCents, monthly: contribution.kind === "monthly", url: `${appUrl()}/host/project` }),
  });
}

/**
 * The founder is told when one person's contributions to a host cross $1,000 in 30 days
 * (plans/25, choice 8): the founder has the hold button, and this says when to look. The caller
 * (countPair) decides when the line was crossed, and names the payment that crossed it.
 *
 * Only the founder reads this one: it stays English, written here.
 */
export async function tellFounderOfLargeTotal(tx: Tx, input: { contributorId: string; hostId: string; /** What counts, in each money by itself (plans/182, part 8): one money for nearly everyone. */ counted: Array<{ currency: string; cents: number }>; paymentId: string }): Promise<void> {
  // One money, in US dollars: the sentence as it always was. Two moneys are named one after the other, never added.
  const paid = input.counted.map((sum) => money(sum.cents, sum.currency)).join(" and ");
  const twoMoneys = input.counted.length > 1;
  const people = await tx.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, [input.contributorId, input.hostId]));
  const name = (id: string) => people.find((person) => person.id === id)?.name ?? "someone";
  await tellFounders(tx, {
    // Named by the payment that crossed the line: one email for each crossing.
    key: `contribution-1000:${input.paymentId}`,
    // (As it always was for US dollars alone. The line is 1,000 of each money, and money in two currencies counts
    // as over it: then the subject names no money.)
    subject: `Contributions and tips over ${!twoMoneys && input.counted[0]?.currency === "usd" ? "$1,000" : "the line of 1,000"} in 30 days: ${name(input.contributorId)} to ${name(input.hostId)}`,
    text:
      `${name(input.contributorId)} has paid ${paid} to ${name(input.hostId)} in contributions and tips in the last 30 days, counting money that was taken and holds that are in place. ${twoMoneys ? "That is money in two currencies, which counts as over the line of 1,000." : input.counted[0]?.currency === "usd" ? "That is over $1,000." : `That is over ${money(100_000, input.counted[0]?.currency ?? "usd").replace(/\.00$/, "")}.`}\n\n` +
      `Each of those payments waits 30 days from its taking before the host can collect it. You can hold one back longer, or release it sooner, each with a reason: ${appUrl()}/admin/projects\n`,
  });
}
