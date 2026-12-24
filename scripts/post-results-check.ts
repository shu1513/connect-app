/**
 * Testing tool: post results (plans/161-post-results.md, part 2), against a local database. It makes its own
 * people, its own free host and her posts, so no money and no Stripe are involved, and plays the counting through:
 * a view, a press on her name, a request within 30 minutes, the line she reads, the 5 followers, the founder's
 * switch, and the clean-up of the press notes. And the followers graph of part 3: her number day by day. And part
 * 5: the day's number of requests from a post, the graph's own rule for a request, "from Available now", the two
 * orders of her posts, and what closing an account and the clean-up after 35 days delete. And part 6: the line over
 * the graph, how long she talked and what she earned on the graph's days (payments pretended in the database).
 *
 * It moves the founder's switches and puts them back, so it only runs on a database whose name ends in "_check".
 *
 * Not covered here: a member's booking with membership time (a membership needs a paid host with a payout account;
 * that it counts for no post is in scripts/member-calls-check.ts), a host's price changes
 * (scripts/top-price-check.ts), the browser's own part (half of a post on the screen for one second), and wiping an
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
/** The calendar day of a moment on a clock: "2026-12-22". */
const dayIn = (timeZone: string, at: Date) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(at);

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
  const { deleteOldPresses, deleteOldRequestDays, deleteOldPriceChanges } = await import("../src/lib/retention");
  const { closeAccount } = await import("../src/lib/profiles/closing");
  const { followSpansOf, followerCountOf } = await import("../src/lib/follows/followers");
  const { followerGraph, followerLine, hasFollowerGraph } = await import("../src/lib/follows/graph-rules");
  const { chartFrom } = await import("../src/lib/posts/result-rules");
  const videos = schema.networkPosts;
  const texts = schema.textPosts;
  const presses = schema.postPresses;
  const dayRows = schema.postRequestDays;
  /** A host's numbers per day as they are kept: "2026-12-22 America/Los_Angeles 2", the oldest day first. */
  const daysOf = async (hostId: string) => (await db.select().from(dayRows).where(eq(dayRows.hostId, hostId)).orderBy(dayRows.day)).map((row) => `${row.day} ${row.timeZone} ${row.requests}`).join(", ");
  /** The sum of them: this script's requests may fall on two days when it runs over midnight. */
  const fromPostsKept = async (hostId: string) => (await db.select().from(dayRows).where(eq(dayRows.hostId, hostId))).reduce((sum, row) => sum + row.requests, 0);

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
    check("part 5: each of the two raised the day's number of requests from a post, kept with her time zone and no name", (await fromPostsKept(maya.id)) === 2 && (await db.select().from(dayRows).where(eq(dayRows.hostId, maya.id))).every((row) => row.timeZone === LA && row.day <= dayIn(LA, new Date())), await daysOf(maya.id));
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
    // Part 5: the day's number fails after the post's own count went through. Both are undone, and the request is sent.
    const dayTrigger = `pr_${RUN}_day_fails`;
    const keptBefore = await daysOf(maya.id);
    await db.execute(sql.raw(`create function ${dayTrigger}() returns trigger as $$ begin if new.host_id = '${maya.id}' then raise exception 'post results check: the day fails'; end if; return new; end $$ language plpgsql`));
    await db.execute(sql.raw(`create trigger ${dayTrigger} before insert or update on post_request_days for each row execute function ${dayTrigger}()`));
    try {
      const { booking } = await ask(f4, maya.id);
      const [saved] = await db.select({ stage: schema.bookings.stage }).from(schema.bookings).where(eq(schema.bookings.id, booking.id));
      check("with the day's number failing after the post's count, the request is sent all the same, and neither is counted", saved?.stage === "waiting" && (await numbersOf(postA)) === "2/4/2/1" && (await daysOf(maya.id)) === keptBefore, `${saved?.stage} ${await numbersOf(postA)} / ${await daysOf(maya.id)}`);
    } finally {
      await db.execute(sql.raw(`drop trigger ${dayTrigger} on post_request_days`));
      await db.execute(sql.raw(`drop function ${dayTrigger}()`));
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
    check("her page \"Post results\" lists the post with its line, and the chart holds this run's seven requests", listed?.line === lines.get(postA) && page.posts.find((post) => post.id === oldPost)?.line === null && page.days.reduce((sum, day) => sum + day.requests, 0) === 7, `${listed?.line} / ${page.days.reduce((sum, day) => sum + day.requests, 0)} requests`);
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
    // Part 5: the same with the day's own line held: the post's count went through first, and is undone with it.
    const keptHeld = await daysOf(maya.id);
    let letDayGo = () => {};
    const untilDayLetGo = new Promise<void>((resolve) => (letDayGo = resolve));
    let dayIsHeld = () => {};
    const untilDayHeld = new Promise<void>((resolve) => (dayIsHeld = resolve));
    const dayHolder = db.transaction(async (tx) => {
      await tx.select({ day: dayRows.day }).from(dayRows).where(eq(dayRows.hostId, maya.id)).for("update");
      dayIsHeld();
      await untilDayLetGo;
    });
    await untilDayHeld;
    const dayBegan = Date.now();
    try {
      const { booking } = await ask(f5, maya.id);
      const took = Date.now() - dayBegan;
      check("with the day's number held by something else, the request is sent after a short wait, and neither count is raised", booking.stage === "waiting" && took < 8000 && (await numbersOf(postA)) === "2/5/2/1", `${booking.stage} after ${took} ms, ${await numbersOf(postA)}`);
    } finally {
      letDayGo();
      await dayHolder;
    }
    check("and the day's number is as it was", (await daysOf(maya.id)) === keptHeld, `${keptHeld} / ${await daysOf(maya.id)}`);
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
    check("with no request counted for a post of hers, there is no order by requests", many.most === null && many.fromPosts === 0);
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
    check("the graph has 30 days, and 30 days ago she had the six who followed her then", graph.days.length === 30 && graph.before === 6 && byDaysAgo(29) === 6 && byDaysAgo(11) === 6, `${graph.days.length} / ${graph.before} / ${byDaysAgo(29)} / ${byDaysAgo(11)}`);
    check("a new follower counts from his day on", byDaysAgo(10) === 7 && byDaysAgo(9) === 7, `${byDaysAgo(10)} / ${byDaysAgo(9)}`);
    check("a block ends a follow on the day of the block, whoever blocked", byDaysAgo(8) === 6 && byDaysAgo(4) === 4 && byDaysAgo(3) === 3, `${byDaysAgo(8)} / ${byDaysAgo(4)} / ${byDaysAgo(3)}`);
    check("a closed account, an unfollow and a paused account each end it on their own day", byDaysAgo(7) === 6 && byDaysAgo(6) === 5 && byDaysAgo(5) === 4 && byDaysAgo(2) === 2, `${byDaysAgo(7)} / ${byDaysAgo(6)} / ${byDaysAgo(5)} / ${byDaysAgo(2)}`);
    check("today's number is the one her home page says", byDaysAgo(0) === 2 && (await followerCountOf(gina.id)) === 2, `${byDaysAgo(0)} / ${await followerCountOf(gina.id)}`);
    check("the line under the graph", followerLine(graph) === "2 followers" && hasFollowerGraph(graph), followerLine(graph));
    const nobody = await followSpansOf(other.id, chartFrom(new Date()));
    check("a host nobody ever followed has no graph", !hasFollowerGraph(followerGraph(new Date(), LA, nobody.steady, nobody.moving)));

    // ----------------------------------------------------------------------
    console.log("\n12. Part 5: the day's number of requests from a post, and what the one graph is drawn from");
    const total = (page: Awaited<ReturnType<typeof postResultsFor>>) => page.days.reduce((sum, day) => sum + day.requests, 0);
    check("a request the count failed for, one sent with the switch off, and one that waited for the post's line raised no day: four were counted, as on the post", (await fromPostsKept(maya.id)) === 4 && (await numbersOf(postA)) === "2/6/4/1", `${await daysOf(maya.id)} / ${await numbersOf(postA)}`);
    const newer = await video(maya, `A newer video nobody pressed ${RUN}`, 60 * MINUTE);
    let five = await postResultsFor(maya.id, LA, new Date());
    check("her graph: thirteen requests, four of them from posts, on the days they were sent", total(five) === 13 && five.fromPosts === 4 && five.days.every((day) => day.fromPosts <= day.requests), `${total(five)} / ${five.fromPosts}`);
    check("\"Newest\": the newest post first; \"Most requests\": the one with four requests first, then the others, the newer first", five.posts.map((post) => post.id).join() === [newer, postA, oldPost].join() && five.most?.map((post) => post.id).join() === [postA, newer, oldPost].join(), `${five.posts.map((post) => post.words)} / ${five.most?.map((post) => post.words)}`);
    const best = five.most?.[0];
    check("a post says its requests to stand out and its views under them; the one line an older app reads is as it was", best?.requests === "4 requests · 1 from a new person" && best.views === "2 views · 6 opened your page" && best.line === "2 views · 6 opened your page · 4 requests · 1 from a new person" && five.most?.[1].requests === null && five.most?.[1].views === null, `${best?.requests} / ${best?.views} / ${best?.line}`);

    // One decision for everything that comes from the counting: four followers, or the founder's switch.
    // (Six people follow her by now: the five, and the one with two tabs.)
    const leaving = and(inArray(schema.follows.followerId, [followers[4].id, tab.id]), eq(schema.follows.hostId, maya.id));
    await db.update(schema.follows).set({ unfollowedAt: new Date() }).where(leaving);
    const four = await postResultsFor(maya.id, LA, new Date());
    check("with 4 followers the answer holds no \"from posts\", no order by requests and no lines; the requests are all there", four.fromPosts === 0 && four.most === null && four.days.every((day) => day.fromPosts === 0) && four.posts.every((post) => post.line === null && post.requests === null && post.views === null && post.count === 0) && total(four) === 13, `${four.fromPosts} / ${total(four)}`);
    await db.update(schema.follows).set({ unfollowedAt: null }).where(leaving);
    await setSwitches({ postResults: false });
    try {
      const off = await postResultsFor(maya.id, LA, new Date());
      check("and the same with the founder's switch off", off.fromPosts === 0 && off.most === null && off.posts.every((post) => post.line === null && post.requests === null && post.views === null) && total(off) === 13, `${off.fromPosts} / ${total(off)}`);
    } finally {
      await setSwitches({ postResults: true });
    }

    // The graph's own rule for a request (F19), and "from Available now" (F23).
    const mayas = await db.select({ id: schema.bookings.id }).from(schema.bookings).where(eq(schema.bookings.hostId, maya.id)).orderBy(schema.bookings.createdAt);
    const turn = (index: number, change: Partial<typeof schema.bookings.$inferInsert>) => db.update(schema.bookings).set(change).where(eq(schema.bookings.id, mayas[index].id));
    check("none of them was made while she was \"Available now\"", five.fromNow === 0);
    await turn(12, { source: "member" });
    await turn(11, { source: "admin" });
    await turn(10, { requestedAt: null });
    await turn(9, { source: "now" });
    await turn(8, { source: "now" });
    five = await postResultsFor(maya.id, LA, new Date());
    check("a booking with membership time, a test call and a request given up at the card step are not requests on her graph; one sent while she was \"Available now\" is, and is counted as that", total(five) === 10 && five.fromNow === 2, `${total(five)} / ${five.fromNow}`);
    check("a day never shows more from posts than it has requests", five.days.every((day) => day.fromPosts <= day.requests) && five.fromPosts <= 10, `${five.fromPosts}`);
    await db.update(dayRows).set({ requests: 99 }).where(eq(dayRows.hostId, maya.id));
    five = await postResultsFor(maya.id, LA, new Date());
    const keptDays = new Set((await db.select({ day: dayRows.day }).from(dayRows).where(eq(dayRows.hostId, maya.id))).map((row) => row.day));
    const capped = five.days.filter((day) => keptDays.has(day.day)).reduce((sum, day) => sum + day.requests, 0);
    check("not even when the kept number says more: each such day shows all its requests as from posts, and the sum beside the total is the sum of the bars", five.days.every((day) => day.fromPosts === (keptDays.has(day.day) ? day.requests : 0)) && five.fromPosts === capped && capped > 0 && capped <= 10, `${five.fromPosts} / ${capped}`);

    // Her time zone changed: a day counted on another clock is not shown, and starts again at one.
    await db.update(dayRows).set({ timeZone: "Asia/Tokyo", requests: 3 }).where(eq(dayRows.hostId, maya.id));
    five = await postResultsFor(maya.id, LA, new Date());
    check("a day counted in another time zone than hers of now is not shown", five.fromPosts === 0 && five.days.every((day) => day.fromPosts === 0), `${five.fromPosts}`);
    const zoe = await person("zoe");
    await follow(zoe.id, maya.id);
    await C.notePress(zoe.id, postA, new Date());
    await ask(zoe, maya.id);
    const today = (await db.select().from(dayRows).where(and(eq(dayRows.hostId, maya.id), eq(dayRows.day, dayIn(LA, new Date())))))[0];
    check("the next request from a post starts that day again at one, in her time zone of now", today?.requests === 1 && today.timeZone === LA && (await postResultsFor(maya.id, LA, new Date())).fromPosts === 1, await daysOf(maya.id));
    const tokyo = await postResultsFor(maya.id, "Asia/Tokyo", new Date());
    check("and read on another clock, nothing of it is shown", tokyo.fromPosts === 0);

    // The best post may be an old one: the order is made before the cut to 30.
    for (const one of followers) await follow(one.id, other.id);
    const [oldest] = await db.select({ id: texts.id, words: texts.words }).from(texts).where(eq(texts.userId, other.id)).orderBy(texts.createdAt).limit(1);
    await db.update(texts).set({ resultRequests: 3, resultNewRequests: 2 }).where(eq(texts.id, oldest.id));
    const long = await postResultsFor(other.id, LA, new Date());
    check("with more than 30 posts, the one with the most requests stands first although it is not among the newest 30", long.most?.length === 30 && long.most[0].id === oldest.id && long.most[0].requests === "3 requests · 2 from new people" && !long.posts.some((post) => post.id === oldest.id), `${long.most?.[0]?.words} / ${long.most?.length}`);

    // Part 6: the line over the graph, "1 hour 20 minutes talked · $…  earned". Pretended: calls and their payments
    // are written straight into the database, charged on chosen days.
    {
      const { splitAfterRefunds } = await import("../src/lib/payments/pricing");
      const { moneyText } = await import("../src/lib/home/money");
      const { talkWords } = await import("../src/lib/posts/result-rules");
      const pay = await host("pay");
      const late = await host("late");
      const guest = await person("payguest");
      const stamp = new Date();
      const firstDay = (await postResultsFor(pay.id, LA, stamp)).days[0].day;
      // The first moment of the graph's first day on her clock: the earliest quarter of an hour that is that day in Los Angeles.
      let dayStarts = Date.parse(`${firstDay}T00:00:00.000Z`) - DAY;
      while (dayIn(LA, new Date(dayStarts)) !== firstDay) dayStarts += 15 * MINUTE;
      let callNumber = 0;
      /** Every payment written for the host "pay": when it was charged, her share of it now, and the time together it wrote down. */
      const paid: Array<{ at: Date; share: number; seconds: number }> = [];
      /** A call she hosted, and one payment for it that went through at that moment: 4.9% and 30 cents are Connect's, the rest hers. */
      const paidCall = async (hostId: string, chargedAt: Date, cents: number, togetherSeconds: number | null, more: { refundedCents?: number; monthId?: string; customerId?: string; callId?: string } = {}) => {
        const startsAt = new Date(chargedAt.getTime() - 40 * MINUTE);
        // (With `callId`: one more payment for a call that is there, as time added in a call is.)
        const [call] = more.callId
          ? [{ id: more.callId }]
          : await db
              .insert(schema.calls)
              .values({ hostId, customerId: more.customerId ?? guest.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MINUTE), roomName: `pr-${RUN}-pay-${++callNumber}`, pricePer15Cents: 2500, closedAt: chargedAt })
              .returning({ id: schema.calls.id });
        const fee = Math.round(cents * 0.049) + 30;
        const refundedCents = more.refundedCents ?? 0;
        // (A call has one payment of its own; a further one belongs to the time that was added.)
        const [added] = more.callId
          ? await db.insert(schema.callExtensions).values({ callId: call.id, minutes: 10, oldEndsAt: startsAt, newEndsAt: new Date(startsAt.getTime() + 10 * MINUTE), priceCents: cents, status: "accepted", decidedAt: chargedAt }).returning({ id: schema.callExtensions.id })
          : [null];
        await db.insert(schema.payments).values({ ...(more.monthId ? { kind: "member_call", monthId: more.monthId } : {}), ...(added ? { extensionId: added.id } : {}), callId: call.id, coversFrom: startsAt, coversUntil: new Date(startsAt.getTime() + 30 * MINUTE), pricePer15Cents: 2500, bookedCents: cents, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, status: "charged", chargedCents: cents, chargedAt, originalFeeCents: fee, originalHostShareCents: cents - fee, refundedCents, frozenHostSeconds: togetherSeconds, frozenCustomerSeconds: togetherSeconds, frozenTogetherSeconds: togetherSeconds });
        const share = splitAfterRefunds({ chargeCents: cents, refundedCents, originalHostShareCents: cents - fee }).hostShareCents;
        if (hostId === pay.id) paid.push({ at: chargedAt, share, seconds: togetherSeconds ?? 0 });
        return share;
      };
      const totalsOf = async (hostId: string, zone = LA) => (await postResultsFor(hostId, zone, stamp)).totals.map((one) => `${one.amount} ${one.word}`).join(" · ");
      try {
        check("a host with no payment in these days has no line over her graph", (await totalsOf(pay.id)) === "" && (await totalsOf(maya.id)) === "");
        // Three days ago: a call of 30 minutes. Five days ago: one of 25 minutes, of which $10.00 were given back.
        let hers = await paidCall(pay.id, new Date(stamp.getTime() - 3 * DAY), 5000, 30 * 60);
        hers += await paidCall(pay.id, new Date(stamp.getTime() - 5 * DAY), 4000, 25 * 60, { refundedCents: 1000 });
        check("a call counts with its time together and her share after our fee; a refund lowers what she earned and not the time talked", (await totalsOf(pay.id)) === `55 minutes talked · ${moneyText(hers)} earned`, await totalsOf(pay.id));
        // Half an hour into the graph's first day on her clock, and half an hour before it.
        hers += await paidCall(pay.id, new Date(dayStarts + 30 * MINUTE), 2000, 10 * 60);
        const before = await paidCall(pay.id, new Date(dayStarts - 30 * MINUTE), 7000, 30 * 60);
        check("a payment counts from the first day of her graph on, by her own clock: half an hour into that day yes, half an hour before it no", (await totalsOf(pay.id)) === `1 hour 5 minutes talked · ${moneyText(hers)} earned`, await totalsOf(pay.id));
        void before;
        // A member's call of 15 minutes, a member's unused time that ran out ($12.34 for her), and a tip ($5.00 for her).
        const takenAt = new Date(stamp.getTime() - 2 * DAY);
        const noFee = { feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0 };
        const [membership] = await db.insert(schema.memberships).values({ hostId: pay.id, customerId: guest.id, status: "ended", period: 1 }).returning({ id: schema.memberships.id });
        const [agreement] = await db.insert(schema.membershipAgreements).values({ membershipId: membership.id, requestId: randomUUID(), kind: "joined", offerVersion: 1, pricePer15Cents: 750, minutes: 120, firstMonthNumber: 1, at: new Date(stamp.getTime() - 40 * DAY) }).returning({ id: schema.membershipAgreements.id });
        const [month] = await db
          .insert(schema.membershipMonths)
          .values({ membershipId: membership.id, period: 1, number: 1, agreementId: agreement.id, originKey: `postresults-${randomUUID()}`, pricePer15Cents: 750, includedMinutes: 120, totalCents: 6000, ...noFee, startsAt: new Date(stamp.getTime() - 35 * DAY), endsAt: new Date(stamp.getTime() - 5 * DAY) } as typeof schema.membershipMonths.$inferInsert)
          .returning({ id: schema.membershipMonths.id });
        hers += await paidCall(pay.id, new Date(stamp.getTime() - 6 * DAY), 750, 15 * 60, { monthId: month.id });
        await db.insert(schema.payments).values({ kind: "member_expired", monthId: month.id, coversFrom: takenAt, coversUntil: takenAt, pricePer15Cents: 750, bookedCents: 1300, ...noFee, status: "charged", chargedCents: 1300, chargedAt: takenAt, originalFeeCents: 66, originalHostShareCents: 1234 });
        // (A tip is a tip for one of her calls.)
        const [tipped] = await db.select({ id: schema.calls.id }).from(schema.calls).where(eq(schema.calls.hostId, pay.id)).limit(1);
        const [tip] = await db.insert(schema.contributions).values({ hostId: pay.id, contributorId: guest.id, amountCents: 546, status: "ended", endedAt: takenAt, endedHow: "paid", requestKey: randomUUID(), kind: "tip", callId: tipped.id, tipCents: 500 }).returning({ id: schema.contributions.id });
        const charge = `ch_postresults${randomUUID().replace(/-/g, "")}`;
        const [tipPayment] = await db.insert(schema.contributionPayments).values({ contributionId: tip.id, number: 1, originKey: `postresults-${randomUUID()}`, amountCents: 546, ...noFee, stripeChargeId: charge, status: "taken", takenAt, takenCents: 546 }).returning({ id: schema.contributionPayments.id });
        await db.insert(schema.payments).values({ kind: "contribution", contributionPaymentId: tipPayment.id, coversFrom: takenAt, coversUntil: takenAt, pricePer15Cents: 0, bookedCents: 546, ...noFee, status: "charged", chargedCents: 546, chargedAt: takenAt, originalFeeCents: 46, originalHostShareCents: 500, stripeChargeId: charge });
        hers += 1234 + 500;
        paid.push({ at: takenAt, share: 1234, seconds: 0 }, { at: takenAt, share: 500, seconds: 0 });
        check("a member's call is in both numbers; her members' unused time and a tip are in what she earned, as in \"All time\"", (await totalsOf(pay.id)) === `1 hour 20 minutes talked · ${moneyText(hers)} earned`, await totalsOf(pay.id));
        check("it is nobody else's: the customer who paid all of it has no line", (await postResultsFor(guest.id, LA, stamp)).totals.length === 0);
        // On another clock the graph has other days, and a payment belongs to the day it was charged on that clock.
        for (const zone of ["Asia/Tokyo", "Pacific/Honolulu"]) {
          const first = (await postResultsFor(pay.id, zone, stamp)).days[0].day;
          const theirs = paid.filter((one) => dayIn(zone, one.at) >= first);
          const expected = `${talkWords(theirs.reduce((sum, one) => sum + one.seconds, 0))} talked · ${moneyText(theirs.reduce((sum, one) => sum + one.share, 0))} earned`;
          check(`read on the clock of ${zone}, each payment counts by the day it was charged there`, (await totalsOf(pay.id, zone)) === expected, `${await totalsOf(pay.id, zone)} / ${expected}`);
        }
        // A late cancellation that was charged: money, and no time talked. And a payment that is not charged counts for nothing.
        const lateShare = await paidCall(late.id, new Date(stamp.getTime() - DAY), 3000, null);
        const [open] = await db.insert(schema.calls).values({ hostId: late.id, customerId: guest.id, startsAt: new Date(stamp.getTime() - 2 * DAY), endsAt: new Date(stamp.getTime() - 2 * DAY + 30 * MINUTE), roomName: `pr-${RUN}-pay-open`, pricePer15Cents: 2500 }).returning({ id: schema.calls.id });
        await db.insert(schema.payments).values({ callId: open.id, coversFrom: new Date(stamp.getTime() - 2 * DAY), coversUntil: new Date(stamp.getTime() - 2 * DAY + 30 * MINUTE), pricePer15Cents: 2500, bookedCents: 5000, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, status: "held", chargedAt: new Date(stamp.getTime() - 2 * DAY), chargedCents: 5000, originalFeeCents: 275, originalHostShareCents: 4725, frozenTogetherSeconds: 1800 });
        // (That payment carries a day, a share and a time on purpose: only its state keeps it out.)
        check("money without a call that took place says only what she earned: never \"0 minutes talked\"; a payment that is only held counts for nothing", (await totalsOf(late.id)) === `${moneyText(lateShare)} earned`, await totalsOf(late.id));
        // Twenty seconds together and everything given back: neither part has anything to say.
        const short = await host("short");
        await paidCall(short.id, new Date(stamp.getTime() - DAY), 1000, 20, { refundedCents: 1000 });
        check("less than half a minute and nothing earned: no line at all, never \"$0.00 earned\"", (await totalsOf(short.id)) === "", await totalsOf(short.id));
        // The graph ends with today: a payment dated after it (two days from now) is not of these days.
        const asItWas = await totalsOf(pay.id);
        await paidCall(late.id, new Date(stamp.getTime() + 2 * DAY), 9000, 30 * 60);
        check("a payment charged after the graph's last day is not of these days", (await totalsOf(late.id)) === `${moneyText(lateShare)} earned` && (await totalsOf(pay.id)) === asItWas, await totalsOf(late.id));

        // Her members and what they pay for a month (the founder's wording, 23 December 2026): "2 members · $100.00 a month".
        const membersOf = async (hostId: string) => (await postResultsFor(hostId, LA, stamp)).members.map((one) => `${one.amount} ${one.word}`).join(" · ");
        check("a host without a member has neither part, never \"0 members\" or \"$0.00 a month\": a membership that ended is no member", (await membersOf(pay.id)) === "" && (await membersOf(short.id)) === "", await membersOf(pay.id));
        // One member with their own time and price written down: 2 hours at $7.50 per 15 minutes are $60.00 a month.
        await db.insert(schema.memberships).values({ hostId: late.id, customerId: guest.id, status: "active", period: 1, ownPricePer15Cents: 750, ownMinutes: 120 });
        check("one member: \"1 member · $60.00 a month\", what the member pays, before our fee", (await membersOf(late.id)) === "1 member · $60.00 a month", await membersOf(late.id));
        // A second, whose time and price are only on the month they are in: 1 hour at $10.00 per 15 minutes, $40.00. And one who is paused, who is no member now.
        const [second] = await db.insert(schema.memberships).values({ hostId: late.id, customerId: maya.id, status: "active", period: 1 }).returning({ id: schema.memberships.id });
        const [agreed] = await db.insert(schema.membershipAgreements).values({ membershipId: second.id, requestId: randomUUID(), kind: "joined", offerVersion: 1, pricePer15Cents: 1000, minutes: 60, firstMonthNumber: 1, at: new Date(stamp.getTime() - 3 * DAY) }).returning({ id: schema.membershipAgreements.id });
        const [running] = await db
          .insert(schema.membershipMonths)
          .values({ membershipId: second.id, period: 1, number: 1, agreementId: agreed.id, originKey: `postresults-${randomUUID()}`, pricePer15Cents: 1000, includedMinutes: 60, totalCents: 4000, freeCents: 4000, ...noFee, status: "running", startsAt: new Date(stamp.getTime() - 3 * DAY), endsAt: new Date(stamp.getTime() + 27 * DAY) } as typeof schema.membershipMonths.$inferInsert)
          .returning({ id: schema.membershipMonths.id });
        await db.update(schema.memberships).set({ currentMonthId: running.id }).where(eq(schema.memberships.id, second.id));
        await db.insert(schema.memberships).values({ hostId: late.id, customerId: pay.id, status: "paused", period: 1, ownPricePer15Cents: 2000, ownMinutes: 60, pausedAt: stamp, pausedReason: "host" });
        check("two members, each with their own month, added up: \"2 members · $100.00 a month\"; a paused one is not counted", (await membersOf(late.id)) === "2 members · $100.00 a month", await membersOf(late.id));
        check("they stand apart from what she talked and earned, which they do not change", (await totalsOf(late.id)) === `${moneyText(lateShare)} earned`, await totalsOf(late.id));

        // Part 7: "People you talked with", the line over the graph taken apart by person.
        const { insightsCustomersFor } = await import("../src/lib/posts/customers");
        const { customerOrder } = await import("../src/lib/posts/result-rules");
        const rowOf = (one: { name: string; member: boolean; hasPage: boolean; earned: string | null; talked: string | null; calls: string | null }) =>
          `${one.name}${one.member ? " (member)" : ""}${one.hasPage ? " (page)" : ""}: ${[one.earned && `${one.earned} earned`, one.talked && `${one.talked} talked`, one.calls].filter(Boolean).join(" · ")}`;
        const rowsOf = async (hostId: string, zone = LA) => (await insightsCustomersFor(hostId, zone, stamp)).map(rowOf);
        const [talkedPart, earnedPart] = asItWas.split(" · ");
        check(
          "one customer paid all of it: his row says what the line over the graph says, with the four calls the two were in (a tip and unused time are money and no call); a membership that ended is no \"Member\"",
          JSON.stringify(await rowsOf(pay.id)) === JSON.stringify([`${guest.name}: ${earnedPart} · ${talkedPart} · 4 calls`]),
          JSON.stringify(await rowsOf(pay.id)),
        );
        check(
          "money without a call that took place: only what she earned from him, never \"0 minutes talked\" or \"0 calls\"; he is her member now; her members who paid nothing in these days are not listed",
          JSON.stringify(await rowsOf(late.id)) === JSON.stringify([`${guest.name} (member): ${moneyText(lateShare)} earned`]),
          JSON.stringify(await rowsOf(late.id)),
        );
        check("someone with neither money nor time to say is not listed, and a host with no payment has no list; nor has the customer himself", (await rowsOf(short.id)).length === 0 && (await rowsOf(maya.id)).length === 0 && (await rowsOf(guest.id)).length === 0);
        // A other2 customer of hers: two hours for $10.00. Less money than the first, more time.
        const other2 = await person("paysecond");
        const secondAt = new Date(stamp.getTime() - 4 * DAY);
        const secondShare = await paidCall(pay.id, secondAt, 1000, 120 * 60, { customerId: other2.id });
        const both = await insightsCustomersFor(pay.id, LA, stamp);
        check(
          "two customers: the one she earned the most from stands first, and by the time talked the other one does",
          JSON.stringify(both.map(rowOf)) === JSON.stringify([`${guest.name}: ${earnedPart} · ${talkedPart} · 4 calls`, `${other2.name}: ${moneyText(secondShare)} earned · 2 hours talked · 1 call`]) &&
            JSON.stringify(customerOrder(both, "time").map((one) => one.id)) === JSON.stringify([other2.id, guest.id]),
          JSON.stringify(both.map(rowOf)),
        );
        check("the rows add up to the line over the graph", both.reduce((sum, one) => sum + one.cents, 0) === hers + secondShare && (await totalsOf(pay.id)).endsWith(`${moneyText(hers + secondShare)} earned`), `${both.reduce((sum, one) => sum + one.cents, 0)} / ${hers + secondShare}`);
        // A name can be opened only for someone she has talked with as their host: a booked call that both were in.
        const [secondCall] = await db.select({ id: schema.calls.id, startsAt: schema.calls.startsAt, endsAt: schema.calls.endsAt }).from(schema.calls).where(and(eq(schema.calls.hostId, pay.id), eq(schema.calls.customerId, other2.id)));
        await db.insert(schema.bookings).values({ hostId: pay.id, customerId: other2.id, startsAt: secondCall.startsAt, endsAt: secondCall.endsAt, lengthMinutes: 30, breakMinutes: 0, pricePer15Cents: 2500, totalCents: 5000, freeCancelMinutes: 0, stage: "accepted", requestKey: `postresults-${randomUUID()}`, callId: secondCall.id, requestedAt: secondCall.startsAt });
        await db.insert(schema.attendanceEvents).values([pay.id, other2.id].map((who) => ({ provider: "check", providerEventId: `postresults-${randomUUID()}`, callId: secondCall.id, type: "participant_joined", participantIdentity: who, providerTime: secondCall.startsAt, payload: "{}" })));
        check("a customer she has talked with in a booked call has a page to open; one known only by a payment has none", JSON.stringify((await insightsCustomersFor(pay.id, LA, stamp)).map((one) => one.hasPage)) === JSON.stringify([false, true]));
        // Time added in that call is a second payment for it: more money and more time, and still one call.
        const addedShare = await paidCall(pay.id, new Date(secondAt.getTime() + MINUTE), 500, 10 * 60, { callId: secondCall.id });
        const withAdded = (await insightsCustomersFor(pay.id, LA, stamp)).find((one) => one.id === other2.id);
        check("a call with two payments (time was added) is one call, with the money and the time of both", Boolean(withAdded) && rowOf(withAdded!) === `${other2.name} (page): ${moneyText(secondShare + addedShare)} earned · 2 hours 10 minutes talked · 1 call`, withAdded && rowOf(withAdded));
        // Less than half a minute in a call and money for it: the call is still said, the time is not.
        const brief = await person("paybrief");
        const briefShare = await paidCall(pay.id, new Date(stamp.getTime() - 7 * DAY), 600, 20, { customerId: brief.id });
        const briefRow = (await insightsCustomersFor(pay.id, LA, stamp)).find((one) => one.id === brief.id);
        check("twenty seconds in a call that was paid: \"… earned · 1 call\", and no time", Boolean(briefRow) && rowOf(briefRow!) === `${brief.name}: ${moneyText(briefShare)} earned · 1 call`, briefRow && rowOf(briefRow));
        // The picture: handed for a customer who asked her (the booked call), never for one who only paid; and none without one.
        const pictureOf = async (userId: string) => (await db.insert(schema.hostPhotos).values({ userId, network: "upload", sha256: `postresults-${randomUUID()}`, bytes: Buffer.from([255, 216, 255]), takenAt: stamp, checkedBy: "a check", rulesVersion: "a check", width: 1, height: 1, byteLength: 3 }).returning({ id: schema.hostPhotos.id }))[0].id;
        const [askedPicture, paidPicture] = [await pictureOf(other2.id), await pictureOf(brief.id)];
        const pictures = new Map((await insightsCustomersFor(pay.id, LA, stamp)).map((one) => [one.id, one.photoId]));
        check(
          "a customer who asked her comes with his picture; one who never asked her comes without, though he has one; and one with no picture has none",
          pictures.get(other2.id) === askedPicture && pictures.get(brief.id) === null && pictures.get(guest.id) === null,
          JSON.stringify([...pictures]) + ` (${askedPicture}, ${paidPicture})`,
        );
        const namesOf = async () => (await insightsCustomersFor(pay.id, LA, stamp)).map((one) => one.name).sort().join(", ");
        const [allThree, withoutSecond] = [[guest.name, other2.name, brief.name].sort().join(", "), [guest.name, brief.name].sort().join(", ")];
        // A block between the two, from either side, and a closed account: that person is not listed.
        await db.insert(schema.blocks).values({ blockerId: other2.id, blockedId: pay.id });
        check("a customer who blocked her is not listed, and the others are", (await namesOf()) === withoutSecond, await namesOf());
        await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, other2.id));
        await db.insert(schema.blocks).values({ blockerId: pay.id, blockedId: other2.id });
        check("nor one she blocked", (await namesOf()) === withoutSecond, await namesOf());
        await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, pay.id));
        await db.update(schema.user).set({ closedAt: stamp }).where(eq(schema.user.id, other2.id));
        check("nor one whose account is closed", (await namesOf()) === withoutSecond, await namesOf());
        await db.update(schema.user).set({ closedAt: null }).where(eq(schema.user.id, other2.id));
        check("and with the block and the closing gone all are listed again", (await namesOf()) === allThree, await namesOf());
        // On another clock the list has the graph's days of that clock.
        for (const zone of ["Asia/Tokyo", "Pacific/Honolulu"]) {
          const first = (await postResultsFor(pay.id, zone, stamp)).days[0].day;
          const theirs = paid.filter((one) => dayIn(zone, one.at) >= first).reduce((sum, one) => sum + one.share, 0);
          const listed = await insightsCustomersFor(pay.id, zone, stamp);
          check(`read on the clock of ${zone}, the rows add up to what she earned on its days`, listed.reduce((sum, one) => sum + one.cents, 0) === theirs, `${listed.reduce((sum, one) => sum + one.cents, 0)} / ${theirs}`);
        }
      } finally {
        await db.delete(schema.hostPhotos).where(like(schema.hostPhotos.sha256, "postresults-%"));
        // Whatever of it was written, found again by whose it is: these hosts' calls, tips and members' months.
        const theirs = [pay.id, late.id, ...made.filter((id) => id === `pr-${RUN}-short`)];
        const callIds = (await db.select({ id: schema.calls.id }).from(schema.calls).where(inArray(schema.calls.hostId, theirs))).map((row) => row.id);
        const tips = (await db.select({ id: schema.contributions.id }).from(schema.contributions).where(inArray(schema.contributions.hostId, theirs))).map((row) => row.id);
        const tipPayments = tips.length ? (await db.select({ id: schema.contributionPayments.id }).from(schema.contributionPayments).where(inArray(schema.contributionPayments.contributionId, tips))).map((row) => row.id) : [];
        const memberships = (await db.select({ id: schema.memberships.id }).from(schema.memberships).where(inArray(schema.memberships.hostId, theirs))).map((row) => row.id);
        const months = memberships.length ? (await db.select({ id: schema.membershipMonths.id }).from(schema.membershipMonths).where(inArray(schema.membershipMonths.membershipId, memberships))).map((row) => row.id) : [];
        if (callIds.length) await db.delete(schema.payments).where(inArray(schema.payments.callId, callIds));
        if (tipPayments.length) await db.delete(schema.payments).where(inArray(schema.payments.contributionPaymentId, tipPayments));
        if (months.length) await db.delete(schema.payments).where(inArray(schema.payments.monthId, months));
        if (tipPayments.length) await db.delete(schema.contributionPayments).where(inArray(schema.contributionPayments.id, tipPayments));
        if (tips.length) await db.delete(schema.contributions).where(inArray(schema.contributions.id, tips));
        // (After the tips: a tip names its call. And before a call, what part 7's check hung on it.)
        if (callIds.length) {
          await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds));
          await db.delete(schema.bookings).where(inArray(schema.bookings.callId, callIds));
          await db.delete(schema.callExtensions).where(inArray(schema.callExtensions.callId, callIds));
          await db.delete(schema.calls).where(inArray(schema.calls.id, callIds));
        }
        if (months.length) await db.delete(schema.membershipMonths).where(inArray(schema.membershipMonths.id, months));
        if (memberships.length) {
          await db.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.membershipId, memberships));
          await db.delete(schema.memberships).where(inArray(schema.memberships.id, memberships));
        }
      }
    }

    // The clean-up after 35 days, and closing her account.
    const dayAgo = (days: number) => new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate() - days)).toISOString().slice(0, 10);
    await db.insert(dayRows).values([{ hostId: gina.id, day: dayAgo(36), timeZone: LA, requests: 2 }, { hostId: gina.id, day: dayAgo(35), timeZone: LA, requests: 3 }]);
    const changes = schema.hostPriceChanges;
    await db.insert(changes).values([{ hostId: gina.id, changedAt: new Date(Date.now() - 35 * DAY - MINUTE), wasPer15Cents: 2000, nowPer15Cents: 2400, lengthMinutes: 30 }, { hostId: gina.id, changedAt: new Date(Date.now() - 35 * DAY + MINUTE), wasPer15Cents: 2400, nowPer15Cents: 3000, lengthMinutes: 30 }]);
    await deleteOldRequestDays(new Date());
    await deleteOldPriceChanges(new Date());
    const kept = await db.select().from(changes).where(eq(changes.hostId, gina.id));
    check("a day's number more than 35 days back is deleted, the 35th day stays; a price change older than 35 days is deleted, a younger one stays", (await daysOf(gina.id)) === `${dayAgo(35)} ${LA} 3` && kept.length === 1 && kept[0].nowPer15Cents === 3000 && (await fromPostsKept(maya.id)) > 0, `${await daysOf(gina.id)} / ${kept.length}`);
    await closeAccount({ userId: gina.id, by: gina.id, byOwner: true });
    check("closing her account deletes her numbers per day and her price changes, and nobody else's", (await daysOf(gina.id)) === "" && (await db.select().from(changes).where(eq(changes.hostId, gina.id))).length === 0 && (await fromPostsKept(maya.id)) > 0, await daysOf(gina.id));
  } finally {
    // What this run made is removed, so the next run starts clean. (People are left as test data, like the other booking scripts do.)
    if (made.length) {
      await db.delete(presses).where(or(inArray(presses.customerId, made), inArray(presses.hostId, made)));
      await db.delete(dayRows).where(inArray(dayRows.hostId, made));
      await db.delete(schema.hostPriceChanges).where(inArray(schema.hostPriceChanges.hostId, made));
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
