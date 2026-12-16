/**
 * Testing tool: a host's YouTube name is shown only when her channel has a public video
 * (plans/136-host-intro-video.md, rule 12, part 2), against a database made for checking. YouTube is pretended:
 * nothing here asks a network.
 *
 * What it proves. A channel connected before this rule keeps its name until its first look. A look that finds
 * an empty list takes the name off her page, out of the heading's choice and out of the search; her page stays
 * live, also when that channel is her only account. A look that finds a video brings the name back. A look
 * that could not be made changes nothing and is made again in an hour; YouTube's "no such channel" is such a
 * look. A newly connected channel is not shown until a look found a video; the same channel connected
 * again keeps what is known; another channel starts afresh. The helper's round looks only at hosts' channels
 * whose look is due, a few at a time, and stops when YouTube says "too often".
 *
 * It only runs against a database made for checking (its name must end in "_check"). It makes its own people
 * and removes what it made. No Stripe, no running app.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/youtube-name-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { and, eq, inArray, like } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().replace(/-/g, "").slice(0, 8);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

const channel = (name: string) => `UC${RUN}${name.padEnd(14, "x").slice(0, 14)}`;

async function main() {
  requireLocalDatabase();
  const database = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);
  if (!database.endsWith("_check")) throw new Error(`This script only runs against a database made for checking (its name must end in "_check"). This one is "${database}".`);

  const { db, schema } = await import("../src/db");
  const P = await import("../src/lib/profiles/profiles");
  const V = await import("../src/lib/profiles/public-video");
  const { searchHosts } = await import("../src/lib/profiles/search");
  const { headingChoice } = await import("../src/lib/profiles/heading");
  const { TERMS_VERSION } = await import("../src/lib/terms");
  type Reader = NonNullable<Parameters<typeof V.runPublicVideoRound>[1]>["reader"];
  type Answer = Awaited<ReturnType<NonNullable<Reader>["list"]>>;

  const accounts = schema.socialAccounts;
  const start = new Date();
  const made: string[] = [];

  async function person(name: string) {
    const id = `yn-${RUN}-${name}`;
    await db.insert(schema.user).values({ id, name: `${name} ${RUN}`, email: `namecheck-${RUN}-${name}@example.test`, emailVerified: true, adultConfirmedAt: start, termsAcceptedAt: start, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(id);
    return id;
  }
  const handleOf = (name: string) => `yn${RUN}${name}`.toLowerCase();
  const nameOf = (name: string, network: string) => `yn${RUN}${name}${network}`;
  async function host(name: string, options: { instagram?: boolean } = {}) {
    const id = await person(name);
    const handle = handleOf(name);
    await db.insert(schema.hostProfiles).values({ userId: id, handle, handleKey: handle, displayName: `Host ${name} ${RUN}`, pricePer15Cents: 0, status: "approved", usConfirmedAt: start });
    if (options.instagram !== false) await db.insert(accounts).values({ userId: id, network: "instagram", nameTyped: nameOf(name, "ig"), nameKey: nameOf(name, "ig"), url: "https://example.test/ig", code: "", codeExpiresAt: start, confirmedAt: new Date(start.getTime() - HOUR) });
    return id;
  }
  /** A channel as it stands in the database from before this rule: proven by a sign-in, never looked at. */
  const oldChannel = (userId: string, name: string, more: { isHeading?: boolean } = {}) =>
    db.insert(accounts).values({ userId, network: "youtube", nameTyped: nameOf(name, "yt"), nameKey: nameOf(name, "yt"), url: "https://example.test/yt", code: "", codeExpiresAt: start, confirmedAt: start, providerAccountId: channel(name), ...more });
  const youtubeOf = async (userId: string) => (await db.select().from(accounts).where(and(eq(accounts.userId, userId), eq(accounts.network, "youtube"))))[0];
  const shownNames = async (name: string) => (await P.publicProfile(handleOf(name)))?.socials.map((one) => `${one.network}:${one.name}`) ?? null;
  const found = async (typed: string) => (await searchHosts(typed, null, new Date())).filter((one) => one.handle.startsWith(`yn${RUN}`));

  /** The pretend YouTube: what each channel's public list holds. */
  const lists = new Map<string, Answer>();
  const asked: string[] = [];
  const reader: NonNullable<Reader> = {
    async list(accountKey) {
      // A channel this run did not make (another script left it in this database) cannot be read here.
      if (!accountKey.startsWith(`UC${RUN}`)) return { kind: "unavailable" };
      asked.push(accountKey);
      return lists.get(accountKey) ?? { kind: "no_account" };
    },
  };
  const some: Answer = { kind: "listed", videos: [{ itemKey: `${RUN}n01`, title: "A video", publishedAt: start }] };
  const none: Answer = { kind: "listed", videos: [] };
  /** Rounds until this run's due channels have all been looked at (other scripts' channels in this database take turns too). */
  const rounds = async (at: Date) => {
    for (let n = 0; n < 40; n++) if ((await V.runPublicVideoRound(at, { reader })).looked === 0) break;
  };

  try {
    console.log("\nThe plain rule");
    check("a list with a video says yes, an empty one no, and a look that failed says nothing", V.publicVideoFrom(some) === true && V.publicVideoFrom(none) === false && V.publicVideoFrom({ kind: "unavailable" }) === null && V.publicVideoFrom({ kind: "too_often" }) === null);
    check("\"no such channel\" says nothing either: YouTube gives that answer for a channel that is there", V.publicVideoFrom({ kind: "no_account" }) === null);
    check("only a YouTube account can be left out", P.isShownToOthers({ network: "instagram", hasPublicVideo: false }) && P.isShownToOthers({ network: "youtube", hasPublicVideo: null }) && P.isShownToOthers({ network: "youtube", hasPublicVideo: true }) && !P.isShownToOthers({ network: "youtube", hasPublicVideo: false }));
    const suggestions = readFileSync("src/lib/suggestions/suggestions.ts", "utf8");
    check("the cards of suggested hosts read their first account under the same rule", suggestions.includes("isNotNull(schema.socialAccounts.confirmedAt), SHOWN_TO_OTHERS))"));

    console.log("\nA channel connected before this rule");
    const anna = await host("anna");
    // Her YouTube channel is the one she picked as her heading.
    await oldChannel(anna, "anna", { isHeading: true });
    check("its name is shown until its first look, and is her heading", JSON.stringify(await shownNames("anna")) === JSON.stringify([`youtube:${nameOf("anna", "yt")}`, `instagram:${nameOf("anna", "ig")}`]));
    check("the search finds her by it", (await found(nameOf("anna", "yt"))).length === 1);

    console.log("\nThe first look finds an empty channel");
    lists.set(channel("anna"), none);
    await rounds(start);
    const empty = await youtubeOf(anna);
    check("the channel was asked about once, and the answer is kept", asked.filter((one) => one === channel("anna")).length === 1 && empty.hasPublicVideo === false);
    check("the next look is in a day", Math.abs((empty.publicVideoLookAt?.getTime() ?? 0) - (start.getTime() + V.PUBLIC_VIDEO.lookEveryHours * HOUR)) < MINUTE);
    check("her page shows only her Instagram name, which is now her heading", JSON.stringify(await shownNames("anna")) === JSON.stringify([`instagram:${nameOf("anna", "ig")}`]));
    check("the search no longer finds her by the YouTube name", (await found(nameOf("anna", "yt"))).length === 0);
    const byInstagram = await found(nameOf("anna", "ig"));
    check("it finds her by the Instagram name, and her card names no YouTube", byInstagram.length === 1 && byInstagram[0].socials.every((one) => one.network !== "youtube"));
    const hers = await db.select().from(accounts).where(eq(accounts.userId, anna));
    check("on her own Hosting page the channel cannot be the heading", headingChoice(hers.filter(P.isShownToOthers)) === null && headingChoice(hers)?.current === empty.id);
    check("the account still counts for her page being live", P.countsForLive(empty));

    console.log("\nNothing is asked before its time");
    asked.length = 0;
    await rounds(new Date(start.getTime() + 23 * HOUR));
    check("an hour before the day is over, the channel is not asked about", !asked.includes(channel("anna")));

    console.log("\nA day later she has published a video");
    lists.set(channel("anna"), some);
    await rounds(new Date(start.getTime() + DAY + MINUTE));
    check("the name is back by itself, and is her heading again", (await youtubeOf(anna)).hasPublicVideo === true && (await shownNames("anna"))?.[0] === `youtube:${nameOf("anna", "yt")}`);
    check("the search finds her by it again", (await found(nameOf("anna", "yt"))).length === 1);

    console.log("\nA look that cannot be made");
    lists.set(channel("anna"), { kind: "unavailable" });
    const second = new Date(start.getTime() + 2 * DAY + 2 * MINUTE);
    await rounds(second);
    const kept = await youtubeOf(anna);
    check("changes nothing: the name stays", kept.hasPublicVideo === true && (await shownNames("anna"))?.length === 2);
    check("and is made again in an hour", Math.abs((kept.publicVideoLookAt?.getTime() ?? 0) - (second.getTime() + V.PUBLIC_VIDEO.retryMinutes * MINUTE)) < MINUTE);
    lists.delete(channel("anna"));
    const third = new Date(second.getTime() + 2 * HOUR);
    await rounds(third);
    const unknown = await youtubeOf(anna);
    check("\"no such channel\" changes nothing either, and is asked again in an hour", unknown.hasPublicVideo === true && (await shownNames("anna"))?.length === 2 && Math.abs((unknown.publicVideoLookAt?.getTime() ?? 0) - (third.getTime() + V.PUBLIC_VIDEO.retryMinutes * MINUTE)) < MINUTE);

    console.log("\nA host whose only account is an empty YouTube channel");
    const bea = await host("bea", { instagram: false });
    await oldChannel(bea, "bea");
    lists.set(channel("bea"), none);
    await rounds(start);
    check("her page is live, and shows no account", JSON.stringify(await shownNames("bea")) === "[]");

    console.log("\nConnecting a channel");
    const cara = await host("cara");
    await P.confirmSocialByLogin({ userId: cara, network: "youtube", accountId: channel("cara"), username: nameOf("cara", "yt") });
    const fresh = await youtubeOf(cara);
    check("a newly connected channel is not shown until a look found a video", fresh.hasPublicVideo === false && fresh.publicVideoLookAt === null && (await shownNames("cara"))?.length === 1);
    lists.set(channel("cara"), some);
    await V.lookAtChannelNow(cara, { reader, now: start });
    check("the look right at connecting finds her videos: the name is shown", (await youtubeOf(cara)).hasPublicVideo === true && (await shownNames("cara"))?.length === 2);
    await P.confirmSocialByLogin({ userId: cara, network: "youtube", accountId: channel("cara"), username: nameOf("cara", "yt") });
    check("the same channel connected again keeps what is known of it", (await youtubeOf(cara)).hasPublicVideo === true);
    await P.confirmSocialByLogin({ userId: cara, network: "youtube", accountId: channel("caratwo"), username: nameOf("caratwo", "yt") });
    const other = await youtubeOf(cara);
    check("another channel starts afresh: not shown, and its look is due", other.hasPublicVideo === false && other.publicVideoLookAt === null && (await shownNames("cara"))?.length === 1);
    lists.set(channel("caratwo"), none);
    await V.lookAtChannelNow(cara, { reader, now: start });
    check("an empty one stays not shown after the look", (await youtubeOf(cara)).hasPublicVideo === false && (await shownNames("cara"))?.length === 1);

    console.log("\nThe helper's round");
    const dan = await person("dan");
    await oldChannel(dan, "dan");
    asked.length = 0;
    await rounds(new Date(start.getTime() + 10 * DAY));
    check("someone who is no host is not asked about", !asked.includes(channel("dan")) && (await youtubeOf(dan)).hasPublicVideo === null);
    await V.lookAtChannelNow(dan, { reader, now: start });
    check("nor right when they connect a channel", !asked.includes(channel("dan")) && (await youtubeOf(dan)).hasPublicVideo === null);
    const many: string[] = [];
    for (let n = 0; n < V.PUBLIC_VIDEO.perRound + 2; n++) {
      const one = await host(`m${n}`);
      await oldChannel(one, `m${n}`);
      lists.set(channel(`m${n}`), some);
      many.push(channel(`m${n}`));
    }
    asked.length = 0;
    const first = await V.runPublicVideoRound(new Date(start.getTime() + 10 * DAY), { reader });
    check(`one round looks at ${V.PUBLIC_VIDEO.perRound} channels at most`, first.looked <= V.PUBLIC_VIDEO.perRound && asked.length <= V.PUBLIC_VIDEO.perRound, `${first.looked}`);
    await rounds(new Date(start.getTime() + 10 * DAY));
    check("the rounds after it reach the rest", many.every((one) => asked.includes(one)));
    const late = await host("late");
    await oldChannel(late, "late");
    const later = await host("later");
    await oldChannel(later, "later");
    lists.set(channel("late"), { kind: "too_often" });
    lists.set(channel("later"), { kind: "too_often" });
    asked.length = 0;
    await V.runPublicVideoRound(new Date(start.getTime() + 10 * DAY), { reader });
    // (Whichever of the two came first ended the round: the other one was not asked about.)
    check('"you ask too often" ends the round, and both channels keep their names', asked.filter((one) => one === channel("late") || one === channel("later")).length === 1 && (await youtubeOf(late)).hasPublicVideo === null && (await youtubeOf(later)).hasPublicVideo === null);
  } finally {
    const ids = made;
    if (ids.length > 0) {
      const step = async (label: string, work: () => Promise<unknown>) => work().catch((error) => check(`afterwards: ${label}`, false, String(error).slice(0, 200)));
      await step("posts", () => db.delete(schema.networkPosts).where(inArray(schema.networkPosts.userId, ids)));
      await step("sources", () => db.delete(schema.postSources).where(inArray(schema.postSources.userId, ids)));
      await step("bio checks", () => db.delete(schema.bioChecks).where(inArray(schema.bioChecks.userId, ids)));
      await step("emails", () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `namecheck-${RUN}-%`)));
      await step("accounts on networks", () => db.delete(accounts).where(inArray(accounts.userId, ids)));
      await step("weekly hours", () => db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids)));
      await step("calendars", () => db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids)));
      await step("host settings", () => db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
      await step("profiles", () => db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
      await step("sessions", () => db.delete(schema.session).where(inArray(schema.session.userId, ids)));
      await step("people", () => db.delete(schema.user).where(inArray(schema.user.id, ids)));
    }
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
