/**
 * A person's two names (plans/204-one-display-name.md, the founder, 1 January 2027).
 *
 * `user.name` is their display name: the one name the app shows for them, as a customer and as a host. A host's
 * profile carries the same name (`host_profiles.display_name`, which its many readers keep reading); the two are
 * written together and differ only while an account's details are being removed (src/lib/profiles/wiping.ts).
 *
 * `user.signup_name` is the name they signed up with, kept from the first time the display name changes. It is
 * never shown to other people: it is for staff and for records outside the app.
 */
import { and, eq, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** The name a person signed up with. While they never changed their display name, that is it. */
export function signupNameOf(person: { name: string; signupName: string | null }): string {
  return person.signupName ?? person.name;
}

/**
 * The name a person signed up with, read now: for a record outside the app (Stripe, the yearly statement).
 * `fallback` where the account is not there.
 */
export async function signupNameById(userId: string, fallback: string): Promise<string> {
  const [person] = await db.select({ name: schema.user.name, signupName: schema.user.signupName }).from(schema.user).where(eq(schema.user.id, userId));
  return person ? signupNameOf(person) : fallback;
}

/**
 * Writes a person's display name in a database step that is under way. The first time it changes, the name they
 * signed up with is kept beside it (read from the row as it was). A name that is the same writes nothing.
 * The caller writes the host profile's copy in the same step, where there is a profile.
 */
export async function setDisplayNameIn(tx: Tx, userId: string, name: string, now: Date): Promise<void> {
  await tx
    .update(schema.user)
    .set({ name, signupName: sql`coalesce(${schema.user.signupName}, ${schema.user.name})`, updatedAt: now })
    .where(and(eq(schema.user.id, userId), ne(schema.user.name, name)));
}
