/**
 * What a host sees of "Tell me when a time opens" (plans/149-tell-me-when-a-time-opens.md, part 2): how many
 * people wait, and for which hours. Numbers only, never who, never when someone asked.
 *
 * Everyone who waits is counted, whatever else is so between the two (choice L): also someone she has blocked, who
 * is never told anything. So she cannot block a person, look again, and learn from the numbers which hours were his.
 * A closed account has no row any more. Kept apart from waits.ts, so the home page does not load the round.
 */
import { count, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { countMarks } from "@/lib/home/wait-hours";
import { switches } from "@/lib/safety/switches";

const waits = schema.timeWaits;

/** How many people wait for a time with this host. None while the founder's switch is off: nobody is told then. */
export async function waitingCountOf(hostId: string): Promise<number> {
  if ((await switches()).timeWaitsOff) return 0;
  const [row] = await db.select({ n: count() }).from(waits).where(eq(waits.hostId, hostId));
  return row?.n ?? 0;
}

/**
 * For each hour of the week on her own clock, how many people marked it: the mark (wait-hours.ts) and the number.
 * Each person's hours are turned into her time zone as the clocks stand this week.
 */
export async function waitNumbersOf(hostId: string, timeZone: string, now: Date): Promise<Record<number, number>> {
  if ((await switches()).timeWaitsOff) return {};
  const rows = await db.select({ marks: waits.hours, timeZone: waits.timeZone }).from(waits).where(eq(waits.hostId, hostId));
  return countMarks(rows, timeZone, now.getTime());
}
