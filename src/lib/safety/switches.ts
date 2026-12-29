/**
 * The founder's switches: "no new requests", "nobody can join a call", memberships and projects
 * (each of these two: off, on for the hosts the founder names, or on for everyone), and tips
 * (on or off).
 *
 * Memberships are ON FOR EVERYONE unless the founder turns them off or names hosts (the founder's
 * decision, 18 November 2026). The switch is there to stop them, not to start them.
 *
 * Projects are OFF unless the founder turns them on or names hosts (the founder's decision, 1 December
 * 2026: plans/69, decision 6). While they are off for a host, nothing of her project can be seen.
 */
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { openLanguagesFrom, type Language } from "@/lib/home/languages";
import { payWayOf } from "@/lib/payments/pay-way";
import { type PostNetwork, readNetworks } from "@/lib/posts/rules";

export type MembershipsSwitch = "off" | "named" | "everyone";
/** Memberships in the phone apps: everything; only spending time already paid for; or only seeing and cancelling one's own. */
export type AppMembershipsSwitch = "on" | "use_only" | "off";
export type Switches = {
  requestsOff: boolean;
  joiningOff: boolean;
  memberships: MembershipsSwitch;
  membershipsHosts: string[];
  projects: MembershipsSwitch;
  projectsHosts: string[];
  /** Tips on the website (plans/44, decision 12): on unless the founder switched them off. */
  tipsOff: boolean;
  /** "Tell me when a time opens" (plans/149-tell-me-when-a-time-opens.md): on unless the founder switched it off. Off hides the link and stops the round; nobody's hours are deleted. */
  timeWaitsOff: boolean;
  /**
   * The languages the founder has opened (plans/171-the-app-in-your-language.md). None until the founder ticks one,
   * also where no switch has been saved yet: everybody sees English. English itself is never in the list.
   */
  openLanguages: Language[];
  /** The switches for the phone apps (plans/45-phone-apps/01-the-door.md). The website does not read them. */
  appMemberships: AppMembershipsSwitch;
  appTips: boolean;
  appAvailableNow: boolean;
  /** The oldest version of the app still allowed, or "" for none. */
  appOldestVersion: string;
  /** Messages between a host and a customer in the phone apps (plans/45-phone-apps/17b-messages-between-two-people.md, decision 3). Born on. */
  appConversations: boolean;
  /**
   * Messages between hosts and customers (plans/49-messaging.md, decision 31): the founder's
   * emergency stop. While true nobody can send, and everyone can still read and report. Messages
   * are on from day one, so this is false unless the founder set it, also where no switch has
   * been saved yet.
   */
  conversationsOff: boolean;
  /**
   * "Delete my account", on the website and in the apps (plans/45-phone-apps/19). Born off, and off
   * also where no switch has been saved yet: nobody sees the button, and every press is refused,
   * until the founder turns it on.
   */
  accountDeletion: boolean;
  /**
   * The face check before a call (plans/62-stand-in-hosts.md, part 4): staff's emergency stop. The check is on
   * from the day it is merged (the founder's decision), so this is false unless staff set it, also where no
   * switch has been saved yet. While true, no host is asked for a face check and nobody is kept out by one.
   */
  faceCheckOff: boolean;
  /**
   * The six countries of plans/78 on the sign-up list (part 6): the founder's stop. They are open from the day
   * part 6 is merged (the founder's decision of 4 December 2026), so this is false unless the founder set it,
   * also where no switch has been saved yet. While true, nobody can apply from them or change to one.
   */
  sixCountriesOff: boolean;
  /**
   * A price in the host's own money (plans/182-a-hosts-own-currency.md): closed until the founder opens it, also
   * where no switch has been saved yet. Since 28 December 2026 it is only ever "off" or "everyone" (the founder:
   * no choice of a money and no trial with one named host); a "named" still stored is read as "off", and its list
   * is no longer read for anything.
   */
  ownCurrency: MembershipsSwitch;
  ownCurrencyHosts: string[];
  /** A tip in US dollars at the exact fee of the card that pays it (plans/182, decision 12). Off until the founder opens it. */
  tipCardFee: boolean;
  /**
   * The networks whose videos are shown as posts (plans/103-new-videos-as-posts.md, C14). Born empty, and empty
   * also where no switch has been saved yet: nothing is read from a network and no post is shown anywhere until
   * the founder names it. Every place that reads a network or shows a post asks this each time.
   */
  postsNetworks: PostNetwork[];
  /**
   * Hosts write short text posts (plans/144-text-posts-by-hosts.md, M15). Born off, and off also where no switch has
   * been saved yet: nobody can write one and none is shown anywhere. Nothing is deleted while it is off.
   */
  textPosts: boolean;
  /**
   * Counting post results (plans/161-post-results.md, choice A). Born on (the founder, 22 December 2026), and on
   * also where no switch has been saved yet. Off: nothing is counted and no host is shown a number under a post.
   */
  postResults: boolean;
  /**
   * Counting visits to host pages (plans/72-page-visits.md, choice A): null means off, a moment means on since
   * then. Born off, and off also where no switch has been saved yet. Set by `setPageVisits`, not by `setSwitches`.
   */
  pageVisitsOnAt: Date | null;
};

