/**
 * "People you talked with" (first called "Your customers") on a host's page "Insights" (plans/161-post-results.md, part 7; the founder, 23 December 2026):
 * the people she earned from or talked with in the graph's 30 days, each with what she earned from them, how long
 * the two talked and in how many calls. One list; the page puts it in one of two orders.
 *
 * The numbers are the line over the graph taken apart by person (`earnedByCustomer`): her share after the fees,
 * of everything that person's payments brought her in those days, and the time together written down with each
 * charge. Nothing new is kept for it. Never a closed account or someone with a block between the two, in either
 * direction: such a person is left out before anything about them is returned, as on "People you have talked to".
 *
 * Only ever asked for the signed-in person herself: nothing in an address chooses a host.
 */
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { earnedByCustomer } from "@/lib/home/earned-all-time";
import { moneyText } from "@/lib/home/money";
import { openAndUnblocked, talkedBefore } from "@/lib/people/contacts";
import { openPhotosOf, photosForHost } from "@/lib/profiles/photo";
import { customerOrder, graphMoments, talkWords } from "./result-rules";
import { RESULT_WORDS } from "./words";

export type InsightsCustomer = {
  id: string;
  name: string;
  /** Her member right now. */
  member: boolean;
  /**
   * The picture she is handed for this person, by the rule of "People you have talked to" (plans/139, rule 1): a
   * customer's by the rule of the photo's own address, a host's while their page is open to everyone. Null with
   * none: the page shows the first letter of the name then.
   */
  photoId: string | null;
  /** Whether there is a page about this person to open: someone she has talked with as their host. */
  hasPage: boolean;
  /** "$312.40", "4 hours 15 minutes", "9 calls": each null with nothing to say (never "$0.00", "0 minutes", "0 calls"). */
  earned: string | null;
  talked: string | null;
  calls: string | null;
  /** What the two orders go by. */
  cents: number;
  seconds: number;
};

/** Her customers of the graph's days, the one she earned the most from first. Empty with none. */
export async function insightsCustomersFor(hostId: string, timeZone: string, now: Date): Promise<InsightsCustomer[]> {
  const { from, before } = graphMoments(now, timeZone);
  const sums = (await earnedByCustomer(hostId, from, before))
    .map((one) => ({ ...one, earned: one.cents > 0 ? moneyText(one.cents) : null, talked: talkWords(one.togetherSeconds) }))
    // Someone with neither money nor time to say is not listed (a charge that was given back whole).
    .filter((one) => one.customerId !== hostId && (one.earned || one.talked));
  if (sums.length === 0) return [];
  const ids = sums.map((one) => one.customerId);
  const open = await openAndUnblocked(hostId, ids);
  const shown = ids.filter((id) => open.has(id));
  if (shown.length === 0) return [];
  const [people, members, talkedWith, customerPhotos, hostPhotos] = await Promise.all([
    db.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, shown)),
    db.select({ id: schema.memberships.customerId }).from(schema.memberships).where(and(eq(schema.memberships.hostId, hostId), inArray(schema.memberships.customerId, shown), eq(schema.memberships.status, "active"))),
    talkedBefore(hostId, shown, now),
    photosForHost(hostId, shown),
    openPhotosOf(shown),
  ]);
  const nameOf = new Map(people.map((one) => [one.id, one.name]));
  const isMember = new Set(members.map((one) => one.id));
  return customerOrder(
    sums.flatMap((one) => {
      const name = nameOf.get(one.customerId);
      if (!name) return [];
      return {
        id: one.customerId,
        name,
        member: isMember.has(one.customerId),
        photoId: hostPhotos.get(one.customerId) ?? customerPhotos.get(one.customerId) ?? null,
        hasPage: (talkedWith.get(one.customerId)?.hosted ?? 0) > 0,
        earned: one.earned,
        talked: one.talked,
        // A call the two were in, however short: "1 call" also where the time is under half a minute and not said.
        calls: one.calls > 0 ? RESULT_WORDS.customers.calls(one.calls) : null,
        cents: one.cents,
        seconds: one.togetherSeconds,
      };
    }),
    "earned",
  );
}
