/** The week bars of several followed hosts (plans/154-week-bars-for-followed-hosts.md), read from the database. The rules are in week-rules.ts. */
import { and, eq, inArray, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { offerOf, openTimes } from "@/lib/booking/bookings";
import { firstLength } from "@/lib/booking/rules";
import { type WeekDay, weekOf } from "./week-rules";
import { ENGLISH, type Language } from "@/lib/home/languages";

/** The bars look seven days ahead: two weeks of her hours cover them in any time zone, however far ahead she takes bookings. */
const WEEKS_READ = 2;

/**
 * The week of each of these hosts for this viewer, as her own page would open for him: the times of the call length
 * her page opens with (`firstLength`), so the day he presses is a day the calendar he lands on offers. A host and a
 * viewer of whom one has blocked the other have no week: her page offers him no times either. Asked five at a time.
 *
 * `language`: the reader's, for the days' letters and short names (plans/171, part 2, piece 2c: the home page
 * hands it over). Without it they are English: the Following page and its door answer (piece 2f) do not hand one
 * over yet.
 */
export async function weeksOf(viewerId: string, hostIds: string[], timeZone: string, now: Date, language: Language = ENGLISH): Promise<Map<string, WeekDay[]>> {
  const weeks = new Map<string, WeekDay[]>();
  if (hostIds.length === 0) return weeks;
  const blocks = await db
    .select({ blockerId: schema.blocks.blockerId, blockedId: schema.blocks.blockedId })
    .from(schema.blocks)
    .where(or(and(eq(schema.blocks.blockerId, viewerId), inArray(schema.blocks.blockedId, hostIds)), and(eq(schema.blocks.blockedId, viewerId), inArray(schema.blocks.blockerId, hostIds))));
  const blocked = new Set(blocks.map((block) => (block.blockerId === viewerId ? block.blockedId : block.blockerId)));
  const asked = hostIds.filter((hostId) => !blocked.has(hostId));
  for (let i = 0; i < asked.length; i += 5) {
    const some = asked.slice(i, i + 5);
    const found = await Promise.all(
      some.map(async (hostId) => {
        const offer = await offerOf(hostId);
        const length = offer ? firstLength(offer.lengths) : null;
        if (!offer || !offer.takesRequests || length === null) return null;
        return weekOf(await openTimes({ ...offer, horizonWeeks: Math.min(offer.horizonWeeks, WEEKS_READ) }, length, now), timeZone, now, language);
      }),
    );
    some.forEach((hostId, at) => found[at] && weeks.set(hostId, found[at]));
  }
  return weeks;
}
