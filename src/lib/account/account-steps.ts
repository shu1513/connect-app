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
import { checkedHostName, NAME_NO_AT, ProfileError } from "@/lib/profiles/profiles";
import { isTimeZone } from "@/lib/time-zones";
import { tidiedName } from "./account-words";
import { setDisplayNameIn } from "./display-name";

/**
 * Saves a person's display name and time zone. The name is tidied first (runs of spaces become one, none at either
 * end) and must then be 2 to 50 characters long; the time zone must be one from the list. Says what happened:
 * "saved", or which of the two was wrong ("name" is looked at first). Nothing is saved unless both are right, and
 * nothing for an account that was closed a moment ago ("closed").
 *
 * The display name is the one name the app shows for the person (plans/204-one-display-name.md). A host's profile
 * carries the same name, so hers is held to the host's rule as well ("at": it holds an "@") and is written to her
 * profile in the same step. The name they signed up with is kept the first time this one changes.
 */
export async function saveDetails(userId: string, sent: { name: string; timeZone: string }): Promise<"saved" | "name" | "at" | "zone" | "closed"> {
  const tidied = tidiedName(sent.name);
  if (!tidied) return "name";
  if (!isTimeZone(sent.timeZone)) return "zone";
  return db.transaction(async (tx) => {
    // The person first, then her profile: the order of locks everywhere.
    const [person] = await tx.select({ closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, userId)).for("no key update");
    // A save that was on its way while the account was closed changes nothing, as a host profile's save ("closed";
    // Astra's read of plans/204): a closed account's details stay as they were, for reopening or for their removal.
    if (!person || person.closedAt) return "closed";
    const [profile] = await tx.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)).for("update");
    let name = tidied;
    if (profile) {
      try {
        name = checkedHostName(tidied);
      } catch (error) {
        if (error instanceof ProfileError) return error.sentence === NAME_NO_AT ? "at" : "name";
        throw error;
      }
    }
    const now = new Date();
    await setDisplayNameIn(tx, userId, name, now);
    await tx.update(schema.user).set({ timeZone: sent.timeZone, updatedAt: now }).where(eq(schema.user.id, userId));
    if (profile) await tx.update(schema.hostProfiles).set({ displayName: name, updatedAt: now }).where(eq(schema.hostProfiles.userId, userId));
    return "saved";
  });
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
