/**
 * The few steps of the Hosting page's forms that are a rule and not form-reading, so that the
 * website's form functions and the phone app's addresses run the very same
 * (plans/45-phone-apps/14-becoming-a-host.md, section 3 of the code-level plan).
 */
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { quarterOf } from "@/lib/home/hourly-price";
import { getHostSettings } from "@/lib/payments/hosts";
import { FREE_CANCEL_CHOICES_MINUTES } from "@/lib/payments/rules";
import { commaAsPoint } from "@/lib/refunds/rules";

/**
 * A host's typed price per hour, as the cents for 15 minutes that are stored. -1 for what is no price: anything
 * but plain digits with at most two after the point. So an amount with a fraction of a cent is refused, and
 * neither "0x20" nor "2e1" is read as a number. An hourly price that cannot be divided by four to the cent is
 * taken as the nearest one that can, which the field says while she types ("Taken as $100.00 per hour."). Nothing
 * typed counts as zero, which the profile's own rule then refuses.
 */
export function priceCents(typed: unknown): number {
  // She types her price per hour (plans/194, part 2); what is stored, and what this gives, is a quarter of it: the
  // price for 15 minutes (home/hourly-price.ts).
  // (A phone without a dot key sends "7,50": see commaAsPoint.)
  const text = commaAsPoint(typeof typed === "number" ? String(typed) : typeof typed === "string" ? typed.trim() : "");
  if (text === "") return 0;
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(text)) return -1;
  return quarterOf(Math.round(Number(text) * 100));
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
