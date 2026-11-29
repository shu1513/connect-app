/**
 * The few steps of the Hosting page's forms that are a rule and not form-reading, so that the
 * website's form functions and the phone app's addresses run the very same
 * (plans/45-phone-apps/14-becoming-a-host.md, section 3 of the code-level plan).
 */
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getHostSettings } from "@/lib/payments/hosts";
import { FREE_CANCEL_CHOICES_MINUTES } from "@/lib/payments/rules";

/**
 * A typed price in dollars, as cents. -1 for what is no price: not a number, or an amount with a
 * fraction of a cent (which is refused, never rounded into a price the person did not type).
 * Nothing typed counts as zero, which the profile's own rule then refuses.
 */
export function priceCents(typed: unknown): number {
  const dollars = Number(typed || 0);
  if (!Number.isFinite(dollars)) return -1;
  const cents = Math.round(dollars * 100);
  return Math.abs(dollars * 100 - cents) > 1e-6 ? -1 : cents;
}

/** Whether this is one of the cancelling rules a host can choose. */
export const isCancelChoice = (minutes: unknown): minutes is number => typeof minutes === "number" && (FREE_CANCEL_CHOICES_MINUTES as readonly number[]).includes(minutes);

/**
 * Saves how long before the start cancelling is free. Applies to calls created from now on.
 * False, and nothing saved, when it is not one of the listed choices.
 */
export async function saveCancelRuleFor(userId: string, minutes: number): Promise<boolean> {
  if (!isCancelChoice(minutes)) return false;
  await getHostSettings(userId);
  await db.update(schema.hostSettings).set({ freeCancelMinutes: minutes, updatedAt: new Date() }).where(eq(schema.hostSettings.userId, userId));
  return true;
}