/** A saved position, read strictly: anything that is not one of the three words counts as "off", the safe side. */
const asPosition = (value: string | undefined): MembershipsSwitch => (value === "named" || value === "everyone" ? value : "off");
/** The same strict reading for the apps' memberships switch: anything that is not one of the three words counts as "off". */
const asAppPosition = (value: string | undefined): AppMembershipsSwitch => (value === "on" || value === "use_only" ? value : "off");

/**
 * Code that is inside a database step of its own passes that step as the reader, so it never
 * waits for a second connection while holding the first (with every connection busy that way,
 * nothing could finish).
 */
export async function switches(reader: Pick<typeof db, "select"> = db): Promise<Switches> {
  const [row] = await reader.select().from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
  return {
    requestsOff: row?.requestsOff ?? false,
    joiningOff: row?.joiningOff ?? false,
    // Before the founder has saved any switch there is no row: memberships are on for everyone then, like the column's own default.
    memberships: row ? asPosition(row.memberships) : "everyone",
    membershipsHosts: (row?.membershipsHosts ?? "").split(",").filter(Boolean),
    // Projects start off (plans/69, decision 6): no row yet means off, like the column's own default.
    projects: row ? asPosition(row.projects) : "off",
    projectsHosts: (row?.projectsHosts ?? "").split(",").filter(Boolean),
    // Tips are on unless the founder switched them off (plans/44, decision 12): no row yet means on.
    tipsOff: row?.tipsOff ?? false,
    // "Tell me when a time opens" is on unless the founder switched it off: no row yet means on.
    timeWaitsOff: row?.timeWaitsOff ?? false,
    // No language is open until the founder ticks one: no row yet means none, like the column's own default.
    openLanguages: openLanguagesFrom(row?.openLanguages),
    // The apps: before the founder has saved any switch, each is where its column starts. Memberships in the apps
    // start "off" (plans/45-phone-apps/13-memberships.md, decision 7).
    appMemberships: row ? asAppPosition(row.appMemberships) : "off",
    appTips: row?.appTips ?? false,
    appAvailableNow: row?.appAvailableNow ?? true,
    appOldestVersion: row?.appOldestVersion ?? "",
    // Messages in the apps are on unless the founder switched them off there: no row yet means on, like the column's own default.
    appConversations: row?.appConversations ?? true,
    // Messages are on unless the founder stopped them: no row yet means on, like the column's own default.
    conversationsOff: row?.conversationsOff ?? false,
    accountDeletion: row?.accountDeletion ?? false,
    // The face check is on unless staff stopped it: no row yet means on, like the column's own default.
    faceCheckOff: row?.faceCheckOff ?? false,
    // The six countries are open unless the founder closed them: no row yet means open, like the column's own default.
    sixCountriesOff: row?.sixCountriesOff ?? false,
    // A price in the host's own money is open unless the founder closed it (his decision of 28 December 2026: "on by
    // default"): no row yet means open, like the column's own default. Anything stored that is not "everyone" reads
    // as off ("named" could be stored before that day: nobody is named for it any more).
    ownCurrency: !row || asPosition(row.ownCurrency) === "everyone" ? "everyone" : "off",
    ownCurrencyHosts: (row?.ownCurrencyHosts ?? "").split(",").filter(Boolean),
    tipCardFee: row?.tipCardFee ?? false,
    // Posts from YouTube are on unless the founder unticked it: no row yet means "youtube", like the column's own default.
    postsNetworks: readNetworks(row ? row.postsNetworks : "youtube"),
    textPosts: row?.textPosts ?? false,
    postResults: row?.postResults ?? true,
    pageVisitsOnAt: row?.pageVisitsOnAt ?? null,
  };
}

