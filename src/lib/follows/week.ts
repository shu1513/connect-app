/** The week bars of several followed hosts (plans/154-week-bars-for-followed-hosts.md), read from the database. The rules are in week-rules.ts. */
import { offerOf, openTimes } from "@/lib/booking/bookings";
import { type WeekDay, weekOf } from "./week-rules";

/** The week of each of these hosts, as her own page would offer it for her shortest call. Asked five at a time. */
export async function weeksOf(hostIds: string[], timeZone: string, now: Date): Promise<Map<string, WeekDay[]>> {
  const weeks = new Map<string, WeekDay[]>();
  for (let i = 0; i < hostIds.length; i += 5) {
    const some = hostIds.slice(i, i + 5);
    const found = await Promise.all(
      some.map(async (hostId) => {
        const offer = await offerOf(hostId);
        if (!offer || !offer.canTakePaid || offer.lengths.length === 0) return null;
        return weekOf(await openTimes(offer, Math.min(...offer.lengths), now), timeZone, now);
      }),
    );
    some.forEach((hostId, at) => found[at] && weeks.set(hostId, found[at]));
  }
  return weeks;
}
