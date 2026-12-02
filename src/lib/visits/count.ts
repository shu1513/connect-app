/**
 * Counting one visit to a host's page (plans/72-page-visits.md, part 1). One function for the website and, later,
 * the phone apps.
 *
 * It asks, in this order: is the founder's switch on; is there a page with this handle that anyone can open; is
 * the visitor not the host herself; is it not a robot's name; can the internet address be believed. Then the
 * scrambled mark is made, and in one database step the mark is written and, only if it was not there yet, the
 * host's number for today goes up by one. Two openings at the same moment still count once: the database refuses
 * the second mark.
 *
 * It answers nothing, whether it counted or not (choice H). What is kept is the mark with its day, until the
 * clean-up after the day is over, and the number. Never the account, the address or the browser's name.
 */
import { sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { publicProfile } from "@/lib/profiles/profiles";
import { switches } from "@/lib/safety/switches";
import { dayOf, isRobot, visitMark } from "./rules";

export async function countVisit(input: {
  handle: string;
  /** Who is logged in, or null. Only compared with the host; never stored. */
  viewerId: string | null;
  /** Where the signal came from. The robot's name is asked only for the website: an app's signal has come through the apps' gate. */
  from: "website" | "app";
  /** The address as `visitorAddress` read it: null when none can be believed, and then nothing is counted. */
  address: string | null;
  /** The browser's name; for an app, what the app says about itself. */
  browser: string;
  now?: Date;
}): Promise<void> {
  if (!(await switches()).pageVisitsOnAt) return;
  // Only a page anyone can open (choice E): hidden, waiting, declined, a closed account and a handle nobody has all read the same here.
  const page = await publicProfile(input.handle);
  if (!page) return;
  if (input.viewerId === page.userId) return;
  if (input.from === "website" && isRobot(input.browser)) return;
  if (!input.address) return;
  const day = dayOf(input.now ?? new Date());
  const mark = visitMark(day, page.userId, input.address, input.browser);
  const total = schema.pageVisitDays;
  await db.transaction(async (tx) => {
    const fresh = await tx.insert(schema.pageVisitMarks).values({ mark, day }).onConflictDoNothing().returning({ mark: schema.pageVisitMarks.mark });
    if (fresh.length === 0) return;
    await tx
      .insert(total)
      .values({ hostId: page.userId, day, visits: 1 })
      .onConflictDoUpdate({ target: [total.hostId, total.day], set: { visits: sql`${total.visits} + 1` } });
  });
}
