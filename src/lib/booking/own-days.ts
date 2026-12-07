/**
 * The dates a host gave their own hours (plans/94-available-hours-calendar.md), read from the database. A file of
 * its own, so that the rule for open times (bookings.ts) and the calendar's settings (calendar.ts) can both read
 * them without leaning on each other.
 */
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { DayBlock } from "@/db/schema";
import { dayBlocks, type OwnDay } from "./slots";

/** Every date the host gave its own hours, oldest first, each list read with care (slots.ts, dayBlocks). */
export async function ownDaysOf(reader: Pick<typeof db, "select">, hostId: string): Promise<Array<OwnDay<DayBlock>>> {
  const rows = await reader.select({ day: schema.dayHours.day, hours: schema.dayHours.hours }).from(schema.dayHours).where(eq(schema.dayHours.hostId, hostId)).orderBy(asc(schema.dayHours.day));
  return rows.map((row) => ({ day: row.day, hours: dayBlocks(row.hours) }));
}