/**
 * Sets only the switches that are given; the others stay as they are. Code that has a database
 * step of its own passes it as the writer, so that the change and whatever is recorded with it
 * are saved together or not at all.
 */
export async function setSwitches(values: Partial<Omit<Switches, "pageVisitsOnAt">>, writer: Pick<typeof db, "insert"> = db): Promise<void> {
  const set = {
    ...(values.requestsOff !== undefined ? { requestsOff: values.requestsOff } : {}),
    ...(values.joiningOff !== undefined ? { joiningOff: values.joiningOff } : {}),
    ...(values.memberships !== undefined ? { memberships: asPosition(values.memberships) } : {}),
    ...(values.membershipsHosts !== undefined ? { membershipsHosts: [...new Set(values.membershipsHosts)].join(",") } : {}),
    ...(values.projects !== undefined ? { projects: asPosition(values.projects) } : {}),
    ...(values.projectsHosts !== undefined ? { projectsHosts: [...new Set(values.projectsHosts)].join(",") } : {}),
    ...(values.tipsOff !== undefined ? { tipsOff: values.tipsOff } : {}),
    ...(values.timeWaitsOff !== undefined ? { timeWaitsOff: values.timeWaitsOff } : {}),
    ...(values.openLanguages !== undefined ? { openLanguages: openLanguagesFrom(values.openLanguages.join(",")).join(",") } : {}),
    ...(values.appMemberships !== undefined ? { appMemberships: asAppPosition(values.appMemberships) } : {}),
    ...(values.appTips !== undefined ? { appTips: values.appTips } : {}),
    ...(values.appAvailableNow !== undefined ? { appAvailableNow: values.appAvailableNow } : {}),
    ...(values.appOldestVersion !== undefined ? { appOldestVersion: values.appOldestVersion } : {}),
    ...(values.appConversations !== undefined ? { appConversations: values.appConversations } : {}),
    ...(values.conversationsOff !== undefined ? { conversationsOff: values.conversationsOff } : {}),
    ...(values.accountDeletion !== undefined ? { accountDeletion: values.accountDeletion } : {}),
    ...(values.faceCheckOff !== undefined ? { faceCheckOff: values.faceCheckOff } : {}),
    ...(values.sixCountriesOff !== undefined ? { sixCountriesOff: values.sixCountriesOff } : {}),
    ...(values.ownCurrency !== undefined ? { ownCurrency: asPosition(values.ownCurrency) } : {}),
    ...(values.ownCurrencyHosts !== undefined ? { ownCurrencyHosts: [...new Set(values.ownCurrencyHosts)].join(",") } : {}),
    ...(values.tipCardFee !== undefined ? { tipCardFee: values.tipCardFee } : {}),
    ...(values.postsNetworks !== undefined ? { postsNetworks: readNetworks(values.postsNetworks.join(",")).join(",") } : {}),
    ...(values.textPosts !== undefined ? { textPosts: values.textPosts } : {}),
    ...(values.postResults !== undefined ? { postResults: values.postResults } : {}),
    updatedAt: new Date(),
  };
  await writer
    .insert(schema.siteSwitches)
    .values({ id: 1, ...set })
    .onConflictDoUpdate({ target: schema.siteSwitches.id, set });
}

/**
 * Switches the counting of visits to host pages on or off (plans/72-page-visits.md, choice A). The moment is
 * written only when the switch goes from off to on: the founder's page saves on every press, and a press with the
 * box already ticked must not move it, because the first days' numbers start at that moment. Switching off
 * empties it; the totals already counted are kept.
 */
export async function setPageVisits(on: boolean, now: Date = new Date()): Promise<void> {
  const table = schema.siteSwitches;
  await db
    .insert(table)
    .values({ id: 1, pageVisitsOnAt: on ? now : null, updatedAt: now })
    .onConflictDoUpdate({ target: table.id, set: { pageVisitsOnAt: on ? sql`coalesce(${table.pageVisitsOnAt}, ${now.toISOString()}::timestamptz)` : null, updatedAt: now } });
}

