/**
 * The small steps of the account page that had no function of their own: saving a person's
 * name and time zone, their choice about reminders, and their choice about calendar invitations
 * by email. The website's forms and the phone app's
 * addresses both call these, so the two cannot check differently
 * (plans/45-phone-apps/18-the-account-page.md).
 */
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { isTimeZone } from "@/lib/time-zones";
import { tidiedName } from "./account-words";

/**
 * Saves a person's name and time zone. The name is tidied first (runs of spaces become one, none
 * at either end) and must then be 2 to 50 characters long; the time zone must be one from the
 * list. Says what happened: "saved", or which of the two was wrong ("name" is looked at first).
 * Nothing is saved unless both are right.
 */
export async function saveDetails(userId: string, sent: { name: string; timeZone: string }): Promise<"saved" | "name" | "zone"> {
  const name = tidiedName(sent.name);
  if (!name) return "name";
  if (!isTimeZone(sent.timeZone)) return "zone";
  await db.update(schema.user).set({ name, timeZone: sent.timeZone, updatedAt: new Date() }).where(eq(schema.user.id, userId));
  return "saved";
}

/** Saves whether a person wants reminders: by email, and on their phones (the phone's reminders read the same choice). */
export async function saveReminders(userId: string, on: boolean): Promise<void> {
  await db.update(schema.user).set({ reminderEmails: on, updatedAt: new Date() }).where(eq(schema.user.id, userId));
}

/**
 * Saves whether a person's emails about a booked call carry a calendar file (plans/145-calls-in-your-own-calendar,
 * part 1). It counts from the next email on: an email that is already written keeps what it was written with.
 */
export async function saveCalendarEmails(userId: string, on: boolean): Promise<void> {
  await db.update(schema.user).set({ calendarEmails: on, updatedAt: new Date() }).where(eq(schema.user.id, userId));
}
