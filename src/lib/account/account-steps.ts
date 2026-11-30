/**
 * The two small steps of the account page that had no function of their own: saving a person's
 * name and time zone, and their choice about reminders. The website's forms and the phone app's
 * addresses both call these, so the two cannot check differently
 * (plans/45-phone-apps/18-the-account-page.md).
 */
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { isTimeZone } from "@/lib/time-zones";
import { ACCOUNT_LIMITS } from "./account-words";

/**
 * Saves a person's name and time zone. The name is tidied first (runs of spaces become one, none
 * at either end) and must then be 2 to 50 characters long; the time zone must be one from the
 * list. Says what happened: "saved", or which of the two was wrong ("name" is looked at first).
 * Nothing is saved unless both are right.
 */
export async function saveDetails(userId: string, sent: { name: string; timeZone: string }): Promise<"saved" | "name" | "zone"> {
  const name = sent.name.replace(/\s+/g, " ").trim();
  if (name.length < ACCOUNT_LIMITS.nameMin || name.length > ACCOUNT_LIMITS.nameMax) return "name";
  if (!isTimeZone(sent.timeZone)) return "zone";
  await db.update(schema.user).set({ name, timeZone: sent.timeZone, updatedAt: new Date() }).where(eq(schema.user.id, userId));
  return "saved";
}

/** Saves whether a person wants reminders: by email, and on their phones (the phone's reminders read the same choice). */
export async function saveReminders(userId: string, on: boolean): Promise<void> {
  await db.update(schema.user).set({ reminderEmails: on, updatedAt: new Date() }).where(eq(schema.user.id, userId));
}