/**
 * Can someone apply as a host from the six countries of plans/78 (and can a host change her country to one)?
 * Yes, unless the founder closed them. Every place that offers or accepts a host's country asks this.
 */
export async function sixCountriesOpen(reader: Pick<typeof db, "select"> = db): Promise<boolean> {
  return !(await switches(reader)).sixCountriesOff;
}

/**
 * Is a price in a host's own money open (plans/182-a-hosts-own-currency.md)? It is unless the founder closed it
 * (open from the start since 28 December 2026). Only "everyone" opens it: someone who
 * applies from a country with a money of its own then gets that money for her price, by itself (the founder, 28
 * December 2026: "do native currency only", no choice and no button). Read in the step that saves her price as
 * well as by the page that draws the field.
 */
export async function ownCurrencyOn(reader: Pick<typeof db, "select"> = db): Promise<boolean> {
  return (await switches(reader)).ownCurrency === "everyone";
}

/**
 * Are memberships on for this host? "everyone", or "named" with this host on the list. With
 * "named" and nobody on the list they are on for nobody. Every place that checks the membership
 * switch asks this, never the plain position: a host who is not covered is treated exactly as if
 * the switch were off (months that have started go on; nothing new starts and nothing renews).
 * A host in one of the six countries of plans/78, whose customers' cards are charged in the host's own name, is
 * covered like any other since part 5 of that plan (plans/78-six-more-host-countries/05-memberships.md, piece 5e):
 * for such a host a member's month is one earning, collected once the month is over.
 */
export async function membershipsOnFor(hostId: string, reader: Pick<typeof db, "select"> = db): Promise<boolean> {
  const { memberships, membershipsHosts } = await switches(reader);
  return memberships === "everyone" || (memberships === "named" && membershipsHosts.includes(hostId));
}

/** The projects switch as it was read, asked about one host. For a page that asks about several hosts and reads the switch once. */
export function projectsCover(position: Pick<Switches, "projects" | "projectsHosts">, hostId: string): boolean {
  return position.projects === "everyone" || (position.projects === "named" && position.projectsHosts.includes(hostId));
}

/**
 * Are projects on for this host? Read exactly as memberships are: "everyone", or "named" with this
 * host on the list. While this says no she cannot start a project, write or change a post, or
 * upload, and nothing of her project is shown to anyone but the founder: no diary, no box on her
 * page or after a call, no news, no pictures, no way to contribute, and not her own project pages
 * (plans/69, decision 6). Nothing is deleted: with the switch on again, everything is back.
 */
export async function projectsOnFor(hostId: string, reader: Pick<typeof db, "select"> = db): Promise<boolean> {
  if (!projectsCover(await switches(reader), hostId)) return false;
  // A host in one of the six countries of plans/78, whose customers' cards are charged in the host's own name: a
  // contribution in the host's name is not built (contributions/start.ts refuses one). So for such a host projects
  // count as off, whatever the switch says: she is not offered a project nobody could give to.
  const [page] = await reader.select({ country: schema.hostProfiles.country }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  return !(page && payWayOf(page.country) === "host");
}

/** Are messages between hosts and customers switched on (plans/49-messaging.md, decision 31)? Off: nobody can send, everyone can still read. */
export async function conversationsOn(reader: Pick<typeof db, "select"> = db): Promise<boolean> {
  return !(await switches(reader)).conversationsOff;
}

/** Are tips after a call switched on? One switch for every host (plans/44, decision 12). */
export async function tipsOn(reader: Pick<typeof db, "select"> = db): Promise<boolean> {
  return !(await switches(reader)).tipsOff;
}

/**
 * May anything new be done for a payment of this contribution: a hold placed, money taken, a card
 * form handed out? A tip follows the tips switch; everything else follows the projects switch for
 * its host. Every place in the contribution's money code that used to ask the projects switch
 * asks this, so a tip is never stopped by the projects switch, nor a contribution by the tips one.
 */
export async function takingOnFor(contribution: { kind: string; hostId: string }, reader: Pick<typeof db, "select"> = db): Promise<boolean> {
  return contribution.kind === "tip" ? tipsOn(reader) : projectsOnFor(contribution.hostId, reader);
}
