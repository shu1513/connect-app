/**
 * Finding a host by name, handle or confirmed social media name. Who can be
 * found is decided inside the query itself, before anything is ordered or cut
 * to the number shown: only approved, visible hosts whose account is neither
 * closed nor paused, and never someone blocked either way by the person
 * searching. The cleaning and ordering rules are plain logic in search-rules.ts.
 *
 * "Hosts to explore", the short list a visitor sees before typing anything
 * (plans/75-easier-to-use.md, part 7), is read here too, by the same rule for
 * who can be found. So is the list of pages for search engines
 * (plans/165-found-by-google-and-ai.md, rule 1).
 */
import { and, eq, gt, gte, ilike, inArray, isNotNull, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { instantOffer } from "@/lib/booking/bookings";
import { isAvailableNow, NOW } from "@/lib/booking/now-rules";
import { stripeConfigured } from "@/lib/payments/stripe";
import { averagesFor } from "@/lib/ratings/ratings";
import { photosOf } from "./photo";
import type { ShownAverage } from "@/lib/ratings/rules";
import { containsPattern, dailyDraw, drawDay, exploreOrder, keyUsable, orderResults, SEARCH, searchTerms } from "./search-rules";
import { FIRST_PROVEN, SHOWN_TO_OTHERS, shownToOthersAs } from "./profiles";
import { handleShapeProblem, tidyHandle } from "./handles";
import { isNetwork, NETWORKS, type Network } from "./social";

export type SearchResult = {
  handle: string;
  displayName: string;
  about: string;
  pricePer15Cents: number;
  /** The money of her price (plans/182, part 5). */
  priceCurrency: string;
  /** Her call lengths as her calendar stores them ("15,30,60"), for the card's price line (plans/194, part 1); null before she has saved a calendar. */
  lengths: string | null;
  /** The codes of the languages the host can hold a call in (languages.ts). Empty for a host who has not chosen yet. */
  languages: string[];
  /** Her confirmed accounts, the one proven first at the front: that one is the card's heading (plans/62-stand-in-hosts.md, decision 28). */
  socials: Array<{ network: Network; label: string; name: string }>;
  rating: ShownAverage | null;
  /** The host's photo, if they have one (plans/29). Everyone listed here has a page that is open to everyone. */
  photoId: string | null;
};

const hostId = schema.hostProfiles.userId;

/**
 * Who can be found at all: an approved page that is neither hidden nor unlisted, an account neither closed nor paused, and no block
 * in either direction with the person looking. One piece, used by the search and by "Hosts to explore", so the two
 * can never differ. It is for a question that reads host profiles joined with their users.
 */
function canBeFound(viewerId: string | null): SQL | undefined {
  return and(
    eq(schema.hostProfiles.status, "approved"),
    eq(schema.hostProfiles.hidden, false),
    // An unlisted page opens with its address only: she is in no search and no list (plans/188-unlisted-page.md).
    eq(schema.hostProfiles.unlisted, false),
    isNull(schema.user.closedAt),
    isNull(schema.user.pausedAt),
    viewerId
      ? sql`not exists (select 1 from ${schema.blocks} b where (b.blocker_id = ${viewerId} and b.blocked_id = ${hostId}) or (b.blocker_id = ${hostId} and b.blocked_id = ${viewerId}))`
      : undefined,
  );
}

/** The most addresses one list of pages may hold by the rules for such lists is 50,000; two of ours are not host pages. */
const LISTED_HOSTS_MAX = 49_998;

/**
 * The handle of every host a person who is not signed in can find here: whose page the list of pages for search
 * engines names (plans/165-found-by-google-and-ai.md, rules 1 and 16). It asks `canBeFound`, the same piece as the
 * search, so the two can never differ. Handles only; nothing else of a host is read.
 *
 * A handle that was allowed once and is not any more (a word since kept back) is left out: her page answers "not
 * found" under it (`publicProfile` asks the same rule), and the list must name no page that does not open.
 */
export async function findableHandles(): Promise<string[]> {
  const rows = await db
    .select({ handle: schema.hostProfiles.handle })
    .from(schema.hostProfiles)
    .innerJoin(schema.user, eq(schema.user.id, hostId))
    .where(canBeFound(null))
    .orderBy(schema.hostProfiles.handleKey)
    .limit(LISTED_HOSTS_MAX);
  return rows.map((row) => row.handle).filter((handle) => !handleShapeProblem(tidyHandle(handle)));
}

/** What a card says about a host, as the database has it. */
const cardColumns = {
  userId: hostId,
  handle: schema.hostProfiles.handle,
  handleKey: schema.hostProfiles.handleKey,
  displayName: schema.hostProfiles.displayName,
  about: schema.hostProfiles.about,
  pricePer15Cents: schema.hostProfiles.pricePer15Cents,
  priceCurrency: schema.hostProfiles.priceCurrency,
  // Her call lengths, for the card's price line (plans/194, part 1). A host has at most one calendar.
  lengths: sql<string | null>`(select c.lengths from ${schema.hostCalendars} c where c.user_id = ${hostId})`,
  languages: schema.hostProfiles.languages,
};

/** The confirmed accounts, the averages and the photos of these hosts: one request each for all of them. Never a photo's bytes. */
async function cardDetails(ids: string[], now: Date) {
  const [socials, ratings, photos] = await Promise.all([
    db
      .select({ userId: schema.socialAccounts.userId, network: schema.socialAccounts.network, nameKey: schema.socialAccounts.nameKey })
      .from(schema.socialAccounts)
      .where(and(inArray(schema.socialAccounts.userId, ids), isNotNull(schema.socialAccounts.confirmedAt), SHOWN_TO_OTHERS))
      .orderBy(...FIRST_PROVEN),
    averagesFor(ids, "host", now),
    photosOf(ids),
  ]);
  const socialsOf = (userId: string) => socials.filter((s) => s.userId === userId && isNetwork(s.network));
  return {
    names: (userId: string) => socialsOf(userId).map((s) => s.nameKey),
    card: (host: { userId: string; handle: string; displayName: string; about: string; pricePer15Cents: number; priceCurrency: string; lengths: string | null; languages: string[] }): SearchResult => ({
      handle: host.handle,
      displayName: host.displayName,
      about: host.about,
      pricePer15Cents: host.pricePer15Cents,
      priceCurrency: host.priceCurrency,
      lengths: host.lengths,
      languages: host.languages,
      socials: socialsOf(host.userId).map((s) => ({ network: s.network as Network, label: NETWORKS[s.network as Network].label, name: s.nameKey })),
      rating: ratings.get(host.userId) ?? null,
      photoId: photos.get(host.userId) ?? null,
    }),
  };
}

/** "This host has a confirmed social account, one that is shown, whose name fits." `s` is that account inside the condition. */
function confirmedSocial(fits: SQL): SQL {
  return sql`exists (select 1 from ${schema.socialAccounts} s where s.user_id = ${hostId} and s.confirmed_at is not null and ${shownToOthersAs("s")} and ${fits})`;
}

export async function searchHosts(typed: string, viewerId: string | null, now: Date): Promise<SearchResult[]> {
  const terms = searchTerms(typed);
  if (!terms) return [];
  const loose = keyUsable(terms);
  const text = terms.text;
  const key = terms.key;
  const prefix = (term: string) => containsPattern(term).slice(1); // "term%": starts with

  const contains = or(
    ilike(schema.hostProfiles.displayName, containsPattern(text)),
    ilike(schema.hostProfiles.handle, containsPattern(text)),
    confirmedSocial(sql`s.name_key ilike ${containsPattern(text)}`),
    loose ? ilike(schema.hostProfiles.handleKey, containsPattern(key)) : undefined,
    loose ? confirmedSocial(sql`replace(s.name_key, '_', '') ilike ${containsPattern(key)}`) : undefined,
  );
  // The same four steps as matchRank in search-rules.ts.
  const exact = or(eq(schema.hostProfiles.handle, text), confirmedSocial(sql`s.name_key = ${text}`));
  const nearlyExact = or(
    sql`lower(${schema.hostProfiles.displayName}) = ${text}`,
    loose ? eq(schema.hostProfiles.handleKey, key) : undefined,
    loose ? confirmedSocial(sql`replace(s.name_key, '_', '') = ${key}`) : undefined,
  );
  const startsWith = or(
    ilike(schema.hostProfiles.displayName, prefix(text)),
    ilike(schema.hostProfiles.handle, prefix(text)),
    confirmedSocial(sql`s.name_key ilike ${prefix(text)}`),
    loose ? ilike(schema.hostProfiles.handleKey, prefix(key)) : undefined,
    loose ? confirmedSocial(sql`replace(s.name_key, '_', '') ilike ${prefix(key)}`) : undefined,
  );

  // Best matches first, so the cut to the number shown never drops an exact match for a looser one.
  const hosts = await db
    .select(cardColumns)
    .from(schema.hostProfiles)
    .innerJoin(schema.user, eq(schema.user.id, hostId))
    .where(and(canBeFound(viewerId), contains))
    .orderBy(sql`case when ${exact} then 0 when ${nearlyExact} then 1 when ${startsWith} then 2 else 3 end`, schema.hostProfiles.displayName, schema.hostProfiles.handle)
    .limit(SEARCH.results);
  if (hosts.length === 0) return [];

  // After who is found and in which order has been decided.
  const details = await cardDetails(
    hosts.map((h) => h.userId),
    now,
  );
  return orderResults(
    hosts.map((host) => ({ ...host, socials: details.names(host.userId) })),
    terms,
  ).map(details.card);
}

export type ExploreHost = SearchResult & { availableNow: boolean };

/** A host has weekly hours that are open to everyone, or a block for everyone on a date with its own hours, from today on in her calendar's time zone (plans/94). Hours for members only do not count. */
function hoursOpenToEveryone(): SQL | undefined {
  return or(
    sql`exists (select 1 from ${schema.weeklyHours} w where w.host_id = ${hostId} and w.members_only = false)`,
    sql`exists (select 1 from ${schema.dayHours} d join ${schema.hostCalendars} c on c.user_id = d.host_id where d.host_id = ${hostId} and d.day >= (now() at time zone c.time_zone)::date and jsonb_path_exists(d.hours, '$[*] ? (@.membersOnly == false)'))`,
  );
}

/**
 * Every host who could stand in "Hosts to explore" for this person, before anything is ordered or cut (plans/75,
 * choice Y): she can be found by the search, has weekly hours that are open to everyone, or a block for everyone on
 * a date with its own hours from today on (hours for members only do not count), and can be asked for a time (what
 * `takesRequests` in booking/bookings.ts goes by: she charges nothing, or payments are switched on; Stripe need not
 * have approved her payout account yet, plans/176-two-steps-to-start.md, part 2). Never the person's own page.
 */
export async function hostsWhoFit(viewerId: string | null): Promise<string[]> {
  const free = eq(schema.hostProfiles.pricePer15Cents, 0);
  const rows = await db
    .select({ userId: hostId })
    .from(schema.hostProfiles)
    .innerJoin(schema.user, eq(schema.user.id, hostId))
    .where(
      and(
        canBeFound(viewerId),
        hoursOpenToEveryone(),
        stripeConfigured() ? undefined : free,
        viewerId ? ne(hostId, viewerId) : undefined,
      ),
    );
  return rows.map((row) => row.userId);
}

/**
 * "Hosts to explore": up to six hosts for someone who has typed nothing yet (plans/75-easier-to-use.md, part 7).
 * The hosts who are available right now come first, the other places are filled by the daily draw. Nothing is
 * stored: it is worked out each time, so a host who is paused at noon is gone from it at noon.
 *
 * "Available now" is asked the cheap way the Following page uses (follows/follows.ts): one read of who has it
 * switched on at this moment, and the full rule of the host's own page (`instantOffer`) only for those few, in the
 * draw's order and only until six are found. `availableNow: false` (the apps' own switch is off): nobody is marked,
 * and nobody stands in front for it.
 */
export async function hostsToExplore(viewerId: string | null, now: Date, opts: { availableNow: boolean } = { availableNow: true }): Promise<ExploreHost[]> {
  const drawn = dailyDraw(await hostsWhoFit(viewerId), drawDay(now));
  if (drawn.length === 0) return [];

  const available: string[] = [];
  if (opts.availableNow) {
    const on = await db
      .select({ userId: schema.hostCalendars.userId, availableUntil: schema.hostCalendars.availableUntil, availableSeenAt: schema.hostCalendars.availableSeenAt })
      .from(schema.hostCalendars)
      // Only those whose page said "still here" a moment ago: a page that went without saying goodbye leaves its row
      // switched on, and with no end time (plan 84) such rows would pile up here.
      .where(and(gt(schema.hostCalendars.availableUntil, now), gte(schema.hostCalendars.availableSeenAt, new Date(now.getTime() - NOW.presenceSeconds * 1000))));
    const saysSo = new Set(on.filter((calendar) => isAvailableNow(calendar, now)).map((calendar) => calendar.userId));
    const maybe = drawn.filter((id) => saysSo.has(id));
    for (let i = 0; i < maybe.length && available.length < SEARCH.explore; i += 5) {
      const some = maybe.slice(i, i + 5);
      const offers = await Promise.all(some.map((id) => instantOffer(id, now)));
      some.forEach((id, at) => offers[at] && available.push(id));
    }
  }

  const shown = exploreOrder(drawn, available);
  // Read under the rule for who can be found once more, so nobody is drawn who dropped out a moment ago.
  const hosts = await db
    .select(cardColumns)
    .from(schema.hostProfiles)
    .innerJoin(schema.user, eq(schema.user.id, hostId))
    .where(and(inArray(hostId, shown), canBeFound(viewerId)));
  const details = await cardDetails(shown, now);
  return shown.flatMap((id) => {
    const host = hosts.find((one) => one.userId === id);
    return host ? [{ ...details.card(host), availableNow: available.includes(id) }] : [];
  });
}
