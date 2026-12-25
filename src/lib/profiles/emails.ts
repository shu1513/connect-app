/**
 * The email a host gets when the founder decides about their profile. Written in the same
 * database step as the decision (see queueEmail), so a host is told exactly when it happens.
 */
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { queueEmail } from "@/lib/email";
import { profileDecisionEmail } from "./decision-email";
import { topPriceEmail } from "./top-price-email";
import { APP_NAME } from "@/lib/home/app-name";
import { payoutEmailSaid } from "@/lib/payments/payout-email-said";
import { receiverLanguages } from "@/lib/receiver-language";

type Writer = Pick<typeof db, "insert" | "select">;

function appUrl(): string {
  return (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

/**
 * The email a host gets when staff take a confirmed account off her profile (plans/62-stand-in-hosts.md, part 2,
 * decision 21), in the same database step. `hidden`: it was her last confirmed account, so her page is not shown.
 * A closed account is not written to: the answer says whether an email was queued. `hosting` false: the person has no host profile and had connected the account
 * for their photo (plans/129-customers-connect-accounts.md); their email speaks of the account and the Account page.
 */
export async function queueAccountTakenOffEmail(tx: Writer, input: { userId: string; accountId: string; account: string; hidden: boolean; hosting?: boolean }): Promise<boolean> {
  const [host] = await tx.select({ name: schema.user.name, email: schema.user.email, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, input.userId));
  if (!host || host.closedAt) return false;
  if (input.hosting === false) {
    await queueEmail(tx, {
      to: host.email,
      subject: `An account was taken off your ${APP_NAME} account`,
      text: [
        `Hi ${host.name},`,
        "",
        `We removed ${input.account} from your ${APP_NAME} account, because we could not be sure that it is yours. If your photo came from it, the photo was removed too.`,
        "",
        "If the account is yours, you can connect it again on your Account page:",
        `${appUrl()}/account`,
        "",
        "If you think this is a mistake, answer this email.",
      ].join("\n"),
      key: `account-taken-off:${input.accountId}`,
    });
    return true;
  }
  await queueEmail(tx, {
    to: host.email,
    subject: `An account was taken off your ${APP_NAME} profile`,
    text: [
      `Hi ${host.name},`,
      "",
      `We took the account ${input.account} off your ${APP_NAME} profile, because we could not be sure that it is yours to show there.`,
      ...(input.hidden ? ["", "Your page needs one Instagram, TikTok or YouTube account that is confirmed automatically, and it has none now, so your page is not shown until such an account is confirmed again."] : []),
      "",
      "If the account is yours, you can confirm it again on your Hosting page:",
      `${appUrl()}/host`,
      "",
      "If you think this is a mistake, answer this email.",
    ].join("\n"),
    key: `account-taken-off:${input.accountId}`,
  });
  return true;
}

/**
 * Queues the email for one decision. The caller only calls this when the answer really changed
 * (under a lock), so each call is one event and gets a name of its own.
 */
export async function queueProfileDecisionEmail(tx: Writer, input: { userId: string; decision: "approved" | "declined" | "suspended"; /** For "declined" and "suspended": why, as saved with the decision. */ reason?: string | null }): Promise<void> {
  const [host] = await tx
    .select({ name: schema.user.name, email: schema.user.email, closedAt: schema.user.closedAt, handle: schema.hostProfiles.handle, hidden: schema.hostProfiles.hidden })
    .from(schema.hostProfiles)
    .innerJoin(schema.user, eq(schema.user.id, schema.hostProfiles.userId))
    .where(eq(schema.hostProfiles.userId, input.userId));
  // A closed account is not written to.
  if (!host || host.closedAt) return;
  const { subject, text } = profileDecisionEmail(input.decision, host, appUrl(), input.reason ?? null);
  await queueEmail(tx, { to: host.email, subject, text, key: `profile_${input.decision}:${input.userId}:${randomUUID()}` });
}

/**
 * Queues the email to a host whose price came down because the founder lowered her top price
 * (plans/48). Written in the same database step as the change, and each change is one event.
 */
export async function queueTopPriceEmail(tx: Writer, input: { userId: string; topPricePer15Cents: number; priceWas: number }): Promise<boolean> {
  const [host] = await tx.select({ name: schema.user.name, email: schema.user.email, closedAt: schema.user.closedAt, language: schema.user.language }).from(schema.user).where(eq(schema.user.id, input.userId));
  // A closed account is not written to. The answer says whether an email was written, so the founder is not told one went out when none did.
  if (!host || host.closedAt) return false;
  // Written in the HOST's language, not the founder's who lowered the price (plans/171, piece 5h).
  const language = await receiverLanguages(tx).of(host);
  const { subject, text } = topPriceEmail(host, { topPricePer15Cents: input.topPricePer15Cents, priceWas: input.priceWas }, appUrl(), payoutEmailSaid(language));
  return queueEmail(tx, { to: host.email, subject, text, key: `top_price:${input.userId}:${randomUUID()}` });
}
