/**
 * Testing tool: post results (plans/161-post-results.md, part 2), against a local database. It makes its own
 * people, its own free host and her posts, so no money and no Stripe are involved, and plays the counting through:
 * a view, a press on her name, a request within 30 minutes, the line she reads, the 5 followers, the founder's
 * switch, and the clean-up of the press notes. And the followers graph of part 3: her number day by day.
 *
 * It moves the founder's switches and puts them back, so it only runs on a database whose name ends in "_check".
 *
 * Not covered here: a member's booking (a membership needs a paid host with a payout account; it counts through the
 * same `countRequestInStep`), the browser's own part (half of a post on the screen for one second), and wiping an
 * account. The words and the numbers' rules are in src/lib/posts/result-rules.test.ts.
 *
 * Usage: DATABASE_URL=postgres://…/…_check npx tsx --conditions=react-server scripts/post-results-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { and, eq, inArray, like, or, sql } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const LA = "America/Los_Angeles";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail !== "" && !ok ? `  (${String(detail)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  if (!new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_check")) throw new Error('This script only runs on a database whose name ends in "_check".');
  const { db, schema } = await import("../src/db");
  const B = await import("../src/lib/booking/bookings");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const C = await import("../src/lib/posts/result-counting");
  const { postResultsFor } = await import("../src/lib/posts/results");
  const { deleteOldPresses } = await import("../src/lib/retention");
  const { followSpansOf, followerCountOf } = await import("../src/lib/follows/followers");
  const { followerGraph, followerLine, hasFollowerGraph } = await import("../src/lib/follows/graph-rules");
  const { chartFrom } = await import("../src/lib/posts/result-rules");
  const videos = schema.networkPosts;
  const texts = schema.textPosts;
  const presses = schema.postPresses;

  const made: string[] = [];
  async function person(name: string) {
    const id = `pr-${RUN}-${name}`;
    const email = `postresults-${RUN}-${name}@example.test`;
    const stamp = new Date();
    await db.insert(schema.user).values({ id, name: `Check ${name}`, email, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: TERMS_VERSION, timeZone: LA });
    // Test people have passed the identity check (a first call needs it).
    await db.insert(schema.identityChecks).values({ userId: id, stripeSessionId: `vs_postresults_${randomUUID()}`, status: "verified", adult: true, verifiedName: `Check ${name}`, checkedAt: stamp });
    made.push(id);
    return { id, name: `Check ${name}`, email };
  }
  /** A free, approved host in Los Angeles, open every day from 8 AM to 8 PM for 30-minute calls, with a YouTube source. */
  async function host(name: string) {
    const p = await person(name);
    const handle = `pr${RUN}${name}`.toLowerCase();
    await db.insert(schema.hostProfiles).values({ userId: p.id, handle, handleKey: handle, displayName: `Host ${name}`, pricePer15Cents: 0, status: "approved", usConfirmedAt: new Date() });
    await db.insert(schema.hostSettings).values({ userId: p.id }).onConflictDoNothing();
    await db.insert(schema.hostCalendars).values({ userId: p.id, timeZone: LA, lengths: "30", noticeMinutes: 10, horizonWeeks: 2, breakMinutes: 0 });
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: p.id, weekday, startMinute: 8 * 60, endMinute: 20 * 60 })));
    const [source] = await db.insert(schema.postSources).values({ userId: p.id, network: "youtube", accountKey: `UC${`${RUN}${name}`.padEnd(22, "x").slice(0, 22)}`, nameKey: handle, lookedAt: new Date() }).returning();
    return { ...p, handle, sourceId: source.id };
  }
  let videoNumber = 0;
  /** A video post of a host that went up so long ago. */
  async function video(of: { id: string; sourceId: string }, words: string, ago: number, state = "shown") {
    const at = new Date(Date.now() - ago);
    const [row] = await db.insert(videos).values({ sourceId: of.sourceId, userId: of.id, network: "youtube", itemKey: `${RUN}${String(++videoNumber).padStart(3, "0")}`, words, publishedAt: at, checkedAt: new Date(), createdAt: at, state }).returning();
    return row.id;
  }
  const follow = (followerId: string, hostId: string) => db.insert(schema.follows).values({ followerId, hostId, how: "self" });
  const numbersOf = async (id: string, text = false) => {
    const table = text ? texts : videos;
    const [row] = await db.select({ views: table.resultViews, opens: table.resultOpens, requests: table.resultRequests, fresh: table.resultNewRequests }).from(table).where(eq(table.id, id));
    return row ? `${row.views}/${row.opens}/${row.requests}/${row.fresh}` : "gone";
  };
  const noteOf = async (customerId: string, hostId: string) => (await db.select().from(presses).where(and(eq(presses.customerId, customerId), eq(presses.hostId, hostId))))[0];
  /** The customer asks the host for the next open time that nobody of this run has asked for yet. */
  const taken = new Set<number>();
  const ask = async (customer: { id: string; name: string; email: string }, hostId: string, now = new Date()) => {
    const offer = (await B.offerOf(hostId))!;
    const start = (await B.openTimes(offer, 30, now)).find((time) => time.getTime() > now.getTime() + DAY && !taken.has(time.getTime()))!;
    taken.add(start.getTime());
    return B.askForCall({ customer, hostId, startsAt: start, lengthMinutes: 30, note: "check", requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: offer.pricePer15Cents, freeCancelMinutes: offer.freeCancelMinutes }, now });
  };

  // The founder's switches are put back at the end as they were found.
  const were = await switches();
  await setSwitches({ postResults: true, textPosts: true, postsNetworks: ["youtube"] });

  try {
    const maya = await host("maya");
    const other = await host("other");
    const ben = await person("ben");
    const followers = [ben, await person("f2"), await person("f3"), await person("f4"), await person("f5")];
    for (const one of followers) await follow(one.id, maya.id);
    const zed = await person("zed");
    const postA = await video(maya, `How I started my bakery ${RUN}`, 2 * DAY);
    const oldPost = await video(maya, `An older video ${RUN}`, 8 * DAY);
    const hiddenPost = await video(maya, `A video she hid ${RUN}`, DAY, "hidden");
    const othersPost = await video(other, `Another host's video ${RUN}`, DAY);
    const [{ id: textPost }] = await db.insert(texts).values({ userId: maya.id, words: `A text post ${RUN}`, createdAt: new Date(Date.now() - 60 * MINUTE) }).returning();

    // ----------------------------------------------------------------------
    console.log("\n1. A view: a post on a follower's screen in his home feed");
    await C.countViews(ben.id, [postA, textPost, postA, oldPost, hiddenPost, othersPost, randomUUID(), "not-a-number"], new Date());
    check("her video and her text post get one view each, a post named twice once", (await numbersOf(postA)) === "1/0/0/0" && (await numbersOf(textPost, true)) === "1/0/0/0", `${await numbersOf(postA)} ${await numbersOf(textPost, true)}`);
    check("a post older than 7 days is not counted any more (R10)", (await numbersOf(oldPost)) === "0/0/0/0", await numbersOf(oldPost));
    check("nor a video she hid, nor a post of a host he does not follow", (await numbersOf(hiddenPost)) === "0/0/0/0" && (await numbersOf(othersPost)) === "0/0/0/0");
    await C.countViews(ben.id, [postA], new Date());
    check("views, not people: his feed opened again is a second view (R1)", (await numbersOf(postA)) === "2/0/0/0", await numbersOf(postA));
    await C.countViews(maya.id, [postA], new Date());
    check("her own look at her post counts nothing (R11)", (await numbersOf(postA)) === "2/0/0/0", await numbersOf(postA));
    await C.countViews(zed.id, [postA], new Date());
    check("nor does someone who does not follow her and was not suggested her", (await numbersOf(postA)) === "2/0/0/0", await numbersOf(postA));
    await follow(zed.id, maya.id);
    await db.insert(schema.blocks).values({ blockerId: maya.id, blockedId: zed.id });
    await C.countViews(zed.id, [postA], new Date());
    await C.notePress(zed.id, postA, new Date());
    check("someone she blocked counts nothing, and no note is written for him", (await numbersOf(postA)) === "2/0/0/0" && (await noteOf(zed.id, maya.id)) === undefined, await numbersOf(postA));
    await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, maya.id));
    await db.delete(schema.follows).where(eq(schema.follows.followerId, zed.id));

    // ----------------------------------------------------------------------
    console.log("\n2. A press on her name on a post");
    await C.notePress(ben.id, postA, new Date());
    let note = await noteOf(ben.id, maya.id);
    check("it counts as \"opened your page\", and the note says which post he pressed last (R2)", (await numbersOf(postA)) === "2/1/0/0" && note?.postId === postA && note.text === false, await numbersOf(postA));
    await C.notePress(ben.id, textPost, new Date());
    note = await noteOf(ben.id, maya.id);
    check("a press on her text post replaces the note: one per person and host", (await numbersOf(textPost, true)) === "1/1/0/0" && note?.postId === textPost && note.text === true && (await db.select().from(presses).where(eq(presses.customerId, ben.id))).length === 1);
    await C.notePress(ben.id, othersPost, new Date());
    await C.notePress(ben.id, hiddenPost, new Date());
    check("a press on a post he cannot have in his feed is not believed", (await noteOf(ben.id, other.id)) === undefined && (await noteOf(ben.id, maya.id))?.postId === textPost && (await numbersOf(hiddenPost)) === "0/0/0/0");

    // ----------------------------------------------------------------------
    console.log("\n3. A request within 30 minutes of the press");
    await C.notePress(ben.id, postA, new Date());
    const { booking: first } = await ask(ben, maya.id);
    check("the request is sent", first.stage === "waiting" && first.requestedAt !== null, first.stage);
    check("the post he pressed last gets it, and he is new to her (R3, R14)", (await numbersOf(postA)) === "2/2/1/1" && (await numbersOf(textPost, true)) === "1/1/0/0", `${await numbersOf(postA)} ${await numbersOf(textPost, true)}`);
    check("the note stays its 30 minutes", (await noteOf(ben.id, maya.id))?.postId === postA);
    await ask(ben, maya.id);
    check("a second request inside the 30 minutes counts too, and he is not new any more (R3, R5)", (await numbersOf(postA)) === "2/2/2/1", await numbersOf(postA));
    const f2 = followers[1];
    await ask(f2, maya.id);
    check("a request that came another way counts for no post (R6)", (await numbersOf(postA)) === "2/2/2/1" && (await numbersOf(textPost, true)) === "1/1/0/0", await numbersOf(postA));
    await C.notePress(f2.id, textPost, new Date());
    await db.update(presses).set({ pressedAt: new Date(Date.now() - 31 * MINUTE) }).where(eq(presses.customerId, f2.id));
    await ask(f2, maya.id);
    check("nor does one sent 31 minutes after the press", (await numbersOf(textPost, true)) === "1/2/0/0", await numbersOf(textPost, true));
    const f3 = followers[2];
    await C.notePress(f3.id, postA, new Date());
    await C.notePress(f3.id, oldPost, new Date());
    await ask(f3, maya.id);
    check("a press on a post older than 7 days still becomes his last press: it earns nothing, and the post pressed before it earns nothing either (R10)", (await noteOf(f3.id, maya.id))?.postId === oldPost && (await numbersOf(oldPost)) === "0/0/0/0" && (await numbersOf(postA)) === "2/3/2/1", `${await numbersOf(oldPost)} ${await numbersOf(postA)}`);

    // ----------------------------------------------------------------------
    console.log("\n4. Counting never stands in the way of a request");
    const f4 = followers[3];
    await C.notePress(f4.id, postA, new Date());
    const trigger = `pr_${RUN}_fails`;
    await db.execute(sql.raw(`create function ${trigger}() returns trigger as $$ begin if new.id = '${postA}' and new.result_requests <> old.result_requests then raise exception 'post results check: counting fails'; end if; return new; end $$ language plpgsql`));
    await db.execute(sql.raw(`create trigger ${trigger} before update on network_posts for each row execute function ${trigger}()`));
    try {
      const { booking } = await ask(f4, maya.id);
      const [saved] = await db.select({ stage: schema.bookings.stage }).from(schema.bookings).where(eq(schema.bookings.id, booking.id));
      check("with the count failing in the database, the request is sent all the same, and nothing is counted", saved?.stage === "waiting" && (await numbersOf(postA)) === "2/4/2/1", `${saved?.stage} ${await numbersOf(postA)}`);
    } finally {
      await db.execute(sql.raw(`drop trigger ${trigger} on network_posts`));
      await db.execute(sql.raw(`drop function ${trigger}()`));
    }

    // ----------------------------------------------------------------------
    console.log("\n5. The line she reads");
    let lines = await C.resultLinesOf(maya.id, [postA, textPost, oldPost, othersPost]);
    check("under her video: views, opened your page with its share, requests, and from new people", lines.get(postA) === "2 views · 4 opened your page · 2 requests · 1 from a new person", lines.get(postA));
    check("under her text post", lines.get(textPost) === "1 view · 2 opened your page · 0 requests", lines.get(textPost));
    check("no line while all numbers are zero (R12), and none for a post that is not hers", !lines.has(oldPost) && !lines.has(othersPost) && lines.size === 2);
    check("another host is handed nothing about her posts", (await C.resultLinesOf(other.id, [postA, textPost])).size === 0);
    const page = await postResultsFor(maya.id, LA, new Date());
    const listed = page.posts.find((post) => post.id === postA);
    check("her page \"Post results\" lists the post with its line, and the chart holds this run's six requests", listed?.line === lines.get(postA) && page.posts.find((post) => post.id === oldPost)?.line === null && page.days.reduce((sum, day) => sum + day.requests, 0) === 6, `${listed?.line} / ${page.days.reduce((sum, day) => sum + day.requests, 0)} requests`);
    await db.update(schema.follows).set({ unfollowedAt: new Date() }).where(and(eq(schema.follows.followerId, followers[4].id), eq(schema.follows.hostId, maya.id)));
    check("with 4 followers she gets no numbers per post (R8), on her page and on \"Post results\"", (await C.resultLinesOf(maya.id, [postA, textPost])).size === 0 && (await postResultsFor(maya.id, LA, new Date())).posts.every((post) => post.line === null));
    await db.update(schema.follows).set({ unfollowedAt: null }).where(and(eq(schema.follows.followerId, followers[4].id), eq(schema.follows.hostId, maya.id)));

    // ----------------------------------------------------------------------
    console.log("\n6. The founder's switch");
    await setSwitches({ postResults: false });
    try {
      await C.countViews(ben.id, [postA], new Date());
      await C.notePress(followers[4].id, postA, new Date());
      await db.update(presses).set({ pressedAt: new Date() }).where(eq(presses.customerId, ben.id));
      const { booking } = await ask(ben, maya.id);
      check("switched off: no view, no press and no request is counted, and the request is sent as ever", booking.stage === "waiting" && (await numbersOf(postA)) === "2/4/2/1" && (await noteOf(followers[4].id, maya.id)) === undefined, await numbersOf(postA));
      check("and she is shown no line", (await C.resultLinesOf(maya.id, [postA, textPost])).size === 0);
    } finally {
      await setSwitches({ postResults: true });
    }
    lines = await C.resultLinesOf(maya.id, [postA]);
    check("switched on again: the numbers are as they were, nothing was deleted", lines.get(postA) === "2 views · 4 opened your page · 2 requests · 1 from a new person", lines.get(postA));

    // ----------------------------------------------------------------------
    console.log("\n7. The clean-up of the press notes");
    await db.update(presses).set({ pressedAt: new Date(Date.now() - 31 * MINUTE) }).where(eq(presses.customerId, ben.id));
    await db.update(presses).set({ pressedAt: new Date(Date.now() - 29 * MINUTE) }).where(eq(presses.customerId, f3.id));
    await deleteOldPresses(new Date());
    check("a note older than 30 minutes is deleted, a younger one stays", (await noteOf(ben.id, maya.id)) === undefined && (await noteOf(f3.id, maya.id)) !== undefined);

    // ----------------------------------------------------------------------
    console.log("\n8. Her post's line is held by something else while he asks");
    const f5 = followers[4];
    await C.notePress(f5.id, postA, new Date());
    check("his press is counted", (await numbersOf(postA)) === "2/5/2/1", await numbersOf(postA));
    let letGo = () => {};
    const untilLetGo = new Promise<void>((resolve) => (letGo = resolve));
    let isHeld = () => {};
    const untilHeld = new Promise<void>((resolve) => (isHeld = resolve));
    const holder = db.transaction(async (tx) => {
      await tx.select({ id: videos.id }).from(videos).where(eq(videos.id, postA)).for("update");
      isHeld();
      await untilLetGo;
    });
    await untilHeld;
    const began = Date.now();
    try {
      const { booking } = await ask(f5, maya.id);
      const took = Date.now() - began;
      check("the request is sent after a short wait, uncounted", booking.stage === "waiting" && took < 8000, `${booking.stage} after ${took} ms`);
    } finally {
      letGo();
      await holder;
    }
    check("nothing was added to the post", (await numbersOf(postA)) === "2/5/2/1", await numbersOf(postA));
    await ask(f5, maya.id);
    check("his next request waits as long as any other again, and counts (he is not new any more)", (await numbersOf(postA)) === "2/5/3/1", await numbersOf(postA));

    // ----------------------------------------------------------------------
    console.log("\n9. Two tabs");
    // (Someone who has asked nobody today: one person may send only so many requests a day.)
    const tab = await person("tab");
    await follow(tab.id, maya.id);
    const pressed = Date.now();
    await C.notePress(tab.id, postA, new Date(pressed));
    await C.notePress(tab.id, textPost, new Date(pressed - 5000));
    check("an older press that is written later does not replace the newer one (R3)", (await noteOf(tab.id, maya.id))?.postId === postA && (await numbersOf(postA)) === "2/6/3/1", await numbersOf(postA));
    await ask(tab, maya.id, new Date(pressed - MINUTE));
    check("a request sent before the press is not counted for it", (await numbersOf(postA)) === "2/6/3/1", await numbersOf(postA));
    await ask(tab, maya.id);
    check("one sent after it is (and he is not new any more)", (await numbersOf(postA)) === "2/6/4/1", await numbersOf(postA));

    // ----------------------------------------------------------------------
    console.log("\n10. A host with more than 30 posts in the chart's days");
    await db.insert(texts).values(Array.from({ length: 33 }, (_, at) => ({ userId: other.id, words: `Post ${at + 1} of many ${RUN}`, createdAt: new Date(Date.now() - (1 + Math.floor(at / 3)) * DAY - at * MINUTE) })));
    const many = await postResultsFor(other.id, LA, new Date());
    check("the list holds her newest 30, the chart a dot's worth for all 34 (R7)", many.posts.length === 30 && many.days.reduce((sum, day) => sum + day.posts, 0) === 34, `${many.posts.length} listed, ${many.days.reduce((sum, day) => sum + day.posts, 0)} in the chart`);

    await db.delete(texts).where(eq(texts.id, textPost));
    check("a post's numbers go with the post", (await numbersOf(textPost, true)) === "gone");

    // ----------------------------------------------------------------------
    console.log("\n11. The followers graph (part 3): her number day by day, from what is kept already");
    const gina = await host("gina");
    // The middle of the day so many calendar days ago in Los Angeles, whatever the hour this runs at, also in a week the clocks change.
    const midday = new Date(`${new Intl.DateTimeFormat("en-CA", { timeZone: LA }).format(new Date())}T20:00:00.000Z`).getTime();
    const ago = (days: number) => new Date(midday - days * DAY);
    const fan = async (name: string, began: number, ended: number | null = null) => {
      const one = await person(name);
      await db.insert(schema.follows).values({ followerId: one.id, hostId: gina.id, how: "self", createdAt: ago(began), unfollowedAt: ended === null ? null : ago(ended) });
      return one;
    };
    await fan("ga", 40); // follows her all along
    await fan("gb", 10); // came 10 days ago
    await fan("gc", 40, 5); // unfollowed 5 days ago
    const gd = await fan("gd", 40); // she blocked him 3 days ago
    await db.insert(schema.blocks).values({ blockerId: gina.id, blockedId: gd.id, createdAt: ago(3) });
    const ge = await fan("ge", 40); // he blocked her 8 days ago
    await db.insert(schema.blocks).values({ blockerId: ge.id, blockedId: gina.id, createdAt: ago(8) });
    const gf = await fan("gf", 40); // his account was paused 2 days ago
    await db.update(schema.user).set({ pausedAt: ago(2) }).where(eq(schema.user.id, gf.id));
    const gg = await fan("gg", 40); // his account was closed 6 days ago
    await db.update(schema.user).set({ closedAt: ago(6) }).where(eq(schema.user.id, gg.id));
    await fan("gh", 40, 35); // left before the graph's days
    await fan("gi", 4, 4); // "Don't follow" after a call: began and ended in one moment
    const spans = await followSpansOf(gina.id, chartFrom(new Date()));
    const graph = followerGraph(new Date(), LA, spans.steady, spans.moving);
    const byDaysAgo = (days: number) => graph.days[graph.days.length - 1 - days]?.followers;
    check("one follow is steady, and only the ones that began or ended near these days are read one by one", spans.steady === 1 && spans.moving.length === 7, `${spans.steady} steady, ${spans.moving.length} moving`);
    check("28 days ago she had the six who followed her then", graph.before === 6 && byDaysAgo(27) === 6 && byDaysAgo(11) === 6, `${graph.before} / ${byDaysAgo(27)} / ${byDaysAgo(11)}`);
    check("a new follower counts from his day on", byDaysAgo(10) === 7 && byDaysAgo(9) === 7, `${byDaysAgo(10)} / ${byDaysAgo(9)}`);
    check("a block ends a follow on the day of the block, whoever blocked", byDaysAgo(8) === 6 && byDaysAgo(4) === 4 && byDaysAgo(3) === 3, `${byDaysAgo(8)} / ${byDaysAgo(4)} / ${byDaysAgo(3)}`);
    check("a closed account, an unfollow and a paused account each end it on their own day", byDaysAgo(7) === 6 && byDaysAgo(6) === 5 && byDaysAgo(5) === 4 && byDaysAgo(2) === 2, `${byDaysAgo(7)} / ${byDaysAgo(6)} / ${byDaysAgo(5)} / ${byDaysAgo(2)}`);
    check("today's number is the one her home page says", byDaysAgo(0) === 2 && (await followerCountOf(gina.id)) === 2, `${byDaysAgo(0)} / ${await followerCountOf(gina.id)}`);
    check("the line under the graph", followerLine(graph) === "2 followers · 4 fewer than 28 days ago" && hasFollowerGraph(graph), followerLine(graph));
    const nobody = await followSpansOf(other.id, chartFrom(new Date()));
    check("a host nobody ever followed has no graph", !hasFollowerGraph(followerGraph(new Date(), LA, nobody.steady, nobody.moving)));
  } finally {
    // What this run made is removed, so the next run starts clean. (People are left as test data, like the other booking scripts do.)
    if (made.length) {
      await db.delete(presses).where(or(inArray(presses.customerId, made), inArray(presses.hostId, made)));
      const ids = (await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.customerId, made), inArray(schema.bookings.hostId, made)))).map((b) => b.id);
      if (ids.length) {
        await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, ids));
        await db.delete(schema.bookings).where(inArray(schema.bookings.id, ids));
      }
      await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `postresults-${RUN}-%`));
      await db.delete(schema.phoneNotices).where(inArray(schema.phoneNotices.userId, made));
      await db.delete(schema.messages).where(inArray(schema.messages.userId, made));
      await db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, made), inArray(schema.blocks.blockedId, made)));
      await db.delete(schema.follows).where(or(inArray(schema.follows.followerId, made), inArray(schema.follows.hostId, made)));
      await db.delete(texts).where(inArray(texts.userId, made));
      await db.delete(videos).where(inArray(videos.userId, made));
      await db.delete(schema.postSources).where(inArray(schema.postSources.userId, made));
      await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, made));
      await db.update(schema.hostProfiles).set({ status: "suspended", hidden: true }).where(inArray(schema.hostProfiles.userId, made));
    }
    await setSwitches({ postResults: were.postResults, textPosts: were.textPosts, postsNetworks: were.postsNetworks });
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
