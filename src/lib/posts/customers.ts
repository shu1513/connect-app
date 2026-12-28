/**
 * "People I talked with" (first called "My customers") on a host's page "Insights" (plans/161-post-results.md, part 7; the founder, 23 December 2026):
 * the people she earned from or talked with in the graph's 30 days, each with what she earned from them, how long
 * the two talked and in how many calls. One list; the page puts it in one of two orders.
 *
 * The numbers are the line over the graph taken apart by person (`earnedByCustomer`): her share after the fees,
 * of everything that person's payments brought her in those days, and the time together written down with each
 * charge. Nothing new is kept for it. Never a closed account or someone with a block between the two, in either
 * direction: such a person is left out before anything about them is returned, as on "People I have talked to".
 *
 * A host who earned in two moneys (plans/182-a-hosts-own-currency.md, rule 4; part 12): what she earned from a
 * person is added up in each money by itself and written as both, the money of her price today first ("$80.00 +
 * A$40.00"). The order "Most earned" goes by the amount in the money of her price today, the largest first, and
 * between two who are level there by the amount in her other money. No exchange rate is ever used.
 *
 * Only ever asked for the signed-in person herself: nothing in an address chooses a host.
 */
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { earnedByCustomer } from "@/lib/home/earned-all-time";
import { callsSaid, earnedAmount, earnedParts, INSIGHTS_ENGLISH, talkedParts, type InsightsSaid } from "@/lib/home/insights-words";
import { sumByMoney } from "@/lib/home/money";
import type { SentencePart } from "@/lib/home/sentence-parts";
import { openAndUnblocked, talkedBefore } from "@/lib/people/contacts";
import { openPhotosOf, photosForHost } from "@/lib/profiles/photo";
import { customerOrder, graphMoments, moneysOf, orderCents, talkWords } from "./result-rules";

export type InsightsCustomer = {
  id: string;
  name: string;
  /** Her member right now. */
  member: boolean;
  /**
   * The picture she is handed for this person, by the rule of "People I have talked to" (plans/139, rule 1): a
   * customer's by the rule of the photo's own address, a host's while their page is open to everyone. Null with
   * none: the page shows the first letter of the name then.
   */
  photoId: string | null;
  /** Whether there is a page about this person to open: someone she has talked with as their host. */
  hasPage: boolean;
  /**
   * "$312.40", "4 hours 15 minutes", "9 calls": each null with nothing to say (never "$0.00", "0 minutes", "0 calls").
   * The first two are the amounts alone, the length in English: what a copy of the phone app from before piece 3u
   * of plans/171 writes before the words "earned" and "talked". A screen of today draws the two sentences below.
   */
  earned: string | null;
  talked: string | null;
  calls: string | null;
  /** "$312.40 earned" and "4 hours 15 minutes talked" as sentences in the reader's language, the amount to stand out. */
  earnedSaid: SentencePart[] | null;
  talkedSaid: SentencePart[] | null;
  /**
   * What the two orders go by. `cents`: what she earned from this person in the money that stands first for her
   * (the money of her price today, where anyone on the list paid in it). `otherCents`: the amounts in her other
   * moneys, the same moneys in the same order for everyone on the list; left out for a host with one money.
   */
  cents: number;
  otherCents?: number[];
  seconds: number;
};

/**
 * Her customers of the graph's days, the one she earned the most from first. Empty with none. `said`: the area
 * "insights" in the reader's language (English when left out).
 */
export async function insightsCustomersFor(hostId: string, timeZone: string, now: Date, said: InsightsSaid = INSIGHTS_ENGLISH): Promise<InsightsCustomer[]> {
  const { from, before } = graphMoments(now, timeZone);
  const [earnedRows, [profile]] = await Promise.all([
    earnedByCustomer(hostId, from, before),
    // The money of her price today: of two moneys it stands first, in each amount and in the order (plans/182, part 12).
    db.select({ priceCurrency: schema.hostProfiles.priceCurrency }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId)),
  ]);
  const first = profile?.priceCurrency ?? "usd";
  const sums = earnedRows
    .map((one) => ({ ...one, sums: sumByMoney(one.sums, first) }))
    .map((one) => ({ ...one, earned: earnedAmount(one.sums), talked: talkWords(one.togetherSeconds) }))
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
  // Her moneys, the money of her price today first: every person's amounts are read in this one order.
  const moneys = moneysOf(sums.map((one) => one.sums), first);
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
        calls: one.calls > 0 ? callsSaid(one.calls, said) : null,
        earnedSaid: earnedParts(one.sums, said),
        talkedSaid: talkedParts(one.togetherSeconds, said),
        ...orderCents(one.sums, moneys),
        seconds: one.togetherSeconds,
      };
    }),
    "earned",
  );
}
