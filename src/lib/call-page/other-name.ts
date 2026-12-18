import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Call } from "@/db/schema";

/**
 * The other person of a call, as the one looking knows them: a customer knows their host by the
 * display name on the host's page, never by the host's account name.
 *
 * (Moved here from gather.ts, unchanged, for the calendar file of a call's page: calendar-file.ts reads it, and
 * the check scripts read that file without the website's own machinery around them.)
 */
export async function otherNameOf(call: Pick<Call, "hostId" | "customerId">, role: "host" | "customer"): Promise<string | null> {
  if (role === "customer") {
    const [hostProfile] = await db.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, call.hostId));
    return hostProfile?.displayName ?? null;
  }
  const [person] = await db.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, call.customerId));
  return person?.name ?? null;
}
